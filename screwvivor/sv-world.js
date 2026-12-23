// SCREWVIVOR island: map, art and drawing, shared by the phone, host and stream pages.
// The world is built the same way on every device, so only player positions travel over the network.
import {ALIAS} from './sv-sprites.js';
import {PROPS} from './sv-map.js';
/* Other people's movement: every update is stamped with the time it was sent. We draw them a moment in the past and
   slide exactly between the stamped spots, so network hiccups do not make anyone surge, stall or jitter. */
export function createTracks(now){
  const T={};
  const push=(u,q)=>{let p=T[u];const t=Number(q.t)||now();if(!p)p=T[u]={x:q.x,y:q.y,walk:0,lag:.3,b:[{t,x:q.x,y:q.y,m:0}],lt:0};
    p.face=q.f;p.work=q.w||null;const z=p.b[p.b.length-1];if(t<=z.t)return;const gap=t-z.t;
    if(gap<1700&&z.m)p.lag=Math.max(p.lag*.97,Math.min(1.35,(now()-z.t)/1000+.03));
    /* standing still sends nothing, so a long gap after a stop means they only just set off. A long gap in the middle of a walk is slow internet: keep gliding. */
    if(gap>420&&(!z.m||gap>=1700))p.b.push({t:t-(q.m||q.x!==z.x||q.y!==z.y?170:1),x:z.x,y:z.y,m:0});
    if(Math.hypot(q.x-z.x,q.y-z.y)>260)p.b=[];
    p.b.push({t,x:q.x,y:q.y,m:q.m?1:0});if(p.b.length>14)p.b.shift()};
  return{T,feed(all){for(const u in all||{})push(u,all[u])},
    step(u,dt){const p=T[u];if(!p)return null;p.dl=p.dl==null?p.lag:p.dl+(p.lag-p.dl)*Math.min(1,dt*1.5);const t=now()-p.dl*1000,b=p.b;while(b.length>2&&b[1].t<=t)b.shift();
      const A=b[0],B=b[1];let x=A.x,y=A.y;if(B){const k=Math.max(0,B.t>A.t?(t-A.t)/(B.t-A.t):1),e=k<=1?k:1+(B.m?Math.min(k-1,200/Math.max(60,B.t-A.t)):0);x=A.x+(B.x-A.x)*e;y=A.y+(B.y-A.y)*e}
      const j=Math.hypot(x-p.x,y-p.y)>200?1:1-Math.exp(-28*dt),ox=p.x,oy=p.y;p.x+=(x-p.x)*j;p.y+=(y-p.y)*j;const v=Math.hypot(p.x-ox,p.y-oy)/Math.max(.004,dt);
      p.v=(p.v||0)+((j===1?0:v)-(p.v||0))*Math.min(1,dt*14);p.moving=p.v>7;p.walk+=p.moving?p.v*dt*STEP:0;return p}};
}
/* how far the legs swing per map unit walked, so feet do not slide */
export const STEP=.17;
export function createIsland(SPR){
const T=16,ZW=40,ZH=26,WT=ZW*3,HT=ZH*3,WW=WT*T,WH=HT*T;
const GR=0,JG=1,DT=2,SA=3,WA=4,STN=5,PL=6;
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rr=(a,b)=>a+rnd()*(b-a);
const hh=(x,y)=>{let h=(Math.imul(x,374761393)+Math.imul(y,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return (h^(h>>>16))>>>0};
const KIND=[['well','vine','beach'],['ruins','camp','beach'],['falls','bamboo','beach']];
const NAME=[['The Well','Vine Jungle','Coconut Beach'],['Old Ruins','Camp','Fishing Beach'],['Waterfall','Bamboo Grove','Shipwreck Beach']];
const zones=[];
for(let r=0;r<3;r++)for(let c=0;c<3;c++)zones.push({r,c,kind:KIND[r][c],name:NAME[r][c],cx:(c*ZW+ZW/2)*T,cy:(r*ZH+ZH/2)*T});
const zAt=(x,y)=>zones[Math.min(2,Math.max(0,Math.floor(y/(ZH*T))))*3+Math.min(2,Math.max(0,Math.floor(x/(ZW*T))))];

/* ---------- tiles ---------- */
const tile=new Uint8Array(WT*HT),wall=new Uint8Array(WT*HT);
const ti=(x,y)=>y*WT+x;
for(let gy=0;gy<HT;gy++)for(let gx=0;gx<WT;gx++){
  const r=Math.floor(gy/ZH),c=Math.floor(gx/ZW),z=zones[r*3+c],lx=gx-c*ZW,ly=gy-r*ZH;
  let t=(z.kind=='well'||z.kind=='camp')?GR:JG;
  if(z.kind=='beach'){
    t=gx<87+2*Math.sin(gy*.23)+Math.sin(gy*.7)?GR:SA;
    const shore=107+2.2*Math.sin(gy*.17)+1.2*Math.sin(gy*.53+1);
    if(gx>shore||gy<2.6+Math.sin(gx*.4)||gy>HT-3.6+Math.sin(gx*.37))t=WA;
  }
  tile[ti(gx,gy)]=t;
  const openV=ly>=10&&ly<=15,openH=lx>=17&&lx<=22;
  let w=false;
  if(z.kind=='beach'){ if(lx<2&&!openV)w=true; }
  else{
    if(lx<(c==0?3:2)&&!(c>0&&openV))w=true;
    if(lx>=ZW-2&&!openV)w=true;
    if(ly<(r==0?3:2)&&!(r>0&&openH))w=true;
    if(ly>=ZH-(r==2?3:2)&&!(r<2&&openH))w=true;
  }
  if(w&&t!=WA)wall[ti(gx,gy)]=1;
}
const setT=(gx,gy,t)=>{if(gx>=0&&gy>=0&&gx<WT&&gy<HT)tile[ti(gx,gy)]=t};
const getT=(gx,gy)=>(gx<0||gy<0||gx>=WT||gy>=HT)?WA:tile[ti(gx,gy)];
/* paths along zone axes */
const segs=[];
zones.forEach((z,zi)=>{
  const hx=z.c*ZW+20,hy=z.r*ZH+13,dirs=[];
  if(z.c>0)dirs.push([-1,0]);
  if(z.c<2&&z.kind!='beach')dirs.push([1,0]);
  if(z.r>0)dirs.push([0,-1]);
  if(z.r<2)dirs.push([0,1]);
  z.dirs=dirs;
  dirs.forEach(([dx,dy])=>{
    const n=dx?20:13;
    segs.push([z.cx,z.cy,z.cx+dx*n*T,z.cy+dy*n*T]);
    for(let s=0;s<=n;s++){
      const wob=Math.round(Math.sin(s*.35+zi)*.8);
      for(let o=-1;o<=1;o++){
        const gx=hx+dx*s+(dy?o+wob:0)-(dx<0?1:0),gy=hy+dy*s+(dx?o+wob:0)-(dy<0?1:0);
        const t=getT(gx,gy);if(t==GR||t==JG)setT(gx,gy,DT);
      }
    }
  });
});
/* clearings & specials */
const Z=(r,c)=>zones[r*3+c];
{const z=Z(1,1);for(let y=-9;y<=9;y++)for(let x=-11;x<=11;x++)if(x*x/121+y*y/81<=1+rnd()*.12){const gx=z.c*ZW+20+x,gy=z.r*ZH+13+y;if(!wall[ti(gx,gy)])setT(gx,gy,DT)}}
{const z=Z(0,0),wx=z.c*ZW+16,wy=z.r*ZH+10;for(let y=-3;y<=3;y++)for(let x=-4;x<=4;x++)if(x*x/16+y*y/9<=1.05)setT(wx+x,wy+y,STN)}
{const z=Z(1,0),bx=z.c*ZW+12,by=z.r*ZH+13;for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)if(x*x+y*y<=11)setT(bx+x,by+y,STN);
 [[27,7],[28,8],[27,8],[26,18],[27,18],[26,19],[28,19]].forEach(([x,y])=>setT(z.c*ZW+x,z.r*ZH+y,STN))}
{const z=Z(2,0);for(let y=3;y<=10;y++)for(let x=4;x<=15;x++){const dx=(x-9.5)/6,dy=(y-6.5)/3.8;if(dx*dx+dy*dy<=1+Math.sin(x*1.7+y)*.08)setT(z.c*ZW+x,z.r*ZH+y,WA)}}
/* dock */
for(let gx=103;gx<=116;gx++)for(let gy=38;gy<=39;gy++)setT(gx,gy,PL);

/* ---------- solids (8px cells) ---------- */
const SW=WW/8,SH=WH/8,sol=new Uint8Array(SW*SH);
for(let gy=0;gy<HT;gy++)for(let gx=0;gx<WT;gx++){
  const t=tile[ti(gx,gy)];
  if(t==WA||wall[ti(gx,gy)])for(let a=0;a<2;a++)for(let b=0;b<2;b++)sol[(gy*2+a)*SW+gx*2+b]=1;
}
const solidRect=(x,y,w,h)=>{for(let yy=Math.floor(y/8);yy<=Math.floor((y+h-1)/8);yy++)for(let xx=Math.floor(x/8);xx<=Math.floor((x+w-1)/8);xx++)if(xx>=0&&yy>=0&&xx<SW&&yy<SH)sol[yy*SW+xx]=1};
const isSolid=(x,y)=>{if(x<0||y<0||x>=WW||y>=WH)return true;return sol[(y>>3)*SW+(x>>3)]==1};

/* ---------- pixel art helpers ---------- */
const mk=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);return c};
const P=(g,col,x,y,w=1,h=1)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h)};
const disc=(g,cx,cy,r,col)=>{g.fillStyle=col;for(let y=-r;y<=r;y++){const w=Math.floor(Math.sqrt(r*r-y*y+r*.6));g.fillRect(Math.round(cx-w),Math.round(cy+y),w*2+1,1)}};
const oval=(g,cx,cy,rx,ry,col)=>{g.fillStyle=col;for(let y=-ry;y<=ry;y++){const w=Math.floor(rx*Math.sqrt(Math.max(0,1-(y*y)/(ry*ry))));g.fillRect(Math.round(cx-w),Math.round(cy+y),w*2+1,1)}};
const SH_=('rgba(0,0,0,.28)');

