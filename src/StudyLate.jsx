import React from 'react';
import {rad} from './math.js';

const violet='#a69bff', mint='#73e2bd', orange='#ffab6b', grid='#263a52', ink='#0b1522';
const center='middle';

function Dot({x,y,color,r=4}) {
  return <circle cx={x} cy={y} r={r} fill={color} stroke={ink} strokeWidth="1.25"/>;
}

function Curve({start,end,x,y,color}) {
  const points=Array.from({length:101},(_,i)=>{
    const t=start+(end-start)*i/100;
    return [x(t),y(t)].join(',');
  });
  return <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="2.25"/>;
}

function reflection(angle) {
  const total=a=>0.30+4*Math.PI*Math.sin(rad(a))**2;
  const x=a=>194+7*a, y=a=>152-65*total(a);
  const dx=104*Math.sin(rad(angle)), tip=140-104*Math.cos(rad(angle));
  const ratio=total(angle);
  return {
    art:<>
      <text x="82" y="19" textAnchor={center}>出射锥截面</text>
      <path d="M16 140H148 M82 140V28" stroke={grid} strokeWidth="1.5" fill="none"/>
      <path d={`M82 140L${82-dx} ${tip} A104 104 0 0 1 ${82+dx} ${tip}Z`}
        stroke={violet} strokeWidth="2" fill={violet} fillOpacity=".22"/>
      <path d="M82 140V28" stroke={mint} strokeDasharray="3 3"/>
      <text x="82" y="170" textAnchor={center}>半角 {angle}°</text>
      <text x="264" y="19" textAnchor={center}>总反射率</text>
      <rect x="194" y="87" width="140" height="65" fill={mint} opacity=".07"/>
      <path d="M194 30V152H334" stroke={grid} fill="none" strokeWidth="1.5"/>
      <path d="M194 87H334" stroke={orange} strokeDasharray="4 3"/>
      <text x="184" y="91" textAnchor="end">1</text>
      <text x="194" y="172" textAnchor={center}>0°</text>
      <text x="334" y="172" textAnchor={center}>20°</text>
      <Curve start={0} end={20} x={x} y={y} color={violet}/>
      <path d={`M${x(angle)} 152V${y(angle)}`} stroke={mint}/>
      <Dot x={x(angle)} y={y(angle)} color={ratio>1?orange:mint} r={5}/>
    </>,
    result:`总反射率为 ${ratio.toFixed(3)}，${ratio>1?'超过入射功率的 '+((ratio-1)*100).toFixed(1)+'%，违反守恒条件。':'没有超过入射功率，满足守恒条件。'}`,
  };
}

function fog(distance) {
  const luminance=(d,wall)=>0.4+(wall-0.4)*Math.exp(-0.5*d);
  const x=d=>42+48*d, y=L=>154-140*L;
  const white=luminance(distance,0.9), black=luminance(distance,0.1);
  return {
    art:<>
      <path d="M42 15V154H330" fill="none" stroke={grid} strokeWidth="1.5"/>
      <path d="M42 98H330" stroke={mint} strokeDasharray="4 3"/>
      {[0.9,0.4,0.1].map(v=><text key={v} x="32" y={y(v)+4} textAnchor="end">{v}</text>)}
      {[0,3,6].map(d=><text key={d} x={x(d)} y="174" textAnchor={center}>{d} m</text>)}
      <path d={`M${x(distance)} 26V154`} stroke={mint} strokeOpacity=".55"/>
      {[[0.9,orange],[0.1,violet]].map(([wall,color])=><g key={wall}>
        <Curve start={0} end={6} x={x} y={d=>y(luminance(d,wall))} color={color}/>
        <Dot x={x(distance)} y={y(luminance(distance,wall))} color={color}/>
      </g>)}
      <Dot x={109} y={38} color={orange}/>
      <text x="155" y="42" textAnchor={center}>白墙逐渐变暗</text>
      <Dot x={174} y={134} color={violet}/>
      <text x="220" y="138" textAnchor={center}>黑墙逐渐变亮</text>
    </>,
    result:`白墙和黑墙的辐亮度分别为 ${white.toFixed(3)} 和 ${black.toFixed(3)}，差值保留了原来的 ${(125*(white-black)).toFixed(1)}%。`,
  };
}

