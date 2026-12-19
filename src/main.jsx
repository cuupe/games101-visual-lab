import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {lessons,groups,courseUrl,lectureUrl} from './lessons';
import homework from '../public/homework/manifest.json';
import 'katex/dist/katex.min.css';
import './style.css';
import './learning.css';
import {course,searchableCourseText} from './course';
import {CourseReader} from './CourseReader';
import {QuizBank} from './QuizBank';
import './studies.css';
const Lab = lazy(()=>import('./Lab'));
const tabs=[['theory','课程讲解'],['lab','引导实验'],['quiz','理解自测']];
const searchIndex=lessons.map(l=>[l.title,l.lab,...l.formulas.map(f=>f.name),searchableCourseText(course[l.id])].join(' ').toLowerCase());
function readRoute(){
 const m=location.hash.match(/^#lesson\/(\d+)(?:\/(theory|quiz|lab|compare|code))?$/);
 const id=Number(m?.[1]);
 if(!course[id])return {id:1,tab:'theory'};
 // Old homework bookmarks lead back to the same lecture.
 return {id,tab:m[2]==='code'?'theory':m[2]==='compare'?'lab':m[2]||'lab',compare:m[2]==='compare'};
}
function loadProgress(){try{const p=JSON.parse(localStorage.getItem('games101-lab-progress')??'[]');return Array.isArray(p)?p.filter(x=>Number.isInteger(x)&&x>0&&x<=22):[];}catch{return [];}}
function Icon({name,size=18,...props}){const paths={menu:'M3 5h18M3 12h18M3 19h18',search:'m20 20-5-5M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14',reset:'M3 10a9 9 0 1 1 2 9M3 4v6h6',arrow:'M5 12h14m-6-6 6 6-6 6',check:'m5 12 4 4L19 6',close:'m6 6 12 12M6 18 18 6',book:'M4 3h12l4 4v14H4zM8 9h8M8 13h8M8 17h5',bulb:'M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 2H9z',play:'m8 5 11 7-11 7z',pause:'M8 5v14M16 5v14',chevron:'m7 9 5 5 5-5'};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name]??paths.book}/></svg>;}
function Logo(){return <div className="brand"><svg viewBox="0 0 56 62" width="40" height="45" aria-hidden="true"><path d="M28 2 53 16v29L28 60 3 45V16Zm0 0v29m-25-15 25 15 25-15M28 31v29" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg><div><strong>GAMES101<span> LAB</span></strong><small>图形学实验室</small></div></div>;}
function App(){
 const [route,setRoute]=useState(readRoute),lesson=lessons[route.id-1],unit=course[route.id];
 const [query,setQuery]=useState(''),[mobileOpen,setMobileOpen]=useState(false),[resources,setResources]=useState(false),[completed,setCompleted]=useState(loadProgress),[openGroups,setOpenGroups]=useState(()=>new Set([0,1,2,lesson.group]));
 const mainRef=useRef(null),dialogRef=useRef(null);
 const readingTarget=useRef(null);
 useEffect(()=>{const handle=()=>setRoute(readRoute());window.addEventListener('hashchange',handle);return()=>window.removeEventListener('hashchange',handle);},[]);
 useEffect(()=>{setOpenGroups(old=>new Set([...old,lesson.group]));setMobileOpen(false);mainRef.current?.scrollTo({top:0});requestAnimationFrame(()=>document.querySelector('.lesson-link.active')?.scrollIntoView({block:'nearest'}));document.title=`${String(lesson.id).padStart(2,'0')} ${unit.title} · GAMES101 实验室`;},[lesson.id]);
 useEffect(()=>{try{localStorage.setItem('games101-lab-progress',JSON.stringify(completed));}catch{}},[completed]);
 useEffect(()=>{if(resources)dialogRef.current?.showModal();else dialogRef.current?.close();},[resources]);
 useEffect(()=>{mainRef.current?.scrollTo({top:0});if(route.tab==='theory'&&readingTarget.current!==null){const index=readingTarget.current;readingTarget.current=null;requestAnimationFrame(()=>document.getElementById(`reading-${lesson.id}-${index}`)?.scrollIntoView({behavior:'smooth'}));}},[route.tab,lesson.id]);
 const navigate=(id,tab='theory')=>{location.hash=`lesson/${id}${tab==='lab'?'':'/'+tab}`;};
 const mark=()=>setCompleted(old=>old.includes(lesson.id)?old.filter(x=>x!==lesson.id):[...old,lesson.id]);
 const filtered=lessons.filter(l=>searchIndex[l.id-1].includes(query.trim().toLowerCase()));
 
 return <div className="app-shell"><a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();mainRef.current.focus();}}>跳转到课程内容</a>{mobileOpen&&<div className="sidebar-backdrop" onClick={()=>setMobileOpen(false)}/>}
 <aside className={`sidebar ${mobileOpen?'is-open':''}`} aria-label="课程导航"><a className="brand-link" href="#lesson/1/theory" onClick={()=>setMobileOpen(false)}><Logo/></a><div className="sidebar-heading"><span>课程目录</span><span>22 讲</span><button className="icon-button mobile-only" aria-label="关闭课程目录" onClick={()=>setMobileOpen(false)}><Icon name="close"/></button></div><div className="course-search"><Icon name="search" size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="查找概念或课程…" aria-label="搜索课程与概念"/>{query&&<button aria-label="清空搜索" onClick={()=>setQuery('')}><Icon name="close" size={14}/></button>}</div><nav className="course-list">{groups.map((group,index)=>{const items=filtered.filter(l=>l.group===index);if(!items.length)return null;const open=query||openGroups.has(index);return <section className="course-group" key={group}><button className="group-toggle" onClick={()=>setOpenGroups(old=>{const n=new Set(old);n.has(index)?n.delete(index):n.add(index);return n;})} aria-expanded={!!open}><span className="group-number">{String(index+1).padStart(2,'0')}</span><span>{group}</span><Icon name="chevron" size={14} className={open?'expanded':''}/></button>{open&&<div className="lesson-list">{items.map(l=><a key={l.id} onClick={()=>setMobileOpen(false)} href={`#lesson/${l.id}/theory`} aria-current={l.id===lesson.id?'page':undefined} className={`lesson-link ${l.id===lesson.id?'active':''}`}><span>{String(l.id).padStart(2,'0')}</span><span>{course[l.id].title}</span>{completed.includes(l.id)&&<Icon name="check" size={13}/>}</a>)}</div>}</section>;})}{!filtered.length&&<p className="empty-search">没有找到“{query}”。试试“矩阵”“光线”或“颜色”。</p>}</nav><div className="learning-progress"><div><span>我的学习进度</span><span>{completed.length} / 22</span></div><progress max={22} value={completed.length} aria-label="已理解课程数"/><small>进度保存在当前浏览器</small></div><button className="sidebar-resource" onClick={()=>setResources(true)}><Icon name="book" size={17}/>课程资料与参考<span>↗</span></button></aside>
 <div className="main-shell"><header className="topbar"><button className="icon-button mobile-only" aria-label="打开课程目录" onClick={()=>setMobileOpen(true)}><Icon name="menu"/></button><div className="breadcrumb"><span>{groups[lesson.group]}</span><span>/</span><strong>第 {String(lesson.id).padStart(2,'0')} 讲</strong></div><a href={courseUrl} target="_blank" rel="noreferrer" className="official-link">官方课程 <span>↗</span></a></header>
 <main id="main-content" tabIndex={-1} ref={mainRef} className="main-content"><div className="lesson-heading"><div><span className="eyebrow">GAMES101 · LECTURE {String(lesson.id).padStart(2,'0')}</span><h1>{unit.title}</h1><p>{lesson.intro}</p></div><span className="lesson-counter">{String(lesson.id).padStart(2,'0')}<small> / 22</small></span></div><div className="tabs" role="tablist" aria-label="课程学习方式">{tabs.map(([key,title])=><button key={key} role="tab" aria-selected={route.tab===key} aria-controls={`panel-${key}`} id={`tab-${key}`} className={route.tab===key?'selected':''} onClick={()=>navigate(lesson.id,key)}>{title}{key==='theory'&&<span>{unit.sections.length}</span>}{key==='quiz'&&<span>{unit.quiz.length}</span>}</button>)}</div>
 {route.tab==='lab'&&<div role="tabpanel" id="panel-lab" aria-labelledby="tab-lab">
   <Suspense fallback={<p>正在载入 WebGL 实验…</p>}>
     <Lab key={lesson.id} lesson={lesson} unit={unit} initialCompare={!!route.compare} onTheory={()=>navigate(lesson.id,'theory')}/>
   </Suspense>
 </div>}
 {route.tab==='theory'&&<div role="tabpanel" id="panel-theory" aria-labelledby="tab-theory"><CourseReader key={lesson.id} onCompare={()=>navigate(lesson.id,'compare')} lesson={lesson} unit={unit} onLab={()=>navigate(lesson.id,'lab')} onQuiz={()=>navigate(lesson.id,'quiz')}/></div>}
 {route.tab==='quiz'&&<div role="tabpanel" id="panel-quiz" aria-labelledby="tab-quiz"><QuizBank key={lesson.id} lesson={lesson} unit={unit} onLab={()=>navigate(lesson.id,'lab')} onTheory={index=>{readingTarget.current=index;navigate(lesson.id,'theory');}}/></div>}
 <footer className="lesson-footer"><button className="previous-button" disabled={lesson.id===1} onClick={()=>navigate(lesson.id-1)}><Icon name="arrow" className="arrow-left"/><span>上一讲<small>{course[lesson.id-1]?.title??'已到第一讲'}</small></span></button><button className={`complete-button ${completed.includes(lesson.id)?'done':''}`} onClick={mark}><Icon name="check" size={16}/>{completed.includes(lesson.id)?'已理解':'标记已理解'}</button><button className="next-button" disabled={lesson.id===22} onClick={()=>navigate(lesson.id+1)}><span>下一讲<small>{course[lesson.id+1]?.title??'全课程已结束'}</small></span><Icon name="arrow"/></button></footer><div className="source-footer">依据闫令琪老师 GAMES101 2020 年课程大纲 · 独立学习辅助项目，非官方课程网站 <button onClick={()=>setResources(true)}>资料来源</button></div></main></div>
 <dialog ref={dialogRef} className="resources-dialog" onCancel={()=>setResources(false)} onClick={e=>{if(e.target===e.currentTarget)setResources(false);}}><div className="dialog-header"><h2>课程资料与参考</h2><button className="icon-button" aria-label="关闭参考资料" onClick={()=>setResources(false)}><Icon name="close"/></button></div><p>内容按官方 22 讲组织，解释和实验代码独立编写。公开课件保留原作者链接。</p><Resource href={courseUrl} title="GAMES101 官方课程主页" detail="闫令琪 · 课程顺序、讲义、录像与作业入口"/><Resource href={lectureUrl(lesson.id)} title={`第 ${lesson.id} 讲 · 官方 PDF`} detail={lesson.title}/><Resource href="https://www.bilibili.com/video/BV1X7411F744/" title="GAMES101 课程录像" detail="与本实验的对应章节配合学习"/><Resource href="https://pbr-book.org/4ed/" title="Physically Based Rendering · 第四版" detail="辐射度量、BRDF、Monte Carlo 与光传输参考"/><Resource href="https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API" title="MDN WebGL 文档" detail="WebGL API、纹理过滤与着色器实现"/><details className="offline-tasks"><summary>官方离线作业（0–8）</summary>{homework.map(task=><a key={task.id} href={task.post} target="_blank" rel="noreferrer">作业 {task.id} · {task.id===3?"更正公告":"官方说明"} ↗</a>)}</details><p className="resource-note">所有可视化均由本地代码计算，不需要 API 密钥。学习进度仅保存在当前浏览器。</p></dialog></div>;
}
function Resource({href,title,detail}){return <a className="resource-link" href={href} target="_blank" rel="noreferrer"><div><strong>{title}</strong><span>{detail}</span></div><span>↗</span></a>;}
createRoot(document.getElementById('root')).render(<App/>);