const TREES=[0,1,2].map(v=>mk(48,60,(g)=>{
  const pal=[['#1d5424','#2c7a30','#3d9a3a','#72c24c'],['#1a4c2a','#286d36','#36894a','#64b562'],['#24561c','#357d26','#4d9c2f','#8ccc4a']][v];
  oval(g,24,56,13,3,SH_);
  P(g,'#4e3520',20,36,8,20);P(g,'#6b4a2b',21,36,5,20);P(g,'#8a6239',22,38,2,16);
  P(g,'#4e3520',16,54,4,2);P(g,'#4e3520',28,54,4,2);
  disc(g,24,26,17,pal[0]);disc(g,11,31,10,pal[0]);disc(g,37,31,10,pal[0]);
  disc(g,24,23,15,pal[1]);disc(g,12,28,8,pal[1]);disc(g,36,28,8,pal[1]);
  disc(g,21,18,10,pal[2]);disc(g,31,22,7,pal[2]);disc(g,12,25,5,pal[2]);
  disc(g,18,13,4,pal[3]);disc(g,29,17,3,pal[3]);P(g,pal[3],10,22,2,2);P(g,pal[3],34,24,2,1);
  for(let i=0;i<14;i++){const a=rnd()*6.28,d=rnd()*14;P(g,pal[0],24+Math.cos(a)*d,22+Math.sin(a)*d*.8,2,1)}
}));
const PALMS=[0,1].map(v=>mk(56,66,(g)=>{
  oval(g,26,62,12,3,SH_);
  const lean=v?-1:1;
  for(let i=0;i<14;i++){const x=24+lean*Math.round(i*i/28),y=61-i*3.3;P(g,'#6e5230',x,y,6,4);P(g,'#9a7646',x+1,y,3,3);P(g,'#5a4226',x,y+3,6,1)}
  const tx=24+lean*7+3,ty=15;
  const frond=(ang,len,col,col2)=>{for(let i=0;i<len;i++){const x=tx+Math.cos(ang)*i,y=ty+Math.sin(ang)*i+i*i*.035;P(g,col,x,y,3,2);if(i%2)P(g,col2,x+(i%4-1),y+2,2,2)}};
  [[-2.9,24],[-2.3,22],[-1.6,16],[-0.9,22],[-0.2,24],[0.5,20],[2.5,18],[-3.4,18]].forEach(([a,l])=>frond(a,l,'#2a6e2a','#3e9a3a'));
  [[-2.6,20],[-1.2,18],[-0.5,20],[0.2,16]].forEach(([a,l])=>frond(a,l,'#4fb146','#6cc04a'));
  disc(g,tx-2,ty+3,2,'#6b4423');disc(g,tx+3,ty+4,2,'#5a381c');disc(g,tx,ty+6,2,'#7a5030');
}));
const BUSH=[0,1].map(v=>mk(26,18,(g)=>{oval(g,13,15,10,2,SH_);const a=v?['#235f2a','#33803a','#57a84a']:['#2a6a22','#3d8c2c','#68b648'];disc(g,8,10,6,a[0]);disc(g,17,10,6,a[0]);disc(g,13,7,6,a[0]);disc(g,8,9,4,a[1]);disc(g,17,9,4,a[1]);disc(g,13,6,4,a[1]);P(g,a[2],11,4,3,2);P(g,a[2],6,8,2,1);P(g,a[2],18,7,2,1);if(v){P(g,'#e8454a',9,6,2,2);P(g,'#e8454a',16,10,2,2);P(g,'#ffd34a',13,9,1,1)}}));
const ROCK=mk(22,16,(g)=>{oval(g,11,13,10,2,SH_);disc(g,11,8,7,'#5f6660');disc(g,8,9,5,'#5f6660');disc(g,11,7,6,'#7d847c');disc(g,9,5,3,'#9aa197');P(g,'#b8bdb2',8,3,2,1);P(g,'#4a504b',14,10,3,1)});
const BAMBOO=mk(34,72,(g)=>{oval(g,17,68,13,3,SH_);[[6,60],[12,68],[18,56],[24,64],[29,52]].forEach(([x,h],i)=>{for(let y=70-h;y<70;y++){P(g,i%2?'#7fb03c':'#94c447',x,y,3,1);P(g,'#5d8a2a',x+3,y,1,1)}for(let y=70-h+6;y<70;y+=9)P(g,'#4e7a22',x-1,y,5,1);for(let k=0;k<3;k++){const y=70-h+4+k*12;P(g,'#5fae3a',x+3,y,5,2);P(g,'#5fae3a',x-5,y+5,5,2)}})});
const WELL=mk(40,52,(g)=>{oval(g,20,49,16,3,SH_);P(g,'#4e3520',5,10,3,30);P(g,'#4e3520',32,10,3,30);
  for(let y=0;y<9;y++){P(g,'#8a3b26',2+y*.4,6-y*.2+y,36-y*.8,1)}P(g,'#6e2c1c',0,4,40,4);P(g,'#a84a2e',1,3,38,2);for(let x=2;x<38;x+=4)P(g,'#5a2316',x,4,1,4);
  P(g,'#6b4a2b',8,16,24,2);P(g,'#3b2a18',19,18,1,8);P(g,'#7a6a52',16,26,7,6);P(g,'#5a4c3a',16,26,7,1);
  oval(g,20,32,15,4,'#3d4540');P(g,'#7f877f',5,32,31,16);for(let y=33;y<48;y+=4)for(let x=5+(y%8?0:3);x<35;x+=6)P(g,'#5b625b',x,y,5,1);
  for(let y=34;y<48;y+=4)for(let x=5;x<36;x+=6)P(g,'#5b625b',x+((y/4)%2?3:0),y,1,3);
  oval(g,20,32,12,3,'#1c4a66');P(g,'#3f86a8',14,31,5,1);P(g,'#9aa197',5,31,31,1)});
