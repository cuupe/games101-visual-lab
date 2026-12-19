import React from 'react';
import {bezier} from './math.js';

const purple='#a69bff', mint='#73e2bd', orange='#ffab6b', grid='#263a52';
const range=n=>Array.from({length:n},(_,i)=>i);

function line(x1,y1,x2,y2,color=grid,dashed=false){
  return <line {...{x1,y1,x2,y2}} stroke={color} strokeWidth={color===grid?1:1.5}
    strokeDasharray={dashed?'4 4':undefined}/>;
}
function dot(x,y,color,r=3){
  return <circle cx={x} cy={y} fill={color} r={r}/>;
}
function label(x,y,text,color='#dce6f6',anchor='middle'){
  return <text x={x} y={y} fill={color} textAnchor={anchor}>{text}</text>;
}

function footprint(dx){
  // The two columns of J have the same length even as the included angle changes.
  const dy=Math.sqrt(100-dx*dx);
  const x=159+9*dx, y=142-9*dy;
  return {
    art:<>
      {label(68,22,'正交足迹',purple)}
      {label(249,22,dx===0?'正交足迹':dy===0?'共线足迹':'倾斜足迹',mint)}
      {range(11).map(i=><g key={i}>
        {line(23,52+i*9,113,52+i*9)}{line(23+i*9,52,23+i*9,142)}
        {line(159,52+i*9,339,52+i*9)}{i>0&&line(249+i*9,52,249+i*9,142)}{line(159+i*9,52,159+i*9,142)}
      </g>)}
      <rect x="23" y="52" width="90" height="90" fill={purple} fillOpacity=".21" stroke={purple} strokeWidth="2"/>
      <polygon points={`159,142 249,142 ${x+90},${y} ${x},${y}`}
        fill={mint} fillOpacity=".18" stroke={mint} strokeWidth="2"/>
      {line(x,y,x,142,orange,true)}
      {dot(159,142,mint)}{dot(x,y,orange)}
      {label(68,170,'面积 100')}
      {label(249,170,'面积 '+(10*dy).toFixed(1))}
    </>,
    result:'两条边都长 10 纹素，高为 '+dy.toFixed(2)+'，面积为 '+(10*dy).toFixed(1)+' 平方纹素。两组的层级 D 都约为 3.322。',
  };
}

function union(k){
  const center=.15-k/4;
  const halfGap=k<=.3 ? .15 : Math.sqrt(Math.max(0,k*center));
  const neck=Math.sqrt(Math.max(0,(.85+k/4)**2-1));
  // Solve the upper zero contour on one side, using symmetry for the other quadrants.
  const upper=range(101).map(i=>{
    const x=halfGap+(1.85-halfGap)*(1-Math.cos(i*Math.PI/100))/2;
    let lo=0,hi=1;
    for(let j=0;j<18;j++){
      const y=(lo+hi)/2;
      const a=Math.hypot(x-1,y)-.85, b=Math.hypot(x+1,y)-.85;
      const correction=k>0?Math.max(0,k-Math.abs(a-b))**2/(4*k):0;
      if(Math.min(a,b)-correction>0)hi=y;
      else lo=y;
    }
    return [x*78,lo*78];
  });
  const lower=upper.slice().reverse().map(([x,y])=>[x,-y]);
  const half=[...upper,...lower];
  const open=center>0;
  return {
    art:<>
      {label(180,17,'球心间距 2　·　半径 0.85')}
      {[-1,1].map(side=><g key={side}>
        <g transform={`translate(180 94) scale(${side} 1)`}>
          <polyline points={half.map(p=>p.join(',')).join(' ')} fill={mint} fillOpacity=".15" stroke={mint} strokeWidth="2"/>
        </g>
        <circle cx={180+78*side} cy="94" r={.85*78} fill="none" stroke={purple} strokeDasharray="4 4"/>
        {dot(180+78*side,94,purple)}
      </g>)}
      {line(180,24,180,164,grid,true)}
      {open?line(180-78*halfGap,94,180+78*halfGap,94,orange):line(180,94-78*neck,180,94+78*neck,orange)}
      {dot(180,94,orange,2.5)}
      {label(180,181,open?'空隙 '+(2*halfGap).toFixed(3):neck>0?'连接宽度 '+(2*neck).toFixed(3):'首次接触',orange)}
    </>,
    result:'中点场值为 '+center.toFixed(4)+'，'+(open?'两球仍分离。':neck>0?'截面已连通，连接宽度约为 '+(2*neck).toFixed(3)+'。':'两个零级面在中点相接。'),
  };
}

