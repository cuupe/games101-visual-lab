import {add, sub, dot, mul, norm, raySphere} from './math.js';

// Camera and objects are shared by the GLSL scene and the point probe.
// Distances use the radius of the center sphere as one unit.
export const forward = [0, -0.2, -Math.sqrt(0.96)];
export const up = [0, -forward[2], forward[1]];
export const eye = sub([0, 1, 0], mul(forward, 6));
export const halfWidth = 0.58; // tangent of the horizontal half field of view
export const aspect = 2;
export const epsilon = 0.0005;
export const spheres = [
  {name: '中央球', center: [0, 1, 0], radius: 1, color: [0.47, 0.38, 0.94]},
  {name: '朱红球', center: [-1.34, 0.53, 1.40], radius: 0.53, color: [0.95, 0.105, 0.045]},
  {name: '青绿球', center: [1.7, 0.74, -0.52], radius: 0.74, color: [0.024, 0.68, 0.52]},
  {name: '琥珀球', center: [-2.55, 1.06, -4.5], radius: 1.06, color: [1, 0.47, 0.046]},
  {name: '蓝球', center: [0.82, 1.2, -5.9], radius: 1.2, color: [0.12, 0.36, 1]},
  {name: '粉球', center: [3.8, 0.68, -3.3], radius: 0.68, color: [0.98, 0.21, 0.44]},
];
export const extinction = [1, 0.35, 0.12];

function closestHit(origin, direction) {
  let hit = null;
  if (direction[1] < -1e-5 && origin[1] > 0) {
    hit = {t: -origin[1] / direction[1], normal: [0, 1, 0], name: '地面', reflective: true};
  }
  spheres.forEach(({name, center, radius}, index) => {
    const t = raySphere(origin, direction, center, radius).hits.find(v => v > epsilon);
    if (t === undefined || (hit && t >= hit.t)) return;
    const normal = norm(sub(add(origin, mul(direction, t)), center));
    hit = {t, normal, name, reflective: index === 0, center: index === 0};
  });
  return hit;
}

// A probe is a pinhole ray through fractional canvas coordinates, y down.
export function probePath([x, y], limit = 0) {
  let origin = eye;
  let direction = norm(add(add(forward, [(2*x-1)*halfWidth, 0, 0]),
    mul(up, (1-2*y)*halfWidth/aspect)));
  const path = [];
  for (let i = 0; i <= limit; i++) {
    const hit = closestHit(origin, direction);
    if (!hit) {
      path.push({name: '天空'});
      break;
    }
    const cosine = -dot(direction, hit.normal);
    const point = add(origin, mul(direction, hit.t));
    path.push({...hit, cosine, depth: dot(sub(point, eye), forward)});
    if (!hit.reflective) break;
    origin = add(point, mul(hit.normal, epsilon));
    direction = norm(add(direction, mul(hit.normal, 2*cosine)));
  }
  return path;
}

export function glassProbe(cosine, ior, absorption) {
  const incident = Math.acos(Math.min(1, Math.max(0, cosine)));
  const transmitted = Math.asin(Math.sin(incident)/ior);
  const length = 2*spheres[0].radius*Math.cos(transmitted);
  const rgb = extinction.map(k => Math.exp(-k*length*absorption));
  return {incident, transmitted, length, rgb};
}

// Project the diameter of the disk from the focus plane to image width.
export function blurFraction(depth, focus, radius) {
  return radius * Math.abs(1/depth - 1/focus) / halfWidth;
}
