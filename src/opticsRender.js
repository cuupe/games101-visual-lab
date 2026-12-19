import {eye, forward, up, spheres, halfWidth, epsilon, extinction, aspect} from './opticsMath.js';

// Only constants from the fixed teaching scene enter GLSL. Sliders set uniforms.
const scalar = n => n.toFixed(9);
const vector = v => `vec3(${v.map(scalar).join(',')})`;
const common = `
precision highp float;
uniform vec2 resolution;
uniform int view;
const float halfWidth = ${scalar(halfWidth)};
const float eps = ${scalar(epsilon)};
const vec3 camera = ${vector(eye)};
const vec3 front = ${vector(forward)};
const vec3 up = ${vector(up)};
const vec3 right = vec3(1.,0.,0.);
const vec3 center = ${vector(spheres[0].center)};
const float radius = ${scalar(spheres[0].radius)};
const float farLimit = 1.e5;

struct Hit {float t; vec3 n; vec3 color; int id;};

float sphere(vec3 o, vec3 d, vec3 c, float r) {
  vec3 v = c-o;
  float b = dot(d,v);
  float disc = b*b-dot(v,v)+r*r;
  if (disc<0.) return farLimit;
  float s = sqrt(disc);
  return b-s>eps ? b-s : b+s>eps ? b+s : farLimit;
}

void check(inout Hit h, vec3 o, vec3 d, vec3 c, float r, vec3 color, int id) {
  float t = sphere(o,d,c,r);
  if (t<h.t) h = Hit(t,normalize((o-c)+t*d),color,id);
}

Hit trace(vec3 o, vec3 d, bool includeCenter) {
  Hit h = Hit(farLimit,vec3(0.),vec3(0.),-1);
  if (d.y < -1.e-5 && o.y>0.) {
    float t = -o.y/d.y;
    vec2 grid = floor((o.xz+t*d.xz)*1.25);
    float pattern = mod(grid.x+grid.y,2.);
    // Fade distant checks near the horizon to avoid unresolved stripes.
    vec3 base = mix(vec3(.043,.080,.14),vec3(.44,.54,.68),mix(pattern,.5,smoothstep(10.,30.,t)));
    h = Hit(t,vec3(0.,1.,0.),base,0);
  }
  ${spheres.map(({center, radius, color}, i) =>
    `${i===0 ? 'if (includeCenter) ' : ''}check(h,o,d,${vector(center)},${scalar(radius)},${vector(color)},${i+1});`
  ).join('\n  ')}
  return h;
}

vec3 sky(vec3 d) {
  vec3 base = mix(vec3(.98,.76,.55),vec3(.12,.32,.68),smoothstep(-.09,.45,d.y));
  // Two broad studio lights visible in the specular reflections.
  float key = pow(max(0.,dot(d,normalize(vec3(-1.,1.5,1.)))),55.);
  float rim = pow(max(0.,dot(d,normalize(vec3(2.,1.,-.5)))),38.);
  return base+vec3(9.,7.,5.)*key+vec3(2.,4.,6.)*rim;
}

vec3 shade(vec3 o, vec3 d, Hit h, bool includeCenter) {
  if (h.id<0) return sky(d);
  vec3 p=o+h.t*d;
  vec3 l=normalize(vec3(-1.,1.5,1.));
  float nl=max(dot(h.n,l),0.);
  float visibility=nl>0. && trace(p+eps*h.n,l,includeCenter).id<0 ? 1. : 0.;
  float gloss=pow(max(dot(reflect(-l,h.n),-d),0.),64.);
  vec3 ambient=mix(vec3(.12,.115,.16),vec3(.30,.42,.65),h.n.y*.5+.5);
  vec3 key=vec3(1.65,1.51,1.38)*visibility;
  vec3 color=h.color*(ambient+nl*key)+gloss*key*(h.id==0?.10:1.25);
  return mix(color,sky(d),smoothstep(11.,43.,h.t));
}

vec3 display(vec3 c) {
  c=c/(vec3(1.)+c);
  return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}

vec3 ray() {
  vec2 uv=(2.*gl_FragCoord.xy-resolution.xy)/resolution.x;
  return front+halfWidth*(right*uv.x+up*uv.y);
}
`;

const mirrors = `
uniform int bounces;
uniform float reflectance;
void main() {
  vec3 o=camera, d=normalize(ray()), result=vec3(0.);
  float weight=1.;
  for(int i=0;i<5;i++) {
    Hit h=trace(o,d,true);
    if (i==0 && view!=0) {
      vec3 depth=vec3(1.-smoothstep(3.,13.,h.t));
      gl_FragColor=vec4(h.id<0 ? vec3(0.) : view==1 ? depth : .5+.5*h.n,1.);
      return;
    }
    bool mirror=h.id==0 || h.id==1;
    vec3 local=shade(o,d,h,true);
    result+=weight*(mirror ? 1.-reflectance : 1.)*local;
    if (!mirror || i>=bounces || reflectance==0.) break;
    weight*=reflectance;
    o+=h.t*d+eps*h.n;
    d=normalize(reflect(d,h.n));
  }
  gl_FragColor=vec4(display(result),1.);
}
`;