const SHELTER=mk(84,60,(g)=>{oval(g,42,56,38,4,SH_);
  [[6,22],[78,22],[30,14],[54,14]].forEach(([x,y])=>{P(g,'#6e5230',x,y,4,58-y);P(g,'#9a7646',x+1,y,1,58-y)});
  P(g,'#8a6a3d',4,44,76,6);for(let x=4;x<80;x+=5)P(g,'#6e5230',x,44,1,6);P(g,'#a8844f',4,44,76,1);
  for(let y=0;y<26;y++){const x0=10-y*.35,x1=74+y*.35;P(g,y%3?'#c9a35a':'#a9843f',x0,8+y,x1-x0,1);for(let x=x0+((y*7)%5);x<x1;x+=6)P(g,'#8f6c30',x,8+y,1,1)}
  P(g,'#7a5a28',4,33,76,2);for(let x=6;x<78;x+=3)P(g,'#c9a35a',x,34+(x%2),1,2);P(g,'#e3c47a',12,8,60,1)});
const FIREPIT=mk(34,22,(g)=>{oval(g,17,13,15,7,'#3a2a20');[[0,8],[6,3],[14,1],[22,2],[29,6],[31,12],[25,17],[15,18],[6,16],[1,13]].forEach(([x,y])=>{disc(g,x+2,y+2,3,'#6e726c');P(g,'#a0a59c',x+1,y,2,1)});
  P(g,'#5a3a20',9,10,16,3);P(g,'#7a5030',9,10,16,1);P(g,'#5a3a20',14,6,3,12);P(g,'#c75a20',12,12,10,2)});
const WOOD=mk(44,30,(g)=>{oval(g,22,27,20,3,SH_);const log=(x,y)=>{P(g,'#6b4423',x,y-4,18,8);P(g,'#8a5a2b',x,y-4,18,2);disc(g,x+18,y,4,'#c79a5b');disc(g,x+18,y,2,'#a87a3f');P(g,'#e0b878',x+17,y-1,1,1)};
  log(2,24);log(10,24);log(6,17);log(14,17);log(10,10);
  P(g,'#7a5a3a',32,14,8,12);oval(g,36,14,5,2,'#c49a62');P(g,'#5a3a20',36,2,2,12);P(g,'#9aa3a8',33,2,6,4);P(g,'#cfd6da',33,2,6,1)});
const COCO=mk(34,18,(g)=>{oval(g,17,15,15,3,SH_);[[6,11],[12,12],[18,11],[24,12],[9,7],[15,7],[21,7],[15,3]].forEach(([x,y])=>{disc(g,x+2,y,4,'#5a381c');disc(g,x+1,y-1,2,'#7a5030');P(g,'#3b2410',x+3,y+1,1,1)});P(g,'#d8d0a8',26,10,6,4);P(g,'#5a381c',27,10,4,1)});
const FISH=mk(30,40,(g)=>{P(g,'#3a6e8a',2,28,12,10);P(g,'#4f8aa8',2,28,12,2);P(g,'#c0c8cc',4,30,8,1);P(g,'#e0e8ea',5,27,3,2);
  for(let i=0;i<30;i++)P(g,'#6b4a2b',16+i*.4,34-i*1.1,2,2);for(let i=0;i<14;i++)P(g,'#e8eef0',28,4+i*1.8,1,1);P(g,'#e8454a',27,30,3,3)});
