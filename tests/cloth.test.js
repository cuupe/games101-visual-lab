import test from 'node:test';
import assert from 'node:assert/strict';
import {cols,rows,count,springCount,h,spacing,defaults,createCloth,stepCloth,clothMetrics,pluckCloth} from '../src/cloth.js';

test('horizontal, vertical, diagonal and second-neighbor springs have a common rest state',()=>{
  const axial=(cols-1)*rows+(rows-1)*cols;
  const diagonal=2*(cols-1)*(rows-1);
  const bend=(cols-2)*rows+(rows-2)*cols;
  assert.equal(springCount,axial+diagonal+bend);
  const params={...defaults,gravity:0,wind:0};
  const state=createCloth(), start=state.p.slice();
  stepCloth(state,params,120);
  assert.ok(state.p.every((x,i)=>Math.abs(x-start[i])<spacing*1e-10));
  assert.ok(clothMetrics(state,params).elastic<1e-20);
});

test('forced cloth keeps all anchors still at both stiffness limits',()=>{
  for(const [pins,n] of [['corners',2],['three',3],['edge',cols]]){
    for(const stiffness of [75,180]){
      const state=createCloth(pins), start=state.p.slice();
      const params={...defaults,pins,wind:10,damping:0,gravity:10,stiffness};
      assert.equal(state.fixed.reduce((a,b)=>a+b),n);
      pluckCloth(state,0);
      stepCloth(state,params,600);
      assert.ok(state.p.every(Number.isFinite)&&state.v.every(Number.isFinite));
      for(let i=0;i<count;i++) if(state.fixed[i]){
        assert.deepEqual(state.p.slice(3*i,3*i+3),start.slice(3*i,3*i+3));
        assert.ok(state.v.slice(3*i,3*i+3).every(v=>v===0));
      }
      assert.ok(clothMetrics(state,params).peak<2);
    }
  }
});

test('both timed experiments match the displayed 3 s strain results',()=>{
  for(const [pins,expected] of [['corners','30.9'],['edge','3.2']]){
    const state=createCloth(pins),params={...defaults,pins,wind:0,damping:4};
    stepCloth(state,params,3/h);
    const strain=new Float32Array(count);
    const m=clothMetrics(state,params,strain);
    assert.equal(m.time,3);
    assert.equal((m.peak*100).toFixed(1),expected);
    assert.ok(Math.abs(Math.max(...strain)-m.peak)<1e-6);
    assert.ok(m.kinetic<.00001);
  }
});

test('an isolated pluck exchanges energy and loses it under damping',()=>{
  for(const damping of [0,2]){
    const state=createCloth(),params={...defaults,wind:0,gravity:0,damping};
    pluckCloth(state);
    const initial=clothMetrics(state,params).energy;
    assert.ok(initial>0);
    stepCloth(state,params,10);
    assert.equal(state.tick*h,1/60);
    assert.ok(clothMetrics(state,params).elastic>0);
    stepCloth(state,params,1790);
    const ratio=clothMetrics(state,params).energy/initial;
    if(damping) assert.ok(ratio<.01);
    else assert.ok(Math.abs(ratio-1)<.02);
  }
});
