import test from 'node:test';
import assert from 'node:assert/strict';
import {blurFraction, glassProbe, probePath} from '../src/opticsMath.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);

test('optics probe follows the same central sphere and mirror-floor path as the scene',()=>{
  const [center]=probePath([0.5,0.5]);
  close(center.t,5);
  close(center.depth,5);
  close(center.cosine,1);
  const path=probePath([0.44,0.665],4);
  assert.deepEqual(path.map(h=>h.name),['中央球','地面','朱红球']);
  assert.deepEqual(probePath([0.44,0.665],1),path.slice(0,2));
  assert.equal(probePath([0.5,0])[0].name,'天空');
});

test('refraction obeys Snell at entry and applies absorption over the full chord',()=>{
  const center=glassProbe(1,1.5,0.25);
  close(center.length,2);
  close(center.rgb[0],Math.exp(-0.5));
  const clear=glassProbe(0.5,1,0);
  close(clear.length,1);
  assert.deepEqual(clear.rgb,[1,1,1]);
  const rim=glassProbe(0.5,1.5,0.25);
  close(Math.sin(rim.incident),1.5*Math.sin(rim.transmitted));
  assert.ok(rim.length>clear.length && rim.length<center.length);
  assert.ok(rim.rgb[0]>center.rgb[0]);
  assert.ok(rim.rgb[0]<rim.rgb[1] && rim.rgb[1]<rim.rgb[2]);
});

test('pinhole and in-focus points have zero geometric blur, radius doubles the diameter',()=>{
  const [near]=probePath([0.25,0.72]), [far]=probePath([0.28,0.35]);
  assert.equal(near.name,'朱红球');
  assert.equal(far.name,'琥珀球');
  assert.ok(near.depth<5 && far.depth>5);
  close(blurFraction(near.depth,5,0),0);
  close(blurFraction(near.depth,near.depth,0.2),0);
  close(blurFraction(far.depth,5,0.2),2*blurFraction(far.depth,5,0.1));
  close(blurFraction(4,5,0.2),blurFraction(1/0.15,5,0.2));
});
