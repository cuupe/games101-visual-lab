import {cols, rows, count, clothMetrics} from './cloth.js';

const vertex = `
attribute vec3 position, normal;
attribute vec2 uv;
attribute float stretch;
uniform vec2 scale;
uniform float pinSize;
varying mediump vec3 n;
varying mediump vec2 coord;
varying mediump float strain;
void main(){
  gl_Position = vec4(position.xy*scale,position.z,1.0);
  gl_PointSize = pinSize;
  n = normal;
  coord = uv;
  strain = stretch;
}`;

const fragment = `
precision mediump float;
varying vec3 n;
varying vec2 coord;
varying float strain;
uniform int mode;
void main(){
  if(mode==2){gl_FragColor=vec4(.035,.085,.13,1.0);return;}
  if(mode==3){
    float d=length(gl_PointCoord-vec2(.5));
    if(d>.5)discard;
    gl_FragColor=vec4(d<.31?vec3(1.0,.71,.38):vec3(.14,.11,.14),1.0);
    return;
  }
  if(mode==1){
    vec3 a=mix(vec3(.18,.44,.82),vec3(.27,.88,.70),smoothstep(.0,.05,strain));
    gl_FragColor=vec4(mix(a,vec3(1.0,.49,.23),smoothstep(.05,.20,strain)),1.0);
    return;
  }
  vec2 cell=coord*vec2(24.0,16.0);
  float tape=step(.5,mod(floor(cell.x/2.0)+floor(cell.y/2.0),2.0));
  float edge=min(min(cell.x,24.0-cell.x),min(cell.y,16.0-cell.y));
  vec3 base=mix(vec3(.42,.38,.92),vec3(.18,.77,.81),coord.x*.8+coord.y*.2);
  base*=mix(.87,1.0,tape);
  if(edge<.23||(edge>.46&&edge<.57))base=vec3(.82,.92,1.0);
  vec3 N=normalize(n);
  vec3 key=normalize(vec3(-.75,.55,.55));
  vec3 halfDir=normalize(key+vec3(.34,.22,.92));
  float lit=.42+.68*abs(dot(N,key));
  float sheen=.25*pow(abs(dot(N,halfDir)),14.0);
  gl_FragColor=vec4(base*lit+sheen,1.0);
}`;

function indices() {
  const triangles = [], lines = [];
  for(let i=0;i<count;i++){
    const right=i%cols<cols-1, down=i+cols<count;
    if(right) lines.push(i,i+1);
    if(down) lines.push(i,i+cols);
    if(right&&down) triangles.push(i,i+cols,i+1, i+1,i+cols,i+cols+1);
  }
  return [new Uint16Array(triangles),new Uint16Array(lines)];
}
const [faces,grid] = indices();

export function clothRenderer(canvas) {
  const gl=canvas.getContext('webgl',{antialias:true,alpha:true});
  if(!gl) throw new Error('未能启用 WebGL。请检查浏览器的硬件加速。');
  const program=gl.createProgram(), buffers=[];
  function dispose(){
    for(const b of buffers) gl.deleteBuffer(b);
    gl.useProgram(null);
    gl.deleteProgram(program);
  }
  for(const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const error=gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      dispose();
      throw new Error(error);
    }
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const error=gl.getProgramInfoLog(program);
    dispose();
    throw new Error(error);
  }
  gl.useProgram(program);
  const mode=gl.getUniformLocation(program,'mode');
  const scale=gl.getUniformLocation(program,'scale');
  const pinSize=gl.getUniformLocation(program,'pinSize');
  function buffer(target, data, usage){
    const b=gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target,b);
    gl.bufferData(target,data,usage);
    return b;
  }
  const triangles=buffer(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
  const lines=buffer(gl.ELEMENT_ARRAY_BUFFER,grid,gl.STATIC_DRAW);
  const pins=buffer(gl.ELEMENT_ARRAY_BUFFER,cols*2,gl.DYNAMIC_DRAW);
  const anchors=new Uint16Array(cols);
  const data=new Float32Array(count*9), strain=new Float32Array(count);
  const vertices=buffer(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const [name,size,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['stretch',1,8]]){
    const a=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,size,gl.FLOAT,false,36,offset*4);
  }
  let sx=1,sy=1;

  function draw(state,params){
    const {p,fixed}=state;
    const metrics=clothMetrics(state,params,strain);
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const yaw=params.yaw*Math.PI/180;
    const c=Math.cos(yaw),s=Math.sin(yaw),pitch=.18;
    let maxX=1.22,maxY=.96,numPins=0;
    for(let i=0;i<count;i++){
      const j=i*3,k=i*9;
      const x=p[j],y=p[j+1]+.045,z=p[j+2]-.27;
      const depth=s*x+c*z;
      data[k]=c*x-s*z;
      data[k+1]=Math.cos(pitch)*y-Math.sin(pitch)*depth;
      data[k+2]=-(Math.sin(pitch)*y+Math.cos(pitch)*depth)*.18;
      maxX=Math.max(maxX,Math.abs(data[k])*1.12);
      maxY=Math.max(maxY,Math.abs(data[k+1])*1.12);
      // A centered tangent in each material direction gives a smooth normal.
      const l=i%cols===0?j:j-3, r=i%cols===cols-1?j:j+3;
      const a=i<cols?j:j-3*cols, b=i+cols>=count?j:j+3*cols;
      const dx=p[r]-p[l],dy=p[r+1]-p[l+1],dz=p[r+2]-p[l+2];
      const ex=p[a]-p[b],ey=p[a+1]-p[b+1],ez=p[a+2]-p[b+2];
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      data[k+3]=nx/len;data[k+4]=ny/len;data[k+5]=nz/len;
      data[k+6]=(i%cols)/(cols-1);data[k+7]=Math.floor(i/cols)/(rows-1);
      data[k+8]=strain[i];
      if(fixed[i]) anchors[numPins++]=i;
    }
    sy=1/Math.max(maxY,maxX*h/w);sx=sy*h/w;
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform2f(scale,sx,sy);
    gl.uniform1f(pinSize,Math.min(w/28,13*dpr));
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1,1);
    gl.uniform1i(mode,params.heat?1:0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
    gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if(params.grid){
      gl.uniform1i(mode,2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lines);
      gl.drawElements(gl.LINES,grid.length,gl.UNSIGNED_SHORT,0);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(mode,3);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,pins);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,anchors);
    gl.drawElements(gl.POINTS,numPins,gl.UNSIGNED_SHORT,0);
    return metrics;
  }

  function pick(event){
    const box=canvas.getBoundingClientRect();
    let nearest=-1, best=28**2;
    for(let i=0;i<count;i++){
      const dx=(1+sx*data[9*i])*.5*box.width+box.left-event.clientX;
      const dy=(1-sy*data[9*i+1])*.5*box.height+box.top-event.clientY;
      const d=dx*dx+dy*dy;
      if(d<best){nearest=i;best=d;}
    }
    return nearest;
  }
  return {draw,pick,dispose};
}
