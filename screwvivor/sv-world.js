// SCREWVIVOR island: map, art and drawing, shared by the phone, host and stream pages.
// The world is built the same way on every device, so only player positions travel over the network.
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
 for(let gx=104;gx<=116;gx+=4){objs.push({img:mk(4,14,g=>{P(g,'#4e3520',0,0,4,14);P(g,'#6b4a2b',1,0,1,14)}),x:gx*T,y:40*T+10,ax:2,ay:2})}}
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

/* ---------- ground render ---------- */
const dist=new Uint8Array(WT*HT).fill(255);
{const q=[];for(let i=0;i<WT*HT;i++)if(tile[i]!=WA){dist[i]=0;q.push(i)}let h=0;while(h<q.length){const i=q[h++],x=i%WT,y=(i/WT)|0;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{const nx=x+a,ny=y+b;if(nx<0||ny<0||nx>=WT||ny>=HT)return;const j=ti(nx,ny);if(dist[j]>dist[i]+1){dist[j]=dist[i]+1;q.push(j)}})}}
const hex=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const PALG={[GR]:['#4f9d3a','#5fb043','#3f8a32','#78c452'],[JG]:['#356f2a','#3f7d30','#2b5e22','#4f9238'],[DT]:['#a8743f','#b98a52','#93622f','#c99a62'],[SA]:['#f0d48a','#f7e3a8','#e3c272','#fff0c4'],[STN]:['#9a9a8a','#a9a998','#7e7e70','#bcbcac'],[PL]:['#9a6a38','#b07c44','#6e4a24','#c08a50']};
const PC={};for(const k in PALG)PC[k]=PALG[k].map(hex);
const WC=[hex('#5fd0dc'),hex('#3ab0cc'),hex('#2492bf'),hex('#1d7cb0'),hex('#176aa0')],FOAM=hex('#eafcff');
const ground=document.createElement('canvas');ground.width=WW;ground.height=WH;
{const g=ground.getContext('2d'),im=g.createImageData(WW,WH),d=im.data;
 for(let y=0;y<WH;y++)for(let x=0;x<WW;x++){
   const hv=hh(x>>1,y>>1),jx=(hv&7)-3,jy=((hv>>3)&7)-3;
   const tx=Math.min(WT-1,Math.max(0,(x+jx)>>4)),ty=Math.min(HT-1,Math.max(0,(y+jy)>>4));
   const t=tile[ti(tx,ty)];let col;
   if(t==WA){
     const ds=dist[ti(tx,ty)],h2=hh(x>>1,(y>>1)+999),fx=Math.min(WT-1,Math.max(0,(x+(h2&7)-3)>>4)),fy=Math.min(HT-1,Math.max(0,(y+((h2>>3)&7)-3)>>4));
     col=WC[Math.min(4,ds-1+((hv>>9)%11==0?1:0))];
     if(tile[ti(fx,fy)]!=WA&&tile[ti(fx,fy)]!=PL)col=FOAM;
   }else{
     const p=PC[t],v=hh(x,y)%100;
     col=p[0];
     if(((hv>>6)&3)==0)col=p[1];
     if(v<5)col=p[2];else if(v>96)col=p[3];
     if(t==PL){const r=y&15;col=(r==0||r==15)?p[2]:((x+((y>>4)*7))%22==0?p[2]:(r<3?p[3]:p[0]))}
     if(t==STN&&((x&15)==0||(y&15)==0))col=p[2];
     if(wall[ti(tx,ty)])col=PC[JG][2];
   }
   const o=(y*WW+x)*4;d[o]=col[0];d[o+1]=col[1];d[o+2]=col[2];d[o+3]=255;
 }
 g.putImageData(im,0,0);
 /* baked details */
 for(let i=0;i<5200;i++){const x=rnd()*WW,y=rnd()*WH,gx=x>>4,gy=y>>4,t=getT(gx,gy);if(wall[ti(gx,gy)])continue;
   if(t==GR||t==JG){const k=rnd();if(k<.55){P(g,t==GR?'#3a7f2c':'#28561f',x,y,1,3);P(g,t==GR?'#3a7f2c':'#28561f',x+2,y+1,1,2)}else if(k<.7&&t==GR){const c=['#ffd34a','#ff7a9a','#ffffff','#9ad0ff'][(rnd()*4)|0];P(g,c,x,y,2,2);P(g,'#2f6a24',x,y+2,1,2)}else if(k<.8&&t==JG){P(g,'#4f9a30',x,y,4,1);P(g,'#4f9a30',x+1,y-1,2,1);P(g,'#2f6a24',x+2,y+1,1,2)}}
   else if(t==SA){const k=rnd();if(k<.08){P(g,'#ff9a7a',x,y,3,2);P(g,'#e87a5a',x+1,y+2,1,1)}else if(k<.12){P(g,'#ff8a2a',x+1,y,1,4);P(g,'#ff8a2a',x,y+1,3,1)}else if(k<.3)P(g,'#d9b866',x,y,2,1)}
 }
 /* wall trees: back layer */
}
const front=document.createElement('canvas');front.width=WW;front.height=WH;
{const gb=ground.getContext('2d'),gf=front.getContext('2d'),list=[];
 for(let y=4;y<WH+20;y+=12)for(let x=2;x<WW;x+=13){const jx=x+(hh(x,y)%9)-4,jy=y+(hh(y,x)%7)-3,gx=jx>>4,gy=jy>>4;if(gx<0||gy<0||gx>=WT||gy>=HT||!wall[ti(gx,gy)])continue;const ly=gy%ZH,r=Math.floor(gy/ZH);list.push({x:jx,y:jy+8,f:ly>=ZH-(r==2?3:2),v:hh(jx,jy)%3})}
 list.sort((a,b)=>a.y-b.y).forEach(t=>{const g=t.f?gf:gb,im=TREES[t.v];g.drawImage(im,Math.round(t.x-24),Math.round(t.y-58))});
}

