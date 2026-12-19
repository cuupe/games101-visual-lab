import {barycentric,insideTriangle} from './math.js';
import {Batch,colors as C,vertex} from './geometry.js';

const back=[[-1.5,1.1],[1.55,.7],[.6,-1.5]];
const background=[.055,.075,.11];

// Keep the magnified sample grid and the actual resolve on the same code path.
// Probe coordinates are normalized across canvases with different resolutions.
export function rasterize(id,p,probe=[.47,.68]){
  const n=p.resolution,step=3.6/n;
  const tri=[[-1.5+p.offset,-1.45],[1.45+p.offset,-.95],[.1+p.offset,1.5]];
  const samples=id===5?1:Number(p.samples),dim=Math.sqrt(samples);
  const [px,py]=probe.map(q=>Math.min(n-1,Math.floor(q*n)));
  const pick={x:px,y:py,colors:[],front:0,back:0};
  const cells=[];
  let count=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const col=[0,0,0],selected=x===px&&y===py;
    let covered=false;
    for(let sy=0;sy<dim;sy++)for(let sx=0;sx<dim;sx++){
      const pt=[-1.8+(x+(sx+.5)/dim)*step,-1.8+(y+(sy+.5)/dim)*step];
      const w=barycentric(pt,...tri),inside=w.every(v=>v>=0);
      if(inside)covered=true;
      let c=background;
      if(id===6&&insideTriangle(pt,...back)&&(!inside||!p.depth))c=C.mint;
      else if(inside)c=id===5&&p.interpolate?
        [w[0]*.95+w[2]*.24,w[1]*.87+w[2]*.35,w[2]*.97+w[0]*.22]:C.purple;
      for(let k=0;k<3;k++)col[k]+=c[k]/samples;
      if(selected){
        pick.colors.push(c);
        if(c===C.mint)pick.back++;
        else if(inside)pick.front++;
        pick.weights=w;
        pick.rgb=col;
      }
    }
    if(covered)count++;
    cells.push(col);
  }
  return {tri,n,step,samples,dim,count,pick,cells};
}

export function drawRaster(r,id,p,probe){
  const {tri,n,step,samples,dim,count,pick,cells}=rasterize(id,p,probe);
  const b=new Batch();
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const l=-1.8+x*step,t=-1.8+y*step;
    b.rect(l+step*.05,t+step*.05,step*.90,step*.90,cells[y*n+x]);
    if(id===5&&p.samples)b.points.push(...vertex([l+step/2,t+step/2,.01],[0,0,1],C.muted));
  }
  b.polyline([...tri,tri[0]],C.purple);
  if(id===6)b.polyline([...back,back[0]],C.mint);
  const l=-1.8+pick.x*step,t=-1.8+pick.y*step;
  b.box([l,t],[l+step,t+step],C.orange);
  const size=1.04/dim;
  pick.colors.forEach((c,i)=>{
    b.rect(2.08+(i%dim)*size,.14+Math.floor(i/dim)*size,.94*size,.94*size,c);
  });
  b.box([2.05,.11],[3.14,1.20],C.orange);
  b.rect(2.08,-1.2,1.04,.60,pick.rgb);
  r.label([2.6,1.47],'('+pick.x+', '+pick.y+')','orange');
  r.label([2.6,-.29],id===6?'平均色':'像素色');
  r.label([0,2],id===5?'重心坐标 · 左下角为原点':'逐样本可见性 · 左下角为原点');
  const detail=id===6?
    '可见样本　紫 '+pick.front+' · 绿 '+pick.back+' · 背景 '+(samples-pick.front-pick.back):
    '中心权重 ('+pick.weights.map(w=>w.toFixed(2)).join(', ')+') · '+(pick.front?(p.interpolate?'插值':'纯色'):'未覆盖');
  r.stats={
    primary:n+' × '+n+' 像素 · '+samples+' 次采样 / 像素',
    label:id===5?'三角形覆盖的像素':'前景至少覆盖一次的像素',
    value:String(count),
    detail:detail+'　RGB ('+pick.rgb.map(c=>c.toFixed(2)).join(', ')+')'
  };
  r.batch(b);
}