const controls=[[0,0],[0,4],[4,4],[4,0]];
const screen=([x,y])=>[114+x*33,161-y*33];
const coords=points=>points.map(p=>screen(p).join(',')).join(' ');
function splitCurve(t){
  const {point,levels:[p,q,r]}=bezier(controls,t);
  const left=[p[0],q[0],r[0],point],right=[point,r[1],q[2],p[3]];
  return {
    art:<>
      <polyline points={coords(p)} fill="none" stroke={grid} strokeDasharray="4 3" strokeWidth="2"/>
      {[left,right].map((points,i)=>{
        const color=i===0?purple:mint;
        return <g key={i} fill="none" stroke={color}>
          <polyline points={coords(points)} strokeDasharray="4 3" strokeWidth="1.5"/>
          <path d={'M'+coords(points.slice(0,1))+' C'+coords(points.slice(1))} strokeWidth="3"/>
          {points.map((pt,j)=><g key={j}>{dot(...screen(pt),color)}</g>)}
        </g>;
      })}
      {dot(...screen(point),orange,5)}
      {label(180,18,'分段点 S',orange)}
      {label(53,85,'左段',purple)}{label(53,105,'0 → '+t.toFixed(2))}
      {label(306,85,'右段',mint)}{label(306,105,t.toFixed(2)+' → 1')}
      {label(114,180,'起点')}{label(246,180,'终点')}
    </>,
    result:'分段点 S = ('+point[0].toFixed(3)+', '+point[1].toFixed(3)+')。保持原速度时，左段应占总时长的 '+Math.round(t*100)+'%。',
  };
}

function shadowError(n){
  const peak=1.25*8/(2*n*24.9), bias=.0007;
  // Each interval shows the same sloped plane referenced to its nearest texel center.
  const base=97, amplitude=peak*39000, threshold=base-bias*39000;
  const fraction=Math.max(0,(1-bias/peak)/2);
  return {
    art:<>
      {label(27,21,'深度差 Δz',mint,'start')}{label(332,21,'偏移 0.0007',orange,'end')}
      {line(30,base,330,base)}{label(18,base+4,'0')}
      {range(6).map(i=>{
        const x=30+i*50;
        return <g key={i}>
          {line(x,31,x,163)}
          {line(x,base+amplitude,x+50,base-amplitude,mint)}
          {dot(x+25,base,mint,2)}
          {fraction>0&&<polygon points={`${x+50-50*fraction},${threshold} ${x+50},${base-amplitude} ${x+50},${threshold}`}
            fill={orange} fillOpacity=".7"/>}
        </g>;
      })}
      {line(330,31,330,163)}
      {line(30,threshold,330,threshold,orange,true)}
      {label(180,180,'沿坡面连续取 6 行纹素')}
    </>,
    result:'最大深度差约为 '+peak.toFixed(6)+'。只考虑坡度，约有 '+(fraction*100).toFixed(1)+'% 的区间会误判成阴影。',
  };
}

function triangleHit(ox){
  const x=ox+1, u=x/2, v=.25, w=1-u-v;
  const inside=u>=0&&w>=0;
  const px=62+x*42,py=157-.75*42;
  const vertices=[[62,157],[146,157],[62,31]];
  return {
    art:<>
      <polygon points="62,157 146,157 62,31" fill={purple} fillOpacity=".15" stroke={purple} strokeWidth="2"/>
      {line(29,py,174,py,grid,true)}
      {vertices.map(([vx,vy],i)=><g key={i}>
        {line(vx,vy,px,py,inside?mint:orange,true)}
        {dot(vx,vy,purple)}
      </g>)}
      {label(62,177,'A')}{label(146,177,'B')}{label(62,21,'C')}
      {dot(px,py,inside?mint:orange,4)}
      <rect x={px-6} y={py-21} width="12" height="13" rx="2" fill="#0b1522"/>
      {label(px,py-10,'P',inside?mint:orange)}
      {label(270,21,'重心权重')}
      {[w,u,v].map((weight,i)=>{
        const y=48+45*i,color=weight<0?orange:mint;
        return <g key={i}>
          {label(270,y,'ABC'[i]+'　'+weight.toFixed(3),color)}
          {line(212,y+10.5,338,y+10.5)}
          {line(251,y+4,251,y+17)}
          <rect x={251+Math.min(0,weight)*66} y={y+7} width={Math.abs(weight)*66} height="7" rx="2" fill={color}/>
        </g>;
      })}
    </>,
    result:'t = 1，平面交点 P = ('+x.toFixed(2)+', 0.75, 0)。'+(inside?'三个权重都非负，命中三角形。':'出现负权重，只击中延伸平面。'),
  };
}