const FLAG=mk(30,58,(g)=>{oval(g,4,55,5,2,SH_);P(g,'#5a4226',3,4,3,52);P(g,'#c9a35a',3,2,3,3);for(let y=0;y<16;y++){const w=24-Math.round(Math.sin(y*.4)*2);P(g,'#ff8a2a',6,6+y,w,1)}P(g,'#1f86b8',6,11,22,5);P(g,'#f6e7bd',12,8,2,12)});
const LOG=mk(32,12,(g)=>{oval(g,16,10,14,2,SH_);P(g,'#6b4423',3,2,26,7);P(g,'#8a5a2b',3,2,26,2);oval(g,4,5,2,3,'#c79a5b');oval(g,28,5,2,3,'#a87a3f')});
const TORCH=mk(10,40,(g)=>{oval(g,5,38,4,1,SH_);P(g,'#7a5a2a',4,10,3,29);for(let y=12;y<38;y+=5)P(g,'#5a4020',4,y,3,1);P(g,'#5a4020',2,8,7,4);P(g,'#8a6a3a',2,8,7,1)});
const PILLAR=[0,1].map(v=>mk(20,46,(g)=>{oval(g,10,43,9,2,SH_);const h=v?24:40;P(g,'#8a8a7a',3,43-h,14,h);P(g,'#a6a696',3,43-h,4,h);P(g,'#6e6e60',14,43-h,3,h);for(let y=43-h+6;y<43;y+=8)P(g,'#6e6e60',3,y,14,1);P(g,'#b8b8a6',1,43-h,18,3);if(v){P(g,'#8a8a7a',5,43-h-3,4,3);P(g,'#8a8a7a',11,43-h-2,3,2)}P(g,'#3f7a2a',3,30,3,8);P(g,'#4f9a30',5,33,2,6);P(g,'#6e6e60',9,20,1,5);P(g,'#6e6e60',10,25,1,3);P(g,'#8a8a7a',0,40,20,3)}));
const TIKI=mk(32,52,(g)=>{oval(g,16,49,14,3,SH_);P(g,'#6e5a44',6,6,20,42);P(g,'#8a7258',6,6,6,42);P(g,'#54442f',22,6,4,42);P(g,'#54442f',4,4,24,4);P(g,'#a08a6a',4,3,24,1);
  P(g,'#2a1d12',9,12,6,4);P(g,'#2a1d12',18,12,6,4);P(g,'#ff8a2a',11,13,2,2);P(g,'#ff8a2a',20,13,2,2);P(g,'#54442f',14,17,5,9);P(g,'#2a1d12',9,30,15,4);for(let x=10;x<24;x+=3)P(g,'#e8dcc0',x,30,2,2);P(g,'#54442f',6,38,20,1);P(g,'#54442f',6,42,20,1);P(g,'#3f7a2a',6,40,4,8)});
const WRECK=mk(120,64,(g)=>{oval(g,60,58,54,5,'rgba(0,0,0,.25)');
  for(let y=0;y<22;y++){const x0=8+y*1.6+Math.max(0,8-y)*1.2,x1=112-y*.6;P(g,y%4?'#6b4a2b':'#4e3520',x0,30+y,x1-x0,1)}
  P(g,'#8a6239',10,30,102,3);P(g,'#a87a4a',10,30,102,1);for(let x=20;x<110;x+=14)P(g,'#3b2a18',x,33,2,18);
  P(g,'#2a1d12',48,38,14,10);P(g,'#1c4a66',50,40,10,6);
  P(g,'#5a4226',72,2,4,30);P(g,'#7a5a3a',73,2,1,30);P(g,'#5a4226',60,10,22,3);for(let y=0;y<14;y++)P(g,'#d8d0b8',62+y*.3,13+y,14-y*.6,1);P(g,'#b8ae94',62,13,2,14);
  P(g,'#7a5030',86,22,16,10);P(g,'#5a381c',86,22,16,2);P(g,'#5a381c',93,22,2,10)});
const CRATE=mk(16,16,(g)=>{oval(g,8,14,7,2,SH_);P(g,'#8a6239',1,2,14,12);P(g,'#5a3a20',1,2,14,1);P(g,'#5a3a20',1,13,14,1);P(g,'#5a3a20',1,2,1,12);P(g,'#5a3a20',14,2,1,12);for(let i=0;i<12;i++)P(g,'#5a3a20',2+i,3+i,1,1)});
const CANOE=mk(56,16,(g)=>{oval(g,28,13,25,3,SH_);oval(g,28,8,26,5,'#7a4a24');oval(g,28,7,22,3,'#3b2410');P(g,'#a8703a',6,4,44,1);P(g,'#c79a5b',40,2,2,10)});
const SIGN=mk(22,26,(g)=>{oval(g,11,24,6,2,SH_);P(g,'#5a4226',10,10,3,15);P(g,'#8a6239',1,2,20,10);P(g,'#a87a4a',1,2,20,2);P(g,'#5a3a20',1,11,20,1);P(g,'#e8d8a8',5,5,12,1);P(g,'#e8d8a8',5,8,9,1)});
const CLIFF=mk(200,70,(g)=>{for(let x=0;x<200;x++){const h=40+Math.round(Math.sin(x*.08)*6+Math.sin(x*.31)*3);P(g,'#5a5f58',x,0,1,h);P(g,'#6e746c',x,h-6,1,6);if(hh(x,3)%5==0)P(g,'#474c46',x,hh(x,9)%h,1,3)}
  for(let x=0;x<200;x+=9){disc(g,x+4,45+(hh(x,1)%6),5,'#6e746c');disc(g,x+3,43+(hh(x,1)%6),3,'#8a9088')}
  for(let i=0;i<40;i++)P(g,'#3f8a32',hh(i,2)%200,hh(i,5)%24,3,2)});

/* ---------- painted art: each old picture maps to a prop in img/map_props.webp ---------- */
const HD=new Map();[[TREES,'tree'],[PALMS,'palm'],[BUSH,'bush'],[PILLAR,'pillar']].forEach(([a,n])=>a.forEach((c,i)=>HD.set(c,n+i)));
[[ROCK,'rock'],[BAMBOO,'bamboo'],[WELL,'well'],[SHELTER,'shelter'],[FIREPIT,'firepit'],[WOOD,'wood'],[COCO,'coco'],[FISH,'fish'],[FLAG,'flag'],[LOG,'log'],[TORCH,'torch'],[TIKI,'tiki'],[WRECK,'wreck'],[CRATE,'crate'],[CANOE,'canoe'],[SIGN,'sign'],[CLIFF,'cliff']].forEach(([c,n])=>HD.set(c,n));
/* ---------- objects ---------- */
const objs=[];
const add=(img,x,y,o={})=>{const ob=Object.assign({img,x,y,ax:img.width/2,ay:img.height-2},o);objs.push(ob);if(ob.fp)solidRect(x-ob.fp[0]/2,y-ob.fp[1],ob.fp[0],ob.fp[1]);return ob};
const stations=[];
const station=(id,label,img,x,y,sx,sy,o)=>{const ob=add(img,x,y,o);stations.push({id,label,x,y,sx,sy,ob});segs.push([zAt(x,y).cx,zAt(x,y).cy,sx,sy])};
const zc=(r,c)=>Z(r,c);
/* well zone */
{const z=zc(0,0);const wx=(z.c*ZW+16)*T+8,wy=(z.r*ZH+10)*T+8;
 station('well','WATER WELL',WELL,wx,wy+6,wx,wy+26,{fp:[30,12]});
 add(BUSH[1],wx-50,wy+20,{fp:[16,6]});add(ROCK,wx+40,wy-14,{fp:[14,6]});}
