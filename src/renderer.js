import {marchFragment} from './march.js';
import * as S from './shaders.js';
import {identity,matmul,perspective,ortho,lookAt,rad,sub,norm,cross,transform} from './math.js';
import {Batch,colors} from './geometry.js';
export class Renderer {
 constructor(canvas){
  this.canvas=canvas;this.gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!this.gl)throw new Error('浏览器未能创建 WebGL 上下文。请开启硬件加速，或使用支持 WebGL 的浏览器。课程讲解和自测仍可使用。');
  const gl=this.gl;this.programs=[];this.targets=[];this.labels=[];this.sample=0;this.shadowSize=0;
  this.program=this.compile(S.vertex,S.fragment);this.depthProgram=this.compile(S.depthVertex,S.depthFragment);
  this.screenProgram=this.compile(S.screenVertex,S.screenFragment);
  this.buffer=gl.createBuffer();this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);const n=256,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=((x>>5)+(y>>5))%2?colors.purple:[.075,.11,.16];for(let i=0;i<3;i++)data[(y*n+x)*4+i]=c[i]*255;data[(y*n+x)*4+3]=255;}
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.generateMipmap(gl.TEXTURE_2D);
  this.floatExt=gl.getExtension('OES_texture_float');this.floatColor=gl.getExtension('WEBGL_color_buffer_float');
  this.yaw=.65;this.pitch=.22;this.zoom=1;this.matrix=identity();this.model=identity();this.eye=[3,2,6];this.light=[1,1,1];this.lightMatrix=identity();
 }
 compile(v,f){const gl=this.gl,shaders=[];for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,'precision highp float; precision highp int;'+source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error(`WebGL 着色器编译失败：${msg}`);}shaders.push(s);}const p=gl.createProgram();shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);shaders.forEach(s=>gl.deleteShader(s));if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(`WebGL 程序链接失败：${gl.getProgramInfoLog(p)}`);this.programs.push(p);return {p,uniforms:new Map()};}
 use(program){this.active=program;this.gl.useProgram(program.p);}
 uniform(name,value,type){const gl=this.gl,p=this.active;if(!p.uniforms.has(name))p.uniforms.set(name,gl.getUniformLocation(p.p,name));const loc=p.uniforms.get(name);if(loc===null)return;if(type==='i')gl.uniform1i(loc,value);else if(Array.isArray(value)||ArrayBuffer.isView(value)){if(value.length===16)gl.uniformMatrix4fv(loc,false,value);else if(value.length===3)gl.uniform3fv(loc,value);else if(value.length===2)gl.uniform2fv(loc,value);}else gl.uniform1f(loc,value);}
 resize(){const rect=this.canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);const w=Math.max(2,Math.round(rect.width*dpr)),h=Math.max(2,Math.round(rect.height*dpr));this.aspect=w/h;if(w===this.canvas.width&&h===this.canvas.height)return false;this.canvas.width=w;this.canvas.height=h;this.aspect=w/h;this.clearTargets('path');this.sample=0;return true;}
 begin(){const gl=this.gl;this.resize();this.labels=[];this.stats={};gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(.035,.054,.081,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthFunc(gl.LEQUAL);this.shadow=false;this.depthPass=false;this.model=identity();}
 camera3D(p={},options={}){const distance=(p.distance??6)*this.zoom,yaw=options.fixed?0:this.yaw,pitch=options.fixed?0:this.pitch;this.eye=[distance*Math.sin(yaw)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(yaw)*Math.cos(pitch)];const view=lookAt(this.eye,[0,0,0]);const projection=p.projection==='orthographic'?ortho(-2.5*this.aspect,2.5*this.aspect,-2.5,2.5):perspective(rad(p.fov??48),this.aspect);this.matrix=matmul(projection,view);this.gl.enable(this.gl.DEPTH_TEST);}
 camera2D(minExtent=3.4){this.extentX=Math.max(minExtent,2.3*this.aspect);this.extentY=this.extentX/this.aspect;this.matrix=ortho(-this.extentX,this.extentX,-this.extentY,this.extentY,-10,10);this.eye=[0,0,5];this.gl.disable(this.gl.DEPTH_TEST);}
 label(point,text,color='muted'){const q=transform(this.matrix,[...point.slice(0,2),point[2]??0,1]);if(q[3]<=0)return;const x=(q[0]/q[3]*.5+.5)*100,y=(1-(q[1]/q[3]*.5+.5))*100;if(x>2&&x<98&&y>3&&y<96)this.labels.push({x,y,text,color});}
 draw(data,{mode=0,model=identity(),primitive='TRIANGLES',...params}={}){if(!data.length)return;const gl=this.gl;this.use(this.depthPass?this.depthProgram:this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),gl.DYNAMIC_DRAW);
  const specs=[['aPosition',0],['aNormal',12],['aColor',24],['aAnchor',36]];for(const [name,offset] of specs){const a=gl.getAttribLocation(this.active.p,name);if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,48,offset);}}
  this.uniform('uMVP',matmul(this.matrix,model));this.uniform('uModel',model);this.uniform('uLightMatrix',this.lightMatrix);this.uniform('uEye',this.eye);this.uniform('uLight',this.light);
  this.uniform('uChannel',({normal:1,diffuse:2,specular:3})[params.channel]??0,'i');
  this.uniform('uAffine',params.affine?1:0,'i');
  this.uniform('uPcfOffset',this.pcfOffset??0);
  this.uniform('uMode',mode,'i');this.uniform('uKd',params.diffuse??.65);this.uniform('uKs',params.specular??.4);this.uniform('uShininess',params.shininess??64);this.uniform('uAmbient',params.ambient??.06);this.uniform('uRoughness',params.roughness??.3);this.uniform('uMetallic',params.metallic??0);this.uniform('uF0',params.f0??.04);this.uniform('uBias',params.bias??.002);this.uniform('uShadow',this.shadow?1:0,'i');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);this.uniform('uTexture',0,'i');if(this.shadowTarget){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.depthPass?null:this.shadowTarget.texture);this.uniform('uDepth',1,'i');}
  gl.drawArrays(gl[primitive],0,data.length/12);
 }
 batch(batch){this.draw(batch.triangles);this.draw(batch.lines,{primitive:'LINES'});this.draw(batch.points,{primitive:'POINTS'});}
 grid3D(axes=true){const b=new Batch();for(let i=-12;i<=12;i++){const x=i*.5;b.line([x,-1,-6],[x,-1,6],colors.grid);b.line([-6,-1,x],[6,-1,x],colors.grid);}this.batch(b);if(axes){const a=new Batch();a.arrow([0,0,0],[2.3,0,0],colors.mint);a.arrow([0,0,0],[0,2,0],colors.orange);a.line([0,0,0],[0,0,2.2],colors.purple);this.batch(a);this.label([2.5,0,0],'x','mint');this.label([0,2.15,0],'y','orange');this.label([0,0,2.4],'z','purple');}}
 makeTarget(width,height,{float=false,depth=false,kind='misc'}={}){const gl=this.gl,texture=gl.createTexture(),fb=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,float?gl.FLOAT:gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);let rb=null;if(depth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);}const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  if(!complete){gl.deleteTexture(texture);gl.deleteFramebuffer(fb);if(rb)gl.deleteRenderbuffer(rb);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return null;}
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const t={texture,fb,rb,width,height,kind};this.targets.push(t);return t;}
 clearTargets(kind){const gl=this.gl;this.targets=this.targets.filter(t=>{if(t.kind!==kind)return true;gl.deleteTexture(t.texture);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);return false;});if(kind==='path')this.pathTargets=null;}
 screen(program,uniforms={}){const gl=this.gl;gl.disable(gl.DEPTH_TEST);this.use(program);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);const a=gl.getAttribLocation(program.p,'aPosition');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);for(const [key,value]of Object.entries(uniforms))this.uniform(key,value,['uKind','uImage','uPrevious','uBounces'].includes(key)?'i':undefined);gl.drawArrays(gl.TRIANGLES,0,6);}
 march(p){
  this.marchProgram??=this.compile(S.screenVertex,marchFragment);
  const forward=norm(this.eye.map(x=>-x)),right=norm(cross(forward,[0,1,0]));
  this.screen(this.marchProgram,{uEye:this.eye,uForward:forward,uRight:right,uUp:cross(right,forward),
   uAspect:this.aspect,uSeparation:p.separation,uBlend:p.blend,uField:{lit:0,normal:1,steps:2}[p.field]});
 }
 implicit(p){this.screen(this.screenProgram,{uKind:1,uAspect:this.aspect,uSeparation:p.separation,uBlend:p.blend});}
 textureFilter(filter){const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter==='mipmap'?gl.LINEAR_MIPMAP_LINEAR:filter==='linear'?gl.LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter==='nearest'?gl.NEAREST:gl.LINEAR);}
 shadowMap(p,drawScene){const gl=this.gl;const size=Number(p.mapSize);if(this.shadowSize!==size){this.clearTargets('shadow');this.shadowTarget=this.makeTarget(size,size,{depth:true,kind:'shadow'});this.shadowSize=size;if(!this.shadowTarget)throw new Error('无法创建阴影图帧缓冲。');}
  this.pcfOffset=p.pcf?1/size:0;const l=this.light,lightEye=l.map(x=>x*7);this.lightMatrix=matmul(ortho(-4,4,-4,4,.1,25),lookAt(lightEye,[0,0,0]));
  const saved=this.matrix;this.matrix=this.lightMatrix;this.depthPass=true;gl.disable(gl.DITHER);gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowTarget.fb);gl.viewport(0,0,size,size);gl.enable(gl.DEPTH_TEST);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawScene();gl.enable(gl.DITHER);this.depthPass=false;this.matrix=saved;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(.035,.054,.081,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(p.depthView){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shadowTarget.texture);this.screen(this.screenProgram,{uKind:0,uImage:0});}else{this.shadow=p.shadow;drawScene();}
 }
 path(p){this.pathProgram??=this.compile(S.screenVertex,S.pathFragment);
  const gl=this.gl;if(!this.pathTargets){const w=Math.min(this.canvas.width,720),h=Math.round(w/this.aspect);let useFloat=!!(this.floatExt&&this.floatColor);let a=this.makeTarget(w,h,{float:useFloat,kind:'path'});if(!a){useFloat=false;a=this.makeTarget(w,h,{kind:'path'});}const b=this.makeTarget(w,h,{float:useFloat,kind:'path'});if(!a||!b)throw new Error('无法创建路径追踪累积纹理。');this.pathTargets=[a,b];this.pathEncoded=!useFloat;this.sample=0;}
  if(this.sample<Number(p.spp)){const [prev,next]=this.pathTargets;gl.bindFramebuffer(gl.FRAMEBUFFER,next.fb);gl.viewport(0,0,next.width,next.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,prev.texture);const forward=norm(sub([0,-.1,0],this.eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
   this.screen(this.pathProgram,{uPrevious:0,uResolution:[next.width,next.height],uSample:this.sample,uUniform:p.sampling==='uniform'?1:0,uAlbedo:p.albedo,uSun:rad(p.sun),uAspect:this.aspect,uBounces:p.bounces,uEye:this.eye,uForward:forward,uRight:right,uUp:up,uEncoded:this.pathEncoded?1:0});this.pathTargets.reverse();this.sample++;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.pathTargets[0].texture);this.screen(this.screenProgram,{uKind:2,uImage:0,uEncoded:this.pathEncoded?1:0});
  this.stats={primary:`${this.sample} / ${p.spp} spp`,detail:(this.pathEncoded?'8-bit 回退 · 有量化误差':'浮点累积')+(p.sampling==='uniform'?' · 均匀半球':' · 余弦加权'),value:(1/Math.sqrt(Math.max(1,this.sample))).toFixed(3),label:'相对标准差尺度 1/√N'};
 }
 reset(){this.sample=0;this.yaw=.65;this.pitch=.22;this.zoom=1;}
 dispose(){const gl=this.gl;for(const kind of [...new Set(this.targets.map(t=>t.kind))])this.clearTargets(kind);this.programs.forEach(p=>gl.deleteProgram(p));gl.deleteTexture(this.texture);gl.deleteBuffer(this.buffer);gl.deleteBuffer(this.quad);}
}
