import React from 'react';

const purple='#a69bff', mint='#73e2bd', orange='#ffab6b', grid='#263a52', white='#dae5f6';
const line=(x1,y1,x2,y2,stroke=grid,width=1,dash)=>(
  <line {...{x1,y1,x2,y2,stroke}} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round"/>
);
const dot=(cx,cy,fill=orange,r=4)=>(
  <circle {...{cx,cy,fill,r}} stroke="#0b1522" strokeWidth="1.5"/>
);
const label=(x,y,content,fill=white,anchor='middle')=>(
  <text {...{x,y,fill}} textAnchor={anchor}>{content}</text>
);
const series=(n,fn)=>Array.from({length:n},(_,i)=><g key={i}>{fn(i)}</g>);
const fmt=n=>(Math.abs(n)<.0005?0:n).toFixed(3);

function visibility(d){
  // Side view along y. Both the camera ray and the cards are drawn in x,−z.
  const y=x=>100-34*x;
  const seesPurple=d<=.75;
  const hitX=seesPurple?160:296,hitY=y(seesPurple ? .25 : .5);
  return {
    art:<>
      {line(22,100,336,100,grid,1.5,'4 4')}
      {line(92,y(-1),92,y(1),white,2)}
      {series(9,i=>line(88,y(-1+i/4),96,y(-1+i/4),white))}
      {line(296,y(-2),296,y(2),mint,6)}
      {line(160,y(d-.5),160,y(d+.5),purple,6)}
      {line(24,100,296,y(.5),orange,1.5,'4 4')}
      {line(24,100,hitX,hitY,orange,2.5)}
      {dot(24,100,white,5)}{dot(92,y(.125),orange,3)}{dot(hitX,hitY,orange,5)}
      {label(25,122,'相机')}{label(92,154,'成像面')}
      {label(160,21,'紫卡 · 2',purple)}{label(296,21,'绿卡 · 4',mint)}
      {label(220,168,'橙线为样本射线',orange)}
    </>,
    result:d===.75?'射线恰好压在紫卡左边界 x = 0.25，本图约定接收边界。':
      '紫卡左边界 x = '+fmt(d-.5)+'，射线在此处经过 x = 0.25，先遇到'+(seesPurple?'紫卡。':'绿卡。'),
  };
}

function oblique(height){
  const v=height/.8,u=.5-.6*v;
  const ox=110,oy=155,s=50;
  const ax=ox+s*u,bx=ox+s*.6*v,dy=oy-height*s;
  return {
    art:<>
      {series(6,i=>line(30,oy-i*25,210,oy-i*25))}
      {series(8,i=>line(35+i*25,25,35+i*25,oy))}
      {line(20,oy,215,oy,white)}{line(ox,oy,ox,17,white,1,'3 4')}
      {line(ox,oy,ox+97.5,25,mint,1.3,'4 4')}
      {line(bx,dy,ox+25,dy,purple,1.6,'4 4')}
      {line(ox,oy,ax,oy,purple,4)}
      {line(ax,oy,ox+25,dy,mint,4)}
      {line(ox,oy,ox+25,dy,orange,2)}
      {dot(ox,oy,white)}{dot(ax,oy,purple)}{dot(ox+25,dy)}
      {label(ox,177,'原点')}{label(205,177,'a',purple)}{label(216,22,'b',mint)}
      {label(241,47,'沿 a 走',purple,'start')}{label(241,68,fmt(u)+' 格',white,'start')}
      {label(241,109,'沿 b 走',mint,'start')}{label(241,130,fmt(v)+' 格',white,'start')}
    </>,
    result:'目标 (0.5, '+height.toFixed(1)+') 在 a 上的投影始终是 0.5，沿 a 的格数却是 '+fmt(u)+'。',
  };
}

function sticker(u){
  const x=3.25-2*u;
  return {
    art:<>
      {label(76,22,'局部坐标')}{label(266,22,'仿射变换后')}
      <rect x="24" y="42" width="104" height="104" stroke={purple} fill={purple} fillOpacity=".16"/>
      <polygon points="290,146 198,146 244,54 336,54" stroke={mint} fill={mint} fillOpacity=".15"/>
      {series(3,i=>{
        const t=(i+1)/4;
        return <>
          {line(24+104*t,42,24+104*t,146,purple,1,'2 4')}
          {line(198+92*t,146,244+92*t,54,mint,1,'2 4')}
        </>;
      })}
      {line(24,120,128,120,orange,2)}{line(209.5,123,301.5,123,orange,2)}
      {line(143,97,179,97,white,2)}
      <path d="M172 90L179 97L172 104" stroke={white} strokeWidth="2" fill="none"/>
      {dot(24+104*u,120)}{dot(152+46*x,123)}
      {label(24,165,'A')}{label(128,165,'B')}{label(15,44,'C')}{label(137,44,'D')}
      {label(290,165,'A')}{label(198,165,'B')}{label(336,45,'C')}{label(244,45,'D')}
    </>,
    result:'保持 v = 0.25，u = '+u.toFixed(2)+' 映到 ('+x.toFixed(2)+', 1.50)。局部向右走，贴纸上的点向左走。',
  };
}

