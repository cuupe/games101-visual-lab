import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import {course,courseStats,searchableCourseText} from '../src/course/index.js';
import {readFileSync} from 'node:fs';
import {initialParams,lessons,lectureUrl} from '../src/lessons.js';
const chinese=text=>(text.match(/[\u4e00-\u9fff]/g)||[]).length;
function checkText(record, keys, context) {
 for(const key of keys){
  assert.equal(typeof record[key],'string',`${context} / ${key}`);
  assert.ok(record[key].trim(),`${context} / ${key}`);
 }
}
test('all 22 official lecture units have complete teaching at every knowledge point',()=>{
 assert.equal(Object.keys(course).length,22);
 assert.equal(courseStats.sections,144);
 assert.equal(courseStats.examples,188);
 assert.equal(courseStats.questions,263);
 assert.equal(courseStats.derivationSteps,88);
 for(const [id,unit] of Object.entries(course)){
  assert.ok(unit.prerequisites.length&&unit.goals.length);
  assert.ok(unit.quiz.length>=11);
  assert.equal(unit.derivation.steps.length,4);
  for(const section of unit.sections){
   const message=`第 ${id} 讲：${section.title}`;
   assert.ok(section.paragraphs.length>=2,message);
   assert.ok(section.detail.reasoning.length>=2,message);
   assert.ok(section.detail.example.length>=4,message);
   for(const key of ['pitfall','question','answer'])assert.ok(section.detail[key].length>15,message);
   assert.ok(chinese(JSON.stringify(section))>=400,message);
  }
 }
});
test('every lecture has a distinct worked study, four explained steps, self-check and comparison',()=>{
 const titles=new Set();
 for(const {id} of lessons){
  const {study}=course[id];
  const context=`第 ${id} 讲`;
  assert.ok(study,context);
  checkText(study,['title','question','test','answer'],context);
  assert.notEqual(study.test,study.answer,context);
  assert.ok(!titles.has(study.title),study.title);
  titles.add(study.title);
  assert.equal(study.steps.length,4,context);
  assert.equal(new Set(study.steps.map(step=>step.title)).size,study.steps.length,context);
  for(const step of study.steps){
   checkText(step,['title','text','tex'],context);
   assert.ok(chinese(step.text)>=50,`${context} / ${step.title}`);
  }
  checkText(study.challenge,['title','goal','inspect','explain'],context);
  assert.ok(chinese(JSON.stringify(study))>=600,context);
 }
});
test('block equations and every delimited inline equation parse strictly',()=>{
 let count=0;
 function visit(value,key=''){
  if(typeof value==='string'){
   const block=key==='tex'&&value;
   const equations=block?[value]:[...value.matchAll(/\$([^$\n]+)\$/g)].map(x=>x[1]);
   if(!block)assert.equal(equations.length*2,value.match(/\$/g)?.length??0,`Unpaired formula delimiter in ${value}`);
   for(const tex of equations){assert.doesNotThrow(()=>katex.renderToString(tex,{throwOnError:true,strict:'error',trust:false}),tex);count++;}
   assert.ok(!value.includes('$$'),'Block equations must be separate from paragraph text');
  }else if(Array.isArray(value))value.forEach(x=>visit(x,key));
  else if(value&&typeof value==='object')Object.entries(value).forEach(([k,v])=>visit(v,k));
 }
 visit(course);assert.ok(count>600);
});
test('questions and official PDF page references remain valid',()=>{
 const sources=JSON.parse(readFileSync(new URL('../src/course/sources.json',import.meta.url)));
 assert.equal(sources.length,lessons.length);
 for(const [id,unit] of Object.entries(course)){
  const source=sources[Number(id)-1];
  assert.equal(source.id,Number(id));
  assert.equal(lectureUrl(id),source.url);
  for(const {pages,title} of [...unit.sections,unit.study]){
   const context=`第 ${id} 讲 / ${title}`;
   assert.ok(Array.isArray(pages)&&pages.length===2&&pages.every(Number.isInteger),context);
   assert.ok(pages[0]>=1&&pages[1]>=pages[0]&&pages[1]<=source.pages,context);
  }
  for(const q of unit.quiz){
   assert.ok(Number.isInteger(q.section)&&q.section>=0&&q.section<unit.sections.length);
   if(q.type==='choice')assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length);
   else if(q.type==='number')assert.ok(Number.isFinite(q.answer)&&Number.isFinite(q.tolerance)&&q.tolerance>=0);
   else assert.ok(q.type==='reflection'&&q.rubric.length>=2);
  }
 }
});
test('search includes study explanations, self-checks, comparisons, task titles and misconceptions',()=>{
 assert.ok(searchableCourseText(course[2]).includes('对偶基'));
 for(const unit of Object.values(course)){
  const index=searchableCourseText(unit);
  const {study,experiments}=unit;
  const {title,goal,inspect,explain}=study.challenge;
  for(const text of [
   study.title,study.question,...study.steps.flatMap(step=>[step.title,step.text]),study.test,study.answer,
   title,goal,inspect,explain,...experiments.map(task=>task.title),unit.sections.at(-1).detail.pitfall,
  ])assert.ok(index.includes(text),`${unit.title} / ${text}`);
 }
});
function checkPreset(lesson, params, name){
 assert.ok(params&&Object.getPrototypeOf(params)===Object.prototype,name);
 assert.ok(Object.keys(params).length,name);
 for(const [key,value] of Object.entries(params)){
  const control=lesson.controls.find(c=>c.key===key);
  const context=`第 ${lesson.id} 讲 / ${name} / ${key}=${value}`;
  assert.ok(control,context);
  if(control.type==='range'){
   assert.ok(Number.isFinite(value)&&value>=control.min&&value<=control.max,context);
   assert.ok(control.step>0,context);
   const steps=(value-control.min)/control.step;
   // Tolerate floating-point rounding in decimal sliders, not off-grid presets.
   assert.ok(Math.abs(steps-Math.round(steps))<1e-8,context);
  }else if(control.type==='select'){
   assert.ok(control.options.some(([option])=>option===value),context);
  }else if(control.type==='check'){
   assert.equal(typeof value,'boolean',context);
  }else assert.fail(context);
 }
}
test('guided tasks include predictions, actions, observations and valid control values',()=>{
 assert.equal(courseStats.experiments,43);
 for(const lesson of lessons){
  const {experiments}=course[lesson.id];
  assert.ok(experiments.length>0,lesson.title);
  checkPreset(lesson,initialParams(lesson),'默认值');
  for(const task of experiments){
   checkText(task,['title','predict','expected','why'],lesson.title);
   assert.ok(Array.isArray(task.steps)&&task.steps.length>=2,task.title);
   for(const step of task.steps)assert.ok(typeof step==='string'&&step.trim(),task.title);
   checkPreset(lesson,task.params,task.title);
  }
 }
});
test('A/B presets change one control after defaults, or redistribute a fixed sample budget',()=>{
 for(const lesson of lessons){
  const {baseline,variant,title}=course[lesson.id].study.challenge;
  checkPreset(lesson,baseline,`${title} A`);
  checkPreset(lesson,variant,`${title} B`);
  const defaults=initialParams(lesson);
  const a={...defaults,...baseline},b={...defaults,...variant};
  const changes=Object.keys(defaults).filter(key=>a[key]!==b[key]);
  if(lesson.id===6){
   assert.deepEqual(changes.sort(),['resolution','samples'],title);
   assert.equal(a.resolution**2*Number(a.samples),b.resolution**2*Number(b.samples),title);
  }else assert.equal(changes.length,1,title);
 }
});
