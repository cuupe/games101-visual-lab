// Optional end-to-end check against the production preview. Requires Playwright.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.SITE_URL||'http://127.0.0.1:5178/';

async function check(browser,width,height,deviceScaleFactor){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor});
  const errors=[];
  const checkErrors=async context=>{
    const messages=await page.locator('.canvas-error,.formula-render-error,[role=alert],.plot-error,.diagram-unavailable').allTextContents();
    const overflow=await page.locator('.main-content').evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(overflow<2,context+' overflow '+overflow);
    assert.deepEqual([...errors,...messages],[],context);
  };
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
  page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()]);});
  page.on('request',r=>{if(/compiler\/|\.wasm/.test(r.url()))errors.push(r.url());});
  page.setDefaultTimeout(10000);
  await page.goto(base+'#lesson/1/code');
  await page.waitForSelector('#panel-theory');
  assert.equal(await page.getByRole('tab').count(),3);
  const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  async function pixels(){
    await tick();
    const pages=await page.locator('.canvas-stage canvas').evaluateAll(nodes=>nodes.map(canvas=>{
      const gl=canvas.getContext('webgl');
      const w=canvas.width,h=canvas.height,data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      const colors=new Set();
      for(let i=0;i<data.length;i+=16)colors.add((data[i]<<16)+(data[i+1]<<8)+data[i+2]);
      return [colors.size,gl.getError()];
    }));
    for(const [count,error] of pages){assert.equal(error,0);assert.ok(count>2,'blank WebGL canvas');}
    return pages;
  }
  for(let id=1;id<=22;id++){
    const tag=width+'px lecture '+id;
    await page.goto(base+'#lesson/'+id+'/theory');
    await page.waitForSelector('#reading-'+id+'-0');
    await page.locator('.show-all').click();
    assert.equal(await page.locator('.case-step').count(),4);
    for(const key of ['Home','End']){
      await page.locator('#study-range').press(key);
      await tick();
      const html=await page.locator('.study-figure').innerHTML();
      assert.doesNotMatch(html,/NaN|Infinity|undefined/,tag);
    }
    await page.locator('.figure-controls button').click();
    await checkErrors(tag+' study');
    await page.locator('.case-intro .case-compare').click();
    await page.waitForFunction(()=>document.querySelectorAll('.comparing .live-result').length===2&&
      !Array.from(document.querySelectorAll('.experiment-readout')).some(el=>el.textContent.includes('准备')));
    await page.locator('.comparison-guide summary').click();
    assert.equal((await pixels()).length,2);
    await checkErrors(tag+' compare');
    const canvas=page.locator('.canvas-stage canvas');
    if([5,6,11].includes(id)){
      const prev=await page.locator('.canvas-labels').evaluateAll(nodes=>nodes.map(n=>n.innerHTML));
      await canvas.first().press('ArrowRight');
      await tick();
      const next=await page.locator('.canvas-labels').evaluateAll(nodes=>nodes.map(n=>n.innerHTML));
      for(const i of [0,1])assert.notEqual(next[i],prev[i],tag+' linked controls');
    }
    if(id===16){
      await page.waitForFunction(()=>Array.from(document.querySelectorAll('.experiment-readout progress')).every(el=>el.value===64));
      await page.locator('.controls select').first().selectOption('16');
      await page.waitForFunction(()=>document.querySelectorAll('.experiment-readout progress')[1].value===16);
    }
    if(id===22){
      const step=page.getByRole('button',{name:'单步 +1'});
      await step.nth(0).click();
      await step.nth(1).click();
      await step.nth(1).click();
      await tick();
      assert.deepEqual(await page.locator('.live-result strong').allTextContents(),['1.160','1.082']);
    }
    await page.getByRole('button',{name:'重置全部参数'}).click();
    assert.equal((await pixels()).length,1);
    if(id===10){
      await page.locator('.controls select').first().selectOption('march');
      await tick();
      for(const mode of ['normal','steps','lit']){
        await page.locator('.controls select').last().selectOption(mode);
        await pixels();
      }
    }
    if([7,8,17].includes(id)){
      await page.locator('.controls select').last().selectOption('normal');
      await pixels();
    }
    if(id===9||id===12){
      await page.locator('.controls input[type=checkbox]').last().check();
      await pixels();
    }
    if([13,18,19].includes(id)){
      for(const button of await page.locator('.optics-toolbar [role=group] button').all())await button.click();
      await page.locator('.optics-stage canvas').press('ArrowRight');
    }
    if(id===21){
      const before=await page.locator('.cloth-readouts').innerText();
      await page.getByRole('button',{name:'步进 1/60 秒'}).click();
      await tick();
      assert.notEqual(await page.locator('.cloth-readouts').innerText(),before);
    }
    if(id===1){
      await page.getByRole('button',{name:'固定当前参数为 A'}).click();
      assert.equal((await pixels()).length,2);
      await page.getByRole('button',{name:'仅看 B'}).click();
    }
    await checkErrors(tag+' lab');
    await page.locator('#tab-quiz').click();
    await page.waitForSelector('.quiz-card');
    await checkErrors(tag+' quiz');
    console.log(tag+' OK');
  }
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    await check(browser,1280,720,1);
    await check(browser,390,844,1.25);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
