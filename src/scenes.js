import {drawRaster} from './raster.js';
import {dielectric,lightFieldProjection} from './opticalMath.js';
import {Batch,colors as C,sphere,cube,wireCube,ground,checkerPlane} from './geometry.js';
import {add,sub,mul,norm,dot,rad,matmul,translation,scaling,rotateZ,rotateY,bezier,raySphere,rayBox,lensImage,linearToSrgb,srgbToLinear,springStep,clamp} from './math.js';
const model=(x,y,z,s=1)=>matmul(translation(x,y,z),scaling(s));
const lineColor=c=>mul(c,.5);
export const initialPoints=[[-2,-1.05],[-1.15,1.5],[1.15,-1.4],[2,1.05]];
export const threeD=new Set([1,3,4,7,8,9,10,12,16,17]);
export function renderScene(r,id,p,state={}){
 r.begin();r.light=norm([Math.sin(rad(p.light??35)),.8,Math.cos(rad(p.light??35))]);
 let b=new Batch();const label=(point,text,color)=>r.label(point,text,color);
 if(threeD.has(id)&&!(id===10&&p.representation==='implicit'))r.camera3D([7,8,17].includes(id)?{...p,distance:4.8}:p,{fixed:id===4||id===9});else{r.camera2D(id===19?5.1:id===2?4.25:3.4);b.grid(8,.5);}
 const lightParams={...p,mode:3};
 if(id===1){
  const scene=()=>{r.grid3D(false);const m=rotateY(rad(p.angle));if(p.stage!=='wire')r.draw(cube(C.purple),{mode:3,model:m});r.draw(wireCube(p.stage==='wire'?C.purple:mul(C.purple,.45),p.stage==='wire'),{model:m,primitive:'LINES'});};
  if(p.stage==='pixel'){let t=r.targets.find(t=>t.kind==='pixel');const w=Number(p.resolution),h=Math.max(8,Math.round(w/r.aspect));if(!t||t.width!==w||t.height!==h){r.clearTargets('pixel');t=r.makeTarget(w,h,{depth:true,kind:'pixel'});}if(!t)throw new Error('无法创建像素采样缓冲。');const gl=r.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);gl.viewport(0,0,w,h);gl.clearColor(.035,.054,.081,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);scene();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,r.canvas.width,r.canvas.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.texture);r.screen(r.screenProgram,{uKind:3,uImage:0});}else scene();
  r.stats={primary:p.stage==='wire'?'8 顶点 · 12 三角形':p.stage==='pixel'?`${p.resolution} 列采样`:'逐片元计算光照',label:'当前阶段',value:{wire:'几何',solid:'着色',pixel:'采样'}[p.stage]};return;
 }
 if(id===2){const a=[1,0],end=[Math.cos(rad(p.angle))*p.length,Math.sin(rad(p.angle))*p.length];b.line([-3,0],[3,0],C.muted);b.line([0,-1.9],[0,1.9],C.muted);if(p.projection){b.line(end,[end[0],0],C.orange);b.line([0,-.04],[end[0],-.04],C.orange);label([end[0]*.5,-.30],`投影 ${end[0].toFixed(2)}`,'orange');}b.arrow([0,0],a,C.mint);b.arrow([0,0],end,C.purple);b.circle(0,0,.045,C.white,true);label([1.25,.2],'a = (1, 0)','mint');label([end[0],end[1]+.25],'b','purple');const pts=Array.from({length:33},(_,i)=>[.4*Math.cos(rad(p.angle)*i/32),.4*Math.sin(rad(p.angle)*i/32)]);b.polyline(pts,C.muted);r.stats={primary:`θ = ${p.angle}°`,label:'a · b（a 为单位向量）',value:end[0].toFixed(3),detail:`a × b 的 z 分量 = ${end[1].toFixed(3)}`};}
 if(id===3){r.grid3D();const t=translation(p.translate,0,0),rot=rotateZ(rad(p.angle)),s=scaling(p.scale),m=p.order==='TRS'?matmul(t,matmul(rot,s)):matmul(rot,matmul(t,s));if(p.ghost)r.draw(wireCube(C.muted),{primitive:'LINES'});r.draw(cube([.16,.12,.38]),{mode:3,model:m,specular:.12,ambient:.12});r.draw(wireCube(C.purple),{model:m,primitive:'LINES'});r.stats={primary:`θ = ${p.angle}° · s = ${p.scale.toFixed(2)}`,label:'当前变换矩阵（4 × 4）',matrix:m,detail:'列向量约定 · 右侧矩阵先作用'};return;}
 if(id===4){r.grid3D(false);r.draw(cube(C.purple),{mode:3,model:model(-1.15,0,p.separation/2)});r.draw(cube(C.mint),{mode:3,model:model(1.15,0,-p.separation/2)});label([-1.15,1.2,p.separation/2],'近处 · 同样大小','purple');label([1.15,-1.2,-p.separation/2],'远处 · 同样大小','mint');r.stats={primary:p.projection==='perspective'?'透视投影 · w = −z':'正交投影 · w = 1',label:'近 / 远中心平面的投影倍率比',value:(p.projection==='orthographic'?1:(p.distance+p.separation/2)/(p.distance-p.separation/2)).toFixed(2),detail:p.projection==='orthographic'?'正交模式下 FOV 不参与计算':'深度更大，透视除法缩小得更多'};return;}
 if(id===5||id===6)return drawRaster(r,id,p,state.probe);
 if(id===7||id===8||id===17){r.grid3D(false);const frequency=id===8?{flat:1,gouraud:2,phong:3}[p.frequency]:id===17?5:3;r.draw(sphere(id===8?p.segments:48,id===8&&p.frequency==='flat',id===17?[.70,.35,.12]:[.38,.29,.78]),{...lightParams,mode:frequency});const a=new Batch();a.line(mul(r.light,1.3),mul(r.light,2.1),C.orange);r.draw(sphere(12,false,C.orange),{mode:0,model:model(...mul(r.light,2.1),.055)});r.batch(a);label(mul(r.light,2.3),'l · 光方向','orange');r.stats=id===17?{primary:'GGX 微表面 · 线性光计算',label:'粗糙度 / 金属度',value:`${p.roughness.toFixed(2)} / ${p.metallic.toFixed(2)}`,detail:'高光分布与 Fresnel 同时参与'}:{primary:id===8?{flat:'面中心光照 · 平面法线',gouraud:'顶点光照 → 颜色插值',phong:'法线插值 → 片元光照'}[p.frequency]:'单位方向光 · Blinn–Phong',label:id===8?'实际三角形数量':'高光指数 p',value:id===8?String(p.segments*(Math.floor(p.segments/2)-1)*2):String(p.shininess),detail:id===7?'背光时漫反射与高光截断为 0':'着色频率改变，轮廓由网格决定'};return;}
 if(id===9){r.textureFilter(p.filter);const t=rad(p.tilt),c=Math.cos(t),s=Math.sin(t),m=[1,0,0,0,0,c,-s,0,0,s,c,0,0,0,0,1];r.draw(checkerPlane(p.repeat),{mode:4,model:m,affine:p.affine});r.stats={primary:{nearest:'NEAREST · 1 个纹素',linear:'LINEAR · 每层 4 个纹素',mipmap:'LINEAR_MIPMAP_LINEAR · 相邻层混合'}[p.filter],label:'棋盘每边格数',value:String(p.repeat*8),detail:p.affine?'反例 · 屏幕空间线性插值，忽略顶点深度':'透视校正 UV · 纹理缩小时按过滤模式采样'};return;}
 if(id===10&&p.representation==='march'){
  r.march(p);
  r.stats={primary:'球面追踪 · 命中阈值 0.0005 · 最多 80 步',label:'两球中点场值',
   value:(p.separation/2-.85-p.blend/4).toFixed(3),detail:'负值表示中点位于并集内。热力图中暗色背景代表未命中。'};
  return;
 }
 if(id===10){if(p.representation==='implicit'){r.implicit(p);label([-p.separation/2,0],'d < 0','purple');label([0,-1.5],'d > 0 · 外部','mint');}else{r.grid3D(false);for(const [x,c]of [[-p.separation/2,C.purple],[p.separation/2,C.mint]]){r.draw(sphere(p.segments,true,c),{mode:1,model:model(x,0,0,.85),specular:0});}}r.stats={primary:p.representation==='implicit'?'二维截面 · 相邻等值线的场值差固定':'显式三角网格 · 表面离散化',label:'当前表示',value:p.representation==='implicit'?'f(p) = 0':'三角形',detail:p.representation==='implicit'?`k = ${p.blend.toFixed(2)} · 中点场值 ${(p.separation/2-.85-p.blend/4).toFixed(3)}`:'网格模式仅显示两个球面，不执行布尔融合'};return;}
 if(id===11){const points=state.points??initialPoints;if(p.hull)b.polyline(points,C.muted);const {point,levels}=bezier(points,p.t);b.polyline(Array.from({length:121},(_,i)=>bezier(points,i/120).point),C.purple);if(p.construction){levels.slice(1,-1).forEach((level,i)=>{b.polyline(level,i===0?C.mint:C.orange);level.forEach(pt=>b.circle(...pt,.04,i===0?C.mint:C.orange,true));});}points.forEach((pt,i)=>{b.circle(...pt,.08,C.purple,true);b.circle(...pt,.12,lineColor(C.purple));label([pt[0],pt[1]+.24],`P${i}`,'purple');});const velocity=mul(sub(levels[2][1],levels[2][0]),3),speed=Math.hypot(...velocity);
  if(p.tangent&&speed>1e-8){
    const axis=norm(velocity);
    b.arrow(sub(point,mul(axis,.7)),add(point,mul(axis,.7)),C.orange);
  }
  b.circle(...point,.075,C.orange,true);label([point[0],point[1]-.25],`B(${p.t.toFixed(2)})`,'orange');r.stats={primary:'拖动 P₀…P₃ · 实时重建曲线',label:'B(t) 坐标',value:`(${point[0].toFixed(2)}, ${point[1].toFixed(2)})`,detail:`t = ${p.t.toFixed(3)} · ${levels.length-1} 层插值${p.tangent?" · 速率 "+speed.toFixed(3):""}`};}
 if(id===12){const scene=()=>{r.draw(ground(4,[.23,.29,.37]),{mode:3,specular:0,bias:p.bias});r.draw(sphere(36,false,[.40,.29,.78]),{mode:3,model:model(-.9,0,0),bias:p.bias});r.draw(cube(C.mint),{mode:3,model:model(1.2,-.3,.5),bias:p.bias});};r.shadowMap(p,scene);r.stats={primary:p.depthView?'浅色更靠近光源 · 深色更远':'光源深度 pass → 相机着色 pass',label:'阴影图分辨率',value:`${p.mapSize}²`,detail:`bias = ${p.bias.toFixed(4)} · ${p.depthView?'显示深度':p.shadow?(p.pcf?'PCF · 9 次比较':'单次比较'):'阴影关闭'}`};return;}
 if(id===13){const o=[-2.8,p.height],d=[Math.cos(rad(p.angle)),Math.sin(rad(p.angle))],c=[.55,0];b.circle(...c,p.radius,mul(C.purple,.12),true);b.circle(...c,p.radius,C.purple);b.arrow(o,add(o,mul(d,6)),C.orange);b.circle(...o,.06,C.orange,true);label([o[0],o[1]+.25],'o · 起点','orange');const result=raySphere(o,d,c,p.radius);
  const hits=[...new Set(result.hits)];
  hits.forEach((t,i)=>{const pt=add(o,mul(d,t));b.circle(...pt,.065,C.mint,true);label([pt[0],pt[1]-.28],`t${i+1}=${t.toFixed(2)}`,'mint');if(p.normal){
    const n=norm(sub(pt,c));
    b.arrow(pt,add(pt,mul(n,.55)),C.mint);
    if(i===0)b.arrow(pt,add(pt,mul(sub(d,mul(n,2*dot(d,n))),1.4)),C.purple);
  }});label([c[0],-p.radius-.35],'球体的二维截面','purple');r.stats={primary:result.hits.length?'选取最小正根作为可见交点':'当前射线未命中球体',label:'判别式 Δ',value:result.disc.toFixed(4),detail:`${hits.length} 个交点${hits.length&&p.normal?" · 紫色为首个交点的反射方向":""}`};}
 if(id===14){const o=[-3,p.height],d=[Math.cos(rad(p.angle)),Math.sin(rad(p.angle))];let boxTests=0,objectTests=0,hits=[];function visit(node,level=0,active=true){const tested=active||!p.prune;let intersects=false;if(tested){boxTests++;intersects=!!rayBox(o,d,node.lo,node.hi);}if(level<=p.depth)b.box(node.lo,node.hi,tested&&intersects?lineColor(C.mint):C.grid);if(node.items){for(const c of node.items){if(intersects||!p.prune){objectTests++;if(raySphere(o,d,c.p,c.r).hits.length)hits.push(c);}b.circle(...c.p,c.r,hits.includes(c)?C.mint:C.muted);}}else node.children.forEach(n=>visit(n,level+1,tested&&intersects));}visit(bvh);b.arrow(o,add(o,mul(d,6.2)),C.orange);label([-2.3,1.9],'BVH 包围盒 · 绿色表示通过测试');r.stats={primary:`包围盒测试 ${boxTests} 次 · 命中 ${hits.length} 个物体`,label:'精确图元求交次数',value:`${objectTests} / 8`,detail:p.prune?'先测试父盒，再进入可能相交的子树':'关闭剪枝：对所有 8 个圆求交'};}
 if(id===15){const origin=[0,-1],angle=rad(p.angle),d=[Math.sin(angle),Math.cos(angle)],end=add(origin,mul(d,2.5));b.rect(-2.3,-1.2,4.6,.2,mul(C.purple,.35));b.line([-2.3,-1],[2.3,-1],C.purple);b.arrow(origin,[0,1.8],C.mint);label([.18,1.75],'n · 法线','mint');for(let i=0;i<25;i++){const a=i/24*Math.PI,dir=[Math.cos(a),Math.sin(a)],weight=p.cosine?Math.sin(a):1;b.line(origin,add(origin,mul(dir,.5+weight*1.3)),mul(C.muted,.5+weight*.5));}b.arrow(end,add(origin,mul(d,.15)),C.orange);label([end[0],end[1]+.2],'Lᵢ · 入射光','orange');const contribution=p.albedo/Math.PI*p.intensity*Math.max(0,Math.cos(angle));b.rect(-.8,-1.2,1.6,.2,mul(C.mint,clamp(contribution,0,1)));label([0,-1.65],`ρ / π × Lᵢ × cos θ = ${contribution.toFixed(3)}`,'mint');r.stats={primary:`cos θ = ${Math.cos(angle).toFixed(3)}`,label:'单方向积分被积项',value:contribution.toFixed(4),detail:'已乘 BRDF 与余弦，未乘立体角 dω'};}
 if(id===16){r.path(p);return;}
 if(id===18){
  b.rect(-3.3,-2.2,6.6,2.2,[.055,.14,.18]);
  b.line([-3.3,0],[3.3,0],C.mint);b.line([0,-2],[0,2],C.muted);
  label([-2.5,1.6],'n₁ = '+p.n1.toFixed(2),'purple');
  label([-2.5,-1.6],'n₂ = '+p.n2.toFixed(2),'mint');
  const a=rad(p.angle),incoming=[-Math.sin(a)*2,Math.cos(a)*2],reflected=[-incoming[0],incoming[1]];
  const {theta,F,T,transmitted}=dielectric(a,p.n1,p.n2,p.absorption,p.pathLength);
  b.arrow(incoming,[0,0],C.orange);
  b.arrow([0,0],reflected,mul(C.orange,Math.max(.24,Math.sqrt(F))));
  if(theta!==null){
    const end=mul([Math.sin(theta),-Math.cos(theta)],p.pathLength);
    b.arrow([0,0],end,mul(C.mint,Math.max(.17,Math.sqrt(transmitted))));
    label([end[0]+.42,Math.max(-1.88,end[1]-.25)],'T = '+T.toFixed(3),'mint');
  }else label([1,-1],'无传播的透射光','orange');
  b.circle(0,0,.05,C.white,true);
  r.stats={primary:'界面反射率 F = '+F.toFixed(3)+' · 剩余透射功率比 '+transmitted.toFixed(3),
    label:'折射角 θₜ',value:theta===null?'全反射':(theta*180/Math.PI).toFixed(2)+'°',
    detail:T===null?'全部功率被界面反射，无介质内传播段。':'介质内纯吸收透射率 T = '+T.toFixed(3)+' · 路程 '+p.pathLength.toFixed(2)};
 }
 if(id===19){const vf=lensImage(p.focal,p.focus),vo=lensImage(p.focal,p.object),height=.8,scale=.9;b.line([-3.2,0],[3.2,0],C.muted);b.line([0,-1.6],[0,1.6],C.purple);b.arrow([-p.object*scale,0],[-p.object*scale,height],C.orange);b.line([vf*scale,-1.6],[vf*scale,1.6],C.mint);label([0,1.85],'薄透镜','purple');label([vf*scale,1.8],'传感器','mint');label([-p.object*scale,1.1],'物体','orange');const imageY=-height*vo/p.object;let impacts=[];for(let i=0;i<9;i++){const y=(i/8*2-1)*p.aperture,atSensor=y+(imageY-y)*vf/vo;impacts.push(atSensor);b.line([-p.object*scale,height],[0,y],lineColor(C.orange));b.line([0,y],[vf*scale,atSensor],C.orange);}const lo=Math.min(...impacts),hi=Math.max(...impacts);b.rect(vf*scale-.035,lo,.07,Math.max(.015,hi-lo),C.orange);b.circle(vo*scale,imageY,.04,C.mint,true);label([1.9,-1.4],`像距 v = ${vo.toFixed(2)}`);r.stats={primary:`传感器距 v_f = ${vf.toFixed(3)}`,label:'弥散圆直径 c',value:(2*p.aperture*Math.abs(1-vf/vo)).toFixed(4),detail:Math.abs(p.object-p.focus)<1e-8?'物体位于对焦平面上':'橙色光斑是传感器上的离焦范围'};}
 if(id===20){if(p.view==='patches'){b=new Batch();const exposure=2**p.exposure,encoded=linearToSrgb(clamp(srgbToLinear(p.mix)*exposure,0,1)),linear=linearToSrgb(clamp(p.mix*exposure,0,1));b.rect(-2.65,-.75,2.4,1.6,[encoded,encoded,encoded]);b.rect(.25,-.75,2.4,1.6,[linear,linear,linear]);label([-1.45,1.2],'直接混合 sRGB 编码');label([1.45,1.2],'在线性光中混合','mint');label([-1.45,-1],`显示值 ${encoded.toFixed(3)}`);label([1.45,-1],`显示值 ${linear.toFixed(3)}`,'mint');for(let i=0;i<40;i++){const x=-2.65+i*5.3/40,t=i/39,s=linearToSrgb(t);b.rect(x,-1.7,5.3/40,.22,[t,t,t]);b.rect(x,-2.0,5.3/40,.22,[s,s,s]);}r.stats={primary:`曝光 × ${exposure.toFixed(2)} · 线性输入 ${p.mix.toFixed(2)}`,label:'正确混合后的 sRGB 值',value:linear.toFixed(4),detail:'下方灰阶：编码等间距 / 线性亮度等间距'};}else{const u=p.aperture;b.line([-2,-1.7],[-2,1.7],C.purple);b.line([0,-1.7],[0,1.7],C.mint);b.line([2.4,-1.7],[2.4,1.7],C.muted);const near=[.9,.66],far=[2.4,-.74];
  for(const [point,color,name] of [[near,C.orange,'近点'],[far,C.purple,'远点']]){
    const s=lightFieldProjection(u,point);
    b.line([-2,u],point,color);
    b.circle(...point,.075,color,true);
    b.circle(0,s,.06,color,true);
    label([point[0],point[1]+.24],name);
  }
  b.circle(-2,u,.07,C.purple,true);
  label([-2,1.95],'孔径平面 u','purple');label([0,1.95],'图像平面 s','mint');
  r.stats={primary:'二维截面 L(u,s) · 双平面参数化',label:'当前孔径位置 u',value:u.toFixed(2),
    detail:'图像平面交点　近 s = '+lightFieldProjection(u,near).toFixed(3)+' · 远 s = '+lightFieldProjection(u,far).toFixed(3)};}}
 if(id===21){const t=p.time,s=p.easing==='smooth'?3*t*t-2*t*t*t:t;const forward=a=>{const elbow=[Math.cos(a)*1.25,Math.sin(a)*1.25];return [elbow,add(elbow,[Math.cos(a+rad(p.angle))*.9,Math.sin(a+rad(p.angle))*.9])];};if(p.trail)b.polyline(Array.from({length:100},(_,i)=>forward(rad(-60+i/99*120))[1]),lineColor(C.mint));const [elbow,end]=forward(rad(-60+s*120));b.line([0,0],elbow,C.purple);b.line(elbow,end,C.mint);[[[0,0],C.purple],[elbow,C.purple],[end,C.mint]].forEach(([pt,c])=>{b.circle(...pt,.10,c,true);b.circle(...pt,.16,mul(c,.3));});label([end[0],end[1]+.27],'末端','mint');label([-.55,-.3],'固定基座','purple');r.stats={primary:`t = ${t.toFixed(3)} → s(t) = ${s.toFixed(3)}`,label:'末端世界坐标',value:`(${end[0].toFixed(2)}, ${end[1].toFixed(2)})`,detail:`θ₁ = ${(-60+s*120).toFixed(1)}° · θ₂ = ${p.angle}°`};}
 if(id===22){const sim=state.sim??{explicit:[1,0],symplectic:[1,0],time:0,history:[]};b.line([-2.7,.65],[2.7,.65],C.grid);b.line([-2.7,-.65],[2.7,-.65],C.grid);for(const [method,y,c]of [['explicit',.65,C.orange],['symplectic',-.65,C.mint]]){const x=clamp(sim[method][0],-2.6,2.6);const pts=[[-2.8,y]];for(let i=1;i<27;i++)pts.push([-2.8+(x+2.8)*i/28,y+(i%2?-.08:.08)]);pts.push([x,y]);b.polyline(pts,method===p.method?c:mul(c,.45));b.circle(x,y,.13,c,true);label([-1.8,y+.4],method==='explicit'?'显式 Euler':'半隐式 Euler',method==='explicit'?'orange':'mint');label([x,y-.32],`x=${sim[method][0].toFixed(2)}`);}
  const [x,v]=sim[p.method],energy=.5*v*v+.5*p.stiffness*x*x,ratio=energy/(.5*p.stiffness);r.stats={primary:`模拟时间 ${sim.time.toFixed(3)} s`,label:'机械能 / 初始机械能',value:ratio.toFixed(3),detail:sim.stopped?'位置或速度超过保护阈值，已暂停。请回到初值或减小步长。':`Δt√k = ${(p.dt*Math.sqrt(p.stiffness)).toFixed(3)} · 无阻尼半隐式稳定阈值 < 2`};
 }
 r.batch(b);
}
const objects=[{p:[-1.8,.8],r:.3},{p:[-1.4,-.4],r:.37},{p:[-.65,1.15],r:.25},{p:[-.5,-1.1],r:.3},{p:[.45,.55],r:.4},{p:[.7,-.65],r:.23},{p:[1.6,1],r:.27},{p:[1.7,-.75],r:.45}];
function buildBVH(items){const lo=[0,1].map(i=>Math.min(...items.map(c=>c.p[i]-c.r))),hi=[0,1].map(i=>Math.max(...items.map(c=>c.p[i]+c.r)));if(items.length===1)return {lo,hi,items};const axis=hi[0]-lo[0]>hi[1]-lo[1]?0:1,sorted=[...items].sort((a,b)=>a.p[axis]-b.p[axis]),middle=Math.floor(sorted.length/2);return {lo,hi,children:[buildBVH(sorted.slice(0,middle)),buildBVH(sorted.slice(middle))]};}
const bvh=buildBVH(objects);
export function updateSimulation(sim,p,elapsed,singleStep=false){
 if(!singleStep)sim.accumulator+=Math.min(elapsed,.05);
 const count=singleStep?1:Math.min(20,Math.floor((sim.accumulator+1e-12)/p.dt));
 for(let i=0;i<count&&!sim.stopped;i++){
  sim.explicit=springStep(...sim.explicit,p.dt,p.stiffness,p.damping,'explicit');
  sim.symplectic=springStep(...sim.symplectic,p.dt,p.stiffness,p.damping,'symplectic');
  sim.time+=p.dt;
  if(!singleStep)sim.accumulator=Math.max(0,sim.accumulator-p.dt);
  if([...sim.explicit,...sim.symplectic].some(x=>!Number.isFinite(x)||Math.abs(x)>15))sim.stopped=true;
 }
 return sim;
}
export const newSimulation=()=>({explicit:[1,0],symplectic:[1,0],time:0,accumulator:0,stopped:false});