function depth(d){
  const D=x=>1.25-2.5/x;
  const a=x=>32+(x-2)*37,b=x=>32+D(x)*296;
  return {
    art:<>
      {label(32,20,'相机前方距离',purple,'start')}
      {label(328,178,'深度缓冲 D',mint,'end')}
      {series(5,i=>{
        const z=i*2+2;
        return <>
          {line(a(z),51,b(z),132,grid,1.5)}
          {label(a(z),42,z)}
        </>;
      })}
      {line(32,51,328,51,purple,3)}
      {line(32,132,328,132,mint,3)}
      {series(5,i=><>{line(32+i*74,128,32+i*74,136,mint,2)}{label(32+i*74,152,i/4)}</>)}
      {line(a(d),51,b(d),132,orange,2.5)}
      {dot(a(d),51)}{dot(b(d),132)}
      {label(328,20,'d = '+d.toFixed(1),orange,'end')}
      {label(32,178,'D = '+fmt(D(d)),orange,'start')}
    </>,
    result:'近面距离 2，远面距离 10。走完轴向范围的 '+((d-2)*12.5).toFixed(1)+'%，已用掉深度范围的 '+(D(d)*100).toFixed(1)+'%。',
  };
}

function sharedEdge(col){
  const E=3*(col-1),owner=E>=0?'ABC':'ACD';
  return {
    art:<>
      <path d="M30 164H174V20Z" fill={purple} fillOpacity=".22"/>
      <path d="M30 164V20H174Z" fill={mint} fillOpacity=".22"/>
      {series(4,i=><>{line(30+48*i,20,30+48*i,164,'#435974')}{line(30,20+i*48,174,20+i*48,'#435974')}</>)}
      {line(30,164,174,20,orange,2)}
      {series(9,i=>{
        const x=i%3,y=Math.floor(i/3);
        return dot(54+48*x,140-48*y,x>=y?purple:mint,5);
      })}
      <circle cx={54+48*col} cy="92" r="12" stroke={orange} strokeWidth="2" fill="none"/>
      {label(19,176,'A')}{label(184,176,'B')}{label(184,21,'C')}{label(19,21,'D')}
      {label(219,45,'ABC   6 个',purple,'start')}{label(219,68,'ACD   3 个',mint,'start')}
      {line(218,83,333,83)}
      {label(219,106,'当前像素中心',white,'start')}
      {label(219,127,'('+(col+.5)+', 1.5)',orange,'start')}
      {label(219,151,'归属 '+owner,orange,'start')}
    </>,
    result:'从 C 到 A 的边函数值为 '+E+'。'+(E===0?'中心压线，向下的 C → A 接收这个样本。':'中心在 '+owner+' 内部，该样本仅写一次。'),
  };
}

function filter(f){
  const x=t=>180+294*t,y=a=>95-61*a;
  const g=t=>Math.cos(2*Math.PI*f*t);
  const gMean=f===0?1:Math.sin(Math.PI*f)/(Math.PI*f);
  const sampled=.5*(g(.125)+g(.375));
  const points=Array.from({length:241},(_,i)=>{
    const t=i/240-.5;
    return x(t)+','+y(g(t));
  }).join(' ');
  return {
    art:<>
      {label(33,18,'精确平均 '+fmt(gMean),mint,'start')}
      {label(327,18,'四点平均 '+fmt(sampled),orange,'end')}
      {series(5,i=>line(33+i*73.5,34,33+i*73.5,156))}
      {series(3,i=><>{line(33,34+61*i,327,34+61*i)}{label(17,38+61*i,1-i)}</>)}
      <polyline points={points} stroke={purple} strokeWidth="2.5" fill="none"/>
      {line(33,y(gMean),327,y(gMean),mint,2)}
      {line(33,y(sampled),327,y(sampled),orange,2,'5 5')}
      {series(4,i=>{
        const t=(2*i-3)/8;
        return <>{line(x(t),95,x(t),y(g(t)),orange,1,'3 3')}{dot(x(t),y(g(t)))}</>;
      })}
      {label(33,177,'−0.5')}{label(180,177,'一个像素的宽度')}{label(327,177,'+0.5')}
    </>,
    result:'每像素 '+f.toFixed(2)+' 周期时，四点平均与精确平均的绝对误差为 '+fmt(Math.abs(sampled-gMean))+'。',
  };
}