function focusPair(focus) {
  const blur=(s,u)=>0.60*Math.abs(1/u-1/s)/(2-1/s);
  const x=s=>44+188*(s-1.5), y=c=>149-700*c;
  const near=blur(focus,1.5), far=blur(focus,3);
  return {
    art:<>
      <text x="185" y="18" textAnchor={center}>弥散圆直径随对焦距离变化</text>
      <path d="M44 32V149H326" fill="none" stroke={grid}/>
      {[0,0.05,0.10,0.15].map(c=><g key={c}>
        <path d={`M44 ${y(c)}H326`} stroke={grid}/>
        <text x="36" y={y(c)+4} textAnchor="end">{c.toFixed(2)}</text>
      </g>)}
      {[1.5,2,2.5,3].map(s=><text key={s} x={x(s)} y="171" textAnchor={center}>{s.toFixed(1)}</text>)}
      <path d={`M${x(focus)} 32V149`} stroke={mint} strokeDasharray="3 3"/>
      {[[1.5,orange],[3,violet]].map(([u,color])=><g key={u}>
        <Curve start={1.5} end={3} x={x} y={s=>y(blur(s,u))} color={color}/>
        <Dot x={x(focus)} y={y(blur(focus,u))} color={color}/>
      </g>)}
      <Dot x={231} y={54} color={orange}/><text x="241" y="58">近展品</text>
      <Dot x={239} y={119} color={violet}/><text x="249" y="123">远展品</text>
    </>,
    result:`近处光斑直径 ${near.toFixed(4)}，远处 ${far.toFixed(4)}。${Math.abs(near-far)<1e-8?'两者相等，较大光斑达到最小值。':near>far?'焦点向近处移可改善近展品。':'焦点向远处移可改善远展品。'}`,
  };
}

function gamut(t) {
  // Equal x/y scale. The three corners, white and target all have X+Y+Z=1.
  const point=(x,y)=>[8+255*x,194-255*y];
  const corners=[point(0.60,0.30),point(0.30,0.60),point(0.15,0.15)];
  const goal=point(0.24,0.66), white=point(0.35,0.35);
  const [x,y]=point(0.24+0.11*t,0.66-0.31*t);
  const weights=[-0.2,1.2,0].map(w=>w*(1-t)+t/3);
  const inside=weights[0]>=-1e-8;
  return {
    art:<>
      <polygon points={corners.join(' ')} fill={mint} fillOpacity=".10" stroke={mint} strokeWidth="1.5"/>
      <line x1={goal[0]} y1={goal[1]} x2={white[0]} y2={white[1]} stroke={violet} strokeDasharray="3 3"/>
      {corners.map(([cx,cy],i)=><Dot key={i} x={cx} y={cy} color={[orange,mint,violet][i]}/>)}
      <Dot x={white[0]} y={white[1]} color="white"/>
      <Dot x={goal[0]} y={goal[1]} color={orange}/>
      <circle cx={x} cy={y} r="6" stroke={inside?mint:orange} strokeWidth="2" fill="none"/>
      <text x="169" y="122">R</text><text x="97" y="44">G</text><text x="28" y="161">B</text>
      <text x="31" y="22">目标</text><text x="110" y="103">白点</text>
      <text x="102" y="177" textAnchor={center}>xy 色度图</text>
      <text x="270" y="22" textAnchor={center}>三基色权重</text>
      <path d="M232 40V162" stroke="#97acc9"/>
      {weights.map((w,i)=>{
        const row=55+44*i, width=84*w;
        return <g key={i}>
          <text x="194" y={row+5}>{'RGB'[i]}</text>
          <path d={`M212 ${row}H337`} stroke={grid}/>
          <rect x={232+Math.min(0,width)} y={row-5} width={Math.abs(width)} height="10" fill={[orange,mint,violet][i]}/>
          <text x="284" y={row-10} textAnchor={center}>{Math.abs(w)<1e-8?'0.000':w.toFixed(3)}</text>
        </g>;
      })}
      <text x="232" y="176" textAnchor={center}>0</text>
    </>,
    result:`混入 ${(100*t).toFixed(1)}% 白点后，${inside?'各权重均非负，色度进入显示器色域。':'红色权重仍为负，无法仅靠调暗实现匹配。'}`,
  };
}