/* camp */
{const z=zc(1,1),cx=z.cx,cy=z.cy;
 const fire=add(FIREPIT,cx-60,cy+48,{fp:[30,14],ay:16,fire:1});
 add(LOG,cx-60,cy+22,{fp:[26,6]});add(LOG,cx-60,cy+78,{fp:[26,6]});add(LOG,cx-98,cy+50,{fp:[26,6]});add(LOG,cx-22,cy+50,{fp:[26,6]});
 add(SHELTER,cx-86,cy-44,{fp:[76,18]});
 add(FLAG,cx+62,cy-46,{fp:[8,6],ax:4});
 station('fire','TEND FIRE',mk(2,2,()=>{}),cx-60,cy+49,cx-36,cy+30,{});
 [[-150,-90],[140,-92],[-150,100],[150,96]].forEach(([dx,dy])=>add(TORCH,cx+dx,cy+dy,{fp:[6,4],torch:1}));}
/* coconut beach */
{const z=zc(0,2),cx=z.cx,cy=z.cy;
 station('coco','COCONUTS',COCO,cx-66,cy-52,cx-60,cy-30,{fp:[28,8]});
 add(PALMS[0],cx-100,cy-62,{fp:[10,6],ax:27});add(PALMS[1],cx-40,cy-72,{fp:[10,6],ax:27});add(PALMS[0],cx-76,cy-84,{fp:[10,6],ax:27});}
/* fishing */
{station('fish','FISHING',FISH,116*T+2,39*T+4,114*T,39*T+2,{fp:[14,8],ax:8});
 add(CANOE,98*T,33*T,{fp:[46,8]});
 for(let gx=104;gx<=116;gx+=4){objs.push({post:1,img:mk(4,14,g=>{P(g,'#4e3520',0,0,4,14);P(g,'#6b4a2b',1,0,1,14)}),x:gx*T,y:40*T+10,ax:2,ay:2})}}
/* ruins */
{const z=zc(1,0),cx=z.cx,cy=z.cy;
 add(TIKI,(z.c*ZW+12)*T+8,cy+14,{fp:[22,8]});
 [[-120,-40,0],[-130,52,1],[-50,-60,1],[-50,68,0],[100,-120,0],[118,-104,1],[98,96,1],[124,112,0]].forEach(([dx,dy,v])=>add(PILLAR[v],cx+dx,cy+dy,{fp:[14,6]}));}
/* waterfall */
{const z=zc(2,0);objs.push({img:CLIFF,x:(z.c*ZW+4)*T,y:(z.r*ZH+3)*T+6,ax:0,ay:CLIFF.height,falls:1});
 [[5,8],[15,6],[13,10],[4,5]].forEach(([x,y])=>add(ROCK,(z.c*ZW+x)*T,(z.r*ZH+y)*T,{fp:[14,6]}));}
/* shipwreck */
{const z=zc(2,2),cx=z.cx,cy=z.cy;add(WRECK,cx+96,cy+86,{fp:[96,16]});add(CRATE,cx+34,cy+92,{fp:[12,6]});add(CRATE,cx+48,cy+102,{fp:[12,6]});add(CRATE,cx+40,cy+70,{fp:[12,6]});}
/* vine jungle log */
{const z=zc(0,1);add(LOG,z.cx-90,z.cy-60,{fp:[26,6]});add(LOG,z.cx+100,z.cy+66,{fp:[26,6]});
 station('wood','FIREWOOD',WOOD,z.cx+64,z.cy-50,z.cx+34,z.cy-52,{fp:[40,14]});}
stations.forEach(s=>objs.push({img:SIGN,x:s.x+(s.id=='fish'?-34:s.id=='well'?28:s.id=='fire'?-44:s.id=='wood'?34:-30),y:s.y+(s.id=='well'?-4:s.id=='fire'?-30:4),ax:11,ay:24,sign:s.label}));

/* scatter decor */
const segD=(px,py,[x1,y1,x2,y2])=>{const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l));return Math.hypot(px-x1-t*dx,py-y1-t*dy)};
const freeAt=(x,y,rad)=>{
  const gx=Math.floor(x/T),gy=Math.floor(y/T),t=getT(gx,gy);
  if(t==WA||t==DT||t==STN||t==PL||wall[ti(gx,gy)])return false;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const tt=getT(gx+a,gy+b);if(tt==WA||tt==PL)return false}
  if(segs.some(s=>segD(x,y,s)<38))return false;
  if(stations.some(s=>Math.hypot(s.x-x,s.y-y)<54))return false;
  return !objs.some(o=>Math.abs(o.x-x)<rad&&Math.abs(o.y-y)<rad*.7);
};
const CNT={well:[16,10,4,0],vine:[30,18,5,0],ruins:[14,8,4,0],camp:[8,6,2,0],falls:[18,10,3,0],bamboo:[8,8,3,14],beach:[0,5,5,0]};
zones.forEach(z=>{
  const [nt,nb,nr,nbam]=CNT[z.kind];const x0=z.c*ZW*T,y0=z.r*ZH*T;
  const place=(n,rad,f)=>{let k=0,tries=0;while(k<n&&tries<n*60){tries++;const x=x0+rr(40,ZW*T-40),y=y0+rr(44,ZH*T-30);if(z.kind=='camp'&&Math.hypot((x-z.cx)/176,(y-z.cy)/144)<1)continue;if(freeAt(x,y,rad)){f(x,y);k++}}};
  if(z.kind=='beach'){place(9,30,(x,y)=>add(PALMS[(hh(x,y)%2)],x,y,{fp:[10,6],ax:27}))}
  place(nt,34,(x,y)=>add(TREES[hh(x|0,y|0)%3],x,y,{fp:[12,6]}));
  place(nbam,30,(x,y)=>add(BAMBOO,x,y,{fp:[26,6]}));
  place(nb,20,(x,y)=>add(BUSH[hh(x|0,y|0)%2],x,y,{fp:[16,5]}));
  place(nr,18,(x,y)=>add(ROCK,x,y,{fp:[14,5]}));
});