function wall(x){
  const ratio=t=>Math.pow(1+t*t/4,-1.5);
  const points=Array.from({length:81},(_,i)=>(217+i*1.5)+','+(148-100*ratio(i/20))).join(' ');
  return {
    art:<>
      {label(42,56,'点光源',orange)}
      {line(42,76,42,148,white,1,'3 4')}
      {line(20,148,193,148,white,3)}
      {line(42+36*x,148,42+36*x,101,mint,2)}
      {line(42,76,42+36*x,148,orange,2)}
      {dot(42,76,orange,6)}{dot(42+36*x,148,mint,5)}
      {label(27,111,'2 m')}{label(103,172,'沿墙偏移 '+x.toFixed(1)+' m')}
      {label(277,28,'相对亮度',purple)}
      {series(3,i=>line(217,48+50*i,337,48+50*i))}
      {line(217,48,217,148,white)}{line(217,148,337,148,white)}
      <polyline points={points} stroke={purple} strokeWidth="2.5" fill="none"/>
      {line(217+x*30,148,217+x*30,148-100*ratio(x),mint,1.5,'3 4')}
      {dot(217+x*30,148-100*ratio(x),mint)}
      {label(205,52,'1')}{label(217,168,'0')}{label(277,168,'2')}{label(337,168,'4 m')}
    </>,
    result:'灯距该点 '+Math.sqrt(4+x*x).toFixed(2)+' m，入射余弦为 '+fmt(2/Math.sqrt(4+x*x))+'，线性亮度剩中心的 '+(100*ratio(x)).toFixed(1)+'%。',
  };
}

function seam(t){
  const direct=.98-.96*t, unwrapped=.98+.04*t;
  const repeat=unwrapped>=1?unwrapped-1:unwrapped;
  function strip(y,u,title){
    const x=30+300*u;
    return <>
      {label(30,y-17,title,white,'start')}{label(330,y-17,'u = '+fmt(u),orange,'end')}
      {series(60,i=>{
        const w=(Math.cos(2*Math.PI*(i+.5)/60)+1)/2;
        return <rect x={30+i*5} y={y} width="5.1" height="24"
          fill={'rgb('+Math.round(166-51*w)+','+Math.round(155+71*w)+','+Math.round(255-66*w)+')'}/>;
      })}
      {line(x,y-3,x,y+27,'#111c31',4)}{line(x,y-3,x,y+27,orange,2)}
      {dot(x,y+12,orange,5)}
      {label(30,y+42,'0')}{label(180,y+42,'0.5')}{label(330,y+42,'1')}
    </>;
  }
  return {
    art:<>
      {strip(38,direct,'直接插值 · 0.98 → 0.02')}
      {strip(128,repeat,'展开再重复 · 0.98 → 1.02')}
    </>,
    result:'插值权重为 '+t.toFixed(2)+' 时，直接插值得 '+fmt(direct)+'，沿接缝短路径则得到 '+fmt(unwrapped)+'，重复寻址后取 '+fmt(repeat)+'。',
  };
}

export const earlyFigures={
  1:{label:'紫卡向右移动',min:0,max:1.25,step:.05,start:0,unit:'',draw:visibility},
  2:{label:'目标高度',min:0,max:2.4,step:.1,start:2,unit:'',draw:oblique},
  3:{label:'局部横坐标 u',min:0,max:1,step:.01,start:.5,unit:'',draw:sticker},
  4:{label:'轴向距离 d',min:2,max:10,step:.1,start:6,unit:'',draw:depth},
  5:{label:'像素列号',min:0,max:2,step:1,start:1,unit:'',draw:sharedEdge},
  6:{label:'条纹频率',min:0,max:4,step:.05,start:.75,unit:' 周期/像素',draw:filter},
  7:{label:'沿墙偏移',min:0,max:4,step:.1,start:2,unit:' m',draw:wall},
  8:{label:'插值权重',min:0,max:1,step:.01,start:.5,unit:'',draw:seam},
};
