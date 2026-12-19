export const cols = 25, rows = 17, count = rows * cols;
export const spacing = 0.08, mass = 0.003, h = 1 / 600;
export const defaults = { stiffness: 125, damping: 1.8, wind: 7, gravity: 9.8, pins: 'three' };

// Each spring appears once. Structural, diagonal shear and two-hop springs
// are distance springs. The last family only approximates bending resistance.
const edges = [];
for (let y = 0; y < rows; y++) {
  for (let x = 0; x < cols; x++) {
    const a = y * cols + x;
    for (const [dx, dy, weight] of [[1,0,1],[0,1,1],[1,1,.5],[-1,1,.5],[2,0,.15],[0,2,.15]]) {
      if (x+dx < 0 || x+dx >= cols || y+dy >= rows) continue;
      edges.push(3*a, 3*(a+dx+cols*dy), spacing*Math.hypot(dx,dy), weight);
    }
  }
}
const springs = new Float64Array(edges);
export const springCount = springs.length / 4;

export function createCloth(pins = defaults.pins) {
  const p = new Float64Array(count*3);
  const fixed = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const x = i % cols, y = Math.floor(i / cols);
    p[3*i] = (x - (cols-1)/2)*spacing;
    p[3*i+1] = ((rows-1)/2-y)*spacing;
    if (!y && (pins === 'edge' || x === 0 || x === cols-1 || (pins === 'three' && x === (cols-1)/2))) fixed[i] = 1;
  }
  return { p, fixed, v: new Float64Array(p.length), a: new Float64Array(p.length), tick: 0 };
}

// Semi-implicit Euler. Accumulate paired forces at the old positions before
// moving any particle. Fixed nodes absorb reaction impulses at zero velocity.
export function stepCloth(state, {stiffness, damping, gravity, wind}, steps = 1) {
  const {p,v,a,fixed} = state;
  const kPerMass = stiffness/mass;
  for (let sub = 0; sub < steps; sub++) {
    const t = state.tick*h;
    for (let i = 0; i < p.length; i+=3) {
      const gust = wind*(.65 + .45*Math.sin(5*t - 3*p[i]) + .22*Math.cos(8*t + 5*p[i+1]));
      a[i] = .22*gust - damping*v[i];
      a[i+1] = -gravity - damping*v[i+1];
      a[i+2] = gust - damping*v[i+2];
    }
    for (let s = 0; s < springs.length; s+=4) {
      const i = springs[s], j = springs[s+1];
      const dx = p[j]-p[i], dy = p[j+1]-p[i+1], dz = p[j+2]-p[i+2];
      const length = Math.sqrt(dx*dx + dy*dy + dz*dz);
      if (length < spacing*1e-9) continue; // Direction undefined for coincident particles.
      const factor = kPerMass*springs[s+3]*(1-springs[s+2]/length);
      a[i] += factor*dx; a[j] -= factor*dx;
      a[i+1] += factor*dy; a[j+1] -= factor*dy;
      a[i+2] += factor*dz; a[j+2] -= factor*dz;
    }
    for (let i = 0; i < count; i++) {
      if (fixed[i]) continue;
      for (let j = 3*i; j < 3*i+3; j++) {
        v[j] += h*a[j];
        p[j] += h*v[j];
      }
    }
    state.tick++;
  }
}

export function pluckCloth({v,fixed}, node = Math.floor(count/2)) {
  for (let i = 0; i < count; i++) {
    if (fixed[i]) continue;
    const dx = (i%cols) - (node%cols), dy = Math.floor(i/cols) - Math.floor(node/cols);
    const j = 3*i+2;
    // A bounded velocity kick, even if the user taps repeatedly while paused.
    v[j] += Math.min(2.5, Math.max(0, 5-v[j]))*Math.exp(-(dx*dx+dy*dy)/8);
  }
}

export function clothMetrics({p,v,tick}, {stiffness,gravity}, strain = new Float32Array(count)) {
  let kinetic = 0, elastic = 0, potential = 0, peak = 0;
  strain.fill(0);
  for (let i = 0; i < p.length; i++) {
    kinetic += .5*mass*v[i]*v[i];
    if (i%3 === 1) potential += mass*gravity*p[i];
  }
  for (let s = 0; s < springs.length; s+=4) {
    const i = springs[s], j = springs[s+1], rest = springs[s+2];
    const dx = p[j]-p[i], dy = p[j+1]-p[i+1], dz = p[j+2]-p[i+2];
    const extension = Math.sqrt(dx*dx + dy*dy + dz*dz) - rest;
    const stretch = extension/rest;
    elastic += .5*stiffness*springs[s+3]*extension*extension;
    strain[i/3] = Math.max(strain[i/3], stretch);
    strain[j/3] = Math.max(strain[j/3], stretch);
    peak = Math.max(peak,stretch);
  }
  return { time: tick*h, kinetic, elastic, potential, peak, energy: kinetic+elastic+potential };
}