/* ---------- forest walls: the trees along the front (bottom) edge of each area hide what is behind them ---------- */
const wallTrees=[];
for(let y=4,row=0;y<WH+20;y+=15,row++)for(let x=2+(row%2)*10;x<WW;x+=20){const jx=x+(hh(x,y)%9)-4,jy=y+(hh(y,x)%7)-3,gx=jx>>4,gy=jy>>4;if(gx<0||gy<0||gx>=WT||gy>=HT||!wall[ti(gx,gy)])continue;const ly=gy%ZH,r=Math.floor(gy/ZH);wallTrees.push({x:jx,y:jy+8,f:ly>=ZH-(r==2?3:2),v:hh(jx,jy)%4,s:.92+(hh(jy,jx)%20)/100})}
wallTrees.sort((a,b)=>a.y-b.y);const frontTrees=wallTrees.filter(t=>t.f);
objs.forEach(o=>{o.hd=PROPS[HD.get(o.img)]||null;o.id=HD.get(o.img)||''});

/* ---------- painted ground: one small picture of the whole island, plus nine sharp ones loaded when needed ---------- */
const lowG=document.createElement('canvas');lowG.width=WT;lowG.height=HT;
{const g=lowG.getContext('2d'),col={[GR]:'#6fae45',[JG]:'#3f7a36',[DT]:'#c08a55',[SA]:'#f1d796',[WA]:'#2aa0c8',[STN]:'#a5a596',[PL]:'#a87444'};for(let y=0;y<HT;y++)for(let x=0;x<WT;x++){g.fillStyle=wall[ti(x,y)]?'#2c5f2b':col[tile[ti(x,y)]];g.fillRect(x,y,1,1)}}
const ready=im=>im&&im.complete&&im.naturalWidth>0;
const load=src=>{const i=new Image();i.decoding='async';i.src=src;return i};
const props=load('img/map_props.webp'),over=load('img/map_all.webp'),chunk=[];
const GX=4; /* each sharp picture reaches this many units past its area so no seam shows */
const drawGround=(ox,oy,vw,vh,px)=>{
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(ready(over))ctx.drawImage(over,0,0,WW,WH);else ctx.drawImage(lowG,0,0,WW,WH);
  if(px<1.15)return;
  zones.forEach((z,i)=>{const x=z.c*ZW*T,y=z.r*ZH*T,w=ZW*T,h=ZH*T;if(x>ox+vw||x+w<ox||y>oy+vh||y+h<oy)return;
    const im=chunk[i]||(chunk[i]=load('img/map_'+i+'.webp'));if(!ready(im))return;
    const x0=Math.max(0,x-GX),y0=Math.max(0,y-GX),x1=Math.min(WW,x+w+GX),y1=Math.min(WH,y+h+GX);ctx.drawImage(im,x0,y0,x1-x0,y1-y0)});
};
const drawProp=(p,x,y,s=1)=>ctx.drawImage(props,p[0],p[1],p[2],p[3],x-p[4]*s,y-p[5]*s,p[2]/p[6]*s,p[3]/p[6]*s);

/* ---------- characters ---------- */
const CH={};
Object.keys(SPR).forEach(k=>{const s=SPR[k],c={k,name:s.name,w:s.w,h:s.h,n:s.n||7,mh:s.mh||28,bounce:!!s.bounce,glide:!!s.glide,img:new Image(),dead:new Image()};c.img.src=s.sheet;if(s.dead)c.dead.src=s.dead;CH[k]=c});
/* old avatar ids still work, but do not show up as extra choices */
Object.keys(ALIAS).forEach(k=>{if(!CH[k]&&CH[ALIAS[k]])Object.defineProperty(CH,k,{value:CH[ALIAS[k]],enumerable:false})});
const SPS=1/3;
const goodSpot=(x,y)=>{for(let a=-6;a<=6;a+=3)for(let b=-5;b<=0;b+=5)if(isSolid(x+a|0,y+b|0))return false;return true};
const tryMove=(p,dx,dy)=>{const ox=p.x,oy=p.y;if(goodSpot(p.x+dx,p.y))p.x+=dx;if(goodSpot(p.x,p.y+dy))p.y+=dy;return Math.hypot(p.x-ox,p.y-oy)};
const nearStation=(x,y)=>stations.find(s=>Math.hypot(s.sx-x,s.sy-y)<44);
const campSpot=i=>{const z=zones[4],a=i*2.399,r=26+8*Math.sqrt(i);for(let k=0;k<40;k++){const x=z.cx+40+Math.cos(a+k)*r*(1+k*.05),y=z.cy+Math.sin(a+k)*r*.7*(1+k*.05);if(goodSpot(x,y))return[x,y]}return[z.cx+40,z.cy]};
/* a hidden spot anywhere walkable, away from camp jobs (used only by the host) */
const randomSpot=rf=>{for(let k=0;k<800;k++){const z=zones[(rf()*9)|0],x=z.c*ZW*T+48+rf()*(ZW*T-96),y=z.r*ZH*T+48+rf()*(ZH*T-78);if(goodSpot(x,y)&&getT(x>>4,y>>4)!=PL&&!stations.some(s=>Math.hypot(s.x-x,s.y-y)<80))return{x:Math.round(x),y:Math.round(y)}}return{x:zones[4].cx,y:zones[4].cy}};

/* ---------- drawing ---------- */
let tm=0,lastT=performance.now();
const cam={x:zones[4].cx,y:zones[4].cy,s:3,init:false};
let ctx=null,dpr=1,CW=1280,CHh=720;
const roundRect=(x,y,w,h,r)=>{ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()};
const glow=(x,y,r,a)=>{const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,190,90,'+a+')');g.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)};
const drawFlame=(x,y,r)=>{glow(x,y,r*5+Math.sin(tm*8+x)*1.5,.3);
  [['#e8431a',1],['#ff8f1f',.74],['#ffd84a',.48],['#fff6c8',.24]].forEach(([c,k],i)=>{const w=r*k*.62,h=r*2.1*k*(1+Math.sin(tm*9+x+i)*.08),t1=Math.sin(tm*7+x+i*.8)*r*.22;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x-w,y);ctx.bezierCurveTo(x-w*1.5,y-h*.45,x-w*.3+t1*.4,y-h*.55,x+t1,y-h);ctx.bezierCurveTo(x+w*.5+t1*.4,y-h*.6,x+w*1.5,y-h*.4,x+w,y);ctx.quadraticCurveTo(x,y+r*.35,x-w,y);ctx.fill()});
  for(let i=0;i<4;i++){const a=(tm*.7+i*.27+x*.01)%1;ctx.fillStyle='rgba(255,200,90,'+(1-a)*.9+')';ctx.beginPath();ctx.arc(x+Math.sin(tm*2+i*2)*r*.7,y-r*(1.2+a*2.6),r*.07+.2,0,6.29);ctx.fill()}};