function arm(angle) {
  const a=rad(angle), retreat=0.9*(1-Math.cos(a)), rise=0.9*Math.sin(a);
  const tipX=188-80*retreat, tipY=95-80*rise;
  return {
    art:<>
      <text x="97" y="18" textAnchor={center}>第一关节固定</text>
      <path d="M16 95H188 M188 27V163" stroke="#7089a4" strokeDasharray="3 3"/>
      <path d="M152 32.65A72 72 0 0 1 152 157.35" stroke={grid} strokeWidth="2.5" fill="none"/>
      <path d={`M188 95V${tipY}H${tipX}`} stroke={orange} strokeWidth="1.5" fill="none"/>
      <path d="M16 95H116" stroke={violet} strokeWidth="5"/>
      <line x1="116" y1="95" x2={tipX} y2={tipY} stroke={mint} strokeWidth="4"/>
      <Dot x={16} y={95} color={violet} r={6}/><Dot x={116} y={95} color={violet} r={6}/>
      <Dot x={tipX} y={tipY} color={mint} r={5}/>
      <text x="66" y="83" textAnchor={center}>1.25</text>
      <text x="125" y="178" textAnchor={center}>末端轨迹与切线</text>
      {[[retreat,'水平回缩',orange],[rise,'竖直位移',mint]].map(([v,label,color],i)=>{
        const row=71+74*i;
        return <g key={i}>
          <text x="278" y={row-24} textAnchor={center}>{label} {v.toFixed(3)}</text>
          <path d={`M213 ${row}H343 M278 ${row-10}v20`} stroke="#668099"/>
          <line x1="278" y1={row} x2={278+80*v} y2={row} stroke={color} strokeWidth="7"/>
        </g>;
      })}
    </>,
    result:`末端到达 (${(2.15-retreat).toFixed(3)}, ${rise.toFixed(3)})。试试相反的角度，观察水平回缩量是否改变。`,
  };
}

function stepSize(h) {
  const x=t=>45+1420*t, y=u=>40+360*(1-u);
  const error=4*h*h;
  return {
    art:<>
      {[[46,'一个整步',orange],[147,'两个半步',mint],[251,'解析位置',violet]].map(([cx,name,c])=><g key={cx}>
        <Dot x={cx} y={15} color={c}/><text x={cx+10} y="19">{name}</text>
      </g>)}
      {[1,0.9,0.8,0.7].map(v=><g key={v}>
        <path d={`M45 ${y(v)}H329`} stroke={grid}/>
        <text x="34" y={y(v)+4} textAnchor="end">{v.toFixed(1)}</text>
      </g>)}
      <path d="M45 31V156H329" stroke={grid} fill="none"/>
      {[0,0.1,0.2].map(t=><text key={t} x={x(t)} y="176" textAnchor={center}>{t.toFixed(1)} s</text>)}
      <path d={`M${x(h)} 31V156`} stroke="#8ca3c0" strokeDasharray="3 3"/>
      <Curve start={0} end={0.2} x={x} y={t=>y(Math.cos(4*t))} color={violet}/>
      <path d={`M45 40H${x(h)}`} stroke={orange} strokeWidth="2.5"/>
      <path d={`M45 40H${x(h/2)}L${x(h)} ${y(1-error)}`} stroke={mint} strokeWidth="2" fill="none"/>
      <Dot x={x(h)} y={40} color={orange}/>
      <Dot x={x(h)} y={y(1-error)} color={mint}/>
      <Dot x={x(h)} y={y(Math.cos(4*h))} color={violet}/>
    </>,
    result:`两个半步后的位移为 ${(1-error).toFixed(4)}，与整步相差 ${error.toFixed(4)}。${error>0.02?'超过 0.02，应缩短试算区间。':'符合 0.02 容差，可接受半步路线。'}`,
  };
}

export const lateFigures = {
  17:{label:'高光半角',min:1,max:20,step:0.5,start:10,unit:'°',draw:reflection},
  18:{label:'雾层厚度',min:0,max:6,step:0.1,start:2,unit:'m',draw:fog},
  19:{label:'对焦距离',min:1.5,max:3,step:0.05,start:2,unit:'',draw:focusPair},
  20:{label:'白点混合权重',min:0,max:1,step:0.025,start:0.375,unit:'',draw:gamut},
  21:{label:'第二关节角',min:-60,max:60,step:1,start:12,unit:'°',draw:arm},
  22:{label:'整步时长',min:0.02,max:0.2,step:0.01,start:0.10,unit:'s',draw:stepSize},
};
