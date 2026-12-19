import React, {useEffect, useRef, useState} from 'react';
import {Renderer} from './renderer';
import {renderScene,initialPoints,threeD,newSimulation,updateSimulation} from './scenes';
import {clamp} from './math';

// One view per experiment. In comparison mode both renderers observe the same
// camera, Bézier control polygon and probe location, but integrate independently.
export function createView(){
  return {
    yaw:.65, pitch:.22, zoom:1, points:initialPoints.map(p=>[...p]), selected:0,
    probe:[.47,.68], observers:new Set(),
    redraw(){for(const draw of this.observers)draw();}
  };
}

function orbit(id,p){
  return threeD.has(id)&&![4,9].includes(id)&&!(id===10&&p.representation==='implicit')&&!(id===12&&p.depthView);
}

export function LabCanvas({lesson,params,view,playing,steps,onMetrics,onPause}){
  const canvas=useRef(null), latest=useRef(null), requestDraw=useRef(null);
  const [error,setError]=useState(''), [labels,setLabels]=useState([]), [retry,setRetry]=useState(0);
  const id=lesson.id, probe=id===5||id===6;
  latest.current={params,view,playing,steps,onMetrics,onPause};

  useEffect(()=>{
    let r, raf=0, alive=true, dirty=true, last=0, lastSent=0, drag=null;
    let previousView=null, traceKey='', lastSteps=latest.current.steps, sim=newSimulation();
    const element=canvas.current;
    setError('');
    try{r=new Renderer(element);}catch(e){setError(e.message);return;}

    function schedule(){
      if(alive&&!raf)raf=requestAnimationFrame(frame);
    }
    function draw(){dirty=true;schedule();}
    requestDraw.current=draw;
    const observer=new ResizeObserver(draw);
    observer.observe(element);
    function coords(e){
      const bounds=element.getBoundingClientRect();
      return [((e.clientX-bounds.left)/bounds.width*2-1)*r.extentX,
        (1-(e.clientY-bounds.top)/bounds.height*2)*r.extentY];
    }
    function pick(e){
      const {view}=latest.current;
      view.probe=coords(e).map(v=>clamp(v/3.6+.5,0,.999999));
      view.redraw();
    }
    function pointerdown(e){
      const {view,params}=latest.current;
      if(!probe&&id!==11&&!orbit(id,params))return;
      element.focus({preventScroll:true});
      let point=-1;
      if(probe)pick(e);
      if(id===11){
        const pt=coords(e);
        point=view.points.findIndex(p=>Math.hypot(p[0]-pt[0],p[1]-pt[1])<.28);
        if(point<0)return;
        view.selected=point;
        view.redraw();
      }
      drag={x:e.clientX,y:e.clientY,point};
      element.setPointerCapture(e.pointerId);
    }
    function pointermove(e){
      if(!drag)return;
      const {view,params}=latest.current;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      drag.x=e.clientX;drag.y=e.clientY;
      if(probe){pick(e);return;}
      if(id===11){
        const pt=coords(e);
        view.points[drag.point]=[clamp(pt[0],-2.8,2.8),clamp(pt[1],-1.7,1.7)];
      }else if(orbit(id,params)){
        view.yaw-=dx*.008;
        view.pitch=clamp(view.pitch+dy*.008,-1.15,1.15);
      }
      view.redraw();
    }
    function wheel(e){
      const {view,params}=latest.current;
      if(!orbit(id,params))return;
      e.preventDefault();
      view.zoom=clamp(view.zoom*Math.exp(e.deltaY*.001),.6,2);
      view.redraw();
    }
    function keydown(e){
      const {view,params}=latest.current;
      if(id===11&&/^[1-4]$/.test(e.key)){view.selected=Number(e.key)-1;view.redraw();return;}
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
      if(!d)return;
      if(id===11){
        const p=view.points[view.selected];
        view.points[view.selected]=[clamp(p[0]+d[0]*.06,-2.8,2.8),clamp(p[1]+d[1]*.06,-1.7,1.7)];
      }else if(probe){
        view.probe=view.probe.map((v,i)=>clamp(v+d[i]/params.resolution,0,.999999));
      }else if(orbit(id,params)){
        view.yaw+=d[0]*.06;
        view.pitch=clamp(view.pitch+d[1]*.06,-1.15,1.15);
      }else return;
      e.preventDefault();view.redraw();
    }
    function lost(e){
      e.preventDefault();alive=false;
      setError('WebGL 上下文已丢失。可以保留本讲参数，重新创建画面。');
    }
    const events={pointerdown,pointermove,lostpointercapture:()=>{drag=null;},wheel,keydown,webglcontextlost:lost};
    for(const [type,fn] of Object.entries(events))element.addEventListener(type,fn,{passive:false});
    function frame(now){
      raf=0;
      if(!alive)return;
      const {params:p,view,playing,steps,onMetrics,onPause}=latest.current;
      const elapsed=last?Math.min((now-last)/1000,.05):0;
      last=now;
      if(view!==previousView){
        previousView=view;
        sim=newSimulation();
        r.reset();
        last=0;
      }
      r.yaw=view.yaw;r.pitch=view.pitch;r.zoom=view.zoom;
      if(id===22){
        const manual=steps-lastSteps;
        lastSteps=steps;
        for(let i=0;i<manual&&!sim.stopped;i++)updateSimulation(sim,p,p.dt,true);
        if(playing&&!sim.stopped)updateSimulation(sim,p,elapsed);
        if(sim.stopped&&playing)onPause();
      }
      if(id===16){
        const key=JSON.stringify({...p,spp:undefined,yaw:r.yaw,pitch:r.pitch,zoom:r.zoom});
        if(traceKey!==key||r.sample>Number(p.spp))r.sample=0;
        traceKey=key;
      }
      try{
        renderScene(r,id,p,{points:view.points,probe:view.probe,sim});
        if(id===11)r.label([view.points[view.selected][0],view.points[view.selected][1]-.22],'选中 P'+view.selected,'mint');
        const tracing=id===16&&playing&&r.sample<Number(p.spp);
        const running=id===22&&playing&&!sim.stopped;
        if(dirty||now-lastSent>120||!(tracing||running)){
          setLabels([...r.labels]);
          onMetrics({...r.stats,sample:r.sample,stopped:sim.stopped});
          lastSent=now;
        }
        dirty=false;
        if(tracing||running)schedule();
        else last=0;
      }catch(e){setError(e.message);alive=false;onPause();}
    }
    draw();
    return ()=>{
      alive=false;cancelAnimationFrame(raf);observer.disconnect();
      for(const [type,fn] of Object.entries(events))element.removeEventListener(type,fn);
      r.dispose();requestDraw.current=null;
    };
  },[id,retry,probe]);
  useEffect(()=>{
    const draw=requestDraw.current;
    if(!draw)return;
    view.observers.add(draw);
    return ()=>view.observers.delete(draw);
  },[view,retry]);
  useEffect(()=>requestDraw.current?.(),[params,playing,steps,view]);
  const hint=id===11?'拖拽控制点 · 1–4 选择 · 方向键移动':probe?'点击网格或用方向键逐格检查':orbit(id,params)?'拖拽或方向键旋转 · 滚轮缩放':'调节参数，观察结果';
  return <div className="canvas-stage">
    <canvas ref={canvas} key={retry} tabIndex={0} aria-label={lesson.lab+'，'+hint} data-testid="webgl-canvas"
      style={{touchAction:probe||id===11||orbit(id,params)?'none':'pan-y'}}/>
    <div className="canvas-labels" aria-hidden="true">{labels.map((l,i)=>
      <span key={i} className={'label-'+l.color} style={{left:l.x+'%',top:l.y+'%'}}>{l.text}</span>)}
    </div>
    {error?<div className="canvas-error" role="alert">
      <strong>画面暂时无法显示</strong><p>{error}</p>
      <button onClick={()=>setRetry(x=>x+1)}>重新创建画面</button>
    </div>:<div className="canvas-bottom"><span className="webgl-indicator">WebGL</span><span>{hint}</span></div>}
  </div>;
}