const drawFalls=o=>{const x0=o.x+56,w=64,y0=o.y-34,h=40;
  const g=ctx.createLinearGradient(0,y0,0,y0+h);g.addColorStop(0,'#bdeffa');g.addColorStop(.5,'#6fcdea');g.addColorStop(1,'#d9f8ff');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(x0+w/2,y0-3,x0+w,y0);ctx.lineTo(x0+w+2,y0+h);ctx.lineTo(x0-2,y0+h);ctx.fill();
  ctx.lineCap='round';for(let i=0;i<22;i++){const x=x0+2+i*(w-4)/21,ph=(tm*1.5+(hh(i,1)%100)/100)%1,l=8+hh(i,2)%9,y=y0-2+ph*(h-2);ctx.strokeStyle=i%3?'rgba(255,255,255,.75)':'rgba(60,160,205,.5)';ctx.lineWidth=.8+(hh(i,4)%8)/10;ctx.beginPath();ctx.moveTo(x,Math.max(y0,y-l));ctx.lineTo(x,Math.min(y0+h,y));ctx.stroke()}
  for(let i=0;i<16;i++){const a=(tm*.8+i/16)%1;ctx.fillStyle='rgba(255,255,255,'+(.85*(1-a))+')';ctx.beginPath();ctx.arc(x0-4+(hh(i,7)%(w+8)),y0+h+2-Math.sin(a*3.1)*4,1.5+a*3,0,6.29);ctx.fill()}
  for(let i=0;i<3;i++){const a=(tm*.45+i/3)%1;ctx.strokeStyle='rgba(255,255,255,'+(.5*(1-a))+')';ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(x0+w/2,y0+h+3+a*8,w*.5+a*16,3+a*7,0,0,6.29);ctx.stroke()}};