/* ---------- characters ---------- */
const CH={};
Object.keys(SPR).forEach(k=>{const s=SPR[k],c={k,name:s.name,w:s.w,h:s.h,bounce:!!s.bounce,glide:!!s.glide,img:new Image(),dead:new Image()};c.img.src=s.sheet;if(s.dead)c.dead.src=s.dead;CH[k]=c});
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
const drawFlame=(x,y,r)=>{for(let i=0;i<3;i++){const f=Math.sin(tm*12+i*2+x)*1.5;ctx.fillStyle=['#ff5a1a','#ff9a2a','#ffe27a'][i];const w=r*(1-i*.28);ctx.fillRect(Math.round(x-w/2+f*.4),Math.round(y-r*1.6*(1-i*.2)+i*2+Math.abs(f)),Math.ceil(w),Math.ceil(r*1.6*(1-i*.25)))}
  ctx.fillStyle='rgba(255,180,80,.12)';ctx.beginPath();ctx.arc(x,y,r*4+Math.sin(tm*8)*1.5,0,6.29);ctx.fill()};
const drawFalls=o=>{const x0=o.x+56,w=64,y0=o.y-30;for(let x=0;x<w;x+=2){const off=((tm*60+hh(x,1)%40)%30);ctx.fillStyle=x%6?'#7fd6ea':'#d8f6ff';ctx.fillRect(x0+x,y0,2,32);ctx.fillStyle='#eafcff';ctx.fillRect(x0+x,y0+off,2,3)}ctx.fillStyle='rgba(234,252,255,.7)';for(let i=0;i<10;i++){const a=(tm*3+i)%1;ctx.fillRect(x0+hh(i,7)%w,y0+32+a*6,3,2)}};
const drawPlayer=(p,labels,showLook)=>{
  const c=CH[p.ch]||CH[Object.keys(CH)[0]];if(!c||!c.img.complete)return;
  const w=c.w*SPS,h=c.h*SPS,fr=p.moving?1+(Math.floor(p.walk||0)%6):0;
  ctx.globalAlpha=p.ghost?.45:1;
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(p.x,p.y,w*.32,2.5,0,0,6.29);ctx.fill();
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(p.x,p.y);if(p.face>0)ctx.scale(-1,1);
  const bob=p.work?Math.abs(Math.sin(tm*6))*1.2:(c.bounce&&p.moving?Math.abs(Math.sin((p.walk||0)*1.6))*3.2:0);
  if(c.bounce&&p.moving)ctx.rotate(Math.sin((p.walk||0)*1.6)*.07);
  if(c.glide&&p.moving)ctx.rotate(Math.sin((p.walk||0)*.8)*.03);
  ctx.drawImage(c.img,(c.glide?0:fr)*c.w,0,c.w,c.h,-w/2,-h+1-bob,w,h);ctx.restore();ctx.imageSmoothingEnabled=false;
  if(p.work){const v=p.workP||0;ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(p.x+w*.45,p.y-h-2,4,0,6.29);ctx.stroke();ctx.strokeStyle=v>=1?'#7fe08a':'#ff8a2a';ctx.beginPath();ctx.arc(p.x+w*.45,p.y-h-2,4,-1.57,-1.57+6.28*Math.min(1,v));ctx.stroke()}
  if(showLook){const a=tm*8;ctx.strokeStyle='#fff';ctx.lineWidth=1.5;const lx=p.x+Math.cos(a)*6,ly=p.y-h-4+Math.sin(a)*2;ctx.beginPath();ctx.arc(lx,ly,3,0,6.29);ctx.stroke();ctx.beginPath();ctx.moveTo(lx+2,ly+2);ctx.lineTo(lx+5,ly+5);ctx.stroke()}
  ctx.globalAlpha=1;
  labels.push({x:p.x,y:p.y-h-(p.work||showLook?9:1),txt:(p.name||c.name)+(p.me?' (you)':''),me:p.me,hl:p.hl});
};
/* view: {mode:'player',x,y} | {mode:'zone',z} | {mode:'all'}; people: list of drawable players; o: {cams, marks:[{x,y,col}], snap} */
const render=(canvas,view,people,o={})=>{
  const now=performance.now(),dt=Math.min(.1,(now-lastT)/1000);lastT=now;tm+=dt;
  dpr=Math.min(2,window.devicePixelRatio||1);CW=canvas.clientWidth||canvas.width;CHh=canvas.clientHeight||canvas.height;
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
  ctx.setTransform(s*dpr,0,0,s*dpr,-ox*s*dpr,-oy*s*dpr);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(ground,0,0);
  const tx0=Math.max(0,Math.floor(ox/T)),ty0=Math.max(0,Math.floor(oy/T)),tx1=Math.min(WT-1,Math.ceil((ox+vw)/T)),ty1=Math.min(HT-1,Math.ceil((oy+vh)/T));
  ctx.fillStyle='rgba(255,255,255,.55)';
  for(let y=ty0;y<=ty1;y++)for(let x=tx0;x<=tx1;x++){if(tile[ti(x,y)]!=WA)continue;const h=hh(x,y);if(h%5)continue;const ph=(tm*1.4+(h%97)/15)%3;if(ph<1.2)ctx.fillRect(x*T+(h>>4)%12+ph*3|0,y*T+((h>>8)%12),4,1)}
  (o.marks||[]).forEach(m=>{ctx.fillStyle=m.col||'rgba(255,215,70,'+(.5+.4*Math.sin(tm*5))+')';ctx.fillRect(m.x-3,m.y-10,6,6);ctx.fillRect(m.x-1,m.y-13,2,12);ctx.fillRect(m.x-6,m.y-8,12,2);if(m.txt){ctx.font='6px sans-serif';ctx.textAlign='center';ctx.fillText(m.txt,m.x,m.y-15)}});
  const me=people.find(p=>p.me);
  stations.forEach(st2=>{const near=view.mode==='player'&&me&&Math.hypot(st2.sx-me.x,st2.sy-me.y)<44;ctx.strokeStyle=near?'rgba(255,138,42,.95)':'rgba(255,240,190,.35)';ctx.lineWidth=near?2:1;ctx.beginPath();ctx.ellipse(st2.sx,st2.sy,18+(near?Math.sin(tm*6)*2:0),8,0,0,6.29);ctx.stroke()});
  if(o.ring&&me){ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(me.x,me.y,o.ring,o.ring*.6,0,0,6.29);ctx.stroke()}
  const list=[];
  for(const ob of objs){if(ob.x+90<ox||ob.x-90>ox+vw||ob.y-80>oy+vh||ob.y+20<oy)continue;list.push(ob)}
  people.forEach(p=>list.push({pl:p,y:p.y}));
  list.sort((a,b)=>a.y-b.y);
  const labels=[];
  for(const ob of list){
    if(ob.pl){drawPlayer(ob.pl,labels,ob.pl.me&&ob.pl.look&&view.mode==='player');continue}
    ctx.drawImage(ob.img,Math.round(ob.x-ob.ax),Math.round(ob.y-ob.ay));
    if(ob.fire)drawFlame(ob.x,ob.y-12,9);
    if(ob.torch)drawFlame(ob.x,ob.y-36,4);
    if(ob.falls)drawFalls(ob);
    if(ob.sign)labels.push({x:ob.x,y:ob.y-30,txt:ob.sign,sign:1});
  }
  ctx.drawImage(front,0,0);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const fs=Math.max(11,Math.min(18,s*4.6));
  ctx.textAlign='center';ctx.textBaseline='bottom';
  labels.forEach(l=>{const sx=(l.x-ox)*s,sy=(l.y-oy)*s;
    if(l.sign){if(view.mode==='all')return;ctx.font=`700 ${fs}px "Pixelify Sans",sans-serif`;const w=ctx.measureText(l.txt).width+12;ctx.fillStyle='rgba(42,29,12,.88)';ctx.fillRect(sx-w/2,sy-fs-6,w,fs+8);ctx.fillStyle='#ffd77a';ctx.fillText(l.txt,sx,sy)}
    else{ctx.font=`600 ${fs}px "Pixelify Sans",sans-serif`;ctx.lineWidth=3;ctx.lineJoin='round';ctx.miterLimit=2;ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(l.txt,sx,sy);ctx.fillStyle=l.hl?'#ff8a8a':l.me?'#ffd77a':'#fff';ctx.fillText(l.txt,sx,sy)}});
  if(o.title){const z=o.title;ctx.font=`700 ${Math.round(CHh*.045)}px "Pixelify Sans",sans-serif`;const w=ctx.measureText(z).width+36,bh2=CHh*.07;
    ctx.fillStyle='rgba(8,34,38,.85)';roundRect(CW/2-w/2,CHh*.025,w,bh2,10);ctx.fill();ctx.fillStyle='#f0d48a';ctx.textBaseline='middle';ctx.fillText(z,CW/2,CHh*.025+bh2/2+1)}
  if(o.cams){ctx.setLineDash([8,6]);ctx.lineWidth=2;ctx.strokeStyle='rgba(255,255,255,.7)';const cw=CW*.17,ch=cw*9/16;[[14,CHh-ch-14],[CW-cw-14,CHh-ch-14]].forEach(([x,y])=>{roundRect(x,y,cw,ch,10);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.75)';ctx.font=`600 ${Math.round(ch*.16)}px "Pixelify Sans",sans-serif`;ctx.textBaseline='middle';ctx.fillText('Webcam',x+cw/2,y+ch/2)});ctx.setLineDash([])}
  return{ox,oy,s};
};
return{T,ZW,ZH,WW,WH,zones,zAt,stations,CH,SPS,goodSpot,tryMove,nearStation,campSpot,randomSpot,render};
}
