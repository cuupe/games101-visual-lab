import React,{useEffect,useRef,useState} from 'react';
import {Formula} from './Formula';
import {count, defaults, springCount, h, createCloth, stepCloth, pluckCloth, clothMetrics} from './cloth';
import {clothRenderer} from './clothRenderer';
import './cloth.css';

const initial = {...defaults, heat:false, grid:false, yaw:23};
const sliders = [
  ['stiffness','结构刚度 / N·m⁻¹',75,180,5],
  ['gravity','重力 / m·s⁻²',0,10,.2],
  ['wind','阵风强度 / m·s⁻²',0,10,.5],
  ['damping','阻尼率 / s⁻¹',0,5,.1],
  ['yaw','视角 / °',-65,65,1],
];

function preview(){
  const state=createCloth();
  stepCloth(state,initial,360);
  return state;
}

export function ClothLab(){
  const canvas=useRef(null), controller=useRef(null);
  const [params,setParams]=useState(initial), [state]=useState(preview);
  const model=useRef(state), settings=useRef(initial);
  const [metrics,setMetrics]=useState(()=>clothMetrics(state,initial));
  const [playing,setPlaying]=useState(false),[error,setError]=useState('');
  const [attempt,retry]=useState(0);

  useEffect(()=>{
    const element=canvas.current;
    let renderer;
    try{renderer=clothRenderer(element);}
    catch (e){setError(e.message);return;}
    let frame=0, running=false, onscreen=true, last=0, remainder=0, lastReadout=0, until=Infinity;
    function draw(report=true){
      const values=renderer.draw(model.current,settings.current);
      if(report) setMetrics(values);
    }
    function schedule(){
      if(!frame && running && onscreen && !document.hidden) frame=requestAnimationFrame(tick);
    }
    function play(value,limit=Infinity){
      running=value;
      until=limit;
      setPlaying(value);
      last=0;
      remainder=0;
      cancelAnimationFrame(frame);frame=0;
      if(value) schedule();
      else draw();
    }
    function tick(now){
      frame=0;
      if(!running || !onscreen || document.hidden) return;
      if(last) remainder+=Math.min(.05,(now-last)/1000);
      last=now;
      const steps=Math.min(Math.floor(remainder/h),until-model.current.tick);
      if(steps>0){
        remainder-=steps*h;
        stepCloth(model.current,settings.current,steps);
        if(model.current.tick>=until){play(false);return;}
        const report=now-lastReadout>100;
        draw(report);
        if(report) lastReadout=now;
      }
      schedule();
    }
    function resume(){last=0;schedule();}
    const visibility=new IntersectionObserver(([entry])=>{
      onscreen=entry.isIntersecting;
      resume();
    });
    visibility.observe(element);
    const resize=new ResizeObserver(()=>draw());
    resize.observe(element);
    function lost(event){
      event.preventDefault();
      running=false;
      setPlaying(false);
      setError('WebGL 连接已中断。可保留当前布料状态并重新初始化画面。');
    }
    function restored(){retry(n=>n+1);setError('');}
    element.addEventListener('webglcontextlost',lost);
    element.addEventListener('webglcontextrestored',restored);
    document.addEventListener('visibilitychange',resume);
    controller.current={draw,play,pick:renderer.pick};
    draw();
    return ()=>{
      running=false;
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange',resume);
      element.removeEventListener('webglcontextlost',lost);
      element.removeEventListener('webglcontextrestored',restored);
      renderer.dispose();
      controller.current=null;
    };
  },[attempt]);

  function change(patch,reset=false){
    const next={...settings.current,...patch};
    setParams(next);
    settings.current=next;
    if(reset){
      model.current=createCloth(next.pins);
      controller.current?.play(false);
    }else controller.current?.draw();
  }
  function advance(){
    stepCloth(model.current,settings.current,10);
    controller.current?.draw();
  }
  function pluck(i){
    if(i===-1) return;
    pluckCloth(model.current,i);
    controller.current?.play(true);
  }
  function trial(pins){
    change({...initial,pins,wind:0,damping:4,heat:true,yaw:0},true);
    controller.current?.play(true,1800);
  }

  return <section className="supplemental-lab cloth-lab" aria-label="质点弹簧布料实验">
    <span className="eyebrow">WebGL 专题实验 · 质点弹簧系统</span>
    <h2>布料的重量由哪些弹簧承担？</h2>
    <p>橙点固定在原处。点击布面给附近的质点一个向前的速度，观察扰动怎样传到固定点。切换到拉伸率视图，找出绷得最紧的区域。</p>
    <div className="cloth-view">
      <canvas key={attempt} ref={canvas} aria-label="三维布料。点击布面施加局部扰动，或使用下方的轻弹中央按钮。" onClick={event=>pluck(controller.current?.pick(event))}/>
      {error&&<div className="cloth-error" role="alert">{error}
        <button onClick={()=>{setError('');retry(n=>n+1);}}>重建画面</button>
      </div>}
    </div>
    <div className="cloth-readouts">
      <span>时间 <b>{metrics.time.toFixed(3)} s</b></span>
      <span>最大拉伸率 <b>{(metrics.peak*100).toFixed(1)}%</b></span>
      <span>动能 <b>{metrics.kinetic.toFixed(3)} J</b></span>
      <span>弹性势能 <b>{metrics.elastic.toFixed(3)} J</b></span>
      <span>机械能 <b>{metrics.energy.toFixed(3)} J</b></span>
    </div>
    <div className="cloth-actions">
      <button className="primary-button" disabled={!!error} onClick={()=>controller.current?.play(!playing)}>{playing?'暂停布料':'播放布料'}</button>
      <button disabled={playing||!!error} onClick={advance}>步进 1/60 秒</button>
      <button disabled={!!error} onClick={()=>pluck()}>轻弹中央</button>
      <button onClick={()=>change({},true)}>回到零时刻</button>
      <button onClick={()=>change(initial,true)}>恢复默认参数</button>
    </div>
    <div className="analysis-controls cloth-controls">
      <label>固定方式 · 切换后重置<select value={params.pins} onChange={e=>change({pins:e.target.value},true)}>
        <option value="corners">上方两角</option>
        <option value="three">两角与中点</option>
        <option value="edge">整条上边</option>
      </select></label>
      {sliders.map(([key,label,min,max,step])=><label className="analysis-slider" key={key}>
        <span>{label}<output>{params[key].toFixed(step<1?1:0)}</output></span>
        <input type="range" aria-label={label} min={min} max={max} step={step} value={params[key]} onChange={e=>change({[key]:Number(e.target.value)})}/>
      </label>)}
    </div>
    <div className="cloth-actions">
      <label><input type="checkbox" checked={params.grid} onChange={e=>change({grid:e.target.checked})}/> 叠加结构弹簧</label>
      <label><input type="checkbox" checked={params.heat} onChange={e=>change({heat:e.target.checked})}/> 显示拉伸率</label>
      {params.heat&&<span className="cloth-key"><span>蓝 0%</span><span>绿 5%</span><span>橙 ≥ 20%</span></span>}
    </div>
    <h3>对照实验 · 让更多固定点分担重量</h3>
    <p>以下两组都关闭风，设刚度为 125 N/m、重力为 9.8 m/s²、阻尼率为 4 s⁻¹，从静止运行到 3 秒后自动暂停。每次只改变顶部如何固定。先预测最大拉伸率会减小多少，再分两次运行并记录读数。</p>
    <div className="cloth-actions">
      <button disabled={!!error} onClick={()=>trial('corners')}>A · 只固定两角</button>
      <button disabled={!!error} onClick={()=>trial('edge')}>B · 固定整条上边</button>
    </div>
    <details>
      <summary>核对读数，解释受力差异</summary>
      <p>两角固定时，重力主要通过角落附近的几根弹簧传递，3 秒时最大拉伸率约为 30.9%。整边固定后，各列都能直接把力传到上边，峰值约为 3.2%。颜色表示每个质点相邻弹簧中最大的正拉伸率，面内用插值着色。压缩记为零。</p>
      <p>再把重力、阵风和阻尼率都设为零。回到零时刻，轻弹中央，记录动能怎样转化为弹性势能。无阻尼时机械能会有小幅数值波动。把阻尼率调到 2 s⁻¹，重复实验，比较三秒后还剩多少能量。</p>
    </details>
    <details>
      <summary>查看力、时间步与模型边界</summary>
      <p>25 × 17 网格共有 {count} 个质量均为 3 克的质点，相邻间距 8 厘米。{springCount} 根弹簧中，横纵相邻点之间的结构弹簧使用刚度 k，对角弹簧使用 0.5k 抵抗剪切，隔一个质点的弹簧使用 0.15k 近似抗弯。每根弹簧对两端施加大小相等、方向相反的力。</p>
      <Formula tex={String.raw`F_{i\leftarrow j}=k_{ij}(\ell-\ell_0)\frac{x_j-x_i}{\ell},\quad \varepsilon=\frac{\ell-\ell_0}{\ell_0}`}/>
      <p>每步用旧位置求合力，先更新速度，再用新速度更新位置。内部步长 h 为 1/600 秒，单次步进包含 10 个小步。阵风是随空间和时间变化的外加加速度，阻尼加速度为 −γv。机械能包含动能、弹性势能和以初始布面中心高度为零点的重力势能，因此可以为负。</p>
      <Formula tex={String.raw`v_{n+1}=v_n+h F_n/m,\quad x_{n+1}=x_n+h v_{n+1}`}/>
      <p>改变刚度或重力会同时改变势能定义。比较能量时保持参数不变。模型省略自碰撞、空气流场和断裂，极端拉伸下会出现穿插。画面按布料范围自动缩放。</p>
    </details>
  </section>;
}
