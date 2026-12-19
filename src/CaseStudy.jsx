import React, {useState} from 'react';
import {Formula} from './Formula';
import {RichText} from './RichText';
import {lectureUrl} from './lessons';

import {earlyFigures} from './StudyEarly';
import {middleFigures} from './StudyMiddle';
import {lateFigures} from './StudyLate';
const figures={...earlyFigures,...middleFigures,...lateFigures};

function StudyFigure({id}){
  const {label,min,max,step,start,unit,draw}=figures[id];
  const [value,setValue]=useState(start);
  const {art,result}=draw(value);
  return <figure className="study-figure">
    <svg viewBox="0 0 360 190" role="img" aria-label={label+'。'+result}>{art}</svg>
    <div className="figure-controls">
      <label htmlFor="study-range">{label}</label>
      <output htmlFor="study-range">{value}{unit}</output>
      <button onClick={()=>setValue(start)} aria-label="恢复图示初值">复位</button>
    </div>
    <input type="range" id="study-range" {...{min,max,step,value}} onChange={event=>setValue(Number(event.target.value))}/>
    <figcaption>{result}</figcaption>
  </figure>;
}

export function CaseStudy({id, study, onCompare}) {
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const {steps, pages} = study;
  return <section className="case-study" id="case-study" aria-labelledby="case-title">
    <div className="reading-section-top">
      <span className="eyebrow">专题推演 · 课件延伸</span>
      <a href={lectureUrl(id)+'#page='+pages[0]} target="_blank" rel="noreferrer">原课件 p.{pages.join('–')} ↗</a>
    </div>
    <div className="case-intro"><div>
    <h2 id="case-title">{study.title}</h2>
    <p className="case-question"><RichText>{study.question}</RichText></p>
    <button className="case-compare" onClick={onCompare}>进入 A/B 对照实验 ↗</button>
    </div><StudyFigure id={id}/></div>
    <div className="case-steps" role="group" aria-label="推演步骤">
      {steps.map((step,i)=><button key={i} aria-pressed={!all && at===i}
        onClick={()=>{setAt(i);setAll(false);}}>{i+1} <span>{step.title}</span></button>)}
      <button className="show-all" aria-pressed={all} onClick={()=>setAll(!all)}>{all?'分步阅读':'展开全部'}</button>
    </div>
    {steps.map((step,i)=>(all||at===i) && <section key={i} className="case-step">
      <h3><span>{i+1} / {steps.length}</span>{step.title}</h3>
      <p><RichText>{step.text}</RichText></p>
      {step.tex&&<Formula tex={step.tex}/>}
    </section>)}
    {(all||at===steps.length-1)&&<div className="knowledge-check">
      <h4>换个条件，结论还成立吗？</h4>
      <p><RichText>{study.test}</RichText></p>
      <details><summary>核对推理</summary><p><RichText>{study.answer}</RichText></p></details>
    </div>}
    <div className="case-actions">
      {!all&&<button className="text-link" disabled={at===0} onClick={()=>setAt(at-1)}>← 上一步</button>}
      {!all&&at<steps.length-1&&<button className="case-next" onClick={()=>setAt(at+1)}>下一步 →</button>}
      {(all||at===steps.length-1)&&<button className="case-compare" onClick={onCompare}>进入 A/B 对照实验 ↗</button>}
    </div>
  </section>;
}
