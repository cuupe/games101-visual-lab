import test from 'node:test';
import assert from 'node:assert/strict';
import {course} from '../src/course/index.js';
import {initialParams,lessons} from '../src/lessons.js';
import {sphere} from '../src/geometry.js';
import {dot,rad} from '../src/math.js';
import {dielectric,lightFieldProjection} from '../src/opticalMath.js';
import {rasterize} from '../src/raster.js';
import {newSimulation,updateSimulation} from '../src/scenes.js';

function pair(id) {
  const {baseline,variant}=course[id].study.challenge;
  return [baseline,variant].map(p=>({...initialParams(lessons[id-1]),...p}));
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, a+' vs '+b);

test('every flat sphere has outward-facing normals, including the two pole fans',()=>{
  for(const n of [6,8,12,24,48]){
    const data=sphere(n,true);
    assert.equal(data.length,36*2*n*(n/2-1));
    for(let i=0;i<data.length;i+=12){
      assert.ok(dot(data.subarray(i,i+3),data.subarray(i+3,i+6))>0);
    }
  }
});

test('a full pixel translation preserves coverage, half a pixel does not',()=>{
  const [a,b]=pair(5);
  const A=rasterize(5,a),B=rasterize(5,b),C=rasterize(5,{...a,offset:.1});
  assert.deepEqual([A.count,B.count,C.count],[99,99,100]);
  for(let y=0;y<A.n;y++)for(let x=0;x<A.n-1;x++){
    const i=y*A.n+x;
    assert.deepEqual(A.cells[i],B.cells[i+1]);
  }
});

test('four subpixels resolve to the exact mean of four high-resolution samples',()=>{
  const [a,b]=pair(6);
  const A=rasterize(6,a,[.325,.525]),B=rasterize(6,b);
  assert.deepEqual([A.count,B.count],[138,490]);
  assert.deepEqual([A.pick.x,A.pick.y],[6,10]);
  assert.ok(A.pick.front>0&&A.pick.front<4);
  for(let y=0;y<A.n;y++)for(let x=0;x<A.n;x++){
    const i=2*y*B.n+2*x;
    for(let k=0;k<3;k++){
      const avg=[i,i+1,i+B.n,i+B.n+1].reduce((sum,j)=>sum+B.cells[j][k]/4,0);
      close(avg,A.cells[y*A.n+x][k]);
    }
  }
  const hidden=rasterize(6,{...a,depth:false},[.5,.5]).pick;
  assert.equal(hidden.back,4);
  assert.equal(hidden.front,0);
});

test('dielectric power balance distinguishes attenuation from total internal reflection',()=>{
  const air=dielectric(0,1,1.5,0,2);
  close(air.F,.04);
  close(air.F+air.transmitted,1);
  const [a,b]=pair(18).map(p=>dielectric(rad(p.angle),p.n1,p.n2,p.absorption,p.pathLength));
  close(a.T*a.T,b.T);
  close(a.theta,b.theta);
  assert.deepEqual(dielectric(rad(50),1.5,1,.3,2),{theta:null,F:1,T:null,transmitted:0});
});

test('fixed scene points at different distances show parallax as the aperture moves',()=>{
  const shift=x=>lightFieldProjection(1,[x,.5])-lightFieldProjection(-1,[x,.5]);
  close(shift(0),0);
  assert.ok(shift(2.4)>shift(.9));
});

test('manual stepping bypasses the wall-clock cap and agrees at equal physical time',()=>{
  const [a,b]=pair(22),A=newSimulation(),B=newSimulation();
  updateSimulation(A,a,a.dt,true);
  updateSimulation(B,b,b.dt,true);
  updateSimulation(B,b,b.dt,true);
  close(A.time,.1);
  close(A.time,B.time);
  close(A.explicit[0],1);
  close(B.explicit[0],.96);
  const ratio=([x,v])=>x*x+v*v/16;
  close(ratio(A.explicit),1.16);
  close(ratio(B.explicit),1.0816);
  const C=newSimulation();
  updateSimulation(C,a,.05);
  updateSimulation(C,a,.05);
  assert.deepEqual(C,A);
});
