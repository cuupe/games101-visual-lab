import React, {useEffect, useMemo, useRef, useState} from 'react';
import {initialParams} from './lessons';
import {LabCanvas, createView} from './LabCanvas';
import {RichText} from './RichText';
import {GuidedExperiments} from './GuidedExperiments';
import {SupplementalLab} from './SupplementalLab';
import {OpticsLab} from './OpticsLab';
import {ClothLab} from './ClothLab';
import {Formula} from './Formula';
import './lab.css';

function visible(key,p,id){
  if(id===1&&key==='resolution')return p.stage==='pixel';
  if(id===4&&key==='fov')return p.projection==='perspective';
  if(id===10&&key==='segments')return p.representation==='mesh';
  if(id===10&&key==='blend')return p.representation!=='mesh';
  if(id===10&&key==='field')return p.representation==='march';
  if(id===12&&key==='pcf')return p.shadow&&!p.depthView;
  if(id===20)return key==='view'||(key==='aperture'?p.view==='lightfield':p.view==='patches');
  return true;
}

function valueText(c,value){
  if(c.type==='check')return value?'开':'关';
  if(c.type==='select')return c.options.find(([key])=>key===value)?.[1];
  const digits=String(c.step).split('.')[1]?.length||0;
  return Number(value).toFixed(digits)+c.unit;
}

function Control({control:c,value,onChange}){
  if(c.type==='check')return <label className="checkbox-control"><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/><span>{c.label}</span></label>;
  if(c.type==='select')return <label className="select-control"><span>{c.label}</span>
    <select value={value} onChange={e=>onChange(e.target.value)}>{c.options.map(([v,name])=><option key={v} value={v}>{name}</option>)}</select>
  </label>;
  return <div className="slider-control">
    <div><label htmlFor={'param-'+c.key}>{c.label}</label><output htmlFor={'param-'+c.key}>{valueText(c,value)}</output></div>
    <input id={'param-'+c.key} type="range" min={c.min} max={c.max} step={c.step} value={value}
      style={{'--fill':(value-c.min)/(c.max-c.min)*100+'%'}} onChange={e=>onChange(Number(e.target.value))}/>
  </div>;
}

function Result({metrics:m}){
  return <div className="live-result">
    <span>{m.label||'实时计算结果'}</span>
    {m.matrix?<div className="matrix-scroll"><span>M =</span><div className="matrix">
      {Array.from({length:16},(_,i)=>{
        const v=m.matrix[(i%4)*4+Math.floor(i/4)];
        return <span key={i} className={Math.abs(v)>.0001?'nonzero':''}>{(Math.abs(v)<.0001?0:v).toFixed(2)}</span>;
      })}
    </div></div>:<strong>{m.value??'—'}</strong>}
    {m.detail&&<small>{m.detail}</small>}
  </div>;
}

function Viewport({lesson,params,view,playing,name,compare,metrics,onMetrics,onPause}){
  const [steps,setSteps]=useState(0);
  const id=lesson.id;
  return <section className="viewport-panel" aria-label={name+' '+lesson.lab}>
    <div className="panel-header"><span>{name}</span>
      {id===22&&<div>
        <button disabled={playing||metrics.stopped} onClick={()=>setSteps(n=>n+1)}>单步 +1</button>
        <button disabled={playing||metrics.stopped} onClick={()=>setSteps(n=>n+10)}>+10 步</button>
      </div>}
    </div>
    <LabCanvas {...{lesson,params,playing,view,steps,onMetrics,onPause}}/>
    <div className="experiment-readout">
      <span>{metrics.primary||'正在准备实验…'}</span>
      {id===16&&<progress value={metrics.sample||0} max={Number(params.spp)} aria-label="路径追踪采样进度"/>}
    </div>
    {compare&&<Result metrics={metrics}/>}
  </section>;
}

