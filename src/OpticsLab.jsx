import React, {useEffect, useRef, useState} from 'react';
import {clamp} from './math.js';
import {blurFraction, glassProbe, probePath} from './opticsMath.js';
import {createOpticsRenderer} from './opticsRender.js';
import './optics.css';

const lessons = {
  13: {
    title: 'Whitted 光线追踪 · 多次反射',
    task: '先把反射次数降到 0，再逐次加到 2。观察探针处何时出现朱红球的倒影。切到首交距离，解释为什么同一位置仍属于中央球。',
    initial: {view:0, bounces:2, reflectance:0.68},
    probe: [0.44, 0.665],
    views: ['镜面反射', '首交距离', '表面法线'],
    caption: [
      '若反射权重为 R，中央球和地面每次保留 1 − R 的局部光照，沿镜面方向追踪余下的 R。两次反射后只剩 R² 传给下一个交点，超过上限的贡献会被舍弃。',
      '近处亮，远处暗。灰度仅编码主光线第一次命中的距离 t，与反射次数无关。',
      '把首个命中点的单位法线从 [−1, 1] 映射到 RGB 的 [0, 1]。地面的法线始终朝上。',
    ],
  },
  18: {
    title: '玻璃球的折射与吸收',
    task: '先设折射率 1、吸收系数 0，让球体消失。提高折射率，跟踪球后棋盘格的弯曲。再增加吸收，比较球心和边缘的透射率。',
    initial: {view:0, ior:1.5, absorption:0.55},
    probe: [0.60, 0.50],
    views: ['玻璃成像', '球内路程', 'RGB 透射率'],
    caption: [
      '外部为空气。计算前表面反射、双界面折射和 Fresnel 权重。省略内部多次反射、球体投影与焦散。',
      '球内路程为直径乘以折射角的余弦。白色表示走完整个直径 2。折射率增大时，斜入射光向内偏折，球内路程变长。',
      '以 RGB 通道值显示纯吸收透射率。三通道吸收系数之比为 1 ∶ 0.35 ∶ 0.12，未乘界面反射损失。',
    ],
  },
  19: {
    title: '孔径采样与景深',
    task: '点击左侧朱红球和远处琥珀球切换焦点。固定对焦深度，对比不同孔径与样本数。哪一项决定模糊范围，哪一项影响模糊边缘的颗粒？',
    initial: {view:0, aperture:0.22, focus:5, samples:16},
    probe: [0.5, 0.5],
    views: ['薄透镜', '针孔对照', '离焦分布'],
    caption: [
      '在圆盘孔径上取样，让同一像素的射线汇聚在对焦平面。固定水平视场，在线性空间取平均，忽略曝光和衍射变化。',
      '只从孔径中心发射一条射线。对焦平面与孔径半径仍保留给薄透镜模式。',
      '按中心射线首个交点预测几何光斑。深蓝表示合焦，橙色表示光斑直径达到画宽的 5% 或更多。遮挡边缘的实际形状还受可见性影响。',
    ],
  },
};

function OpticsCanvas({id, values, point, onProbe, label}) {
  const canvas=useRef(null), draw=useRef(null);
  const [error, setError]=useState('');
  useEffect(()=>{
    const el=canvas.current;
    let renderer, frame=0, current;
    const schedule=p=>{
      if (p) current=p;
      if (!current || !renderer || frame) return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        renderer?.draw(current);
      });
    };
    const start=()=>{
      try {
        renderer=createOpticsRenderer(el,id);
        setError('');
        schedule();
      } catch (e) {setError(e.message);}
    };
    const lost=e=>{
      e.preventDefault();
      renderer=null;
      setError('WebGL 画面暂时中断，设备恢复后将自动重绘。');
    };
    draw.current=schedule;
    el.addEventListener('webglcontextlost',lost);
    el.addEventListener('webglcontextrestored',start);
    const observer=new ResizeObserver(()=>schedule());
    observer.observe(el);
    start();
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener('webglcontextlost',lost);
      el.removeEventListener('webglcontextrestored',start);
      renderer?.dispose();
      draw.current=null;
    };
  },[id]);
  useEffect(()=>{draw.current?.(values);},[values]);

  const pick=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    onProbe([(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]);
  };
  const move=e=>{
    const d={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];
    if (!d) return;
    e.preventDefault();
    onProbe(point.map((v,i)=>clamp(v+d[i],0,1)));
  };
  return <div className="optics-stage">
    <canvas ref={canvas} tabIndex={0} aria-label={label+'，点击或用方向键移动探针'} onClick={pick} onKeyDown={move}/>
    <span aria-hidden="true" className="optics-probe" style={{left:point[0]*100+'%',top:point[1]*100+'%'}}/>
    {error&&<div className="canvas-error" role="alert">{error}</div>}
  </div>;
}