function splitCost(cost){
  const balanced=8*80/96+cost, sparse=5+cost;
  const verdict=sparse<8?'二加六最省。':sparse===8?'二加六与原叶子持平。':'保留原叶子更省。';
  return {
    art:<>
      {dot(94,18,purple,4)}{label(130,22,'图元求交')}
      {dot(209,18,orange,4)}{label(245,22,'子盒开销')}
      {range(7).map(i=><g key={i}>
        {line(70+40*i,37,70+40*i,158,i===4?mint:grid,i===4)}
        {label(70+40*i,178,2*i,i===4?mint:'#aabbd1')}
      </g>)}
      {[8,balanced,sparse].map((total,i)=>{
        const y=53+i*43, extra=i===0?0:cost, primitive=total-extra;
        return <g key={i}>
          {label(59,y+4,['原叶子','4 + 4','2 + 6'][i],'#dce6f6','end')}
          <rect x="70" y={y-8} width={20*primitive} height="16" fill={purple}/>
          <rect x={70+20*primitive} y={y-8} width={20*extra} height="16" fill={orange}/>
          <rect x={75+total*20} y={y-9} width="39" height="18" fill="#0b1522"/>
          {label(77+total*20,y+4,total.toFixed(2),'#dce6f6','start')}
        </g>;
      })}
    </>,
    result:'均分代价为 '+balanced.toFixed(2)+'，二加六代价为 '+sparse.toFixed(2)+'，原叶子为 8。'+verdict,
  };
}

function diskLamp(scale){
  const height=scale*Math.sqrt(3), lampY=150-height*35;
  const sin=1/Math.hypot(height,1), radius=66*sin;
  const outgoing=1.6*sin*sin;
  return {
    art:<>
      <polygon points={`65,${lampY} 135,${lampY} 100,150`} fill={orange} fillOpacity=".22" stroke={orange}/>
      {line(100,lampY,100,150,purple,true)}
      <rect x="65" width="70" height="6" y={lampY-5} rx="3" fill={orange}/>
      {line(28,150,172,150,mint)}
      {dot(100,150,mint,4)}
      {label(100,174,'桌面中心 P')}
      {label(100,lampY-10,'圆盘灯',orange)}
      {line(49,lampY,49,150,grid)}
      {label(42,(lampY+150)/2+4,'h',purple,'end')}
      <circle cx="267" cy="85" r="66" fill="none" stroke={grid} strokeWidth="2"/>
      <circle cx="267" cy="85" r={radius} fill={orange} fillOpacity=".22" stroke={orange}/>
      {line(267,85,267+radius,85,orange)}
      {dot(267,85,orange,2)}
      {label(267,174,'半球俯视投影')}
    </>,
    result:'灯高 '+height.toFixed(3)+' 米，圆锥半角 '+(Math.asin(sin)*180/Math.PI).toFixed(1)+'°，桌面中心出射辐亮度约为 '+outgoing.toFixed(3)+' W/(m²·sr)。',
  };
}

const samples=range(256).map(i=>{
  // One radial stratum per point. A golden-angle sequence makes the density easy to see.
  const u=(i+.5)/256,phi=i*Math.PI*(3-Math.sqrt(5));
  return {u,x:Math.cos(phi),y:Math.sin(phi)};
});
function sampleDisk(radius){
  const counts=[0,0];
  const disks=[90,270].map((cx,i)=>{
    const points=samples.map(({u,x,y},j)=>{
      const r=i===0?Math.sqrt(u):u;
      const hit=r<=radius;
      if(hit)counts[i]++;
      return <circle key={j} cx={cx+63*r*x} cy={95+63*r*y} r="1.55" fill={hit?orange:'#7b8da8'}/>;
    });
    return <g key={i}>
      {label(cx,19,i===0?'均匀面积  r = √U':'均匀半径  r = U',i===0?mint:purple)}
      <circle cx={cx} cy="95" r="63" fill="none" stroke={grid}/>
      <circle cx={cx} cy="95" r={radius*63} fill={orange} fillOpacity=".11" stroke={orange}/>
      {points}
      {label(cx,179,'命中 '+counts[i]+' / '+samples.length)}
    </g>;
  });
  const [area,radial]=counts.map(n=>(1.6*n/samples.length).toFixed(3));
  return {
    art:<>{disks}</>,
    result:'每条命中路径都计 1.6 时，均匀面积的估计为 '+area+'，直接用随机数作半径则为 '+radial+'。图中按等概率分层取样。',
  };
}

export const middleFigures={
  9:{label:'第二条边的水平分量',min:0,max:10,step:.1,start:8,unit:' 纹素',draw:footprint},
  10:{label:'平滑半径 k',min:0,max:1,step:.05,start:.8,unit:'',draw:union},
  11:{label:'分段参数 t',min:.05,max:.95,step:.05,start:.25,unit:'',draw:splitCurve},
  12:{label:'阴影图行数 N',min:128,max:1024,step:128,start:128,unit:' 行',draw:shadowError},
  13:{label:'射线起点的横坐标',min:-1.5,max:1.5,step:.05,start:-.5,unit:'',draw:triangleHit},
  14:{label:'测试两个子盒的开销',min:0,max:5,step:.25,start:2,unit:'',draw:splitCost},
  15:{label:'灯高相对初值',min:.25,max:2,step:.05,start:1,unit:' 倍',draw:diskLamp},
  16:{label:'灯在单位圆盘的投影半径',min:.125,max:1,step:.125,start:.5,unit:'',draw:sampleDisk},
};