const topics={6:'采样与混叠',9:'透视插值',12:'Loop 细分',13:'多次反射',18:'玻璃球折射',19:'孔径与景深',21:'布料与逆运动学',22:'布料与积分误差'};
const advancedHints={
  7:'切换着色分量。检查高光是否局限在受光一侧，再转动相机，比较漫反射与镜面反射的位置。',
  8:'把分量切到镜面反射，以相同分段数切换三种频率。先插值高光与先插值法线为什么不同？',
  9:'把重复次数降到 2，倾角设为 60°，故意改用屏幕线性 UV。观察两个三角形接缝处的折线，在 0° 时复查。',
  10:'选择三维球面追踪。每次沿射线前进距离估计值，最多 80 步。热力图从蓝到橙表示步数增加。比较轮廓与正面，再将平滑半径设为零。',
  11:'橙色点处的切线平行于倒数第二层线段。改变 t，比较单位参数区间的速率。曲线导数为零时没有可归一化的方向。',
  12:'把阴影图降到 128²，打开 PCF。九次深度比较的平均值会柔化锯齿，但无法模拟面光源随距离变化的半影。',
  16:'在同样的样本预算下切换积分策略。均匀半球采样每跳乘 2ρ cosθ，余弦加权每跳只乘 ρ。比较地面颗粒与平均亮度，增大反弹上限检查截断偏差。',
  17:'只看漫反射，把金属度调到 1，再单独看镜面。最终画面还含微弱环境项，并经过色调映射，分量的屏幕值不能直接相加。',
  18:'界面反射率 F 按非偏振光计算。透射功率先乘 1 − F，再乘吸收透射率 T。射线有最低显示亮度，具体数值以读数为准。',
  22:'暂停后可分别单步推进。比较能量前先对齐两侧的物理时间。步长、刚度或阻尼发生变化时，两侧同时回到初值。'
};