function Slider({name, label, min, max, step, values, change}) {
  return <label className="analysis-slider">
    <span>{label}<output>{values[name].toFixed(step===1?0:2)}</output></span>
    <input type="range" aria-label={label} min={min} max={max} step={step}
      value={values[name]} onChange={e=>change(name,Number(e.target.value))}/>
  </label>;
}

const degrees=x=>(x*180/Math.PI).toFixed(1)+'°';

function Reading({id, point, values:p}) {
  const path=probePath(point,id===13 && p.reflectance>0 ? p.bounces : 0);
  const hit=path[0];
  if (!hit.t) return id===19 ? '探针指向天空，没有有限交点。对焦深度设为上限 14。' : '探针指向天空，没有有限交点。';
  if (id===13) {
    const chain=path.map(h=>h.name).join(' → ');
    return <>首交 t = {hit.t.toFixed(3)}　法线 ({hit.normal.map(v=>v.toFixed(2)).join(', ')})
      <br/>镜面路径　{chain}　到达末项的权重 {(p.reflectance**(path.length-1)).toFixed(3)}</>;
  }
  if (id===18) {
    if (!hit.center) return `探针命中${hit.name}，请移到中央球内读取折射角和吸收量。`;
    const g=glassProbe(hit.cosine,p.ior,p.absorption);
    return <>入射角 {degrees(g.incident)}　折射角 {degrees(g.transmitted)}　球内路程 {g.length.toFixed(3)}
      <br/>纯吸收透射率　{g.rgb.map((v,i)=>'RGB'[i]+' '+(100*v).toFixed(1)+'%').join('　')}</>;
  }
  const blur=blurFraction(hit.depth,p.focus,p.aperture);
  return <>{hit.name}　轴向深度 {hit.depth.toFixed(2)}　薄透镜光斑直径约占画宽 {(100*blur).toFixed(2)}%
    {hit.depth>14&&'　超出对焦范围上限 14'}</>;
}

function Scene({id, lesson}) {
  const [p,set]=useState(lesson.initial), [point,setPoint]=useState(lesson.probe);
  const change=(name,v)=>set(old=>({...old,[name]:v}));
  const probe=pt=>{
    setPoint(pt);
    if (id===19) {
      const depth=probePath(pt)[0].depth ?? Infinity;
      change('focus',clamp(Math.round(depth*100)/100,2,14));
    }
  };
  const slider={values:p,change};
  return <section className="supplemental-lab optics-lab">
    <span className="eyebrow">专题实验 · WebGL 光线追踪</span>
    <h2>{lesson.title}</h2>
    <p>{lesson.task}</p>
    <div className="optics-toolbar">
      <div role="group" aria-label="光线追踪显示模式">{lesson.views.map((name,i)=>
        <button key={name} aria-pressed={p.view===i} onClick={()=>change('view',i)}>{name}</button>)}</div>
      <button className="text-link" onClick={()=>{set(lesson.initial);setPoint(lesson.probe);}}>重置场景</button>
    </div>
    <OpticsCanvas id={id} label={lesson.title} values={p} point={point} onProbe={probe}/>
    <small>点击画面或使用方向键移动探针{id===19?'并对焦':''} · 长度单位为中央球半径</small>
    <div className="analysis-controls">
      {id===13&&<>
        <Slider {...slider} name="bounces" label="最大反射次数" min={0} max={4} step={1}/>
        <Slider {...slider} name="reflectance" label="镜面反射权重" min={0} max={0.95} step={0.01}/>
      </>}
      {id===18&&<>
        <Slider {...slider} name="ior" label="球体折射率" min={1} max={2} step={0.01}/>
        <Slider {...slider} name="absorption" label="红通道吸收系数" min={0} max={2} step={0.05}/>
      </>}
      {id===19&&<>
        <Slider {...slider} name="focus" label="对焦深度" min={2} max={14} step={0.01}/>
        <Slider {...slider} name="aperture" label="孔径半径" min={0} max={0.4} step={0.01}/>
        <label>孔径样本数<select value={p.samples} onChange={e=>change('samples',Number(e.target.value))}>
          {[4,8,16,32].map(n=><option key={n} value={n}>{n} 个 / 像素</option>)}
        </select></label>
      </>}
    </div>
    <p className="computed-answer" aria-live="polite"><Reading id={id} point={point} values={p}/></p>
    <p>{lesson.caption[p.view]}</p>
  </section>;
}

export function OpticsLab({id}) {
  return lessons[id] ? <Scene key={id} id={id} lesson={lessons[id]}/> : null;
}