const drawPlayer=(p,labels,showLook)=>{
  const c=CH[p.ch]||CH[Object.keys(CH)[0]];if(!c||!c.img.complete)return;
  const h=c.mh,w=c.w*h/c.h,st=(p.walk||0)*1.5*(c.n-1)/8,fr=p.moving&&!c.glide&&c.n>1?1+(Math.floor(st)%(c.n-1)):0;
  ctx.globalAlpha=p.ghost?.45:1;
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(p.x,p.y,h*.27,h*.085,0,0,6.29);ctx.fill();
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(p.x,p.y);if(p.face<0)ctx.scale(-1,1);
  const bob=p.work?Math.abs(Math.sin(tm*6))*1.2:(c.bounce&&p.moving?Math.abs(Math.sin((p.walk||0)*1.6))*3.2:0);
  if(c.bounce&&p.moving)ctx.rotate(Math.sin((p.walk||0)*1.6)*.07);
  if(c.glide&&p.moving)ctx.rotate(Math.sin((p.walk||0)*.8)*.03);
  ctx.drawImage(c.img,fr*c.w,0,c.w,c.h,-w/2,-h+1-bob,w,h);ctx.restore();
  if(p.work){const v=p.workP||0;ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(p.x+h*.3,p.y-h-2,4,0,6.29);ctx.stroke();ctx.strokeStyle=v>=1?'#7fe08a':'#ff8a2a';ctx.beginPath();ctx.arc(p.x+h*.3,p.y-h-2,4,-1.57,-1.57+6.28*Math.min(1,v));ctx.stroke()}
  if(showLook){const a=tm*8;ctx.strokeStyle='#fff';ctx.lineWidth=1.5;const lx=p.x+Math.cos(a)*6,ly=p.y-h-4+Math.sin(a)*2;ctx.beginPath();ctx.arc(lx,ly,3,0,6.29);ctx.stroke();ctx.beginPath();ctx.moveTo(lx+2,ly+2);ctx.lineTo(lx+5,ly+5);ctx.stroke()}
  ctx.globalAlpha=1;
  labels.push({x:p.x,y:p.y-h-(p.work||showLook?9:1),txt:(p.name||c.name)+(p.me?' (you)':''),me:p.me,hl:p.hl});
};
/* view: {mode:'player',x,y} | {mode:'zone',z} | {mode:'all'}; people: list of drawable players; o: {cams, marks:[{x,y,col}], snap} */
const render=(canvas,view,people,o={})=>{
  const now=performance.now(),dt=Math.min(.1,(now-lastT)/1000);lastT=now;tm+=dt;
  dpr=Math.min(2,window.devicePixelRatio||1);if(!canvas._sz){canvas._sz=[canvas.clientWidth,canvas.clientHeight];if(window.ResizeObserver)new ResizeObserver(()=>{canvas._sz=[canvas.clientWidth,canvas.clientHeight]}).observe(canvas);else canvas._live=1}else if(canvas._live||!canvas._sz[0])canvas._sz=[canvas.clientWidth,canvas.clientHeight];CW=canvas._sz[0]||canvas.width;CHh=canvas._sz[1]||canvas.height;
  const bw=Math.round(CW*dpr),bh=Math.round(CHh*dpr);if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
  ctx=canvas.getContext('2d');
  let t;
  if(view.mode==='player')t={x:view.x,y:view.y-14,s:Math.max(2,CHh/200)};
  else if(view.mode==='all')t={x:WW/2,y:WH/2,s:Math.min(CW/WW,CHh/WH)};
  else{const z=zones[view.z|0];t={x:z.cx,y:z.cy,s:Math.min(CHh/(ZH*T),CW/(ZW*T))}}
  const k=(view.mode==='player'||!cam.init||o.snap)?1:Math.min(1,dt*5);cam.init=true;
  cam.x+=(t.x-cam.x)*k;cam.y+=(t.y-cam.y)*k;cam.s+=(t.s-cam.s)*k;
  const s=cam.s,vw=CW/s,vh=CHh/s;let ox=cam.x-vw/2,oy=cam.y-vh/2;
  if(view.mode==='player'){ox=Math.max(0,Math.min(WW-vw,ox));oy=Math.max(0,Math.min(WH-vh,oy))}
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#176aa0';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(s*dpr,0,0,s*dpr,-ox*s*dpr,-oy*s*dpr);
  drawGround(ox,oy,vw,vh,s*dpr);const hdOn=ready(props);
  const tx0=Math.max(0,Math.floor(ox/T)),ty0=Math.max(0,Math.floor(oy/T)),tx1=Math.min(WT-1,Math.ceil((ox+vw)/T)),ty1=Math.min(HT-1,Math.ceil((oy+vh)/T));
  ctx.fillStyle='rgba(255,255,255,.55)';
  for(let y=ty0;y<=ty1;y++)for(let x=tx0;x<=tx1;x++){if(tile[ti(x,y)]!=WA)continue;const h=hh(x,y);if(h%5)continue;const ph=(tm*1.4+(h%97)/15)%3;if(ph<1.2){const wx=x*T+(h>>4)%12+ph*3,wy=y*T+((h>>8)%12);ctx.globalAlpha=Math.sin(ph/1.2*3.14)*.7;ctx.beginPath();ctx.ellipse(wx,wy,3.4,.55,0,0,6.29);ctx.fill();ctx.globalAlpha=1}}
  (o.marks||[]).forEach(m=>{ctx.fillStyle=m.col||'rgba(255,215,70,'+(.5+.4*Math.sin(tm*5))+')';ctx.fillRect(m.x-3,m.y-10,6,6);ctx.fillRect(m.x-1,m.y-13,2,12);ctx.fillRect(m.x-6,m.y-8,12,2);if(m.txt){ctx.font='6px sans-serif';ctx.textAlign='center';ctx.fillText(m.txt,m.x,m.y-15)}});
  const me=people.find(p=>p.me);
  stations.forEach(st2=>{const near=view.mode==='player'&&me&&Math.hypot(st2.sx-me.x,st2.sy-me.y)<44;ctx.strokeStyle=near?'rgba(255,138,42,.95)':'rgba(255,240,190,.35)';ctx.lineWidth=near?2:1;ctx.beginPath();ctx.ellipse(st2.sx,st2.sy,18+(near?Math.sin(tm*6)*2:0),8,0,0,6.29);ctx.stroke()});
  if(o.ring&&me){ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(me.x,me.y,o.ring,o.ring*.6,0,0,6.29);ctx.stroke()}
  /* anything standing in front of my own character goes see-through */
  const hides=(q,x,y,k)=>me&&view.mode==='player'&&y>me.y&&y-q[5]*k<me.y-4&&Math.abs(x-me.x)<q[2]/q[6]*k*.42&&q[3]/q[6]>24;
  const list=[];
  for(const ob of objs){if(ob.x+90<ox||ob.x-90>ox+vw||ob.y-80>oy+vh||ob.y+20<oy)continue;list.push(ob)}
  people.forEach(p=>list.push({pl:p,y:p.y}));
  list.sort((a,b)=>a.y-b.y);
  const labels=[];
  for(const ob of list){
    if(ob.pl){drawPlayer(ob.pl,labels,ob.pl.me&&ob.pl.look&&view.mode==='player');continue}
    if(hdOn&&ob.hd){if(hides(ob.hd,ob.x,ob.y,1))ctx.globalAlpha=.5;drawProp(ob.hd,ob.x,ob.y);ctx.globalAlpha=1}else if(hdOn&&ob.post)drawProp(PROPS.post,ob.x,ob.y);else{ctx.imageSmoothingEnabled=false;ctx.drawImage(ob.img,Math.round(ob.x-ob.ax),Math.round(ob.y-ob.ay));ctx.imageSmoothingEnabled=true}
    if(ob.fire)drawFlame(ob.x,ob.y-12,9);
    if(ob.torch)drawFlame(ob.x,ob.y-36,4);
    if(ob.falls)drawFalls(ob);
    if(ob.sign)labels.push({x:ob.x,y:ob.y-30,txt:ob.sign,sign:1});
  }
  for(const w of frontTrees){if(w.x+40<ox||w.x-40>ox+vw||w.y-80>oy+vh||w.y+8<oy)continue;if(hdOn){const q=PROPS['tree'+w.v];if(hides(q,w.x,w.y,w.s))ctx.globalAlpha=.5;drawProp(q,w.x,w.y,w.s);ctx.globalAlpha=1}else ctx.drawImage(TREES[w.v%3],w.x-24,w.y-58)}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const fs=Math.max(11,Math.min(18,s*4.6));
  ctx.textAlign='center';ctx.textBaseline='bottom';
  labels.forEach(l=>{const sx=(l.x-ox)*s,sy=(l.y-oy)*s;
    if(l.sign){if(view.mode==='all')return;ctx.font=`700 ${fs}px "Fredoka",sans-serif`;const w=ctx.measureText(l.txt).width+12;ctx.fillStyle='rgba(42,29,12,.88)';ctx.fillRect(sx-w/2,sy-fs-6,w,fs+8);ctx.fillStyle='#ffd77a';ctx.fillText(l.txt,sx,sy)}
    else{ctx.font=`600 ${fs}px "Fredoka",sans-serif`;ctx.lineWidth=3;ctx.lineJoin='round';ctx.miterLimit=2;ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(l.txt,sx,sy);ctx.fillStyle=l.hl?'#ff8a8a':l.me?'#ffd77a':'#fff';ctx.fillText(l.txt,sx,sy)}});
  if(o.title){const z=o.title;ctx.font=`700 ${Math.round(CHh*.045)}px "Fredoka",sans-serif`;const w=ctx.measureText(z).width+36,bh2=CHh*.07;
    ctx.fillStyle='rgba(8,34,38,.85)';roundRect(CW/2-w/2,CHh*.025,w,bh2,10);ctx.fill();ctx.fillStyle='#f0d48a';ctx.textBaseline='middle';ctx.fillText(z,CW/2,CHh*.025+bh2/2+1)}
  if(o.cams){ctx.setLineDash([8,6]);ctx.lineWidth=2;ctx.strokeStyle='rgba(255,255,255,.7)';const cw=CW*.17,ch=cw*9/16;[[14,CHh-ch-14],[CW-cw-14,CHh-ch-14]].forEach(([x,y])=>{roundRect(x,y,cw,ch,10);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.75)';ctx.font=`600 ${Math.round(ch*.16)}px "Fredoka",sans-serif`;ctx.textBaseline='middle';ctx.fillText('Webcam',x+cw/2,y+ch/2)});ctx.setLineDash([])}
  return{ox,oy,s};
};
return{T,ZW,ZH,WW,WH,zones,zAt,stations,CH,SPS,raw:{tile,wall,objs,wallTrees,segs,WT,HT},goodSpot,tryMove,nearStation,campSpot,randomSpot,render};
}