export default function Lab({lesson,unit,initialCompare,onTheory}){
  const {id,controls}=lesson;
  const challenge=unit.study.challenge;
  const defaults=useMemo(()=>initialParams(lesson),[lesson]);
  const [params,setParams]=useState(()=>initialCompare?{...defaults,...challenge.variant}:defaults);
  const [reference,setReference]=useState(()=>initialCompare?{...defaults,...challenge.baseline}:null);
  const [playing,setPlaying]=useState(id===16);
  const [metrics,setMetrics]=useState({});
  const [refMetrics,setRefMetrics]=useState({});
  const [view,setView]=useState(createView);
  const header=useRef(null);
  const direction=useRef(1);
  const compare=!!reference;
  const finished=id===16&&metrics.sample===Number(params.spp)&&(!compare||refMetrics.sample===Number(reference.spp));
  const animate=[3,11,16,21,22].includes(id)&&!finished;
  const matchesPreset=compare&&controls.every(({key})=>reference[key]===(challenge.baseline[key]??defaults[key]));
  const presetChanged=matchesPreset&&controls.some(({key})=>params[key]!==(challenge.variant[key]??defaults[key]));
  const stopped=metrics.stopped||(compare&&refMetrics.stopped);
  const pause=()=>setPlaying(false);
  const resetView=()=>{
    setView(createView());
    direction.current=1;
    setMetrics({});
    setRefMetrics({});
    setPlaying(id===16);
  };
  const load=(p,a=null)=>{
    setReference(a?{...defaults,...a}:null);
    setParams({...defaults,...p});
    resetView();
    header.current?.scrollIntoView({block:'start'});
  };
  const setParam=(key,value)=>{
    setParams(p=>({...p,[key]:value}));
    if(id===22&&key!=='method')resetView();
    if([3,11,21].includes(id))pause();
    if(id===16)setPlaying(true);
  };
  useEffect(()=>{
    if(!playing||![3,11,21].includes(id))return;
    const timer=setInterval(()=>{
      if(document.hidden)return;
      const key=id===3?'angle':id===11?'t':'time';
      setParams(p=>{
        if(id===3)return {...p,angle:p.angle>=180?-180:p.angle+1};
        if(p[key]>=1||p[key]<=0)direction.current=p[key]>=1?-1:1;
        return {...p,[key]:Math.min(1,Math.max(0,p[key]+direction.current*.005))};
      });
    },40);
    return ()=>clearInterval(timer);
  },[playing,id]);
  const changed=compare?controls.filter(c=>params[c.key]!==reference[c.key]):[];
  const shared={lesson,playing,compare,view,onPause:pause};
  return <>
    <section ref={header} className="lab-toolbar">
      <h2>{lesson.lab}</h2>
      <div className="lab-tools">
        {topics[id]&&<button onClick={()=>document.querySelector(".supplemental-lab")?.scrollIntoView({block:"start"})}>{topics[id]} ↓</button>}
        {animate&&<button disabled={!!stopped} onClick={()=>setPlaying(x=>!x)}>{playing?'暂停':compare&&![16,22].includes(id)?'播放 B':'播放'}</button>}
        <button onClick={resetView}>{id===22?'回到初值':id===16?'重新采样':'重置视图'}</button>
        {compare?<button onClick={()=>setReference(null)}>仅看 B</button>:<button onClick={()=>{if(id===22)resetView();setReference(params);}}>固定当前参数为 A</button>}
        <button className="compare-button" onClick={()=>load(challenge.variant,challenge.baseline)}>{compare?'恢复预设对照':'A/B 对照实验'}</button>
      </div>
    </section>
    {compare&&<div className="compare-intro">
      <h3>{matchesPreset?challenge.title:'自选参数对照'}{presetChanged?' · B 组已调整':''}</h3>
      {matchesPreset&&<p><RichText>{challenge.goal}</RichText></p>}
      <div className="difference">{changed.length?changed.map(c=><span key={c.key}>
        {c.label}　<b>{valueText(c,reference[c.key])}</b> → <em>{valueText(c,params[c.key])}</em>
      </span>):'两组参数相同。调整 B 组的一个参数，观察变化。'}</div>
    </div>}
    <div className={'lab-layout'+(compare?' comparing':'')}>
      {compare&&<Viewport {...shared} params={reference} name="A · 参照组" metrics={refMetrics} onMetrics={setRefMetrics}/>}
      <Viewport {...shared} params={params} name={compare?'B · 实验组':'交互视图'} metrics={metrics} onMetrics={setMetrics}/>
      <aside className="control-panel" aria-label="实验参数">
        <h2>{compare?'调节 B 组参数':'实验参数'}</h2>
        <div className="controls">{controls.filter(c=>visible(c.key,params,id)).map(c=>
          <Control key={c.key} control={c} value={params[c.key]} onChange={v=>setParam(c.key,v)}/>
        )}</div>
        {!compare&&<Result metrics={metrics}/>}
        <button className="reset-button" onClick={()=>load(defaults)}>重置全部参数</button>
      </aside>
    </div>
    {advancedHints[id]&&<p className="lab-hint">{advancedHints[id]}</p>}
    <section className="comparison-guide">
      <span className="eyebrow">预设对照 · {challenge.title}</span>
      {!matchesPreset&&<p><RichText>{challenge.goal}</RichText></p>}
      <p><RichText>{challenge.inspect}</RichText></p>
      <div className="case-actions">
        <button className="case-next" onClick={()=>load(challenge.variant,challenge.baseline)}>载入 A/B 预设 ↑</button>
        <button className="text-link" onClick={onTheory}>回到本讲推演 →</button>
      </div>
      <details><summary>核对预设结果与原因</summary><p><RichText>{challenge.explain}</RichText></p></details>
    </section>
    {[13,18,19].includes(id)&&<OpticsLab id={id}/>}
    {[21,22].includes(id)&&<ClothLab/>}
    <SupplementalLab id={id}/>
    <GuidedExperiments unit={unit} onApply={preset=>load(preset)}/>
    <section className="insight-band">
      <div className="insight-top"><div><h2>{lesson.formulas[0].name}</h2><p>{lesson.formulas[0].why}</p></div>
        <div className="insight-equation"><Formula tex={lesson.formulas[0].tex}/></div>
      </div>
      <div className="observation"><strong>思考与观察</strong><p>{lesson.observe}</p></div>
      <button className="text-link" onClick={onTheory}>看完整推导与变量解释 →</button>
    </section>
  </>;
}