const glass = `
uniform float ior, absorption;
void main() {
  vec3 d=normalize(ray());
  if (ior==1. && absorption==0. && view==0) {
    gl_FragColor=vec4(display(shade(camera,d,trace(camera,d,false),false)),1.);
    return;
  }
  Hit h=trace(camera,d,true);
  if (h.id!=1) {
    vec3 opaque=display(shade(camera,d,h,false));
    gl_FragColor=vec4(view==0 ? opaque : opaque*.20,1.);
    return;
  }
  vec3 p=camera+h.t*d;
  vec3 k=normalize(refract(d,h.n,1./ior));
  // Chord length from the second root, with the first root at the entry point.
  float lengthInside=-2.*radius*dot(k,h.n);
  vec3 attenuation=exp(-absorption*lengthInside*${vector(extinction)});
  if (view!=0) {
    gl_FragColor=vec4(view==1 ? vec3(lengthInside/(2.*radius)) : attenuation,1.);
    return;
  }
  vec3 q=p+k*lengthInside;
  vec3 exitNormal=normalize(q-center);
  vec3 outDir=refract(k,-exitNormal,ior);
  vec3 reflected=reflect(d,h.n);
  vec3 a=shade(p,reflected,trace(p,reflected,false),false);
  if (dot(outDir,outDir)<.5) {gl_FragColor=vec4(display(a),1.); return;}
  outDir=normalize(outDir);
  vec3 b=shade(q,outDir,trace(q,outDir,false),false);
  float ci=max(-dot(d,h.n),0.), ct=max(-dot(k,h.n),0.);
  float rs=(ci-ior*ct)/max(ci+ior*ct,1.e-6);
  float rp=(ior*ci-ct)/max(ior*ci+ct,1.e-6);
  float f=ior==1. ? 0. : .5*(rs*rs+rp*rp);
  gl_FragColor=vec4(display(f*a+(1.-f)*(1.-f)*attenuation*b),1.);
}
`;

const lens = `
uniform int samples;
uniform float focus, aperture;
void main() {
  vec3 slope=ray();
  if (view!=0 || aperture==0.) {
    vec3 d=normalize(slope);
    Hit h=trace(camera,d,true);
    vec3 color=display(shade(camera,d,h,true));
    if (view==2) {
      float z=h.id<0 ? farLimit : dot(front,d)*h.t;
      float blur=aperture*abs(1./z-1./focus)/halfWidth;
      color=mix(vec3(.08,.12,.21),vec3(1.,.64,.28),clamp(blur/.05,0.,1.));
    }
    gl_FragColor=vec4(color,1.);
    return;
  }
  vec3 target=camera+slope*focus;
  vec3 result=vec3(0.);
  // Deterministic equal-area rings, ordered by the golden angle.
  for(int i=0;i<32;i++) {
    if (i>=samples) break;
    float angle=float(i)*2.39996323;
    float r=aperture*sqrt((float(i)+.5)/float(samples));
    vec3 origin=camera+r*(cos(angle)*right+sin(angle)*up);
    vec3 d=normalize(target-origin);
    result+=shade(origin,d,trace(origin,d,true),true);
  }
  gl_FragColor=vec4(display(result/float(samples)),1.);
}
`;

export function createOpticsRenderer(canvas, id) {
  const gl=canvas.getContext('webgl', {antialias:false, alpha:false, depth:false});
  if (!gl) throw Error('设备无法创建 WebGL 画面，仍可使用下方参数与探针计算。');
  const program=gl.createProgram(), buffer=gl.createBuffer();
  const dispose=()=>{
    gl.useProgram(null);
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
  };
  function attach(type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,'attribute vec2 point; void main(){gl_Position=vec4(point,0.,1.);}');
  attach(gl.FRAGMENT_SHADER,common+({13:mirrors,18:glass,19:lens})[id]);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const message=gl.getProgramInfoLog(program);
    dispose();
    throw Error(message || '设备暂时无法显示此光学场景。');
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'point');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const uniforms={};
  for (let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) {
    const {name,type}=gl.getActiveUniform(program,i);
    uniforms[name]={location:gl.getUniformLocation(program,name),type};
  }
  function draw(values) {
    const limit=id===19 ? 640 : 896;
    const width=Math.max(2,Math.min(limit,Math.round(canvas.clientWidth*devicePixelRatio/aspect)*aspect));
    if (canvas.width!==width || canvas.height!==width/aspect) {
      canvas.width=width;
      canvas.height=width/aspect;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uniforms.resolution.location,canvas.width,canvas.height);
    for (const [key,v] of Object.entries(values)) {
      const {location,type}=uniforms[key];
      if (type===gl.INT) gl.uniform1i(location,v);
      else gl.uniform1f(location,v);
    }
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {draw,dispose};
}
