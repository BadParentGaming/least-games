// SCREWVIVOR challenges: the mini games from the challenge test page, run one at a time on a phone.
// Each game reports its own progress; the host ranks everyone.
const BOTS=['Chickie','Duke','Puppet'];
import {scene,tileScene,spr,panel,bar,txt,ball,block,rope,flame,puffs,glow,frame as pframe,preload,has as artOK,cached,mprop} from './sv-paint.js';
import {SPR} from './sv-sprites.js';
import {sparkles,sparkReady} from './sv-sparkles.js';
import {beachBG,basket,snack as snackArt,cookie as cookieArt,cookieTable,COOKIE_KINDS} from './sv-art.js';
const CUR={opts:{}};
const W=360,H=560;
/* the clock, dice and timers a game runs on. While a game is being recorded for the stream they come from its tape, so the stream can play the very same game back */
let VC=null;const pnow=()=>VC?VC.T+1e6:performance.now(),rnd=()=>VC?VC.r():Math.random(),later=(f,ms)=>{if(VC)VC.q.push([VC.T+(ms||0),f]);else setTimeout(f,ms)};
const $=id=>VC&&VC.root?VC.root.querySelector('#'+id):document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mkRng=s=>{s=s>>>0||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}};
const fmt=s=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- sound ---------- */
let AC=null;
const unlock=()=>{try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){AC=null}};
const tone=(f,d=.08,type='square',vol=.05,slide=1,delay=0)=>{if(!AC||globalThis.__sfxOff||VC&&VC.root)return;try{const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide!==1)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02)}catch(e){}};
const SFX={tap:()=>tone(620,.05),drop:()=>tone(240,.12,'triangle',.07,.6),land:()=>tone(150,.1,'triangle',.08),good:()=>tone(880,.1,'triangle',.06,1.3),bad:()=>tone(160,.3,'sawtooth',.05,.45),win:()=>[523,659,784,1046].forEach((f,i)=>tone(f,.16,'triangle',.06,1,i*.11)),tick:()=>tone(980,.04,'square',.03)};

/* ---------- canvas ---------- */
let cv=null;
/* how wide the picture is: 360 on a phone. Some games have a widescreen layout for computers */
let VW=W;
/* a whole computer screen: the picture fills the window, whatever its shape. FS 1: the game keeps its own 360 wide playing area in the middle and paints its surroundings EX further out on both sides. FS 2: the game lays itself out across all of it */
const FULLW=globalThis.__FULLW=new Set(['great-escape','jump-conclusions','jump-hoops','laser-dodge','parent-ball','busy-streets','pick-side']);let FS=0,EX=0;const setEX=v=>{EX=v;globalThis.__EX=v};
const ctxFor=()=>{if(VC&&VC.root){if(EX)setEX(0);if(!VC.show)return VC.nil;const g=VC.cv.getContext('2d');g.setTransform(VC.cv.width/W,0,0,VC.cv.height/H,0,0);return g}const r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const g=cv.getContext('2d');if(FS)VW=Math.max(W,H*w/h);const x=FS===1?(VW-W)/2:0;if(EX!==x)setEX(x);g.setTransform(w/VW,0,0,h/H,x*w/VW,0);return g};
const local=e=>{if(e.lx!=null)return[e.lx,e.ly];const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*VW-(FS===1?(VW-W)/2:0),(e.clientY-r.top)/r.height*H]};
const rrect=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
const sky=(g,top,bot)=>{const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,top);gr.addColorStop(1,bot);g.fillStyle=gr;g.fillRect(-EX,0,W+2*EX,H)};

/* =========================================================== LETTER STACK */
/* the head on top of the Red Light, Green Light totem: Peff Jobst on the island, somebody from the community everywhere else */
const GUARD=seed=>'survivorhost';
/* the player's own island avatar: {img,w,h,glide,bounce} from the sprite sheet (frame 0 standing, 1-6 walking).
   drawAv puts its feet at (x,y), h pixels tall; returns false when there is no avatar so the game draws its stand-in. */
/* action poses (sv-poses.js): one atlas per character, facing right. o.pose picks one; walk alternates run1/run2. */
let POSES=null;const PIM={},PLEFT={recoil:1,axdown:1,hamswing:1,knocked:1};import('./sv-poses.js').then(m=>{POSES=Object.assign({},m.POSES,POSES)}).catch(()=>{});import('./sv-cast.js').then(m=>{Object.values(m.POSES2).forEach(x=>{x.R=1});POSES=Object.assign({},POSES,m.POSES2)}).catch(()=>{});
const poseSet=()=>{const a=CUR.av,P=a&&a.k&&POSES&&POSES[a.k];if(!P)return null;let i=PIM[a.k];if(!i){i=PIM[a.k]=new Image();i.src=P.src}return i.complete&&i.naturalWidth?{P,img:i}:null};
const poseOf=k=>{const P=POSES&&POSES[k];if(!P)return null;let i=PIM[k];if(!i){i=PIM[k]=new Image();i.src=P.src}return i.complete&&i.naturalWidth?{P,img:i}:null};
/* a few avatars were painted facing left in these two poses: turn them round so everyone faces the same way */
const LEFTY={axup:['jeans','king','monster','mushroom','overalls','racer','tuxedo','vamp'],crouch:['overalls','monster']};
const drawFace=(g,key,nm,cx,cy,h,flip)=>{const ps=poseOf(key);if(!ps)return false;const f=ps.P.f[nm];if(!f)return false;const sc=h/f[3];g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.translate(cx,cy);if(flip)g.scale(-1,1);g.drawImage(ps.img,f[0],f[1],f[2],f[3],-f[2]*sc/2,-h/2,f[2]*sc,h);g.restore();return true};
const drawAv=(g,x,y,h,o={})=>{const a=CUR.av;if(!a)return false;
  const ps=poseSet();
  /* running: the smooth 8-step walk sheet */
  if(ps&&o.walk!=null&&!o.pose&&a.img&&a.img.complete&&a.img.naturalWidth&&Math.round(a.img.naturalWidth/a.w)>=9){const NF=Math.round(a.img.naturalWidth/a.w)-1;const P=ps.P,k=h/P.ref/.8,n=1+((Math.floor(o.walk*1.35*NF/8)%NF)+NF)%NF,mir=o.pf!=null?o.pf:!o.flip;
    if(o.shadow!==false){const nw=P.f.neutral[2]*h/P.ref;g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(x,y,nw*.42,Math.max(2,h*.04),0,0,7);g.fill()}
    g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.translate(x,y);if(mir)g.scale(-1,1);if(o.rot)g.rotate(o.rot);g.drawImage(a.img,n*a.w,0,a.w,a.h,-a.w*k/2,-(a.h-2)*k,a.w*k,a.h*k);g.restore();return 'pose'}
  if(ps){const {P,img}=ps,nm=o.pose||(o.walk!=null?(P.f.run3?['run1','run2','run3','run2'][Math.floor(o.walk/1.1)%4]:(Math.floor(o.walk/1.5)%2?'run2':'run1')):o.frame===2?'jump':'neutral'),f=P.f[nm]||P.f.neutral,s=h/P.ref,pf=(o.pf!=null?o.pf:!o.flip)!==(LEFTY[nm]?LEFTY[nm].indexOf(a.k)>=0:P.L?P.L.indexOf(nm)>=0:(!!PLEFT[nm]&&!P.R));
    if(o.shadow!==false){const nw=P.f.neutral[2]*s;g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(x,y,nw*.42,Math.max(2,h*.04),0,0,7);g.fill()}
    g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.translate(x,y);if(pf)g.scale(-1,1);if(o.rot)g.rotate(o.rot);
    g.drawImage(img,f[0],f[1],f[2],f[3],-f[4]*s,-f[5]*s,f[2]*s,f[3]*s);g.restore();return 'pose'}
  if(!a.img||!a.img.complete||!a.img.naturalWidth)return false;
  const w=h*a.w/a.h,fr=a.glide?0:(o.walk!=null?1+(Math.floor(o.walk*1.35*(Math.round(a.img.naturalWidth/a.w)-1)/8)%Math.max(1,Math.round(a.img.naturalWidth/a.w)-1)):(o.frame||0));
  if(o.shadow!==false){g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(x,y,w*.34,Math.max(2,h*.04),0,0,7);g.fill()}
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.translate(x,y);if(o.flip)g.scale(-1,1);if(o.rot)g.rotate(o.rot);
  g.drawImage(a.img,fr*a.w,0,a.w,a.h,-w/2,-h,w,h);g.restore();return true};
/* canvas text needs the font loaded before the first frame */
try{if(document.fonts)['400','600','700'].forEach(w=>document.fonts.load(w+' 16px Fredoka'));if(document.fonts)document.fonts.load('20px "Lilita One"')}catch(e){}
const LETTER={
  id:'letter-stack',name:'Letter Stack',
  rules:'There is a secret word, and you are not told what it is. You are only given its letters, all jumbled up (no extras), so you have to work out the word yourself, like the original Survivor puzzle. The finished tower must spell the word reading from the top down, so you build it from the bottom up, starting with the LAST letter. Pick a letter from your rack. It slides across the top: tap the screen or Drop to let it fall. Blocks that land off-center hang over the edge, and the taller the tower, the more it sways. If it topples, or you built the wrong word, knock it down and try again. You will know you have it when the tower locks in. First to spell the word wins.',
  settings:[
    {id:'word',label:'Word (8 to 14 letters)',type:'text',def:'IMMUNITY'},
    {id:'time',label:'Time limit (seconds)',type:'number',def:150,min:30,max:900},
    {id:'wob',label:'Tower wobble',type:'select',def:'normal',opts:['gentle','normal','wild']},
    {id:'clue',label:'Clue shown to players (optional, e.g. a category)',type:'text',def:''},
    {id:'adv',label:'Advantage: bottom 3 letters already stacked',type:'check',def:false}],
  check:o=>{const w=String(o.word||'').toUpperCase().trim();if(!/^[A-Z]+$/.test(w))return 'The word can only use the letters A to Z.';if(w.length<8)return 'The word needs at least 8 letters.';if(w.length>14)return 'Keep the word to 14 letters or fewer.';return ''},
  botTime:o=>40+String(o.word).length*9,
  label:(p,s)=>s.done?'Spelled it':(s.n||0)+'/'+s.len+' stacked',
  mount(api){
    const o=api.opts,word=String(o.word).toUpperCase().trim(),len=word.length,r=mkRng(api.seed);
    /* the tower reads top to bottom, so it is built from the last letter up: level 0 needs the last letter */
    const need=word.split('').reverse().join('');
    const BW=58,BH=34,BASE=500,PLW=116;
    const advN=o.adv?3:0,WOB=({gentle:.6,normal:1,wild:1.5})[o.wob]||1;
    const rackSrc=need.slice(advN).split('');
    for(let i=rackSrc.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[rackSrc[i],rackSrc[j]]=[rackSrc[j],rackSrc[i]]}
    const rack=rackSrc.map((ch,i)=>({ch,i,used:false}));
    const st={stack:[],slider:null,fall:null,debris:[],camY:0,sel:null,phase:r()*6,shake:0,risk:0,rest:0,flash:'',lean:0,sw:0,swT:r()*6};
    for(let i=0;i<advN;i++)st.stack.push({ch:need[i],x:180,adv:true});
    api.ctrl(`<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center" id="lsRack">${rack.map(t=>`<button class="tile" data-i="${t.i}" aria-label="Letter ${t.ch}">${t.ch}</button>`).join('')}</div>
      <button class="big" id="lsDrop">Drop</button><button id="lsKnock">Knock down</button>`);
    const rackBtns=[...(VC&&VC.root||document).querySelectorAll('#lsRack .tile')];
    const syncRack=()=>rackBtns.forEach((b,k)=>{const t=rack[k];b.disabled=t.used;b.classList.toggle('sel',st.slider&&st.slider.t===t)});
    const correct=()=>{let n=0;for(let i=0;i<st.stack.length;i++){if(st.stack[i].ch===need[i])n++;else break}return n};
    const report=()=>{const c=correct(),done=c===len&&st.stack.length===len;api.report({p:c/len,done,len,n:st.stack.length});return done};
    report();
    const pick=t=>{if(!api.live()||t.used||st.fall||st.rest>0)return;if(st.stack.length>=len){st.flash='Tower is full';return}
      if(st.slider){st.slider.t.used=false}
      t.used=true;st.slider={t,ch:t.ch};SFX.tap();syncRack()};
    rackBtns.forEach((b,k)=>b.onclick=()=>{b.blur();pick(rack[k])});
    const sliderX=()=>180+100*Math.sin(st.phase);
    const drop=()=>{if(!api.live()||!st.slider||st.fall)return;const n=st.stack.length;st.fall={t:st.slider.t,ch:st.slider.ch,x:sliderX(),y:topY(n)-110,vy:0};st.slider=null;SFX.drop();syncRack()};
    const topY=n=>BASE-n*BH;
    const knock=(manual)=>{const keep=st.stack.slice(0,advN);st.stack.slice(advN).forEach((b,k)=>{st.debris.push({ch:b.ch,x:b.x,y:topY(advN+k+1),vx:(r()-.5)*260+(b.x-180)*2,vy:-120-r()*160,rot:0,vr:(r()-.5)*8})});
      st.lean=0;st.sw=0;st.stack=keep;rack.forEach(t=>{if((!st.slider||st.slider.t!==t)&&(!st.fall||st.fall.t!==t))t.used=false});st.rest=.8;SFX.bad();syncRack();report();st.flash=manual?'Knocked down':'It toppled!'};
    $('lsDrop').onclick=e=>{e.currentTarget.blur();drop()};$('lsKnock').onclick=()=>{if(api.live()&&st.stack.length>advN)knock(true)};
    api.on('pointerdown',()=>drop());
    api.key(k=>{if(k===' '||k==='Enter')drop();else{const t=rack.find(t=>!t.used&&t.ch===k.toUpperCase());if(t)pick(t)}});
    /* balance: centre of mass of everything above a block must sit over that block */
    /* The taller the tower, the more it sways and leans. An off-centre tower keeps leaning further
       until you counter it with blocks on the other side. Glued advantage blocks do not move. */
    const off=j=>j<advN?0:(st.lean+st.sw)*Math.pow((j+1)/8,1.15);
    const ex=j=>st.stack[j].x+off(j);
    const balance=()=>{let worst=0,fail=-1;const s=st.stack;
      for(let j=Math.max(advN,0);j<s.length;j++){let sum=0;for(let k=j;k<s.length;k++)sum+=ex(k);const com=sum/(s.length-j);
        const sx=j===0?180:ex(j-1),hw=j===0?PLW/2:BW/2,risk=Math.abs(com-sx)/(hw*.94);if(risk>1&&fail<0)fail=j;worst=Math.max(worst,risk)}
      return{worst,fail}};
    api.play=(t,dt,z)=>{const n=st.stack.length;z.w=(z.w==null?5+(1-z.q)*26*z.r():z.w)-dt;if(st.fall||st.rest>0||z.w>0)return;
      if(!st.slider){if(correct()<n||n>=len){z.btn($('lsKnock'),'click');z.w=1;return}const want=z.r()<.06*(1.2-z.q)?'':need[n],P=rack.filter(k=>!k.used),k=P.find(k=>k.ch===want)||P[Math.floor(z.r()*P.length)];if(k){z.btn(rackBtns[rack.indexOf(k)],'click');z.w=.7+z.r()*1.1;z.off=(z.r()-.5)*(1.2-z.q)*44}}
      else{const bx=n?ex(n-1):180,tx=clamp(180-(bx-180)*.3,bx-15,bx+15)+z.off;if(Math.abs(sliderX()-tx)<6){z.key(' ');z.keyUp(' ');z.w=.3}}};
    syncRack();
    const drawBlock=(g,ch,x,y,adv,tint)=>{if(api.veil)ch='?';block(g,x-BW/2,y,BW,BH,ch,adv?'gold':'wood');
      if(adv){g.fillStyle='#3b2410';g.font='bold 9px system-ui';g.fillText('ADV',x+BW/2-12,y+8)}};
    return{
      frame(t,dt){
        const g=api.g;
        if(t>=0&&!api.over()){st.phase+=dt*(1.6+.13*st.stack.length)}
        if(st.rest>0)st.rest-=dt;
        /* falling block */
        if(st.fall){const f=st.fall;f.vy+=1900*dt;f.y+=f.vy*dt;const n=st.stack.length,land=topY(n+1);
          if(f.y>=land&&!f.missed){const sx=n===0?180:ex(n-1),hw=n===0?PLW/2:BW/2,ov=BW/2+hw-Math.abs(f.x-sx);
            if(ov<=6){f.missed=true}else{st.stack.push({ch:f.ch,x:f.x-off(n)});st.fall=null;SFX.land();const b=balance();if(b.fail>=0){knock(false)}else{if(report()){api.finish();SFX.win()}}}}
          if(f&&f.missed&&f.y>H+200-st.camY){f.t.used=false;st.fall=null;st.flash='Missed the tower';SFX.bad();syncRack()}}
        st.debris.forEach(d=>{d.vy+=1500*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.rot+=d.vr*dt});st.debris=st.debris.filter(d=>d.y<H+400-st.camY);
        if(t>=0&&!api.over()&&st.rest<=0){const n=st.stack.length,m=n-advN;
          if(m>0){let sum=0;for(let j=advN;j<n;j++)sum+=st.stack[j].x;const imb=sum/m-180;
            st.windT=(st.windT||r()*9)+dt*.37;const wind=Math.sin(st.windT)*Math.sin(st.windT*.61+1)*n*.28*WOB;
            st.lean=clamp(st.lean+clamp(((imb+st.lean*.35)*.011*n+wind)*WOB,-18*WOB,18*WOB)*dt,-60,60);
            st.swT+=dt*(1.6+n*.08);st.sw=Math.max(0,n-2)*3*WOB*Math.sin(st.swT)}else{st.lean*=Math.max(0,1-dt*2);st.sw=0}}
        let b=balance();if(b.fail>=0&&api.live()&&!st.fall){knock(false);b=balance()}st.risk=b.worst;
        const topN=st.stack.length,targetCam=Math.max(0,(BASE-topN*BH)<230?230-(BASE-topN*BH):0);st.camY+=(targetCam-st.camY)*Math.min(1,dt*4);
        /* draw */
        scene(g,'beach',Math.min(0,-300+st.camY*.34),'#7ec8e8');
        g.save();g.translate(0,st.camY);
        /* pedestal */
        g.fillStyle='rgba(90,56,20,.3)';g.beginPath();g.ellipse(184,BASE+36,46,9,0,0,7);g.fill();block(g,160,BASE+8,40,28,'','stone',4);block(g,180-PLW/2,BASE,PLW,12,'','wood',4);
        /* tower with sway */
        st.stack.forEach((bk,i)=>{const x=ex(i),y=topY(i+1),tilt=Math.atan(((i?off(i)-off(i-1):off(0)))/BH)*.8;
          g.save();g.translate(x,y+BH/2);g.rotate(tilt);drawBlock(g,bk.ch,0,-BH/2,bk.adv,null);g.restore()});
        if(st.slider&&api.live()){const y=topY(st.stack.length)-110,x=sliderX();g.strokeStyle='rgba(255,255,255,.5)';g.setLineDash([4,6]);g.beginPath();g.moveTo(x,y+BH);g.lineTo(x,topY(st.stack.length));g.stroke();g.setLineDash([]);drawBlock(g,st.slider.ch,x,y)}
        if(st.fall)drawBlock(g,st.fall.ch,st.fall.x,st.fall.y);
        st.debris.forEach(d=>{g.save();g.translate(d.x,d.y+BH/2);g.rotate(d.rot);drawBlock(g,d.ch,0,-BH/2);g.restore()});
        g.restore();
        /* what the tower spells right now (top to bottom). The word itself is never shown. */
        const cw=Math.min(30,(W-24)/len),x0=(W-cw*len)/2,c=correct();
        panel(g,x0-8,10,cw*len+16,44,10);
        for(let i=0;i<len;i++){const lv=len-1-i,placed=st.stack[lv];
          g.fillStyle=placed?'#f6ead0':'rgba(246,234,208,.35)';g.font=`${Math.round(cw*.85)}px "Lilita One",sans-serif`;g.textAlign='center';g.textBaseline='middle';
          g.fillText(placed?api.veil?'?':placed.ch:'_',x0+cw*i+cw/2,33)}
        g.fillStyle='rgba(246,234,208,.85)';g.font='700 12px "Fredoka",sans-serif';g.textAlign='center';txt(g,o.clue?'Clue: '+String(o.clue).slice(0,40):'Work out the secret word. Build from its last letter up.',W/2,65,12.5,'#fff3d2');
        if(st.risk>.55&&api.live()){g.fillStyle='#ff6b5b';g.font='700 16px "Fredoka",sans-serif';g.textAlign='center';{let top=st.stack.length-1,dir=0;for(let j=Math.max(advN,0);j<=top;j++)dir+=ex(j)-(j===0?180:ex(j-1));txt(g,dir>0?'Leaning right!':'Leaning left!',W/2,88,20,'#ff7a5e')}}
        if(st.stack.length>=len&&c<len&&api.live()){g.fillStyle='#ffd77a';g.font='700 15px "Fredoka",sans-serif';g.textAlign='center';txt(g,'Not the word. Knock it down and rethink!',W/2,110,15,'#ffd77a')}
        if(st.flash){api.status(st.flash);st.flash=''}
        if(!st.slider&&!st.fall&&api.live()&&st.stack.length<len){panel(g,W/2-110,H-44,220,32,10);g.fillStyle='#f0d48a';g.font='700 16px "Fredoka",sans-serif';g.textAlign='center';g.fillText('Pick your next letter',W/2,H-27)}
      }
    };
  }
};

/* =========================================================== FIRE AND ROPE */
const FIRE={
  id:'fire-rope',name:'Fire and Rope',
  rules:'Stoke the fire when the marker crosses the glowing zone: tap the screen, Stoke, or the space bar. One good stoke per pass. Stoke at the wrong moment, or twice in one pass, and you smother it with smoke. Get the flames up to the rope and keep them there until it burns through.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:120,min:30,max:600},
    {id:'diff',label:'Difficulty',type:'select',def:'normal',opts:['easy','normal','hard']},
    {id:'adv',label:'Advantage: fire already going, rope frayed',type:'check',def:false}],
  botTime:o=>({easy:45,normal:60,hard:80})[o.diff]||60,
  label:(p,s)=>s.done?'Rope burned':'Rope '+Math.round((s.b||0)*100)+'%',
  mount(api){
    const o=api.opts,win=({easy:.44,normal:.34,hard:.26})[o.diff]||.34,P=1.15;
    const st={f:o.adv?.42:.05,b:o.adv?.25:0,lastPass:-1,parts:[],smoke:[],snapT:-1,hint:'',hintT:0,peak:0};
    api.ctrl(`<button class="big" id="frStoke">Stoke</button>`);
    const ROPE=130,GROUND=470;
    const pass=t=>Math.floor(t/(P/2)),marker=t=>{const u=(t/(P/2))%2;return u<1?u:2-u};
    const report=()=>api.report({p:st.snapT>=0?1:clamp(st.b*.85+Math.min(1,st.f)*.15,0,.99),done:st.snapT>=0,b:st.b});
    report();
    const stoke=()=>{if(!api.live())return;const t=api.t(),m=marker(t),w=win*(1-.15*Math.min(1,st.f)),ps=pass(t);
      const inZone=Math.abs(m-.5)<w/2,dup=ps===st.lastPass;
      if(inZone&&!dup){st.f=Math.min(1.12,st.f+.12*(1-.25*st.f));st.lastPass=ps;SFX.good();st.hint='Good!';st.hintT=.6;for(let i=0;i<14;i++)st.parts.push({x:180+(rnd()-.5)*50,y:GROUND-20,vx:(rnd()-.5)*80,vy:-160-rnd()*200,l:1})}
      else{st.f=Math.max(0,st.f-.045);st.lastPass=ps;SFX.bad();st.hint=inZone&&dup?'Too much!':'Smothered';st.hintT=.8;for(let i=0;i<8;i++)st.smoke.push({x:180+(rnd()-.5)*60,y:GROUND-30-st.f*120,vx:(rnd()-.5)*30,vy:-40-rnd()*40,r:10+rnd()*10,l:1})}};
    $('frStoke').onclick=e=>{e.currentTarget.blur();stoke()};api.on('pointerdown',stoke);api.key(k=>{if(k===' '||k==='Enter')stoke()});
    api.play=(t,dt,z)=>{const ps=pass(t);if(z.ps!==ps){z.ps=ps;z.go=z.r()<.34+.42*z.q;z.at=.5+(z.r()-.5)*(1.1-z.q)*win*1.3;z.did=0}if(!z.did&&z.go&&Math.abs(marker(t)-z.at)<.055){z.did=1;z.tapKey(' ')}};
    return{
      frame(t,dt){
        const g=api.g;
        if(t>=0&&!api.over()){st.f=Math.max(0,st.f-dt*(.02+.016*st.f));if(st.f>=.9&&st.snapT<0){st.b=Math.min(1,st.b+dt/6);if(st.b>=1){st.snapT=t;SFX.win();report();api.finish()}}report()}
        st.peak=Math.max(st.peak,st.f);
        scene(g,'dusk',0,'#4a2263');
        const burnt=st.b,snapped=st.snapT>=0,drop=snapped?Math.min(1,(t-st.snapT)*2):0;
        g.lineWidth=7;g.lineCap='round';
        if(!snapped){rope(g,[[50,ROPE],[180,ROPE+10,310,ROPE]],7);
          g.lineCap='round';g.strokeStyle=`rgba(34,14,6,${.25+burnt*.7})`;g.lineWidth=7+burnt*2;g.beginPath();g.moveTo(180-18-burnt*14,ROPE+5);g.lineTo(180+18+burnt*14,ROPE+5);g.stroke();
          if(burnt>.02){for(let i=0;i<9;i++){const q=(i/8-.5)*2*(18+burnt*14);g.fillStyle=`rgba(255,${120+60*Math.sin(t*9+i*2)|0},40,${.35+.5*burnt})`;g.beginPath();g.arc(180+q,ROPE+5+Math.sin(i*5)*3,1.3+burnt,0,7);g.fill()}}
          if(st.f>=.9){glow(g,180,ROPE+5,34,'255,190,80',.8);flame(g,180,ROPE+9,24+Math.sin(t*20)*3,9+burnt*8,t*1.3,3)}}
        else{const c=Math.cos(drop*1.3),q=Math.sin(drop*1.3);rope(g,[[50,ROPE],[50+86*c,ROPE+90*q]],7);rope(g,[[310,ROPE],[310-86*c,ROPE+90*q]],7)}
        /* banner held by the rope: drops when it burns */
        const by=snapped?ROPE-60-drop*0:ROPE-60;
        if(snapped){block(g,102,ROPE-74-drop*40,156,54,'','gold',9);txt(g,'IMMUNE',180,ROPE-46-drop*40,31,'#fff6d8')}
        /* pit */
        /* flame */
        const fh=20+Math.min(1.12,st.f)*(GROUND-ROPE-10);
        if(st.f>.02){g.globalCompositeOperation='lighter';glow(g,180,GROUND-fh*.35,fh*.95+30,'255,140,50',.5);glow(g,180,GROUND+6,170,'255,120,40',.3+st.f*.3);g.globalCompositeOperation='source-over';
          flame(g,180,GROUND-12,fh,34+st.f*28,t)}
        st.parts.forEach(p=>{p.vy+=60*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt*.9;g.fillStyle=`rgba(255,${180+rnd()*60|0},80,${Math.max(0,p.l)})`;g.beginPath();g.arc(p.x,p.y,1.9,0,7);g.fill()});st.parts=st.parts.filter(p=>p.l>0);
        if(st.f>.3&&rnd()<dt*20*st.f)st.parts.push({x:180+(rnd()-.5)*40,y:GROUND-fh*.6,vx:(rnd()-.5)*40,vy:-80-rnd()*90,l:.8});
        st.smoke.forEach(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;s.r+=dt*14;s.l-=dt*.6;puffs(g,s.x,s.y,s.r*1.35,Math.max(0,s.l*.85),'92,88,98')});st.smoke=st.smoke.filter(s=>s.l>0);
        /* rope target marker */
        if(!snapped){g.strokeStyle='rgba(255,255,255,.35)';g.setLineDash([3,5]);g.beginPath();g.moveTo(80,ROPE+14);g.lineTo(280,ROPE+14);g.stroke();g.setLineDash([])}
        /* stoke meter */
        const mx=40,mw=W-80,my=508,w=win*(1-.15*Math.min(1,st.f));
        panel(g,mx-10,my-12,mw+20,36,12);
        bar(g,mx,my,mw,12,0);
        const zg=g.createLinearGradient(mx+mw*(.5-w/2),0,mx+mw*(.5+w/2),0);zg.addColorStop(0,'#ff8a1f');zg.addColorStop(.5,'#ffd34a');zg.addColorStop(1,'#ff8a1f');g.fillStyle=zg;rrect(g,mx+mw*(.5-w/2),my,mw*w,12,6);g.fill();
        const m=t>=0&&!api.over()?marker(t):.5;g.fillStyle='#fff';g.beginPath();g.moveTo(mx+mw*m,my-6);g.lineTo(mx+mw*m-7,my-14);g.lineTo(mx+mw*m+7,my-14);g.closePath();g.fill();g.fillRect(mx+mw*m-2,my-6,4,24);
        /* flame + rope gauge */
        panel(g,10,70,40,190,10);g.fillStyle='#120a05';rrect(g,21,81,18,168,7);g.fill();
        const fv=Math.min(1,st.f);if(fv>.02){const q=Math.max(6,166*fv);g.fillStyle=lin(g,22,0,38,0,fv>=.9?'#fff0a0':'#ffc46a',fv>=.9?'#f0a818':'#e2560f');rrect(g,22,248-q,16,q,Math.min(6,q/2));g.fill();g.fillStyle='rgba(255,255,255,.35)';rrect(g,24,250-q,4,Math.max(1,q-5),2);g.fill()}g.fillStyle='#fff';g.fillRect(18,82+166*.1,24,2);
        g.fillStyle='#f6ead0';txt(g,'FIRE',30,276,15,'#ffd77a');
        panel(g,W-110,70,100,40,10);g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.fillText('Rope '+Math.round(st.b*100)+'%',W-60,95);
        if(st.hintT>0){st.hintT-=dt;g.globalAlpha=Math.min(1,st.hintT*2);txt(g,st.hint,180,GROUND-fh-26>ROPE+40?GROUND-fh-26:ROPE+50,30,st.hint==='Good!'?'#9af0a0':'#ff8a76');g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== SIMMOTION */
const SIM={
  id:'simmotion',name:'Simmotion',
  rules:'Balls roll down the sculpture and drop out at the bottom left and bottom right. Tap a ball before it hits the sand to catch it, then tap the funnel at the top (or Drop in) to send it back down. With keys or a controller, press left or right to catch on that side, and space or A to send it back. You have two hands. A new ball joins every few seconds. Let one hit the sand and you are out. Last one standing wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:180,min:30,max:900},
    {id:'every',label:'New ball every (seconds)',type:'number',def:14,min:5,max:60},
    {id:'speed',label:'Ball speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: one free save',type:'check',def:false}],
  survival:true,
  label:(p,s)=>s.fail?'Out at '+fmt(s.at||0):s.done?'Survived':'Juggling '+(s.n||0)+(s.n===1?' ball':' balls'),
  mount(api){
    const o=api.opts,v0=({slow:58,normal:74,fast:92})[o.speed]||74,every=Math.max(5,Number(o.every)||14);
    const L=[[180,96],[62,138],[298,190],[62,242],[298,294],[62,346],[30,366]],R=L.map(([x,y])=>[360-x,y]);
    const prep=pts=>{const seg=[];let tot=0;for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);tot+=l}return{pts,seg,tot}};
    const PATHS=[prep(L),prep(R)];
    const at=(P,d)=>{let i=0;while(i<P.seg.length-1&&d>P.seg[i]){d-=P.seg[i];i++}const a=P.pts[i],b=P.pts[i+1],u=clamp(d/P.seg[i],0,1);return[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]};
    const COLORS=['#ff6b5b','#ffd34a','#7fe08a','#4fb3ff','#ff5fd2','#ff9a3c','#c6ff4f','#b38bff','#fff'];
    const st={balls:[],hands:[],next:0,flip:0,spawned:0,save:!!o.adv,flash:'',flashT:0,out:false,ghosts:[]};
    const GROUND=540,FUN={x:180,y:58,r:46};
    api.ctrl(`<button class="big" id="smIn">Drop in</button><p class="note" id="smHands"></p>`);
    const hands=()=>{$('smHands').textContent='Hands: '+st.hands.length+' of 2'+(st.save?' · 1 save left':'')};
    hands();
    const insert=(col)=>{const pi=st.flip;st.flip^=1;st.balls.push({col,path:pi,d:0,state:'track',lip:0,x:180,y:70,vx:0,vy:0})};
    const report=(t)=>api.report({p:clamp(t/api.limit,0,1),n:st.balls.length+st.hands.length});
    const dropIn=()=>{if(!api.live()||!st.hands.length)return;insert(st.hands.shift());SFX.drop();hands()};
    $('smIn').onclick=e=>{e.currentTarget.blur();dropIn()};
    api.on('pointerdown',e=>{if(!api.live())return;const [x,y]=local(e);
      if(Math.hypot(x-FUN.x,y-FUN.y)<FUN.r){dropIn();return}
      let best=null,bd=46;st.balls.forEach(b=>{if(b.state==='track')return;const d=Math.hypot(b.x-x,b.y-y);if(d<bd){bd=d;best=b}});
      if(best){if(st.hands.length>=2){st.flash='Hands full';st.flashT=.7;SFX.bad();return}st.balls.splice(st.balls.indexOf(best),1);st.hands.push(best.col);SFX.good();hands()}});
    /* keys and controllers: left or right catches the ball coming out on that side. One press, one catch */
    const grab=sd=>{if(!api.live())return;const b=st.balls.filter(b=>b.state!=='track'&&(b.path?1:-1)===sd).sort((a,b)=>b.y-a.y)[0];if(!b)return;if(st.hands.length>=2){st.flash='Hands full';st.flashT=.7;SFX.bad();return}st.balls.splice(st.balls.indexOf(b),1);st.hands.push(b.col);SFX.good();hands()};
    const dnK={};api.key(k=>{if(k===' '||k==='Enter')dropIn();else if((k==='ArrowLeft'||k==='ArrowRight')&&!dnK[k]){dnK[k]=1;grab(k==='ArrowLeft'?-1:1)}});api.keyUp(k=>{dnK[k]=0});
    api.play=(t,dt,z)=>{z.w=(z.w||0)-dt;if(z.w>0)return;const due=st.balls.filter(b=>b.state!=='track').sort((a,b)=>b.y-a.y),b=due[0];
      if(b&&st.hands.length<2){if(z.b!==b){z.b=b;z.miss=z.r()<(.03+.022*(st.balls.length+st.hands.length))*(1.2-z.q);z.w=.08+z.r()*.2*(1.3-z.q);return}if(!z.miss){z.tap(b.x,b.y);z.w=.12}}else if(st.hands.length){z.tapKey(' ');z.w=.22+z.r()*.3}};
    return{
      frame(t,dt){
        const g=api.g,live=t>=0&&!api.over();
        if(live){
          if(t>=st.next){insert(COLORS[st.spawned%COLORS.length]);st.spawned++;st.next=st.spawned===1?every*.6:st.next+every;if(st.spawned>1){st.flash='+1 ball';st.flashT=1;SFX.tick()}}
          const v=v0+t*.18;
          st.balls.forEach(b=>{
            if(b.state==='track'){b.d+=v*dt;const P=PATHS[b.path];if(b.d>=P.tot){b.state='lip';b.lip=.32;const e=P.pts[P.pts.length-1];b.x=e[0];b.y=e[1]}else{[b.x,b.y]=at(P,b.d)}}
            else if(b.state==='lip'){b.lip-=dt;if(b.lip<=0){b.state='fall';b.vx=b.path?16:-16;b.vy=10}}
            else{b.vy+=460*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y>=GROUND-9){b.y=GROUND-9;b.dead=true}}});
          const dead=st.balls.filter(b=>b.dead);
          dead.forEach(b=>{if(st.save){st.save=false;st.balls.splice(st.balls.indexOf(b),1);st.hands.length<2?st.hands.push(b.col):insert(b.col);st.flash='Saved!';st.flashT=1;SFX.good();hands()}
            else if(!st.out){st.out=true;st.ghosts.push(b);SFX.bad();api.fail()}});
          report(t);
          if(t>=api.limit){api.finish()}
        }
        /* draw */
        scene(g,'cove',0,'#86cde8');
        cached(g,'simtrack',W,H,0,0,0,g=>{const post=(x,y,w,h,v)=>{g.fillStyle=v?lin(g,x,0,x+w,0,'#d39a5c','#5e3717'):lin(g,0,y,0,y+h,'#d39a5c','#5e3717');rrect(g,x,y,w,h,4);g.fill();g.strokeStyle='#22180f';g.lineWidth=1.8;g.stroke();g.strokeStyle='rgba(44,20,4,.35)';g.lineWidth=.8;for(let i=1;i<4;i++){g.beginPath();if(v){g.moveTo(x+w*i/4,y+6);g.lineTo(x+w*i/4,y+h-4)}else{g.moveTo(x+6,y+h*i/4);g.lineTo(x+w-6,y+h*i/4)}g.stroke()}};
          g.fillStyle='rgba(90,56,20,.3)';[20,340].forEach(x=>{g.beginPath();g.ellipse(x+4,GROUND+3,20,6,0,0,7);g.fill()});
          post(13,66,14,GROUND-64,1);post(333,66,14,GROUND-64,1);post(6,66,348,14,0);
          [[20,73],[340,73]].forEach(([x,y])=>{for(let i=-2;i<3;i++){g.beginPath();g.moveTo(x-10,y+i*4-3);g.lineTo(x+10,y+i*4+3);g.strokeStyle='#22180f';g.lineWidth=4.4;g.stroke();g.strokeStyle='#e2c88e';g.lineWidth=2.8;g.stroke()}});
          g.lineCap=g.lineJoin='round';PATHS.forEach(P=>{const L=(o,c,w)=>{g.beginPath();P.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]+o):g.moveTo(p[0],p[1]+o));g.strokeStyle=c;g.lineWidth=w;g.stroke()};
            L(13,'rgba(20,40,50,.22)',13);L(7,'#22180f',17);L(8,'#6b4420',13.4);L(6.4,'#b67c42',11);L(4.6,'#e5b578',6.4);L(5,'#8f5e30',3.2)});
          [[30,366],[330,366]].forEach(([x,y])=>{const d=x<180?-12:12;g.fillStyle=lin(g,0,y+12,0,y+27,'#ffc06a','#e0560f');g.beginPath();g.moveTo(x,y+13);g.lineTo(x+d,y+27);g.lineTo(x-d,y+27);g.closePath();g.fill();g.strokeStyle='#22180f';g.lineWidth=1.8;g.stroke()})});
        spr(g,'funnel',180,30);
        if(st.hands.length&&api.live()){g.strokeStyle=`rgba(255,255,255,${.5+.4*Math.sin(t*8)})`;g.lineWidth=3;g.beginPath();g.arc(FUN.x,FUN.y,FUN.r,0,7);g.stroke()}
        /* flipper */
        g.save();g.translate(180,100);g.rotate(st.flip?.5:-.5);g.fillStyle='#22180f';rrect(g,-5,-4,10,25,5);g.fill();g.fillStyle=lin(g,-4,0,4,0,'#ffc878','#e0560f');rrect(g,-3.4,-2.4,6.8,21.6,3.4);g.fill();g.restore();ball(g,180,100,4,'#e8c878');
        /* balls */
        st.balls.concat(st.ghosts).forEach(b=>{g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(b.x,b.state==='fall'?GROUND:b.y+9,8,3,0,0,7);g.fill();
          ball(g,b.x,b.y,9.4,b.col);
          if(b.state!=='track'&&api.live()){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2;g.beginPath();g.arc(b.x,b.y,16+Math.sin(t*14)*2,0,7);g.stroke()}});
        /* hands */
        for(let i=0;i<2;i++){const x=W/2-38+i*76,y=H-34;spr(g,'hand',x,y,.92,{flip:!!i});if(st.hands[i])ball(g,x,y-1,10,st.hands[i])}
        panel(g,W-122,8,114,30,9);g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Balls '+(st.balls.length+st.hands.length),W-65,24);
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);txt(g,st.flash,W/2,150,28,st.flash==='Hands full'?'#ff8a76':'#fff');g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== DIG-UP PUZZLE */
/* old stream thumbnails, cut square: name in the host's list, picture */
const DIGPIC=[['Seal rescue','img/pz_seal.webp'],['The crew','img/pz_crew.webp'],['Purple tracksuits','img/pz_purple.webp'],['Werewolves','img/pz_wolves.webp'],['Snowball fight','img/pz_snowball.webp'],['Party animals','img/pz_ship.webp'],['Big dinner','img/pz_dinner.webp'],['With stupid','img/pz_stupid.webp'],['Rocket Ferb','img/pz_rocket.webp'],['Halloween','img/pz_halloween.webp'],['Game night','img/pz_gamenight.webp'],['Breakdance','img/pz_dance.webp'],['Golf date','img/pz_golf.webp'],['Cronus','img/pz_cronus.webp'],['Werewolf cards','img/pz_cards.webp'],['Party game night','img/pz_party.webp'],['Camo squad','img/pz_squad.webp'],['Boss Chickie','img/pz_boss.webp'],['Sick Duke','img/pz_sick.webp'],['Bedtime puppet','img/pz_bedtime.webp'],['Mystery solved','img/pz_mystery.webp'],['Cease and desist','img/pz_lawyer.webp'],['Carrot podcast','img/pz_podcast.webp'],['Robot war','img/pz_robots.webp'],['Flower power','img/pz_flowers.webp'],['Horse race','img/pz_horse.webp'],['Ferb arrested','img/pz_arrest.webp'],['Gas station sushi','img/pz_sushi.webp'],['Monument stop','img/pz_monument.webp'],['Route 1','img/pz_route1.webp'],['Inner Harbor crabs','img/pz_crabs.webp'],['Space rebels','img/pz_space.webp'],['Hiding in a bush','img/pz_bush.webp'],['Robot chase','img/pz_arc.webp'],['At the movies','img/pz_movie.webp'],['Sock duty','img/pz_socks.webp'],['Poker with a T. rex','img/pz_poker.webp'],['Were-rex','img/pz_chase.webp'],['Road trip','img/pz_roadtrip.webp'],['T. rex at the window','img/pz_window.webp'],['Crochet unicorn','img/pz_crochet.webp'],['Boat landing','img/pz_boat.webp'],['Giant burger','img/pz_burger.webp'],['Twister','img/pz_twister.webp'],['Peacock Chickie','img/pz_peacock.webp'],['Camper lady','img/pz_camper.webp'],['Step-mom','img/pz_stepmom.webp']];
const DIG={
  id:'dig-puzzle',name:'Dig-up Puzzle',
  rules:'Your puzzle pieces are buried in the sand. Rub the sand away to uncover them: once a piece is mostly showing it jumps out. When you have them all, drag each piece onto the board. Tap a piece to turn it. A piece only locks in when it is in the right spot and the right way up.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:180,min:30,max:900},
    {id:'grid',label:'Puzzle size',type:'select',def:'3x3',opts:['3x3','4x4']},
    {id:'pic',label:'Picture',type:'select',def:'Random',opts:['Random',...DIGPIC.map(p=>p[0])]},
    {id:'depth',label:'Sand depth',type:'select',def:'normal',opts:['shallow','normal','deep']},
    {id:'hard',label:'Hard mode: no faint picture on the board to follow',type:'check',def:false},
    {id:'adv',label:'Advantage: 2 pieces already on the board',type:'check',def:false}],
  botTime:o=>(o.grid==='4x4'?120:85)*(({shallow:.85,normal:1,deep:1.2})[o.depth]||1),
  label:(p,s)=>s.done?'Puzzle solved':s.phase==='dig'?'Dug '+(s.found||0)+'/'+(s.total||9):'Placed '+(s.placed||0)+'/'+(s.total||9),
  mount(api){
    const o=api.opts,N=o.grid==='4x4'?4:3,r=mkRng(api.seed),S=270,PS=S/N,total=N*N;
    const ERASE=({shallow:.34,normal:.2,deep:.12})[o.depth]||.2;
    /* the drawn sunset only shows if the thumbnail cannot load */
    const img=document.createElement('canvas');img.width=S*3;img.height=S*3;
    {const g=img.getContext('2d');g.scale(3,3);const gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'#3b1f5a');gr.addColorStop(.45,'#ff7a3a');gr.addColorStop(.62,'#ffd06a');g.fillStyle=gr;g.fillRect(0,0,S,S);
      g.fillStyle='#ffe9a8';g.beginPath();g.arc(190,160,46,0,7);g.fill();
      g.fillStyle='#1f6f8a';g.fillRect(0,175,S,95);g.fillStyle='#4fb3cf';for(let y=185;y<270;y+=12)for(let x=(y%24);x<S;x+=34)g.fillRect(x,y,18,3);
      g.fillStyle='#e3c272';g.beginPath();g.ellipse(90,232,110,34,0,0,7);g.fill();
      g.strokeStyle='#3b2410';g.lineWidth=9;g.beginPath();g.moveTo(70,226);g.quadraticCurveTo(60,150,92,92);g.stroke();
      g.fillStyle='#1d5424';[[-2.6,70],[-1.9,64],[-1.2,58],[-.5,66],[.2,56]].forEach(([a,l])=>{g.save();g.translate(92,92);g.rotate(a);g.beginPath();g.ellipse(l/2,0,l/2,9,0,0,7);g.fill();g.restore()});
      g.fillStyle='#6b4a2b';g.fillRect(218,150,8,80);g.fillStyle='#ff8a1f';g.beginPath();g.moveTo(222,118);g.quadraticCurveTo(238,140,222,152);g.quadraticCurveTo(206,140,222,118);g.fill();g.fillStyle='#ffd34a';g.beginPath();g.arc(222,142,6,0,7);g.fill();
      g.fillStyle='#fff';g.font='54px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle='#3b1f5a';g.strokeText('BPG',135,44);g.fillText('BPG',135,44);
      g.strokeStyle='#3b2410';g.lineWidth=6;g.strokeRect(3,3,S-6,S-6)}
    const pieces=[];const cut=(c,i)=>{const g=c.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,PS,PS);rrect(g,.6,.6,PS-1.2,PS-1.2,5);g.save();g.clip();g.drawImage(img,(i%N)*PS*3,Math.floor(i/N)*PS*3,PS*3,PS*3,0,0,PS,PS);g.fillStyle=lin(g,0,0,0,PS*.16,'rgba(255,255,255,.4)','rgba(255,255,255,0)');g.fillRect(0,0,PS,PS*.16);g.fillStyle=lin(g,0,PS*.86,0,PS,'rgba(0,0,0,0)','rgba(0,0,0,.35)');g.fillRect(0,PS*.86,PS,PS*.14);g.restore();rrect(g,1,1,PS-2,PS-2,5);g.strokeStyle='#22180f';g.lineWidth=2;g.stroke()};
    for(let i=0;i<total;i++){const c=document.createElement('canvas');c.width=PS*3;c.height=PS*3;cut(c,i);
      pieces.push({i,c,rot:Math.floor(r()*4),x:0,y:0,bx:0,by:0,found:false,locked:false,anim:0})}
    {const ph=new Image();ph.onload=()=>{const g=img.getContext('2d');g.setTransform(1,0,0,1,0,0);g.drawImage(ph,0,0,S*3,S*3);pieces.forEach(p=>cut(p.c,p.i))};ph.src=(DIGPIC.find(p=>p[0]===o.pic)||DIGPIC[Math.floor(mkRng(api.seed+77)()*DIGPIC.length)])[1]}
    const BX=(W-S)/2,BY=46;
    const advIdx=o.adv?[0,total-1]:[];
    advIdx.forEach(i=>{const p=pieces[i];p.found=p.locked=true;p.rot=0;p.x=BX+(i%N)*PS;p.y=BY+Math.floor(i/N)*PS});
    /* bury the rest at seeded spots that don't overlap */
    const D=Math.min(PS,88),placed=[];
    pieces.filter(p=>!p.found).forEach(p=>{for(let k=0;k<400;k++){const x=16+r()*(W-32-D),y=70+r()*(H-150-D);if(placed.every(q=>Math.abs(q[0]-x)>D+6||Math.abs(q[1]-y)>D+6)||k>380){p.bx=x;p.by=y;placed.push([x,y]);break}}});
    const DK=2,sand=document.createElement('canvas');sand.width=W*DK;sand.height=H*DK;
    const sg=sand.getContext('2d',{willReadFrequently:true});sg.scale(DK,DK);
    {sg.fillStyle='#ecd08a';sg.fillRect(0,0,W,H);const pic=new Image();pic.onload=()=>{sg.save();sg.globalCompositeOperation='source-atop';sg.drawImage(pic,0,0,W,H);sg.restore()};pic.src='img/sc_sandtop.webp'}
    const st={phase:pieces.every(p=>p.found)?'build':'dig',last:null,drag:null,checkT:0,flash:'',flashT:0,doneT:-1};
    api.ctrl(`<p class="note" id="dgNote"></p>`);
    const counts=()=>({found:pieces.filter(p=>p.found).length,placed:pieces.filter(p=>p.locked).length});
    const report=()=>{const c=counts(),done=c.placed===total;api.report({p:done?1:(c.found/total)*.5+(c.placed/total)*.5,done,phase:st.phase,found:c.found,placed:c.placed,total});
      $('dgNote').textContent=st.phase==='dig'?`Rub the sand: ${c.found} of ${total} pieces found`:`Drag pieces onto the board, tap to turn: ${c.placed} of ${total} placed`;return done};
    report();
    const startBuild=()=>{st.phase='build';let k=0;const loose=pieces.filter(p=>!p.locked);for(let i=loose.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[loose[i],loose[j]]=[loose[j],loose[i]]}loose.forEach(p=>{if(p.locked)return;const col=k%4,row=Math.floor(k/4);p.x=14+col*86+r()*6;p.y=BY+S+22+row*(PS*.72+8);k++});SFX.win();st.flash='All found! Build it';st.flashT=1.4;report()};
    const rub=(x,y)=>{sg.save();sg.globalCompositeOperation='destination-out';const gr=sg.createRadialGradient(x,y,4,x,y,26);gr.addColorStop(0,`rgba(0,0,0,${ERASE})`);gr.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=gr;sg.beginPath();sg.arc(x,y,26,0,7);sg.fill();sg.restore()};
    const checkFound=()=>{pieces.forEach(p=>{if(p.found)return;const d=sg.getImageData(Math.round(p.bx*DK),Math.round(p.by*DK),Math.round(D*DK),Math.round(D*DK)).data;let a=0,n=0;for(let i=3;i<d.length;i+=60){a+=d[i];n++}if(a/n/255<.38){p.found=true;p.anim=1;SFX.good();report()}});if(pieces.every(p=>p.found)&&st.phase==='dig')startBuild()};
    const pieceAt=(x,y)=>{for(let i=pieces.length-1;i>=0;i--){const p=pieces[i];if(!p.found||p.locked)continue;const sz=PS*.72;if(x>=p.x&&x<=p.x+sz&&y>=p.y&&y<=p.y+sz)return p}return null};
    api.on('pointerdown',e=>{if(!api.live())return;const [x,y]=local(e);
      if(st.phase==='dig'){st.last=[x,y];rub(x,y)}
      else{const p=pieceAt(x,y);if(p){pieces.splice(pieces.indexOf(p),1);pieces.push(p);st.drag={p,ox:x-p.x,oy:y-p.y,sx:x,sy:y,moved:false,big:false}}}});
    api.on('pointermove',e=>{if(!api.live())return;const [x,y]=local(e);
      if(st.phase==='dig'&&st.last){const [lx,ly]=st.last,d=Math.hypot(x-lx,y-ly),n=Math.max(1,Math.ceil(d/6));for(let k=1;k<=n;k++)rub(lx+(x-lx)*k/n,ly+(y-ly)*k/n);st.last=[x,y]}
      else if(st.drag){const dr=st.drag;if(Math.hypot(x-dr.sx,y-dr.sy)>8)dr.moved=true;if(dr.moved){dr.big=true;dr.p.x=x-dr.ox*(PS/(PS*.72));dr.p.y=y-dr.oy*(PS/(PS*.72))}}});
    const up=()=>{st.last=null;if(!st.drag)return;const dr=st.drag,p=dr.p;st.drag=null;
      if(!dr.moved){p.rot=(p.rot+1)%4;SFX.tap();return}
      const tx=BX+(p.i%N)*PS,ty=BY+Math.floor(p.i/N)*PS;
      if(Math.hypot(p.x-tx,p.y-ty)<PS*.38&&p.rot===0){p.x=tx;p.y=ty;p.locked=true;SFX.good();if(report()){api.finish();SFX.win()}}
      else if(Math.hypot(p.x-tx,p.y-ty)<PS*.38){st.flash='Right spot, turn it';st.flashT=1;SFX.bad()}};
    api.on('pointerup',up);api.on('pointercancel',up);
    api.play=(t,dt,z)=>{z.w=(z.w||0)-dt;if(z.w>0)return;const V=(270+200*z.q)*dt,go=(x,y,v)=>{const dx=x-z.p[0],dy=y-z.p[1],d=Math.hypot(dx,dy),k=Math.min(1,v/(d||1));z.p=[z.p[0]+dx*k,z.p[1]+dy*k];z.move(...z.p);return d<=v};
      if(st.phase==='dig'){if(!z.path||!z.path.length){const Q=[],L=pieces.filter(p=>!p.found),row=(y,a,b,k)=>k%2?Q.push([b,y],[a,y]):Q.push([a,y],[b,y]);if(!z.s1){z.s1=1;for(let y=84,k=0;y<470;y+=34,k++)row(y,15,345,k)}else{const p=L[Math.floor(z.r()*L.length)];if(p)for(let y=p.by+8,k=0;y<p.by+D;y+=18,k++)row(y,p.bx,p.bx+D,k)}z.path=Q;if(!Q.length)return;if(z.on)z.up(...z.p);z.p=Q[0].slice();z.down(...z.p);z.on=1}if(go(...z.path[0],V))z.path.shift();return}
      if(z.on&&!z.dr){z.up(...z.p);z.on=0;z.w=.8;return}
      if(z.dr){if(go(z.dr[0],z.dr[1],V*.8)){z.up(...z.p);z.dr=null;z.on=0;z.w=.4+z.r()*.9}return}
      const f=pieces.find(p=>p.found&&!p.locked);if(!f)return;const p=pieceAt(f.x+PS*.36,f.y+PS*.36)||f,cx=p.x+PS*.36,cy=p.y+PS*.36;z.p=[cx,cy];if(p.rot){z.tap(cx,cy);z.w=.25+z.r()*.35;return}
      const er=z.r()<.22*(1.1-z.q)?PS*.7:0;z.down(cx,cy);z.on=1;z.dr=[BX+(p.i%N)*PS+PS*.5+er,BY+Math.floor(p.i/N)*PS+PS*.5]};
    return{
      frame(t,dt){
        const g=api.g;
        if(st.phase==='dig'&&api.live()){st.checkT-=dt;if(st.checkT<=0){st.checkT=.18;checkFound()}}
        if(st.phase==='dig'){
          scene(g,'damp',0,'#8f6838');
          pieces.forEach(p=>{if(p.found)return;g.save();g.translate(p.bx+D/2,p.by+D/2);g.rotate(p.rot*Math.PI/2);g.drawImage(p.c,-D/2,-D/2,D,D);g.restore()});
          g.save();g.shadowColor='rgba(40,20,4,.7)';g.shadowBlur=7;g.shadowOffsetY=3;g.drawImage(sand,0,0,W,H);g.restore();if(EX)[-1,1].forEach(s=>{/* a wooden sandbox edge */g.save();g.translate(s<0?0:W,0);g.scale(s,1);g.fillStyle='rgba(30,14,4,.45)';g.fillRect(16,0,9,H);for(let k=0;k<4;k++){const y=k*142-8,q=g.createLinearGradient(-3,0,17,0);q.addColorStop(0,'#8a5a2c');q.addColorStop(.4,'#c98d4e');q.addColorStop(1,'#6e4320');g.fillStyle=q;g.fillRect(-3,y,20,140);g.fillStyle='rgba(50,24,8,.35)';g.fillRect(3,y+10,1.4,112);g.fillRect(9,y+24,1.4,96);g.fillStyle='#3a2a20';for(const d of[9,130]){g.beginPath();g.arc(7,y+d,2.2,0,7);g.fill()}}g.restore()});
          pieces.forEach(p=>{if(!p.anim)return;p.anim=Math.max(0,p.anim-dt*1.6);const k=1-p.anim;g.globalAlpha=p.anim;g.save();g.translate(p.bx+D/2,p.by+D/2-k*60);g.rotate(p.rot*Math.PI/2+k*3);g.drawImage(p.c,-D/2,-D/2,D,D);g.restore();g.globalAlpha=1});
          const c=counts();panel(g,10,10,W-20,40,10);
          for(let i=0;i<total;i++){const x=W/2-(total*16)/2+i*16+8;if(i<c.found)ball(g,x,30,6.4,'#ffc53a');else{g.fillStyle='rgba(0,0,0,.5)';g.beginPath();g.arc(x,30,5.6,0,7);g.fill();g.strokeStyle='rgba(217,166,83,.6)';g.lineWidth=1;g.stroke()}}
        }else{
          scene(g,'sandtop',0,'#ecd08a');pframe(g,BX,BY,S,S,12,'#3b2714');
          g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;for(let i=1;i<N;i++){g.beginPath();g.moveTo(BX+i*PS,BY);g.lineTo(BX+i*PS,BY+S);g.moveTo(BX,BY+i*PS);g.lineTo(BX+S,BY+i*PS);g.stroke()}
          if(!o.hard){g.globalAlpha=.16;g.drawImage(img,BX,BY,S,S);g.globalAlpha=1}
          pieces.forEach(p=>{if(!p.found)return;const big=p.locked||(st.drag&&st.drag.p===p&&st.drag.big),sz=big?PS:PS*.72;
            g.save();g.translate(p.x+sz/2,p.y+sz/2);g.rotate(p.rot*Math.PI/2);if(!p.locked){g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=8;g.shadowOffsetY=3}g.drawImage(p.c,-sz/2,-sz/2,sz,sz);g.restore()});
          txt(g,'Drag onto the board · tap to turn',W/2,20,16,'#fff3d2');
        }
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);g.fillStyle='#fff';g.font='28px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=5;g.strokeStyle='rgba(0,0,0,.5)';g.strokeText(st.flash,W/2,H/2);g.fillText(st.flash,W/2,H/2);g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== SHAD'S 5 OUNCES */
/* to a tenth of a percent, rounded down so nobody is shown as fuller than they are */
const ozPct=f=>(Math.floor(Math.min(1,f||0)*1000+.001)/10).toFixed(1);
const OUNCE={
  id:'five-ounces',name:"Shad's 5 Ounces",
  rules:"Your cup on the left is partly full. Hold Pour to fill the cup on the right, and let go to stop. No measuring marks: just your eyes. When it looks right, press Pour it in to tip it into your first cup. Get it as close to the top as you can. Spill over and you lose. Closest to full without going over wins, measured to a tenth of a percent.",
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:60,min:20,max:300},
    {id:'shape',label:'Cup shapes',type:'select',def:'different',opts:['same','different']},
    {id:'speed',label:'Pour speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: slower pour, easier to stop on time',type:'check',def:false}],
  noTime:true,
  score:s=>s.fail?-1-(s.over||0):s.done?1+(s.frac||0):0,
  label:(p,s)=>s.fail?'Overflowed!':s.done?ozPct(s.frac)+'% full':'Pouring…',
  endText:y=>y.fail?'Overflow!':(y.frac>=.9985?'Perfect! ':'')+ozPct(y.frac)+'%',
  makeBot:(n,r)=>({n,T:9+r()*22,frac:r()<.28?1+r()*.12:.8+r()*.19}),
  bot:(b,t)=>t<b.T?{p:0}:b.frac>1?{fail:true,over:b.frac-1,at:b.T}:{done:true,frac:b.frac,at:b.T,p:b.frac},
  mount(api){
    const o=api.opts,r=mkRng(api.seed);
    const BOT=470;
    const A={x:104,h:170,rb:30,rt:54},B=o.shape==='same'?{x:262,h:170,rb:30,rt:54}:{x:262,h:236,rb:38,rt:38};
    const prof=c=>{const N=240,v=new Float64Array(N+1);for(let i=1;i<=N;i++){const y=(i-.5)/N*c.h,rr=c.rb+(c.rt-c.rb)*y/c.h;v[i]=v[i-1]+Math.PI*rr*rr*c.h/N}c.V=v;c.cap=v[N];c.N=N;
      c.level=vol=>{if(vol<=0)return 0;if(vol>=c.cap)return c.h;let lo=0,hi=N;while(hi-lo>1){const m=(lo+hi)>>1;if(v[m]<vol)lo=m;else hi=m}return (lo+(vol-v[lo])/(v[hi]-v[lo]))/N*c.h}};
    prof(A);prof(B);
    const startFrac=.3+r()*.4,need=A.cap*(1-startFrac);
    const rate=need/4.6*(({slow:.7,normal:1,fast:1.4})[o.speed]||1)*(o.adv?.6:1);
    const st={va:A.cap*startFrac,vb:0,phase:'fill',pouring:false,tr:0,drops:[],spill:0,res:null,warn:false};
    api.ctrl(`<button class="big" id="ozPour">Hold to pour</button><button id="ozIn">Pour it in</button>`);
    const pb=$('ozPour'),ib=$('ozIn');
    /* the pour is timed by the clock, not by screen frames, so letting go a hair sooner really counts */
    const flow=()=>{if(st.pouring){const n=pnow();st.vb=Math.min(B.cap,st.vb+rate*Math.min(.25,(n-st.pt)/1000));st.pt=n}};
    const open=()=>{if(!st.pouring){st.pouring=true;st.pt=pnow()}};
    const down=e=>{e.preventDefault();if(api.live()&&st.phase==='fill'){open();try{pb.setPointerCapture(e.pointerId)}catch(_){}}};
    const up=()=>{flow();st.pouring=false};
    pb.addEventListener('pointerdown',down);['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(t=>pb.addEventListener(t,up));
    pb.addEventListener('contextmenu',e=>e.preventDefault());
    api.on('pointerdown',e=>{if(api.live()&&st.phase==='fill')open()});api.on('pointerup',up);api.on('pointercancel',up);
    const pourIn=()=>{if(!api.live()||st.phase!=='fill'||st.vb<=0)return;up();st.phase='transfer';st.tr=0;st.vb0=st.vb;SFX.drop()};
    ib.onclick=e=>{e.currentTarget.blur();pourIn()};
    api.key(k=>{if(k===' '&&api.live()&&st.phase==='fill')open();if(k==='Enter')pourIn()});
    api.keyUp(k=>{if(k===' ')up()});
    api.report({p:0});
    const cupPath=(g,c,ox,oy)=>{g.beginPath();g.moveTo(ox-c.rt,oy-c.h);g.lineTo(ox-c.rb,oy);g.lineTo(ox+c.rb,oy);g.lineTo(ox+c.rt,oy-c.h)};
    const drawCup=(g,c,ox,oy,vol,glass)=>{
      g.save();cupPath(g,c,ox,oy);g.closePath();g.fillStyle='rgba(220,240,255,.16)';g.fill();g.clip();
      const lv=c.level(Math.min(vol,c.cap));if(lv>0){const y=oy-lv;g.fillStyle='#efe6cf';g.fillRect(ox-c.rt-4,y,c.rt*2+8,lv+2);g.fillStyle='#fffaf0';g.fillRect(ox-c.rt-4,y,c.rt*2+8,3);g.fillStyle='rgba(200,185,150,.35)';g.fillRect(ox+c.rb*.4,y+4,c.rt*.5,lv)}
      g.restore();
      g.lineJoin=g.lineCap='round';g.lineWidth=7.4;g.strokeStyle='rgba(24,44,58,.75)';cupPath(g,c,ox,oy);g.stroke();g.lineWidth=4.4;g.strokeStyle=glass||'#e4f6ff';cupPath(g,c,ox,oy);g.stroke();
      g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=3;g.beginPath();g.moveTo(ox-c.rt+10,oy-c.h+12);g.lineTo(ox-c.rb+8,oy-10);g.stroke();
      g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.ellipse(ox,oy-c.h,c.rt,3.4,0,0,7);g.fill();g.fillStyle=lin(g,0,oy-3,0,oy+5,'#ffffff','#9cc4d8');rrect(g,ox-c.rb-3,oy-3,c.rb*2+6,7,3);g.fill();g.strokeStyle='rgba(24,44,58,.75)';g.lineWidth=1.4;g.stroke()};
    const finish=()=>{const frac=st.va/A.cap;if(frac>1.0005){st.res='over';api.report({fail:true,over:frac-1});SFX.bad();later(()=>api.fail(),500)}else{st.res='ok';api.report({done:true,frac,p:frac});SFX.win();later(()=>api.finish(),500)}};
    api.play=(t,dt,z)=>{if(st.phase!=='fill')return;if(z.s==null){z.s=.8+z.r()*3;z.goal=need*(1+(z.r()-.64)*(1.15-z.q)*.3)}if(t<z.s)return;if(!z.on&&!z.dn){z.on=1;z.key(' ')}else if(z.on&&st.vb>=z.goal){z.on=0;z.dn=t+.5+z.r();z.keyUp(' ')}else if(z.dn&&t>z.dn)z.tapKey('Enter')};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){
          if(st.phase==='fill'){
            if(st.pouring){flow();if(rnd()<.6)st.drops.push({x:B.x+(rnd()-.5)*6,y:130,vy:200})}
            if(t>=api.limit-3.2&&!st.warn){st.warn=true;if(st.vb>0){pourIn();api.status('Time! Pouring it in')}}
          }else if(st.phase==='transfer'){
            st.tr+=dt/2.6;const k=Math.min(1,st.tr),u=clamp((k-.42)/.4,0,1),moved=st.vb0*u;if(st.va0==null)st.va0=st.va;st.vb=st.vb0-moved;st.va=st.va0+moved;
            if(st.va>A.cap)st.spill=Math.min(1,st.spill+dt*2);
            if(k>=1){st.phase='done';st.back=0;finish()}
          }
        }
        /* scene */
        scene(g,'cove',0,'#86cde8');
        cached(g,'ozbar',W,H-BOT+10,0,0,BOT-6,q=>{const hh=H-BOT+10,r=mkRng(8);for(let i=0;i<7;i++){const x=i*52-2;q.fillStyle=lin(q,x,0,x+52,0,'#a86c3a','#6b4020');q.fillRect(x,12,52,hh);for(let k=0;k<16;k++){const a=x+r()*52;q.strokeStyle=k%3?'rgba(44,20,4,.35)':'rgba(255,214,150,.22)';q.lineWidth=.5+r();q.beginPath();q.moveTo(a,12);q.lineTo(a+r()*2-1,hh);q.stroke()}q.fillStyle='rgba(20,8,0,.8)';q.fillRect(x,12,1.6,hh)}q.fillStyle=lin(q,0,12,0,30,'rgba(0,0,0,.5)','rgba(0,0,0,0)');q.fillRect(0,12,W,18);q.fillStyle=lin(q,0,0,0,13,'#f0bc7c','#b87a42','#7a4a22');q.fillRect(-2,1,W+4,12);for(let k=0;k<30;k++){q.strokeStyle='rgba(70,34,8,.3)';q.lineWidth=.8;const y=2+r()*10,x=r()*W;q.beginPath();q.moveTo(x,y);q.lineTo(x+20+r()*60,y);q.stroke()}q.strokeStyle='#22180f';q.lineWidth=1.8;q.strokeRect(-3,1,W+6,12)});
        txt(g,"Shad's 5 Ounces",W/2,32,30,'#ffe9b4');
        /* jug */
        const tilt=st.pouring?-.9:-.2;g.save();g.translate(B.x+50,100);g.rotate(tilt);
        spr(g,'jug',0,0);g.restore();
        if(st.pouring){g.fillStyle='#efe6cf';const top=90,bot=BOT-B.level(st.vb);const sx=B.x-3+Math.sin(t*30)*.8;g.fillStyle=lin(g,sx,0,sx+6,0,'#fffdf4','#d9caa0');rrect(g,sx,top,6,Math.max(1,bot-top),3);g.fill();g.fillStyle='rgba(255,253,244,.8)';for(let i=0;i<5;i++){g.beginPath();g.arc(B.x+Math.sin(t*22+i*2)*12,bot-2-Math.abs(Math.sin(t*16+i))*7,1.8,0,7);g.fill()}}
        st.drops.forEach(d=>{d.vy+=600*dt;d.y+=d.vy*dt});st.drops=st.drops.filter(d=>d.y<BOT-B.level(st.vb));
        /* cups */
        drawCup(g,A,A.x,BOT,st.va,st.res==='over'?'#ff6b5b':null);
        if(st.spill>0){g.fillStyle='#efe6cf';g.fillRect(A.x-A.rt-6,BOT-A.h-2,A.rt*2+12,6);for(let i=0;i<6;i++){const sx=A.x+(i<3?-A.rt-3-i*2:A.rt+3+(i-3)*2);g.fillRect(sx,BOT-A.h,4,A.h*st.spill*(.6+i%3*.2))}g.fillRect(A.x-A.rt-30,BOT-4,A.rt*2+60,4)}
        if(st.phase==='fill'||st.phase==='idle'){drawCup(g,B,B.x,BOT,st.vb)}
        else{
          /* lift the pour cup over the first cup and tip it around its rim, so the liquid stays level and runs out of the lip */
          if(st.phase==='done')st.back=Math.min(1,(st.back||0)+dt*1.4);
          const k=st.phase==='done'?1:Math.min(1,st.tr),mv=clamp(k/.3,0,1),ease=x=>x*x*(3-2*x);
          const piv=[A.x+A.rt*.35,BOT-A.h-14],rest=[B.x-B.rt,BOT-B.h],high=Math.min(rest[1]-20,BOT-A.h-24-B.h);
          /* lift up and over (bottom clears the first cup), then tip while the lip lowers onto its rim */
          let rp=ease(clamp((k-.3)/.4,0,1)),lift=ease(clamp(mv*1.6,0,1)),slide=ease(clamp((mv-.25)/.75,0,1));
          if(st.phase==='done'){const b1=ease(clamp(st.back*2,0,1)),b2=ease(clamp(st.back*2-1,0,1));rp=1-b1;slide=1-b2;lift=1-b2}
          let px=rest[0]+(piv[0]-rest[0])*slide,py=rest[1]+(high-rest[1])*lift+(piv[1]-high)*rp,th=-2.0*rp;
          const c=Math.cos(th),sn=Math.sin(th),tf=([x,y])=>{const lx=x+B.rt,ly=y+B.h;return[px+lx*c-ly*sn,py+lx*sn+ly*c]};
          const poly=[[-B.rt,-B.h],[-B.rb,0],[B.rb,0],[B.rt,-B.h]].map(tf);
          const areaBelow=Y=>{let out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=a[1]>=Y,ib=b[1]>=Y;if(ia)out.push(a);if(ia!==ib){const tt=(Y-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*tt,Y])}}let ar=0;for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];ar+=a[0]*b[1]-b[0]*a[1]}return Math.abs(ar)/2};
          const full=areaBelow(-1e4),want=full*clamp(st.vb/B.cap,0,1);
          g.save();g.beginPath();poly.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fillStyle='rgba(220,240,255,.16)';g.fill();
          if(want>1){let lo=Math.min(...poly.map(q=>q[1])),hi=Math.max(...poly.map(q=>q[1]));for(let i=0;i<30;i++){const m=(lo+hi)/2;if(areaBelow(m)>want)lo=m;else hi=m}
            g.clip();g.fillStyle='#efe6cf';g.fillRect(0,lo,W,H);g.fillStyle='#fffaf0';g.fillRect(0,lo,W,3)}
          g.restore();
          g.lineJoin=g.lineCap='round';for(const[pc,pw]of[['rgba(24,44,58,.75)',7.4],['#e4f6ff',4.4]]){g.lineWidth=pw;g.strokeStyle=pc;g.beginPath();g.moveTo(poly[0][0],poly[0][1]);g.lineTo(poly[1][0],poly[1][1]);g.lineTo(poly[2][0],poly[2][1]);g.lineTo(poly[3][0],poly[3][1]);g.stroke()}
          if(st.phase==='transfer'&&st.vb>1&&k>.42){const lip=poly[0],sy=BOT-A.level(Math.min(st.va,A.cap));g.fillStyle='#efe6cf';g.fillRect(lip[0]-3,lip[1],6,Math.max(0,sy-lip[1]))}
        }
        panel(g,A.x-44,BOT+18,88,26,8);panel(g,B.x-44,BOT+18,88,26,8);
        g.fillStyle='#f6ead0';g.font='700 14px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Fill this',A.x,BOT+31);g.fillText('Pour cup',B.x,BOT+31);
      }
    };
  }
};

/* =========================================================== POLE BALANCE */
/* a shark in profile, nose along +x. a = how far the jaws are open. mid() draws whatever is in its mouth. */
const shark=(g,a,mid)=>{const O='#16242f';g.lineJoin=g.lineCap='round';g.lineWidth=2.6;g.strokeStyle=O;const sk=lin(g,0,-42,0,36,'#8fb0c4','#5b7f97','#3f5e74'),P=(c,f)=>{g.beginPath();f();g.closePath();g.fillStyle=c;g.fill();g.stroke()};
  P(sk,()=>{g.moveTo(-84,-6);g.quadraticCurveTo(-112,-20,-130,-48);g.quadraticCurveTo(-116,-6,-122,28);g.quadraticCurveTo(-102,14,-84,8)});
  P(sk,()=>{g.moveTo(-22,-34);g.quadraticCurveTo(-24,-62,-46,-76);g.quadraticCurveTo(-52,-44,-58,-28)});
  P(sk,()=>{g.moveTo(-96,0);g.quadraticCurveTo(-48,-40,18,-40);g.lineTo(40,-34);g.lineTo(40,30);g.lineTo(14,36);g.quadraticCurveTo(-48,34,-96,4)});
  g.fillStyle='#eef5f8';g.beginPath();g.moveTo(-86,5);g.quadraticCurveTo(-40,12,38,10);g.lineTo(38,29);g.lineTo(14,34.5);g.quadraticCurveTo(-46,33,-86,5);g.fill();
  const e=[94*Math.cos(a),94*Math.sin(a)];P('#8e1f2c',()=>{g.moveTo(24,2);g.lineTo(e[0],-e[1]);g.quadraticCurveTo(40+30*Math.cos(a),0,e[0]*.92,e[1]*.92)});mid&&mid();
  const teeth=(d,n,x0,x1)=>{g.fillStyle='#fff';g.lineWidth=1.2;for(let i=0;i<n;i++){const x=x0+(x1-x0)*i/n,w=(x1-x0)/n;g.beginPath();g.moveTo(x,0);g.lineTo(x+w/2,d*11);g.lineTo(x+w,0);g.closePath();g.fill();g.stroke()}g.lineWidth=2.6};
  g.save();g.translate(24,4);g.rotate(a*.8);teeth(-1,7,14,64);P(sk,()=>{g.moveTo(0,0);g.lineTo(66,0);g.quadraticCurveTo(62,22,-8,32)});g.fillStyle='#eef5f8';g.beginPath();g.moveTo(2,3);g.lineTo(62,2);g.quadraticCurveTo(56,19,-6,29);g.fill();g.restore();
  g.save();g.translate(24,2);g.rotate(-a);teeth(1,8,12,72);P(sk,()=>{g.moveTo(0,0);g.lineTo(76,0);g.quadraticCurveTo(84,-10,70,-20);g.quadraticCurveTo(40,-42,-10,-42)});g.fillStyle='#fff';g.beginPath();g.arc(34,-20,6.4,0,7);g.fill();g.stroke();g.fillStyle='#111';g.beginPath();g.arc(36,-19,3,0,7);g.fill();g.lineWidth=3.4;g.beginPath();g.moveTo(25,-30);g.lineTo(43,-24);g.stroke();g.fillStyle='rgba(20,36,48,.6)';g.beginPath();g.ellipse(68,-13,2.4,1.6,0,0,7);g.fill();g.restore();
  g.lineWidth=2.2;for(let i=0;i<3;i++){g.beginPath();g.moveTo(4-i*9,-18);g.quadraticCurveTo(-3-i*9,-4,3-i*9,8);g.stroke()}g.lineWidth=2.6;P(sk,()=>{g.moveTo(-6,20);g.quadraticCurveTo(-22,46,-48,54);g.quadraticCurveTo(-38,34,-34,22)})};
const sharkFin=(g,x,y,k,dir)=>{g.save();g.translate(x,y);g.scale(k*dir,k);g.fillStyle=lin(g,0,-34,0,2,'#7d9db2','#3f5e74');g.strokeStyle='#16242f';g.lineWidth=2.4;g.lineJoin='round';g.beginPath();g.moveTo(16,2);g.quadraticCurveTo(8,-20,-14,-34);g.quadraticCurveTo(-10,-14,-16,2);g.closePath();g.fill();g.stroke();g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2.4;g.lineCap='round';g.beginPath();g.moveTo(24,3);g.quadraticCurveTo(0,8,-28,4);g.moveTo(-34,6);g.lineTo(-52,8);g.moveTo(-30,0);g.lineTo(-44,-1);g.stroke();g.restore()};
const POLE={
  id:'pole-balance',name:'Pole Balance',
  rules:'You are standing on a pole above the water. Hold Left or Right (or the arrow keys, or press and hold either side of the screen) to lean against the tilt. The wind picks up the longer you last. Small, steady corrections work best. Lean too far and you fall in, and there is a shark waiting. Last one standing wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:150,min:30,max:900},
    {id:'diff',label:'Wind',type:'select',def:'normal',opts:['calm','normal','stormy']},
    {id:'adv',label:'Advantage: wider safe zone for the first 30 seconds',type:'check',def:false}],
  survival:true,
  label:(p,s)=>s.fail?'Eaten at '+fmt(s.at||0):s.done?'Survived':'Balancing',endText:y=>y.fail?'You fell in!':'Survived!',
  mount(api){
    const o=api.opts,D=({calm:.7,normal:1,stormy:1.35})[o.diff]||1,r=mkRng(api.seed);
    const st={th:(r()-.5)*.05,w:0,inL:false,inR:false,kL:false,kR:false,fell:false,fallT:0,ph:[r()*9,r()*9,r()*9]};
    api.ctrl(`<button class="big" id="pbL">◀ Left</button><button class="big" id="pbR">Right ▶</button>`);
    const hold=(id,k)=>{const b=$(id);const on=e=>{e.preventDefault();st[k]=true;try{b.setPointerCapture(e.pointerId)}catch(_){}};const off=()=>st[k]=false;b.addEventListener('pointerdown',on);['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,off));b.addEventListener('contextmenu',e=>e.preventDefault())};
    hold('pbL','inL');hold('pbR','inR');
    let cvSide=0;api.on('pointerdown',e=>{const [x]=local(e);cvSide=x<W/2?-1:1});api.on('pointerup',()=>cvSide=0);api.on('pointercancel',()=>cvSide=0);
    api.key(k=>{if(k==='ArrowLeft'||k==='a'||k==='A')st.kL=true;if(k==='ArrowRight'||k==='d'||k==='D')st.kR=true});
    api.keyUp(k=>{if(k==='ArrowLeft'||k==='a'||k==='A')st.kL=false;if(k==='ArrowRight'||k==='d'||k==='D')st.kR=false});
    const lim=t=>(o.adv&&t<30)?.82:.6;
    api.report({p:0});
    api.play=(t,dt,z)=>{z.w=(z.w||0)-dt;if(z.w>0)return;z.w=.05+(1.1-z.q)*(.2+t*.005)*z.r();const s=st.th+st.w*.5+(z.r()-.5)*(1.15-z.q)*(.3+t*.022);z.hold(s>.03?'ArrowLeft':s<-.03?'ArrowRight':'')};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()&&!st.fell){
          const gust=(Math.sin(t*.7+st.ph[0])*.6+Math.sin(t*1.9+st.ph[1])*.3+Math.sin(t*.23+st.ph[2])*.5)*(.5+t*.012)*D;
          const input=((st.inR||st.kR||cvSide>0)?1:0)-((st.inL||st.kL||cvSide<0)?1:0);
          const k=(1.6+t*.012)*D;
          st.w+=(k*Math.sin(st.th)+gust*.55+input*2.6-st.w*.9)*dt;st.th+=st.w*dt;st.gust=gust;
          if(Math.abs(st.th)>lim(t)){st.fell=true;st.fallT=0;SFX.bad();api.fail()}
          api.report({p:clamp(t/api.limit,0,1)});
        }
        if(st.fell){st.fallT+=dt;st.w+=Math.sign(st.th)*4*dt;st.th+=st.w*dt;if(Math.abs(st.th)>1.5){st.th=Math.sign(st.th)*1.5;st.w=0}}
        /* scene: sky, sea and sea life. Everything drifts the way the wind blows. */
        if(!st.sc){st.sc=1;st.wd=0;st.off=0;st.birds=[];st.nextBird=2;st.clouds=[{x:40,y:150,s:1},{x:200,y:215,s:.75},{x:310,y:120,s:.9},{x:120,y:290,s:.6}]}
        const wdT=api.live()&&!st.fell?clamp((st.gust||0)/.9,-1,1):0;st.wd+=(wdT-st.wd)*Math.min(1,dt*1.3);const wd=st.wd;st.off+=wd*dt*70;
        const hz=388,tm=Math.max(0,t);
        {const sg=g.createLinearGradient(0,0,0,hz);sg.addColorStop(0,'#4aa9e0');sg.addColorStop(1,'#cdeef6');g.fillStyle=sg;g.fillRect(-EX,0,W+2*EX,hz+2);
         const gl=g.createRadialGradient(272,300,6,272,300,110);gl.addColorStop(0,'rgba(255,250,200,.95)');gl.addColorStop(.25,'rgba(255,240,170,.45)');gl.addColorStop(1,'rgba(255,240,170,0)');g.fillStyle=gl;g.fillRect(150,180,220,220);
         g.fillStyle='#fffbe0';g.beginPath();g.arc(272,300,26,0,7);g.fill();
         g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=2;g.lineCap='round';const sw=Math.abs(wd);if(sw>.12)for(let i=0;i<7;i++){const yy=70+((i*53)%300),L2=28+sw*60,xw=W+120+2*EX,xx=(((i*(EX?231:91)+tm*wd*150)%xw)+xw)%xw-60-EX;g.globalAlpha=Math.min(.55,sw*.7);g.beginPath();g.moveTo(xx,yy);g.lineTo(xx+(wd>0?1:-1)*L2,yy+Math.sin(i)*2);g.stroke()}g.globalAlpha=1;
         st.clouds.forEach(c=>{c.x+=(wd*20+3)*dt*c.s;if(c.x>W+90)c.x=-90;if(c.x<-90)c.x=W+90;for(let o=EX?-1:0;o<=(EX?1:0);o++)spr(g,'cloud',c.x+o*(W+180),c.y+(o?o*22:0),c.s*.86)});
         /* birds fly with the wind */
         if(tm>=st.nextBird){const dir=Math.abs(wd)>.1?Math.sign(wd):(rnd()<.5?-1:1),n=1+Math.floor(rnd()*4),by=110+rnd()*190;for(let i=0;i<n;i++)st.birds.push({x:(dir>0?-20:W+20)-dir*i*26,y:by+(rnd()-.5)*40+i*6,v:dir*(55+rnd()*30)+wd*35,ph:rnd()*6,s:.8+rnd()*.5});st.nextBird=tm+5+rnd()*8}
         g.strokeStyle='#22364a';g.lineWidth=2;g.lineCap='round';g.lineJoin='round';
         st.birds.forEach(b=>{b.x+=b.v*dt;b.ph+=dt*9;const f=Math.sin(b.ph)*6*b.s;g.beginPath();g.moveTo(b.x-9*b.s,b.y-f);g.quadraticCurveTo(b.x-4*b.s,b.y-4*b.s,b.x,b.y);g.quadraticCurveTo(b.x+4*b.s,b.y-4*b.s,b.x+9*b.s,b.y-f);g.stroke()});
         st.birds=st.birds.filter(b=>b.x>-60&&b.x<W+60);
         const sea=g.createLinearGradient(0,hz,0,H);sea.addColorStop(0,'#62cde6');sea.addColorStop(.3,'#2f9cc8');sea.addColorStop(1,'#0a3f6e');g.fillStyle=sea;g.fillRect(-EX,hz,W+2*EX,H-hz);
         g.fillStyle='rgba(255,255,255,.35)';g.fillRect(-EX,hz,W+2*EX,2);
         if(EX)for(const[ix,iw,ih]of[[-210,120,34],[520,150,46]]){g.fillStyle='#8fc0b4';g.beginPath();g.moveTo(ix-iw/2,hz+1);g.quadraticCurveTo(ix-iw*.2,hz-ih,ix+iw*.05,hz-ih*.55);g.quadraticCurveTo(ix+iw*.25,hz-ih*.9,ix+iw/2,hz+1);g.fill()}
         for(let i=0;i<16;i++){const yy=hz+5+i*i*.85,xx=272+Math.sin(tm*2.1+i*2.7)*(3+i*2.2),ww=4+i*2.4;g.fillStyle=`rgba(255,250,210,${.55-i*.028})`;g.fillRect(xx-ww/2,yy,ww,1.6+i*.12)}
         const wave=(b,x,u,amp,wl,sp)=>b+Math.sin((x-sp)/wl*6.283+u*40)*amp+Math.sin((x*1.7-sp*1.3)/wl*6.283+u*11)*amp*.4;
         for(let bi=0;bi<24;bi++){const u=bi/23,y0=hz+8+Math.pow(u,1.75)*(H-hz-14),amp=1+u*5.5,wl=30+u*80,sp=st.off*(.35+u*1.1);
          g.strokeStyle=`rgba(255,255,255,${.07+u*.17})`;g.lineWidth=1+u*2.2;g.beginPath();const wx0=-10-Math.ceil(EX/8)*8;for(let x=wx0;x<=W+10+EX;x+=8){const yy=wave(y0,x,u,amp,wl,sp);x===wx0?g.moveTo(x,yy):g.lineTo(x,yy)}g.stroke();
          if(bi%2===0){g.fillStyle=`rgba(255,255,255,${.3+u*.4})`;for(let k=0;k<(EX?14:5);k++){const fw=W+80+2*EX,fx=((((k*97+bi*53+sp*(1+u*.5))%fw)+fw)%fw)-40-EX,yy=wave(y0,fx,u,amp,wl,sp);g.fillRect(fx,yy-1.5,8+u*16,1.5+u*2.2)}}}
         /* whales and dolphins breach out of the water */
         const slot=Math.floor(tm/9),rr=mkRng(((api.seed|0)*31+slot*7919)>>>0);
         if(rr()<.8){const kind=rr()<.35?'whale':'dolphin',n=kind==='dolphin'?1+Math.floor(rr()*3):1,t0=slot*9+rr()*5,dir=rr()<.5?-1:1,x0=50+rr()*200,yw=430+rr()*50;
          for(let k=0;k<n;k++){const T0=t0+k*.38,dur=kind==='whale'?2.8:1.4,Lx=kind==='whale'?190:120,Hh=kind==='whale'?125:72,sx=x0+dir*k*34,age=tm-T0;if(age<-.1||age>dur+1)continue;
           const u=clamp(age/dur,0,1);
           if(age>=0&&age<=dur){const px=sx+dir*Lx*u,py=yw-Hh*4*u*(1-u),ang=Math.atan2(-Hh*4*(1-2*u),Lx),sc=kind==='whale'?1.05:.95;g.save();g.beginPath();g.rect(-EX,0,W+2*EX,yw+3);g.clip();g.translate(px,py);g.scale(dir,1);g.rotate(ang);g.scale(sc,sc);
            if(kind==='whale'){g.fillStyle='#34526b';g.beginPath();g.moveTo(60,2);g.quadraticCurveTo(48,-26,10,-26);g.quadraticCurveTo(-34,-24,-64,-6);g.lineTo(-86,-28);g.quadraticCurveTo(-76,-8,-80,0);g.quadraticCurveTo(-76,10,-86,30);g.lineTo(-64,8);g.quadraticCurveTo(-30,26,10,26);g.quadraticCurveTo(46,26,60,2);g.closePath();g.fillStyle=lin(g,0,-28,0,28,'#5b84a4','#27435a');g.fill();g.strokeStyle='#152634';g.lineWidth=2.2;g.lineJoin='round';g.stroke();
             g.fillStyle='#d6e6ee';g.beginPath();g.moveTo(56,6);g.quadraticCurveTo(40,24,6,24);g.quadraticCurveTo(-28,24,-58,8);g.quadraticCurveTo(-28,13,8,13);g.quadraticCurveTo(38,13,56,6);g.fill();
             g.strokeStyle='rgba(60,90,115,.45)';g.lineWidth=1.2;for(let q=0;q<5;q++){g.beginPath();g.moveTo(-30+q*14,14);g.lineTo(-24+q*14,22);g.stroke()}
             g.fillStyle='#2c465c';g.beginPath();g.moveTo(14,15);g.quadraticCurveTo(2,42,-24,46);g.quadraticCurveTo(-8,28,-6,15);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(40,-4,3.2,0,7);g.fill();g.fillStyle='#111';g.beginPath();g.arc(41,-4,1.6,0,7);g.fill()}
            else{g.fillStyle='#5d7f99';g.beginPath();g.moveTo(30,0);g.quadraticCurveTo(14,-10,-6,-9);g.quadraticCurveTo(-18,-7,-30,-3);g.lineTo(-38,-11);g.lineTo(-35,-2);g.lineTo(-39,7);g.lineTo(-30,2);g.quadraticCurveTo(-16,7,-4,9);g.quadraticCurveTo(14,9,30,0);g.closePath();g.fillStyle=lin(g,0,-11,0,10,'#8fb4cf','#456882');g.fill();g.strokeStyle='#1c3040';g.lineWidth=1.8;g.lineJoin='round';g.stroke();
             g.fillStyle='#dbe8ef';g.beginPath();g.moveTo(26,2);g.quadraticCurveTo(10,9,-6,8);g.quadraticCurveTo(10,3,26,2);g.fill();g.fillStyle='#5d7f99';g.beginPath();g.moveTo(2,-9);g.lineTo(-7,-20);g.lineTo(-10,-8);g.closePath();g.fill();g.fillStyle='#4a6a82';g.beginPath();g.moveTo(8,5);g.lineTo(-1,15);g.lineTo(-3,5);g.closePath();g.fill();g.fillStyle='#fff';g.beginPath();g.arc(19,-3,2,0,7);g.fill();g.fillStyle='#111';g.beginPath();g.arc(19.6,-3,1,0,7);g.fill()}
            g.restore()}
           [[sx,0],[sx+dir*Lx,dur]].forEach(([ex,off])=>{const a2=age-off;if(a2<0||a2>.9)return;g.fillStyle=`rgba(255,255,255,${.85*(1-a2/.9)})`;const big=kind==='whale'?1.8:1;for(let q=0;q<10;q++){const an=-Math.PI/2+(q-4.5)*.3;g.beginPath();g.arc(ex+Math.cos(an)*a2*60*big,yw+Math.sin(an)*a2*85*big+a2*a2*150,(2.5+(q%3))*big,0,7);g.fill()}g.strokeStyle=`rgba(255,255,255,${.6*(1-a2/.9)})`;g.lineWidth=2;g.beginPath();g.ellipse(ex,yw+2,12*big+a2*50*big,3+a2*10,0,0,7);g.stroke()})}}
        }
        /* the shark circles the pole, faster and closer the more you wobble */
        const F=st.fallT,sd=Math.sign(st.th)||1;if(!st.fell)st.fa=(st.fa||r()*6)+dt*(.55+Math.abs(st.th)*2.6);const fx=180+Math.cos(st.fa)*(128-Math.min(.6,Math.abs(st.th))*70),fz=Math.sin(st.fa),finOn=!st.fell||F<.25||F>2.3,fin=()=>{if(st.fell&&F>2.3){const u=(F-2.3)*46;sharkFin(g,((180+sd*u+60)%(W+120)+W+120)%(W+120)-60,486+Math.sin(F*2)*2,1.05,sd)}else sharkFin(g,fx,474+fz*18,.86+fz*.2,-Math.sign(fz)||1)};
        if(finOn&&!st.fell&&fz<0)fin();
        spr(g,'perch',180,325);
        /* castaway */
        const drop=st.fell?Math.min(260,st.fallT*st.fallT*300):0,BITE=.62,eaten=st.fell&&F>=BITE;
        if(eaten&&!st.bit){st.bit=1;tone(120,.16,'square',.07,.4);tone(70,.3,'triangle',.12,.5,.05)}
        const up=clamp((F-.18)/(BITE-.18),0,1),dn=clamp((F-.98)/.7,0,1),ny=690-300*(1-(1-up)*(1-up))-(F>BITE?Math.sin(clamp((F-BITE)/.36,0,1)*3.14)*22:0)+dn*dn*330;
        const guy=()=>{if(eaten)return;const by=322+drop,cy2=ny-82,inn=st.fell?clamp((by-cy2)/50,0,1):0;/* once the jaws reach them they ride up inside the mouth */
        g.save();g.translate(180+(st.fell?sd*(Math.min(64,F*110)+inn*8):0),st.fell?Math.min(by,cy2):by);g.rotate(st.th);g.scale(1-inn*.28,1-inn*.28);
        const arm=-.15+(st.w||0)*.25;
        if(poseSet()){drawAv(g,0,2,104,{shadow:false,pose:st.fell?'stunned':'balance'})}
        else if(drawAv(g,0,2,140,{shadow:false})){g.strokeStyle='#6b4423';g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(-70,-76+arm*40);g.lineTo(70,-76-arm*40);g.stroke();
          g.fillStyle='#6b4423';g.beginPath();g.arc(-70,-76+arm*40,5,0,7);g.arc(70,-76-arm*40,5,0,7);g.fill()}
        else{
        g.strokeStyle='#3b2410';g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(-8,0);g.lineTo(-4,-46);g.moveTo(8,0);g.lineTo(4,-46);g.stroke();
        g.fillStyle='#2f6ea8';rrect(g,-14,-56,28,16,4);g.fill();
        g.fillStyle='#ff8a2a';rrect(g,-15,-98,30,44,8);g.fill();
        g.strokeStyle='#e8b088';g.lineWidth=6;g.beginPath();g.moveTo(-12,-90);g.lineTo(-52,-88+arm*30);g.moveTo(12,-90);g.lineTo(52,-88-arm*30);g.stroke();
        g.fillStyle='#e8b088';g.beginPath();g.arc(0,-114,15,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(0,-120,15,Math.PI,0);g.fill();g.fillStyle='#ff6b5b';g.fillRect(-16,-122,32,5);
        g.fillStyle='#2a1406';g.fillRect(-6,-115,3,3);g.fillRect(4,-115,3,3);}
        g.restore()};
        if(st.fell&&F>.18&&F<1.75){/* up out of the water with its mouth open, snap, and back down */
          const open=F<BITE?.2+.55*Math.min(1,up*1.6):Math.max(0,.75-(F-BITE)*13)+(F<1.3?Math.abs(Math.sin((F-BITE)*15))*.09:0);
          const M0=g.getTransform();g.save();g.translate(180+sd*112,ny);g.rotate(-Math.PI/2+sd*(.06+dn*.5));g.scale(1.12,1.12*sd);shark(g,open,()=>{g.save();g.setTransform(M0);guy();g.restore()});g.restore();
        }else guy();
        if(finOn&&(st.fell||fz>=0))fin();
        {const fy=470,fg=g.createLinearGradient(0,fy,0,H);fg.addColorStop(0,'rgba(40,150,196,.62)');fg.addColorStop(1,'rgba(8,60,110,.78)');g.fillStyle=fg;g.fillRect(0,fy,W,H-fy);
         g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2;g.beginPath();for(let x=-6;x<=W+6;x+=8){const yy=fy+Math.sin((x-st.off*1.4)/30*6.283)*2.2+Math.sin((x*1.7-st.off*1.8)/30*6.283)*1;x===-6?g.moveTo(x,yy):g.lineTo(x,yy)}g.stroke();
         for(let i=0;i<3;i++){const q=((tm*.5+i/3)%1);g.strokeStyle=`rgba(255,255,255,${.5*(1-q)})`;g.lineWidth=2;g.beginPath();g.ellipse(180,fy+3,16+q*34,4+q*8,0,0,7);g.stroke()}}
        if(st.fell){const X=180+sd*112;[[.3,1],[1.5,1.25]].forEach(([at,k])=>{const a=F-at;if(a<0||a>1)return;for(let i=0;i<22;i++){const an=-1.57+(i-10.5)*.115,v=(150+(i*37%90))*k,x=X+Math.cos(an)*v*a*.9,y=472+Math.sin(an)*v*a*1.5+a*a*330;if(y>486)continue;g.fillStyle=`rgba(255,255,255,${.95*(1-a)})`;g.beginPath();g.arc(x,y,(3+i%4*1.3)*k,0,7);g.fill()}g.strokeStyle=`rgba(255,255,255,${.8*(1-a)})`;g.lineWidth=3;g.beginPath();g.ellipse(X,476,30+a*70*k,6+a*13,0,0,7);g.stroke()});
          if(F>BITE&&F<1.9){const q=Math.min(1,(F-BITE)*7),z=(1.3-.3*q)*40;g.save();g.translate(X>180?98:262,392);g.rotate(-.1*sd);g.globalAlpha=Math.min(1,(1.9-F)*4);txt(g,'CHOMP!',0,0,z,'#ffe14a','center',10);g.restore()}
          if(F>2.1)for(let i=0;i<5;i++){const b=(F*.7+i*.21)%1;g.strokeStyle=`rgba(255,255,255,${.8*(1-b)})`;g.lineWidth=1.6;g.beginPath();g.arc(X+Math.sin(i*2.4+F*2)*14,520-b*46,2.5+i%3*1.6,0,7);g.stroke()}}
        /* meter */
        const L=lim(Math.max(0,t)),cx=W/2,cy=110,R=76;
        panel(g,cx-100,42,200,86,14);
        g.lineCap='butt';g.lineWidth=17;g.strokeStyle='#120a05';g.beginPath();g.arc(cx,cy,R-20,-Math.PI/2-1.14,-Math.PI/2+1.14);g.stroke();g.lineWidth=12;g.strokeStyle='#e5452f';g.beginPath();g.arc(cx,cy,R-20,-Math.PI/2-1.1,-Math.PI/2+1.1);g.stroke();
        g.strokeStyle='#58c95e';g.beginPath();g.arc(cx,cy,R-20,-Math.PI/2-L*1.1/.82,-Math.PI/2+L*1.1/.82);g.stroke();g.lineWidth=3;g.strokeStyle='rgba(255,255,255,.4)';g.beginPath();g.arc(cx,cy,R-16.5,-Math.PI/2-1.08,-Math.PI/2+1.08);g.stroke();
        const a=-Math.PI/2+clamp(st.th/.82*1.1,-1.3,1.3);for(const[c,w]of[['#22180f',6.4],['#fff6dc',3.4]]){g.lineCap='round';g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*(R-12),cy+Math.sin(a)*(R-12));g.stroke()}ball(g,cx,cy,6.4,'#e8b84a');
        if(o.adv&&t<30&&t>=0&&api.live()){g.fillStyle='#ffd77a';g.font='700 13px "Fredoka",sans-serif';g.fillText('Wide zone: '+Math.ceil(30-t)+'s',cx,148)}
      }
    };
  }
};

/* =========================================================== BALL MAZE */
const MAZE={
  id:'ball-maze',name:'Ball Maze',
  rules:'Tilt the board to roll your ball from the top corner to the flag. Drag anywhere (or use the arrow keys) to tilt: the ball rolls the opposite way, so tilt left to send it right and up to send it down. It keeps rolling, so ease off before corners. Fall in a hole and you go back to the start. First to the flag wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:150,min:30,max:900},
    {id:'size',label:'Maze size',type:'select',def:'small',opts:['small','large']},
    {id:'holes',label:'Holes',type:'select',def:'visible',opts:['visible','hidden']},
    {id:'adv',label:'Advantage: checkpoint halfway',type:'check',def:false}],
  botTime:o=>(o.size==='large'?95:60)*(o.holes==='hidden'?1.35:1),
  label:(p,s)=>s.done?'Reached the flag':Math.round(p*100)+'% of the way',
  mount(api){
    const o=api.opts,r=mkRng(api.seed),C=o.size==='large'?7:6,Rw=o.size==='large'?10:8;
    const cell=Math.min((W-24)/C,(H-70)/Rw),X0=(W-cell*C)/2,Y0=52;
    const wE=[],wS=[];for(let c=0;c<C;c++){wE[c]=[];wS[c]=[];for(let y=0;y<Rw;y++){wE[c][y]=true;wS[c][y]=true}}
    {const seen=new Set(['0,0']),stack=[[0,0]];while(stack.length){const [c,y]=stack[stack.length-1];const nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[c+a,y+b]).filter(([a,b])=>a>=0&&b>=0&&a<C&&b<Rw&&!seen.has(a+','+b));
      if(!nb.length){stack.pop();continue}const [nc,ny]=nb[Math.floor(r()*nb.length)];if(nc>c)wE[c][y]=false;else if(nc<c)wE[nc][y]=false;else if(ny>y)wS[c][y]=false;else wS[c][ny]=false;seen.add(nc+','+ny);stack.push([nc,ny])}}
    const open=(c,y,a,b)=>{const nc=c+a,ny=y+b;if(nc<0||ny<0||nc>=C||ny>=Rw)return false;if(a===1)return!wE[c][y];if(a===-1)return!wE[nc][y];if(b===1)return!wS[c][y];return!wS[c][ny]};
    const prev={},q=[[0,0]];prev['0,0']=null;while(q.length){const [c,y]=q.shift();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(open(c,y,a,b)&&!((c+a)+','+(y+b) in prev)){prev[(c+a)+','+(y+b)]=[c,y];q.push([c+a,y+b])}}
    const path=[];let cur=[C-1,Rw-1];while(cur){path.unshift(cur);cur=prev[cur[0]+','+cur[1]]}
    const pidx={};path.forEach(([c,y],i)=>pidx[c+','+y]=i);
    const ctr=(c,y)=>[X0+(c+.5)*cell,Y0+(y+.5)*cell];
    const holes=[],BR=cell*.14,HR=cell*.18;
    path.forEach(([c,y],i)=>{if(i<2||i>path.length-3||i%3!==1)return;const nx=path[i+1],dx=nx[0]-c,dy=nx[1]-y,side=r()<.5?-1:1,[px,py]=ctr(c,y);holes.push(dx?[px,py+side*cell*.21]:[px+side*cell*.21,py])});
    for(let c=0;c<C;c++)for(let y=0;y<Rw;y++){if(pidx[c+','+y]!=null||r()>.35)continue;const [px,py]=ctr(c,y);holes.push([px+(r()-.5)*cell*.3,py+(r()-.5)*cell*.3])}
    const TH=Math.max(4,cell*.1),walls=[];
    const addW=(x,y,w,h)=>walls.push([x,y,w,h]);
    addW(X0-TH/2,Y0-TH/2,cell*C+TH,TH);addW(X0-TH/2,Y0+cell*Rw-TH/2,cell*C+TH,TH);addW(X0-TH/2,Y0-TH/2,TH,cell*Rw+TH);addW(X0+cell*C-TH/2,Y0-TH/2,TH,cell*Rw+TH);
    for(let c=0;c<C;c++)for(let y=0;y<Rw;y++){if(c<C-1&&wE[c][y])addW(X0+(c+1)*cell-TH/2,Y0+y*cell-TH/2,TH,cell+TH);if(y<Rw-1&&wS[c][y])addW(X0+c*cell-TH/2,Y0+(y+1)*cell-TH/2,cell+TH,TH)}
    const midI=Math.floor(path.length/2),startCell=o.adv?path[midI]:path[0],[sx,sy]=ctr(startCell[0],startCell[1]);
    const goal=ctr(C-1,Rw-1);
    const st={x:sx,y:sy,vx:0,vy:0,best:o.adv?midI:0,fall:0,seen:new Set(),joy:null,keys:{}};
    st.wood=new Image();st.wood.src='img/sc_woodl.webp';if(o.adv)st.checkpoint=[sx,sy];
    api.ctrl(`<p class="note">Drag or use the arrow keys to tilt. The ball rolls the opposite way.</p>`);
    api.on('pointerdown',e=>{const [x,y]=local(e);st.joy={ox:x,oy:y,x,y}});
    api.on('pointermove',e=>{if(!st.joy)return;const [x,y]=local(e);st.joy.x=x;st.joy.y=y});
    const endJ=()=>{st.joy=null};api.on('pointerup',endJ);api.on('pointercancel',endJ);
    const map={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d'};
    api.key(k=>{if(map[k])st.keys[map[k]]=true});api.keyUp(k=>{if(map[k])st.keys[map[k]]=false});
    const report=done=>api.report({p:done?1:Math.min(.98,st.best/(path.length-1)),done});
    report(false);
    api.play=(t,dt,z)=>{if(z.i==null||st.fall>0){z.i=o.adv?midI:0;if(st.fall>0)return}if(!z.on){z.on=1;z.down(180,300)}
      const wp=i=>{const[c,y]=path[Math.min(i,path.length-1)],[px,py]=ctr(c,y),h=holes.find(h=>Math.hypot(h[0]-px,h[1]-py)<cell*.3);return h?[px-(h[0]-px)*.95,py-(h[1]-py)*.95]:[px,py]};
      let[gx,gy]=wp(z.i);if(Math.hypot(st.x-gx,st.y-gy)<cell*.15&&z.i<path.length-1){z.i++;[gx,gy]=wp(z.i)}z.nx=(z.nx||0)*.94+(z.r()-.5)*(1.05-z.q)*.2;z.ny=(z.ny||0)*.94+(z.r()-.5)*(1.05-z.q)*.2;
      const mv=cell*(.9+z.q*1.3),vx=clamp((gx-st.x)*3.4,-mv,mv),vy=clamp((gy-st.y)*3.4,-mv,mv),u=clamp((vx-st.vx)*5/(cell*9)+z.nx,-1,1),v=clamp((vy-st.vy)*5/(cell*9)+z.ny,-1,1);z.move(180-u*45,300-v*45)};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){
          if(st.fall>0){st.fall-=dt;if(st.fall<=0){[st.x,st.y]=st.checkpoint||[sx,sy];st.vx=st.vy=0}}
          else{
            let ax=0,ay=0;if(st.joy){ax=clamp((st.joy.x-st.joy.ox)/45,-1,1);ay=clamp((st.joy.y-st.joy.oy)/45,-1,1)}
            ax+=(st.keys.r?1:0)-(st.keys.l?1:0);ay+=(st.keys.d?1:0)-(st.keys.u?1:0);const al=Math.hypot(ax,ay);if(al>1){ax/=al;ay/=al}
            ax=-ax;ay=-ay;st.tilt=[ax,ay];
            const acc=cell*9;st.vx+=ax*acc*dt;st.vy+=ay*acc*dt;const fr=Math.exp(-1.6*dt);st.vx*=fr;st.vy*=fr;
            const mv=cell*6,sp=Math.hypot(st.vx,st.vy);if(sp>mv){st.vx*=mv/sp;st.vy*=mv/sp}
            const steps=Math.ceil(Math.max(Math.abs(st.vx),Math.abs(st.vy))*dt/(BR*.5))||1;
            for(let s=0;s<steps;s++){st.x+=st.vx*dt/steps;st.y+=st.vy*dt/steps;
              for(const [wx,wy,ww,wh] of walls){const cx=clamp(st.x,wx,wx+ww),cy=clamp(st.y,wy,wy+wh),dx=st.x-cx,dy=st.y-cy,d=Math.hypot(dx,dy);
                if(d<BR){if(d<1e-6){continue}const nx=dx/d,ny=dy/d;st.x=cx+nx*BR;st.y=cy+ny*BR;const vn=st.vx*nx+st.vy*ny;if(vn<0){st.vx-=1.35*vn*nx;st.vy-=1.35*vn*ny}}}}
            for(const h of holes){if(Math.hypot(st.x-h[0],st.y-h[1])<HR*.8){st.fall=.7;st.fx=h[0];st.fy=h[1];st.seen.add(h);SFX.bad();break}}
            const c=Math.floor((st.x-X0)/cell),y=Math.floor((st.y-Y0)/cell),pi=pidx[c+','+y];if(pi!=null&&pi>st.best){st.best=pi;if(o.adv&&pi>=midI)st.checkpoint=st.checkpoint||[sx,sy]}
            report(false);
            if(Math.hypot(st.x-goal[0],st.y-goal[1])<cell*.3){report(true);SFX.win();api.finish()}
          }
        }
        /* draw */
        scene(g,'woodd',0,'#5b3820');const tl=st.tilt||[0,0],mw=cell*C,mh=cell*Rw;
        g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=26;g.shadowOffsetX=8-tl[0]*14;g.shadowOffsetY=12-tl[1]*14;g.fillStyle='#d2a164';g.fillRect(X0,Y0,mw,mh);g.restore();
        cached(g,'mzf'+(st.wood&&st.wood.complete&&st.wood.naturalWidth?1:0)+cell.toFixed(2)+api.seed,mw,mh,0,X0,Y0,q=>{q.fillStyle='#d9ab6c';q.fillRect(0,0,mw,mh);const im=st.wood;if(im&&im.complete&&im.naturalWidth)q.drawImage(im,0,0,720,720*mh/mw,0,0,mw,mh)});
        if(tl[0]||tl[1]){const gr=g.createLinearGradient(X0+mw/2-tl[0]*mw/2,Y0+mh/2-tl[1]*mh/2,X0+mw/2+tl[0]*mw/2,Y0+mh/2+tl[1]*mh/2);gr.addColorStop(0,'rgba(0,0,0,.24)');gr.addColorStop(1,'rgba(255,255,255,.2)');g.fillStyle=gr;g.fillRect(X0,Y0,mw,mh)}
        g.fillStyle='rgba(255,138,42,.25)';const [s0x,s0y]=ctr(path[0][0],path[0][1]);g.beginPath();g.arc(s0x,s0y,cell*.34,0,7);g.fill();
        if(o.adv){const [mx,my]=ctr(path[midI][0],path[midI][1]);g.strokeStyle='rgba(255,215,122,.8)';g.lineWidth=2;g.setLineDash([4,4]);g.beginPath();g.arc(mx,my,cell*.34,0,7);g.stroke();g.setLineDash([])}
        const showAll=o.holes!=='hidden'||t<3;
        holes.forEach(h=>{if(!showAll&&!st.seen.has(h))return;g.fillStyle='rgba(255,236,190,.55)';g.beginPath();g.arc(h[0]+.6,h[1]+1.2,HR+1.8,0,7);g.fill();const hg=g.createRadialGradient(h[0],h[1]+HR*.5,HR*.1,h[0],h[1],HR);hg.addColorStop(0,'#3a2210');hg.addColorStop(1,'#0c0502');g.fillStyle=hg;g.beginPath();g.arc(h[0],h[1],HR,0,7);g.fill();g.strokeStyle='#5e3718';g.lineWidth=1.8;g.stroke()});
        if(o.holes==='hidden'&&t>=0&&t<3&&api.live()){txt(g,'Memorize the holes! '+Math.ceil(3-t),W/2,H-13,20,'#ffd77a')}
        cached(g,'mzw'+cell.toFixed(2)+api.seed,W,H,0,0,0,q=>{q.save();q.shadowColor='rgba(40,18,2,.6)';q.shadowBlur=9;q.shadowOffsetX=6;q.shadowOffsetY=9;q.fillStyle='#22180f';walls.forEach(([x,y,w,h])=>{rrect(q,x-.8,y-.8,w+1.6,h+1.6,2.4);q.fill()});q.restore();q.fillStyle='#22180f';walls.forEach(([x,y,w,h])=>{rrect(q,x-.8,y-.8,w+1.6,h+1.6,2.4);q.fill()});q.fillStyle='#8f5a2e';walls.forEach(([x,y,w,h])=>{rrect(q,x+.6,y+.6,w-1.2,h-1.2,1.6);q.fill()});q.fillStyle='#c98a4e';walls.forEach(([x,y,w,h])=>{if(w>h)q.fillRect(x+1.4,y+1,w-2.8,h*.4);else q.fillRect(x+1,y+1.4,w*.4,h-2.8)});q.fillStyle='rgba(255,226,170,.6)';walls.forEach(([x,y,w,h])=>{if(w>h)q.fillRect(x+1.4,y+1,w-2.8,.9);else q.fillRect(x+1,y+1.4,.9,h-2.8)})});
        glow(g,goal[0],goal[1],cell*.5,'255,210,90',.4+.2*Math.sin(t*4));g.lineJoin='round';g.lineCap='round';for(const[c,w]of[['#22180f',5],['#d9a868',2.6]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(goal[0],goal[1]-cell*.34);g.lineTo(goal[0],goal[1]+cell*.2);g.stroke()}
        {const wv=Math.sin(t*5)*cell*.03;g.beginPath();g.moveTo(goal[0]+1.4,goal[1]-cell*.34);g.quadraticCurveTo(goal[0]+cell*.16,goal[1]-cell*.36+wv,goal[0]+cell*.32,goal[1]-cell*.22+wv);g.quadraticCurveTo(goal[0]+cell*.14,goal[1]-cell*.16+wv,goal[0]+1.4,goal[1]-cell*.08);g.closePath();g.fillStyle=lin(g,0,goal[1]-cell*.34,0,goal[1]-cell*.08,'#ffb45e','#e0500f');g.fill();g.strokeStyle='#22180f';g.lineWidth=1.6;g.stroke()}
        const fs=st.fall>0?Math.max(.1,st.fall/.7):1,bx=st.fall>0?st.fx+(st.x-st.fx)*fs:st.x,by=st.fall>0?st.fy+(st.y-st.fy)*fs:st.y;
        g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(bx+2,by+3,BR*fs,0,7);g.fill();
        const gr=g.createRadialGradient(bx-BR*.4,by-BR*.4,1,bx,by,BR*fs);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#9aa3a8');g.fillStyle=gr;g.beginPath();g.arc(bx,by,BR*fs,0,7);g.fill();
        if(st.joy){g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=2;g.beginPath();g.arc(st.joy.ox,st.joy.oy,45,0,7);g.stroke();g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.arc(st.joy.ox+clamp(st.joy.x-st.joy.ox,-45,45),st.joy.oy+clamp(st.joy.y-st.joy.oy,-45,45),14,0,7);g.fill()}
        g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(Math.round(Math.min(.98,st.best/(path.length-1))*100)+'% of the way',W/2,24);
      }
    };
  }
};

const LIVE={};
const botLive=(b)=>LIVE[b.n]||{p:0};
/* =========================================================== SNACK ATTACK (shared board) */
const SNACK={
  id:'snack-attack',name:'Snack Attack',
  rules:'Everyone shares one beach and food falls from the sky. Hold the left or right button (or the arrow keys) to slide your basket and catch it. Other baskets block your way, so press HOP (or Up or Space) to jump over them the way you are going. You can catch things in mid-air too. Coconuts and bananas are 1 point, fish 2, golden coconuts 5. Catch a boulder and you are stunned for a few seconds. Most points when time runs out wins.',
  settings:[
    {id:'time',label:'Round length (seconds)',type:'number',def:60,min:30,max:300},
    {id:'speed',label:'Drop speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'bots',label:'Bot skill',type:'select',def:'normal',opts:['easy','normal','hard']},
    {id:'adv',label:'Advantage: shield from the first boulder',type:'check',def:false}],
  noTime:true,
  score:s=>s.pts||0,
  label:(p,s)=>(s.pts||0)+' pts',
  makeBot:n=>({n}),
  bot:botLive,
  mount(api){
    const o=api.opts,r=mkRng(api.seed),SPD=({slow:.8,normal:1,fast:1.25})[o.speed]||1,L=api.limit,SK=({easy:.6,normal:.85,hard:1.05})[o.bots]||.85;
    const TYPES={coco:1,banana:1,fish:2,gold:5,rock:0};
    const drops=[];let tt=.8;while(tt<L-1){const u=tt/L,k=r(),rock=.14+.12*u;const type=k<rock?'rock':k<rock+.05?'gold':k<rock+.2?'fish':k<rock+.46?'banana':'coco';
      drops.push({t:tt,x:24+r()*(W-48),type,v:(170+140*u)*SPD*(.85+r()*.3),gone:false});tt+=Math.max(.3,.8-.45*u)*(.75+r()*.5)/SPD}
    const CY=478,CW=27,COL=['#ff8a2a','#ff6b5b','#7fe08a','#4fb3ff'];
    const P=['You',...BOTS].map((n,i)=>({n,me:i===0,x:60+i*80,tx:60+i*80,pts:0,stun:0,shield:i===0&&!!o.adv,col:COL[i],react:r()*.25,face:1,air:0,hx0:0,hx1:0,hopCd:0}));
    const HOP=.5,HD=2.6*CW;
    const hop=(p,d)=>{if(p.air>0||p.stun>0||p.hopCd>0)return;p.face=d;p.air=HOP;p.hx0=p.x;p.hx1=clamp(p.x+d*HD,CW,W-CW);p.hopCd=.15;if(p.me)tone(520,.08,'triangle',.05,1.6)};
    const lift=p=>p.air>0?Math.sin((1-p.air/HOP)*Math.PI)*70:0;
    const st={pops:[],keys:{},drag:false};
    api.ctrl(`<button class="big" id="saL" style="min-width:120px">◀ Hop</button><button class="big" id="saR" style="min-width:120px">Hop ▶</button><p class="note">Drag on the beach to slide. Hop over cups that are in your way.</p>`);
    $('saL').addEventListener('pointerdown',e=>{e.preventDefault();if(api.live())hop(P[0],-1)});$('saR').addEventListener('pointerdown',e=>{e.preventDefault();if(api.live())hop(P[0],1)});
    api.on('pointerdown',e=>{st.drag=true;P[0].tx=local(e)[0]});api.on('pointermove',e=>{if(st.drag)P[0].tx=local(e)[0]});
    const up=()=>{st.drag=false};api.on('pointerup',up);api.on('pointercancel',up);
    api.key(k=>{if(k==='ArrowLeft'||k==='a'||k==='A'){st.keys.l=true;P[0].face=-1}if(k==='ArrowRight'||k==='d'||k==='D'){st.keys.r=true;P[0].face=1}if((k==='ArrowUp'||k===' '||k==='w'||k==='W')&&api.live())hop(P[0],P[0].face)});
    api.keyUp(k=>{if(k==='ArrowLeft'||k==='a'||k==='A')st.keys.l=false;if(k==='ArrowRight'||k==='d'||k==='D')st.keys.r=false});
    const sync=()=>P.forEach(p=>{const s={pts:p.pts,p:p.pts/100};if(p.me)api.report(s);else LIVE[p.n]=s});sync();
    const yOf=(d,t)=>(t-d.t)*d.v;
    const radg=(g,x,y,r0,r1,c0,c1)=>{const q=g.createRadialGradient(x,y,r0,x,y,r1);q.addColorStop(0,c0);q.addColorStop(1,c1);return q};
    const icon=(g,type,x,y,t,ph)=>{
      g.save();g.translate(x,y);g.scale(1.2,1.2);g.lineJoin='round';g.lineCap='round';
      const spin=type==='rock'?Math.sin(t*3+ph)*.5:type==='fish'?Math.sin(t*6+ph)*.28:Math.sin(t*2.2+ph)*.45;g.rotate(spin);
      if(type==='rock'){
        g.fillStyle='rgba(0,0,0,.22)';g.beginPath();g.ellipse(2,14,13,4,0,0,7);g.fill();
        const pts=[[-14,3],[-11,-8],[-3,-14],[7,-12],[14,-3],[12,8],[3,14],[-8,11]];
        g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();
        g.fillStyle=radg(g,-5,-6,2,22,'#a7ada3','#4d524c');g.fill();g.strokeStyle='#2e322d';g.lineWidth=2;g.stroke();
        g.strokeStyle='rgba(30,34,30,.7)';g.lineWidth=1.6;g.beginPath();g.moveTo(-2,-12);g.lineTo(1,-4);g.lineTo(-4,2);g.lineTo(2,9);g.stroke();
        g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.ellipse(-6,-7,4,2.2,-.6,0,7);g.fill();
        g.fillStyle='#ff6b5b';g.font='700 11px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';
        g.restore();return}
      if(type==='coco'||type==='gold'){
        const G=type==='gold';
        if(G){g.shadowColor='#ffd34a';g.shadowBlur=16}
        g.beginPath();g.arc(0,0,13,0,7);g.fillStyle=G?radg(g,-4,-5,1,17,'#fff3a8','#d99a10'):radg(g,-4,-5,1,17,'#a8743c','#4a2c12');g.fill();g.shadowBlur=0;
        g.strokeStyle=G?'#9a6a08':'#2d1808';g.lineWidth=2;g.stroke();
        if(!G){g.strokeStyle='rgba(40,22,8,.55)';g.lineWidth=1;for(let k=0;k<7;k++){const a=k*.9+.4;g.beginPath();g.moveTo(Math.cos(a)*6,Math.sin(a)*6);g.lineTo(Math.cos(a)*12,Math.sin(a)*12);g.stroke()}}
        g.fillStyle=G?'#b57a0a':'#1d1006';[[-4,1],[4,1],[0,6]].forEach(q=>{g.beginPath();g.arc(q[0],q[1],2,0,7);g.fill()});
        g.fillStyle='rgba(255,255,255,'+(G?.8:.35)+')';g.beginPath();g.ellipse(-5,-7,4.5,2.6,-.7,0,7);g.fill();
        if(G){g.fillStyle='#fff';const tw=Math.sin(t*9+ph)*.5+.5;g.globalAlpha=tw;[[13,-12],[-14,-8],[12,12]].forEach((q,i)=>{const z=2+tw*3+i*.3;g.beginPath();g.moveTo(q[0],q[1]-z);g.lineTo(q[0]+z*.35,q[1]);g.lineTo(q[0],q[1]+z);g.lineTo(q[0]-z*.35,q[1]);g.closePath();g.fill()});g.globalAlpha=1}
        g.restore();return}
      if(type==='banana'){
        g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(1,12,12,3,0,0,7);g.fill();
        g.beginPath();g.moveTo(-14,-7);g.bezierCurveTo(-12,10,6,15,15,-2);g.bezierCurveTo(8,6,-4,5,-9,-8);g.closePath();
        const q=g.createLinearGradient(0,-8,0,14);q.addColorStop(0,'#fff09a');q.addColorStop(.5,'#ffd92e');q.addColorStop(1,'#e3a410');g.fillStyle=q;g.fill();
        g.strokeStyle='#7a5208';g.lineWidth=2;g.stroke();
        g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2;g.beginPath();g.moveTo(-9,-3);g.bezierCurveTo(-6,6,3,9,9,2);g.stroke();
        g.fillStyle='#5a3d12';g.beginPath();g.arc(-13,-8,3.2,0,7);g.fill();g.beginPath();g.arc(15,-3,2.6,0,7);g.fill();
        g.restore();return}
      /* fish */
      g.fillStyle='rgba(0,0,0,.16)';g.beginPath();g.ellipse(0,13,13,3,0,0,7);g.fill();
      const wag=Math.sin(t*10+ph)*3;
      g.beginPath();g.moveTo(10,0);g.quadraticCurveTo(21,-9+wag,22,-10+wag);g.quadraticCurveTo(18,0,22,10-wag);g.quadraticCurveTo(21,9-wag,10,0);g.fillStyle='#ff9a3c';g.fill();g.strokeStyle='#8a3d08';g.lineWidth=1.6;g.stroke();
      g.beginPath();g.moveTo(-3,-7);g.quadraticCurveTo(1,-15,7,-8);g.closePath();g.fillStyle='#ff9a3c';g.fill();g.stroke();
      g.beginPath();g.ellipse(0,0,14,8,0,0,7);const q=g.createLinearGradient(0,-8,0,8);q.addColorStop(0,'#5fd0ff');q.addColorStop(.55,'#2f93e8');q.addColorStop(1,'#d6f1ff');g.fillStyle=q;g.fill();g.strokeStyle='#124a85';g.lineWidth=2;g.stroke();
      g.strokeStyle='rgba(255,255,255,.4)';g.lineWidth=1;for(let k=-1;k<=1;k++){g.beginPath();g.arc(k*5,0,4,-1,1);g.stroke()}
      g.fillStyle='#fff';g.beginPath();g.arc(-8,-2,2.8,0,7);g.fill();g.fillStyle='#10223a';g.beginPath();g.arc(-8.6,-2,1.5,0,7);g.fill();
      g.strokeStyle='#124a85';g.lineWidth=1.4;g.beginPath();g.arc(-11,3,2.2,.2,1.8);g.stroke();
      g.restore()};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){
          const me=P[0];if(st.keys.l)me.tx=me.x-60;if(st.keys.r)me.tx=me.x+60;if(!st.keys.l&&!st.keys.r&&!st.drag)me.tx=me.x;
          /* bots chase the best thing they can reach and dodge rocks */
          P.slice(1).forEach(p=>{if(p.stun>0){p.tx=p.x;return}let best=null,bs=-1e9;
            for(const d of drops){if(d.gone||t<d.t-.1)continue;const y=yOf(d,t);if(y>CY)continue;const tl=(CY-y)/d.v,dist=Math.abs(d.x-p.x);if(dist/(480*SK)>tl+.05)continue;
              const v=d.type==='rock'?-1:TYPES[d.type],sc=v*3-tl*2-dist/200;if(v>0&&sc>bs){bs=sc;best=d}}
            const threat=drops.find(d=>!d.gone&&d.type==='rock'&&t>=d.t&&yOf(d,t)>CY-110&&yOf(d,t)<CY&&Math.abs(d.x-p.x)<CW+16);
            p.tx=threat?p.x+(p.x<threat.x?-80:80):best?best.x+Math.sin(t*3+p.react*20)*6:p.x;
            const dir=Math.sign(p.tx-p.x);if(dir&&Math.abs(p.tx-p.x)>CW*1.5&&P.some(q=>q!==p&&q.air<=0&&Math.sign(q.x-p.x)===dir&&Math.abs(q.x-p.x)<CW*2.3&&Math.abs(q.x-p.x)<Math.abs(p.tx-p.x))&&r()<dt*6*SK)hop(p,dir)});
          P.forEach(p=>{if(p.stun>0)p.stun-=dt;if(p.hopCd>0&&p.air<=0)p.hopCd-=dt;
            if(p.air>0){p.air-=dt;const k=clamp(1-p.air/HOP,0,1);p.x=p.hx0+(p.hx1-p.hx0)*k;
              if(p.air<=0){p.air=0;p.x=p.hx1;p.tx=p.x;
                /* landed on someone: slide to the nearest open spot */
                for(let it=0;it<6;it++){const q=P.find(q=>q!==p&&q.air<=0&&Math.abs(q.x-p.x)<CW*2);if(!q)break;let nx=q.x+(p.x>=q.x?1:-1)*CW*2;if(nx<CW||nx>W-CW)nx=q.x-(p.x>=q.x?1:-1)*CW*2;p.x=clamp(nx,CW,W-CW)}}
              return}
            const sp=(p.me?520:480*SK)*(p.stun>0?0:1);let d=clamp(p.tx-p.x,-sp*dt,sp*dt);if(d)p.face=Math.sign(d);
            /* cups on the ground block each other: no pushing */
            for(const q of P){if(q===p||q.air>0)continue;const gap=q.x-p.x;if(d>0&&gap>0&&gap<CW*2+d)d=Math.max(0,gap-CW*2);if(d<0&&gap<0&&-gap<CW*2-d)d=Math.min(0,gap+CW*2)}
            p.x=clamp(p.x+d,CW,W-CW)});
          for(const d of drops){if(d.gone||t<d.t)continue;const y=yOf(d,t);
            {const p=P.filter(p=>p.stun<=0&&Math.abs(d.x-p.x)<CW+5&&y>=CY-lift(p)-6&&y<=CY-lift(p)+14).sort((a,b)=>Math.abs(d.x-a.x)-Math.abs(d.x-b.x))[0];
              if(p){d.gone=true;if(d.type==='rock'){if(p.shield){p.shield=false;st.pops.push({x:d.x,y:CY-24,txt:'Blocked!',c:'#7fe08a',l:1})}else{p.stun=2.5;st.pops.push({x:d.x,y:CY-24,txt:p.me?'Stunned!':p.n+' stunned',c:'#ff6b5b',l:1})}if(p.me)SFX.bad()}
                else{p.pts+=TYPES[d.type];st.pops.push({x:d.x,y:CY-24,txt:'+'+TYPES[d.type],c:p.col,l:.9});if(p.me)SFX.good()}sync()}}
            if(y>H+30)d.gone=true}
        }
        beachBG(g,t);
        if(t>=0)for(const d of drops){if(d.gone||t<d.t)continue;const y=yOf(d,t);if(y<-20)continue;snackArt(g,d.type,d.x,y,t,d.x*.37)}
        P.forEach(p=>{const lf=lift(p);if(lf){g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(p.x,CY+30,CW*(1-lf/140),5,0,0,7);g.fill()}
          const dim=p.stun>0?.5+.3*Math.sin(t*20):1;
          g.save();g.globalAlpha=dim;
          if(p.me)drawAv(g,p.x,CY-lf+79,50,{pose:'cheer'});
          basket(g,p.x,CY-lf,CW*.95,p.col);
          g.restore();
          if(p.shield){g.strokeStyle='rgba(127,224,138,.8)';g.lineWidth=3;g.beginPath();g.arc(p.x,CY-lf+8,CW+8,Math.PI*1.05,Math.PI*1.95);g.stroke()}
          g.fillStyle=p.col;g.font='700 12px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=3;g.strokeStyle='rgba(30,20,8,.6)';g.fillStyle='#fff';g.strokeText(p.me?'You':p.n,p.x,CY-lf+17);g.fillText(p.me?'You':p.n,p.x,CY-lf+17)});
        st.pops.forEach(p=>{p.l-=dt;p.y-=40*dt;g.globalAlpha=Math.max(0,p.l);g.fillStyle=p.c;g.font='20px "Lilita One",sans-serif';g.textAlign='center';g.fillText(p.txt,p.x,p.y)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        panel(g,8,8,W-16,34,10);g.font='700 14px "Fredoka",sans-serif';g.textBaseline='middle';
        P.forEach((p,i)=>{g.fillStyle=p.col;g.textAlign='center';g.fillText(`${p.me?'You':p.n} ${p.pts}`,8+(W-16)*(i+.5)/4,25)});
      }
    };
  }
};
/* =========================================================== TIKI DRUMS */
/* the notes for one song, and the most points it is worth */
const drumSong=(o,L,r)=>{const elim=o.mode==='elimination',SP=({slow:.8,normal:1,fast:1.2})[o.speed]||1;
    const notes=[];let t0=1.2,last=-1,rep=0;
    while(t0<L-.6){const u=t0/L,gap=Math.max(.24,(.6-.3*u)/SP)*(elim?Math.max(.6,1-t0/240):1);let lane=Math.floor(r()*4);if(lane===last){rep++;if(rep>1){lane=(lane+1+Math.floor(r()*3))%4;rep=0}}else rep=0;last=lane;
      notes.push({t:t0,lane,hit:null});if(r()<.12+.1*u){let l2=(lane+1+Math.floor(r()*3))%4;notes.push({t:t0,lane:l2,hit:null})}
      t0+=gap*(r()<.2?.5:1)}
    let mx=0,cb=0;notes.forEach(()=>{cb++;mx+=Math.round(100*Math.min(3,1+Math.floor(cb/10)*.5))});return{notes,mx};
};
const DRUMS={
  id:'tiki-drums',name:'Tiki Drums',
  rules:'Notes fall down four lanes. Hit the matching drum (or the D, F, J and K keys) as each note crosses the line. A perfect hit is 100 points and a good one is 50. Every 10 hits in a row raises your bonus, up to 3 times the points, and a miss resets it. Hit a drum when no note is there and you lose 30 points and your bonus (in Elimination it counts as a miss). In Score mode the most points wins. In Elimination mode you are out after too many misses, and the notes keep speeding up.',
  settings:[
    {id:'time',label:'Round length (seconds)',type:'number',def:60,min:20,max:300},
    {id:'mode',label:'Mode',type:'select',def:'score',opts:['score','elimination']},
    {id:'lives',label:'Misses allowed (elimination)',type:'number',def:5,min:1,max:30},
    {id:'speed',label:'Note speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: first 3 misses forgiven',type:'check',def:false}],
  get survival(){return (CUR.opts||{}).mode==='elimination'},
  noTime:true,
  get score(){return this.survival?undefined:(s=>s.pts||0)},
  label:(p,s)=>s.fail?'Out at '+fmt(s.at||0):DRUMS.survival?(s.done?'Survived':'Still drumming'):(s.pts||0).toLocaleString('en-US')+' pts',
  /* bots score real points too, out of the same song a player gets, so the board and the ranking always agree */
  get makeBot(){return this.survival?undefined:((n,r,o,L)=>({n,f:.2+r()*.5,mx:drumSong(o,L,mkRng(Math.floor(r()*1e9))).mx}))},
  get bot(){return this.survival?undefined:((b,t,L)=>{const p=b.f*Math.pow(Math.min(1,t/L),1.25);return{p,pts:Math.round(p*b.mx/10)*10}})},
  mount(api){
    const o=api.opts,L=api.limit,elim=o.mode==='elimination',Tt=({slow:1.9,normal:1.5,fast:1.15})[o.speed]||1.5,{notes,mx}=drumSong(o,L,mkRng(api.seed));
    const COL=['#ff6b5b','#ffd34a','#7fe08a','#4fb3ff'],KEYS={d:0,f:1,j:2,k:3,D:0,F:1,J:2,K:3},LX=i=>45+i*90,HY=470;
    const st={pts:0,combo:0,miss:0,free:o.adv?3:0,pops:[],flash:[0,0,0,0]};
    api.ctrl(`<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%">${COL.map((c,i)=>`<button id="dr${i}" style="min-height:64px;background:${c};border-color:${c};color:#2a1406;font-size:22px" aria-label="Drum ${i+1}">${'DFJK'[i]}</button>`).join('')}</div>`);
    const report=()=>api.report(elim?{p:clamp(api.t()/L,0,1)}:{p:mx?st.pts/mx:0,pts:st.pts});report();
    const missOne=()=>{st.combo=0;if(st.free>0){st.free--;st.pops.push({x:W/2,y:300,txt:'Forgiven',c:'#7fe08a',l:.8});return}st.miss++;if(elim&&st.miss>Number(o.lives||5)){SFX.bad();api.fail()}};
    const hit=lane=>{if(!api.live())return;const t=api.t();st.flash[lane]=.15;tone(330+lane*110,.08,'triangle',.06);
      let best=null,bd=.15;for(const n of notes){if(n.hit||n.lane!==lane)continue;const d=Math.abs(n.t-t);if(d<bd){bd=d;best=n}if(n.t>t+.2)break}
      if(!best){st.pops.push({x:Math.max(LX(lane),52),y:HY-30,txt:'Wrong! -30',c:'#ff6b5b',l:.7});SFX.bad();st.flash[lane]=0;if(elim)missOne();else{st.combo=0;st.pts=Math.max(0,st.pts-30);report()}return}const perfect=bd<.07;best.hit=perfect?'p':'g';st.combo++;const m=Math.min(3,1+Math.floor(st.combo/10)*.5),gain=Math.round((perfect?100:50)*m);st.pts+=gain;
      st.pops.push({x:LX(lane),y:HY-30,txt:perfect?'Perfect':'Good',c:perfect?'#ffd34a':'#fff',l:.6});report()};
    COL.forEach((c,i)=>{const b=$('dr'+i);b.addEventListener('pointerdown',e=>{e.preventDefault();hit(i)});b.addEventListener('contextmenu',e=>e.preventDefault())});
    api.on('pointerdown',e=>{const [x,y]=local(e);if(y>360)hit(clamp(Math.floor((x)/90),0,3))});
    api.key(k=>{if(k in KEYS)hit(KEYS[k])});
    api.play=(t,dt,z)=>{const M=z.m||(z.m=new Map());for(const n of notes){if(n.t>t+.3)break;if(n.hit||n.t<t-.2)continue;if(!M.has(n))M.set(n,z.r()<.34+.5*z.q?n.t+(z.r()-.5)*(1.15-z.q)*.2:1e9);if(t>=M.get(n)){M.set(n,1e9);z.tapKey('dfjk'[n.lane])}}};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){for(const n of notes){if(n.hit)continue;if(t-n.t>.15){n.hit='m';missOne()}else if(n.t>t)break}report()}
        scene(g,'night',0,'#1b2358');
        for(let i=0;i<4;i++){const x=LX(i);g.fillStyle=lin(g,0,60,0,HY,'rgba(12,8,30,0)','rgba(12,8,30,.62)');g.fillRect(x-40,56,80,HY-56);g.fillStyle=lin(g,0,60,0,HY,COL[i]+'00',COL[i]+'44');g.fillRect(x-40,56,80,HY-56);g.fillStyle=lin(g,0,60,0,HY,COL[i]+'00',COL[i]+'cc');g.fillRect(x-40.6,56,1.6,HY-56);g.fillRect(x+39,56,1.6,HY-56);
          if(st.flash[i]>0){st.flash[i]-=dt;g.fillStyle=lin(g,0,120,0,HY,COL[i]+'00',COL[i]+'aa');g.fillRect(x-39,120,78,HY-120)}}
        for(let i=0;i<4;i++){const f=Math.max(0,st.flash[i])/.15;if(f>0)glow(g,LX(i),HY,66,'255,240,190',.6*f);spr(g,'drum'+i,LX(i),HY,.98,{sy:1-f*.09,sx:1+f*.05})}
        for(const n of notes){if(n.hit&&n.hit!=='m')continue;const y=HY-(n.t-t)/Tt*(HY-40);if(y<-20)break;if(y>H+20)continue;
          const q=clamp((y-40)/(HY-40),0,1);if(!spr(g,'note'+n.lane,LX(n.lane),y,.8+.2*q,n.hit==='m'?{a:.35}:null)){g.fillStyle=COL[n.lane];g.beginPath();g.ellipse(LX(n.lane),y,28,11,0,0,7);g.fill()}}
        st.pops.forEach(p=>{p.l-=dt;p.y-=50*dt;g.globalAlpha=Math.max(0,p.l*1.6);txt(g,p.txt,p.x,p.y,21,p.c)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        panel(g,8,8,W-16,40,10);g.fillStyle='#f6ead0';g.font='700 16px "Fredoka",sans-serif';g.textAlign='left';g.textBaseline='middle';
        g.fillText(elim?`Misses ${st.miss}/${o.lives||5}`+(st.free?` · ${st.free} free`:''):st.pts.toLocaleString('en-US')+' pts',20,28);g.textAlign='right';g.fillText(st.combo>=10?'Combo '+st.combo+' ×'+Math.min(3,1+Math.floor(st.combo/10)*.5):'Combo '+st.combo,W-20,28);
      }
    };
  }
};

/* =========================================================== BRANCH LEAP */
const BRANCH={
  id:'branch-leap',name:'Branch Leap',
  rules:'Climb the tree for as long as the clock runs. Branches stick out to the left or right, and you can see which way the next one goes. Tap Left or Right (or the arrow keys) to jump to it. Jump the wrong way and you slip and lose a moment. Coconuts fall down one side of the trunk: get hit and you get knocked down 3 branches. The tree never ends: whoever is highest when time runs out wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:60,min:15,max:600},
    {id:'nuts',label:'Falling coconuts',type:'select',def:'some',opts:['none','some','lots']},
    {id:'adv',label:'Advantage: start 5 branches up',type:'check',def:false}],
  noTime:true,
  score:s=>s.lv||0,
  label:(p,s)=>'Branch '+(s.lv||0),
  makeBot:(n,r,o)=>({n,rate:1.5+r()*1.1,bonk:({none:0,some:9,lots:5})[o.nuts]??9,ph:r()*5}),
  bot:(b,t)=>{const bonks=b.bonk?Math.floor((t+b.ph)/(b.bonk*(1+Math.sin(b.ph)*.3))):0;const lv=Math.max(0,Math.floor(b.rate*t-bonks*3.6));return{lv,p:Math.min(.99,lv/150)}},
  mount(api){
    const o=api.opts,r=mkRng(api.seed),GAP=54,NUTS=({none:0,some:1,lots:2})[o.nuts]??1;
    const side=[1];const sideOf=i=>{while(side.length<=i)side.push(r()<.5?-1:1);return side[i]};
    const nuts=[];if(NUTS){let tt=2+r()*2;while(tt<api.limit){nuts.push({t:tt,side:r()<.5?-1:1});tt+=(NUTS===2?1.1:2)*(.6+r()*.8)}}
    const st={lv:o.adv?5:0,best:o.adv?5:0,stun:0,slip:0,hopT:0,cam:0,flash:'',flashT:0,hits:0};
    api.ctrl(`<button class="big" id="blL" style="min-width:140px">◀ Left</button><button class="big" id="blR" style="min-width:140px">Right ▶</button>`);
    const report=()=>api.report({lv:st.lv,p:Math.min(.99,st.lv/150)});report();
    const jump=d=>{if(!api.live()||st.stun>0)return;
      if(sideOf(st.lv+1)===d){st.lv++;st.hopT=.14;SFX.tap();report()}
      else{st.stun=.55;st.slip=.55;st.flash='Wrong way!';st.flashT=.6;SFX.bad()}};
    $('blL').addEventListener('pointerdown',e=>{e.preventDefault();jump(-1)});$('blR').addEventListener('pointerdown',e=>{e.preventDefault();jump(1)});
    api.on('pointerdown',e=>{const [x]=local(e);jump(x<W/2?-1:1)});
    api.key(k=>{if(k==='ArrowLeft'||k==='a'||k==='A')jump(-1);if(k==='ArrowRight'||k==='d'||k==='D')jump(1)});
    const TX=W/2,TW=34,BASEY=500,yOfLv=lv=>BASEY-lv*GAP;

    // ---- art: own rng so the shared seed (and the branch layout) is untouched
    const vr=mkRng(7731);
    const mk=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));return c};
    const hx=s=>[1,3,5].map(i=>parseInt(s.substr(i,2),16));
    const mixc=(a,b,k)=>{const A=hx(a),B=hx(b);return A.map((v,i)=>Math.round(v+(B[i]-v)*k))};
    const rgb=a=>`rgb(${a[0]},${a[1]},${a[2]})`;
    const sm=(v,a,b)=>{const k=clamp((v-a)/(b-a),0,1);return k*k*(3-2*k)};
    const cloudSpr=(w,h)=>mk(w,h,c=>{const n=7+Math.floor(vr()*4),P=[];
      for(let k=0;k<n;k++){const u=k/(n-1),r=h*(.2+vr()*.18)*(1-Math.abs(u-.5)*.55);P.push({x:w*(.16+.68*u)+(vr()-.5)*w*.05,r,y:h-r*.8-vr()*h*.14})}
      for(let pass=0;pass<2;pass++)for(const q of P){const col=pass?'255,255,255':'150,176,208',y=q.y+(pass?0:q.r*.22);
        const gr=c.createRadialGradient(q.x,y,0,q.x,y,q.r);gr.addColorStop(0,`rgba(${col},.96)`);gr.addColorStop(.55,`rgba(${col},.8)`);gr.addColorStop(1,`rgba(${col},0)`);
        c.fillStyle=gr;c.beginPath();c.arc(q.x,y,q.r,0,7);c.fill()}});
    const CS=[cloudSpr(150,64),cloudSpr(210,84),cloudSpr(112,50),cloudSpr(260,96)];
    const clouds=[];for(let i=0;i<16;i++){const par=[.1,.22,.4][i%3];clouds.push({s:CS[Math.floor(vr()*4)],x:vr()*(W+320),y:vr()*(H+240),par,v:(2+vr()*5)*(1+par*3),sc:.55+par*1.4})}
    const stars=[];for(let i=0;i<130;i++)stars.push({x:vr()*W,y:vr()*H,r:.6+vr()*1.5,ph:vr()*6.3});
    const leafP=['#256b2c','#2f7d32','#3f9a3c','#58b64a','#7acb5a'];
    const leaf=(c,len,ang,ci)=>{c.save();c.rotate(ang);c.fillStyle=leafP[ci];c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.5,-len*.4,len,0);c.quadraticCurveTo(len*.5,len*.4,0,0);c.fill();
      c.fillStyle='rgba(0,0,0,.16)';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.5,len*.4,len,0);c.quadraticCurveTo(len*.5,len*.08,0,0);c.fill();
      c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=1;c.beginPath();c.moveTo(len*.08,0);c.lineTo(len*.9,0);c.stroke();c.restore()};
    const fol=mk(96,70,c=>{c.translate(10,35);const ls=[];for(let k=0;k<17;k++)ls.push({a:(vr()-.5)*2.5,l:26+vr()*26,c:Math.floor(vr()*5)});
      ls.sort((a,b)=>a.c-b.c);ls.forEach(q=>leaf(c,q.l,q.a,q.c))});
    const bark=mk(34,128,c=>{const gr=c.createLinearGradient(0,0,34,0);gr.addColorStop(0,'#4a2e17');gr.addColorStop(.3,'#8d5f36');gr.addColorStop(.55,'#7a5030');gr.addColorStop(1,'#43280f');c.fillStyle=gr;c.fillRect(0,0,34,128);
      for(let k=0;k<16;k++){const x=3+vr()*28,y=6+vr()*100,l=10+vr()*18;c.strokeStyle=vr()<.5?'rgba(40,22,8,.55)':'rgba(190,140,90,.25)';c.lineWidth=1+vr()*1.4;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(vr()-.5)*5,y+l/2,x+(vr()-.5)*3,y+l);c.stroke()}
      c.fillStyle='rgba(30,16,6,.5)';c.beginPath();c.ellipse(20,60,5,3.5,0,0,7);c.fill();c.strokeStyle='rgba(30,16,6,.6)';c.stroke()});
    let barkPat=null;
    const SKY=[[0,'#3f9fe6','#d6f1fb'],[26,'#3b86d4','#fbd9a0'],[44,'#3a3f9a','#e68a7c'],[64,'#141a52','#4a3a7a'],[90,'#04051a','#0c1040']];
    const skyAt=a=>{let i=0;while(i<SKY.length-2&&a>SKY[i+1][0])i++;const A=SKY[i],B=SKY[i+1],k=clamp((a-A[0])/(B[0]-A[0]),0,1);return[rgb(mixc(A[1],B[1],k)),rgb(mixc(A[2],B[2],k))]};
    const hill=(g,base,amp,ph,col,a)=>{g.globalAlpha=a;g.fillStyle=col;g.beginPath();g.moveTo(-EX,H);for(let x=-EX;x<=W+EX+12;x+=12)g.lineTo(x,base-amp*(Math.sin(x*.018+ph)+.5*Math.sin(x*.043+ph*2)));g.lineTo(W+EX,H);g.fill();g.globalAlpha=1};
    const FOLD=(g,x,y,s,rot,d)=>{g.save();g.translate(x,y);g.scale(d*s,s);g.rotate(rot);g.drawImage(fol,-10,-35);g.restore()};
    api.play=(t,dt,z)=>{if(st.stun>0){z.w=.15+z.r()*.2;return}z.w=(z.w||.3)-dt;if(z.w>0)return;const d=sideOf(st.lv+1)*(z.r()<.035*(1.2-z.q)?-1:1);z.tapKey(d<0?'ArrowLeft':'ArrowRight');z.w=.2+(1-z.q)*.3+z.r()*.14};
    return{
      frame(t,dt){
        const g=api.g;
        if(st.stun>0)st.stun-=dt;if(st.slip>0)st.slip-=dt;if(st.hopT>0)st.hopT-=dt;
        if(api.live())for(const n of nuts){if(n.hit||n.done||t<n.t)continue;if(n.y0==null)n.y0=-st.cam-60;
          n.y=n.y0+(t-n.t)*430;if(n.y>H-st.cam+40){n.done=true;continue}
          if(st.lv>0&&n.side===sideOf(st.lv)&&Math.abs(n.y-(yOfLv(st.lv)-20))<18){n.hit=true;st.lv=Math.max(0,st.lv-3);st.stun=.9;st.hits++;st.flash='Bonk! Down 3';st.flashT=1;SFX.bad();report()}}
        const target=Math.max(0,st.lv*GAP-90);st.cam+=(target-st.cam)*Math.min(1,dt*6);const off=st.cam;
        const alt=off/GAP;
        const [s0,s1]=skyAt(alt);const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,s0);gr.addColorStop(1,s1);g.fillStyle=gr;g.fillRect(-EX,0,W+2*EX,H);
        const starA=sm(alt,40,78);
        if(starA>0){for(const s of stars){const y=(s.y+off*.06)%H;g.globalAlpha=starA*(.45+.55*Math.sin(t*2+s.ph)*Math.sin(t*2+s.ph));g.fillStyle='#fff';for(let o=EX?-1:0;o<=(EX?1:0);o++)g.fillRect(s.x+o*W,y,s.r,s.r)}g.globalAlpha=1;
          const sk=(t%8)/.7;if(sk<1&&alt>70){const sx=40+((Math.floor(t/8)*97)%260),sy=40+((Math.floor(t/8)*53)%160);g.strokeStyle=`rgba(255,255,255,${1-sk})`;g.lineWidth=2;g.beginPath();g.moveTo(sx+sk*90,sy+sk*50);g.lineTo(sx+sk*90-26,sy+sk*50-14);g.stroke()}}
        const sunA=1-sm(alt,18,50);
        if(sunA>0){const sy=84+off*.25,sg=g.createRadialGradient(W-64,sy,4,W-64,sy,110);sg.addColorStop(0,`rgba(255,247,200,${sunA})`);sg.addColorStop(.25,`rgba(255,226,140,${.55*sunA})`);sg.addColorStop(1,'rgba(255,220,140,0)');g.fillStyle=sg;g.fillRect(-EX,0,W+2*EX,H);g.fillStyle=`rgba(255,252,225,${sunA})`;g.beginPath();g.arc(W-64,sy,22,0,7);g.fill()}
        const mp=clamp((alt-52)/50,0,1);
        if(mp>0){const my=H+70-mp*(H-120),mx=W-72,mg=g.createRadialGradient(mx,my,10,mx,my,70);mg.addColorStop(0,'rgba(230,235,255,.35)');mg.addColorStop(1,'rgba(230,235,255,0)');g.fillStyle=mg;g.fillRect(mx-80,my-80,160,160);
          const bg=g.createRadialGradient(mx-8,my-8,4,mx,my,30);bg.addColorStop(0,'#fffef2');bg.addColorStop(1,'#c9ccd8');g.fillStyle=bg;g.beginPath();g.arc(mx,my,30,0,7);g.fill();
          g.fillStyle='rgba(120,125,145,.35)';[[-9,-6,6],[8,4,8],[-4,12,4],[10,-12,3.5]].forEach(c=>{g.beginPath();g.arc(mx+c[0],my+c[1],c[2],0,7);g.fill()})}
        const pp=clamp((alt-98)/60,0,1);
        if(pp>0){const py=H+90-pp*(H*.82),px=64;g.save();g.translate(px,py);g.rotate(-.4);
          const pg=g.createRadialGradient(-10,-10,4,0,0,34);pg.addColorStop(0,'#ffb27a');pg.addColorStop(1,'#a24a6a');
          g.strokeStyle='rgba(255,220,180,.55)';g.lineWidth=5;g.beginPath();g.ellipse(0,0,56,13,0,Math.PI,2*Math.PI);g.stroke();
          g.fillStyle=pg;g.beginPath();g.arc(0,0,32,0,7);g.fill();
          g.beginPath();g.ellipse(0,0,56,13,0,0,Math.PI);g.stroke();g.restore()}
        const cA=1-sm(alt,36,80);
        if(cA>0){const per=H+240;for(const c of clouds){const sy=(((c.y+off*c.par)%per)+per)%per-120,sx=((c.x+t*c.v)%(W+320))-160;g.globalAlpha=cA*(.45+c.par*1.3>1?1:.45+c.par*1.3);for(let o=EX?-1:0;o<=(EX?1:0);o++)g.drawImage(c.s,sx+o*(W+320),sy,c.s.width*c.sc,c.s.height*c.sc)}g.globalAlpha=1}
        const hA=1-sm(alt,4,24);
        if(hA>0){hill(g,470+off*.3,16,1,'#8fcf9a',hA);hill(g,500+off*.5,14,4,'#6cb87a',hA)}
        g.save();g.translate(0,off);
        const top=-off-40,bot=H-off+40;
        if(!barkPat)barkPat=g.createPattern(bark,'repeat');
        g.fillStyle=barkPat;g.fillRect(TX-TW/2,top,TW,bot-top);
        g.fillStyle='rgba(0,0,0,.28)';g.fillRect(TX-TW/2,top,2,bot-top);g.fillRect(TX+TW/2-2,top,2,bot-top);
        g.fillStyle='#4e9a3a';g.fillRect(-EX,BASEY+20,W+2*EX,200);g.fillStyle='#3a7f2c';g.fillRect(-EX,BASEY+20,W+2*EX,5);g.fillStyle='#62b44a';for(let x=4-13*Math.ceil(EX/13);x<W+EX;x+=13)g.fillRect(x,BASEY+14+(x*7%5),2,7);
        const lo=Math.max(1,Math.floor((BASEY-bot)/GAP)),hi=Math.ceil((BASEY-top)/GAP);
        g.textAlign='center';g.textBaseline='middle';
        for(let i=lo;i<=hi;i++){const y=yOfLv(i),d=sideOf(i),hv=((i*2654435761)>>>0)%1000/1000;
          g.fillStyle='#6b4423';g.beginPath();g.moveTo(TX+d*TW/2,y-6);g.quadraticCurveTo(TX+d*(TW/2+50),y-7-hv*3,TX+d*(TW/2+92),y-3);g.lineTo(TX+d*(TW/2+92),y+2);g.quadraticCurveTo(TX+d*(TW/2+50),y+5,TX+d*TW/2,y+9);g.fill();
          g.strokeStyle='rgba(190,140,90,.55)';g.lineWidth=1.5;g.beginPath();g.moveTo(TX+d*TW/2,y-5);g.quadraticCurveTo(TX+d*(TW/2+50),y-6-hv*3,TX+d*(TW/2+90),y-3);g.stroke();
          FOLD(g,TX+d*(TW/2+50),y+2,.5+hv*.12,.9*d+.2,d);
          FOLD(g,TX+d*(TW/2+88),y-3,.78+hv*.12,-.15,d);
          FOLD(g,TX+d*(TW/2+74),y+4,.52,1.2,d);
          if(i%10===0){g.fillStyle='rgba(255,255,255,.85)';g.font='700 12px "Fredoka",sans-serif';g.fillText(i,TX,y+2)}
          if(i===st.lv+1&&api.live()){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;g.setLineDash([4,4]);g.strokeRect(TX+(d<0?-TW/2-96:TW/2),y-16,96,28);g.setLineDash([])}}
        nuts.forEach(n=>{if(n.done||n.hit||t<n.t||n.y==null)return;const x=TX+n.side*(TW/2+50);
          g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=3;g.beginPath();g.moveTo(x,n.y-12);g.lineTo(x,n.y-34);g.stroke();
          const cg=g.createRadialGradient(x-3,n.y-4,1,x,n.y,12);cg.addColorStop(0,'#9a6a40');cg.addColorStop(1,'#4a2c14');g.fillStyle=cg;g.beginPath();g.arc(x,n.y,11,0,7);g.fill();
          g.fillStyle='#2a170a';[[-3,1],[3,1],[0,6]].forEach(e=>{g.beginPath();g.arc(x+e[0],n.y+e[1]-1,1.6,0,7);g.fill()})});
        const d=sideOf(st.lv),cy=yOfLv(st.lv)-20-(st.hopT>0?Math.sin(st.hopT/.14*Math.PI)*10:0)+(st.slip>0?Math.sin(st.slip*30)*3:0),cx=TX+d*(TW/2+56);
        if(!drawAv(g,cx,cy+21,58,{flip:d>0,frame:st.hopT>0?2:0,pose:st.stun>0?'stunned':st.hopT>0?'jump':'neutral'})){
        g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(cx,cy+20,11,3,0,0,7);g.fill();
        g.fillStyle='#2f6ea8';g.fillRect(cx-7,cy+4,14,14);g.fillStyle='#ff8a2a';rrect(g,cx-9,cy-10,18,16,5);g.fill();
        g.fillStyle='#e8b088';g.beginPath();g.arc(cx,cy-18,9,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(cx,cy-21,9,Math.PI,0);g.fill();g.fillStyle='#ff6b5b';g.fillRect(cx-10,cy-23,20,4);}
        if(st.stun>0){g.fillStyle='#ffd34a';g.font='14px sans-serif';g.fillText('★',cx-10+Math.sin(t*12)*6,cy-(CUR.av?44:34))}
        g.restore();
        panel(g,8,8,W-16,34,10);g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`Branch ${st.lv}`+(st.hits?` · bonked ${st.hits}×`:''),W/2,25);
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);g.fillStyle='#ff6b5b';g.font='26px "Lilita One",sans-serif';g.fillText(st.flash,W/2,90);g.globalAlpha=1}
      }
    };
  }
};

/* the painted Plinko board, shared with the live version */
export const PLK={board(g,o){const{PX0,PX1,TOP,SLOTY,BOTY,NS,SW,PR,pegs,slots}=o;scene(g,'temple',0,'#22403a');
  cached(g,'plk'+[PX0,PX1,TOP,SLOTY,BOTY,pegs.length].join('_'),W,H,0,0,0,g=>{const x=PX0,y=TOP-10,w=PX1-PX0,h=BOTY-TOP+14;g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=30;g.shadowOffsetY=12;g.fillStyle='#2a1a10';rrect(g,x-9,y-4,w+18,h+34,8);g.fill();g.restore();
    g.fillStyle=lin(g,0,y,0,y+h,'#2b2450','#43264f','#5c2d3e');g.fillRect(x,y,w,h);const r=mkRng(41);for(let i=0;i<240;i++){g.fillStyle=`rgba(255,225,190,${.03+r()*.05})`;g.fillRect(x+r()*w,y+r()*h,1+r()*26,.7)}
    const rg=g.createRadialGradient(180,y+h*.35,10,180,y+h*.35,210);rg.addColorStop(0,'rgba(255,190,110,.26)');rg.addColorStop(1,'rgba(255,190,110,0)');g.fillStyle=rg;g.fillRect(x,y,w,h);
    pegs.forEach(([a,b])=>{g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(a+2.6,b+4.4,PR+1,PR,0,0,7);g.fill()});
    const post=(px,py,pw,ph,v)=>{g.fillStyle=v?lin(g,px,0,px+pw,0,'#d39a5c','#5e3717'):lin(g,0,py,0,py+ph,'#d39a5c','#5e3717');rrect(g,px,py,pw,ph,4);g.fill();g.strokeStyle='#22180f';g.lineWidth=1.8;g.stroke()};post(x-11,y-6,11,h+36,1);post(x+w,y-6,11,h+36,1);post(x-14,BOTY+2,w+28,28,0)});
  pegs.forEach(([a,b])=>ball(g,a,b,PR+.6,'#ffcf5a'));
  for(let k=0;k<NS;k++){const x=PX0+k*SW,v=slots[k],c=v>=200?['#ffd98a','#ff8a2a','#a83f0a']:v>=80?['#f0a0c0','#c04a7c','#6a1f42']:['#a9a0e0','#5a4a9a','#2c2258'];g.fillStyle=lin(g,0,SLOTY,0,BOTY+2,c[0]+'22',c[1],c[2]);g.fillRect(x+1,SLOTY,SW-2,BOTY-SLOTY+2);txt(g,v,x+SW/2,BOTY+16,v>=200?17:15,v>=200?'#ffe08a':'#fff')}
  for(let k=0;k<=NS;k++){const x=PX0+k*SW;g.fillStyle='#22180f';rrect(g,x-3,SLOTY-8,6,BOTY-SLOTY+10,3);g.fill();g.fillStyle=lin(g,x-2,0,x+2,0,'#fff0cc','#a87a3c');rrect(g,x-1.8,SLOTY-6.6,3.6,BOTY-SLOTY+8,1.8);g.fill()}}};
/* =========================================================== PLINKO */
const PLINKO={
  id:'plinko',name:'Plinko',
  rules:'Everyone drops a ball on the same board at the same time. Slide your marker (drag, or the arrow keys) and press Drop before the countdown ends. Slot values are reshuffled every round. Screwvivor mode: the lowest landing each round is eliminated, and the higher of the last two wins. Least Games mode: the highest each round is safe, and in the last round the lowest of the rest is out.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:300,min:60,max:900},
    {id:'mode',label:'Mode',type:'select',def:'survivor',opts:['survivor','least games']},
    {id:'aim',label:'Seconds to aim',type:'number',def:8,min:3,max:30},
    {id:'adv',label:'Advantage: one re-drop',type:'check',def:false}],
  noTime:true,
  score:s=>s.sc||0,
  label:(p,s)=>s.lab||'Aiming',
  endText:y=>y.lab||'Done',
  makeBot:n=>({n}),
  bot:botLive,
  mount(api){
    const o=api.opts,r=mkRng(api.seed),least=o.mode==='least games',AIM=Math.max(3,Number(o.aim)||8);
    const PX0=24,PX1=W-24,TOP=96,ROWS=10,SY=32,SX=32,SLOTY=430,BOTY=500,NS=9,SW=(PX1-PX0)/NS,BR=7,PR=4;
    const pegs=[];for(let i=0;i<ROWS;i++){const off=i%2?SX/2:0;for(let x=PX0+12+off;x<=PX1-10;x+=SX)pegs.push([x,TOP+40+i*SY])}
    const VALS=[10,20,30,50,80,100,150,200,500];
    const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
    const COLS=['#ff8a2a','#ff6b5b','#7fe08a','#4fb3ff'];
    const P=['You',...BOTS].map((n,i)=>({n,me:i===0,col:COLS[i],alive:true,safe:false,elimR:null,val:null,aimX:W/2,ball:null,redrop:i===0&&!!o.adv}));
    const totalRounds=least?3:P.length-1;
    const st={round:1,phase:'aim',pt:0,slots:shuffle(VALS),log:'',done:false,keys:{}};
    api.ctrl(`<button class="big" id="pkDrop">Drop</button><button id="pkRe" style="display:none">Re-drop</button>`);
    const live=()=>P.filter(p=>p.alive);
    const inRound=()=>live().filter(p=>!(least&&p.safe));
    const sync=()=>{P.forEach((p,i)=>{const place=p.place;const sc=p.alive?(p.place?100-p.place:50+(p.safe?1:0)+(p.val||0)/1000):20-(p.place||P.length);
      const lab=p.place===1?'Winner':p.place?'Placed '+p.place:!p.alive?'Out in round '+p.elimR:p.safe?'Safe':p.val!=null?'Landed '+p.val:'Round '+st.round;
      const s={p:clamp(sc/100,0,1),sc,lab,done:!!p.place,fail:!p.alive&&!p.place};if(p.me)api.report(s);else LIVE[p.n]=s})};
    const dropBall=p=>{p.ball={x:p.aimX+(r()-.5)*2,y:TOP,vx:(r()-.5)*12,vy:0,done:false};p.val=null};
    const lockAll=()=>{inRound().forEach(p=>{if(!p.ball)dropBall(p)});st.phase='drop';$('pkDrop').disabled=true};
    $('pkDrop').onclick=e=>{e.currentTarget.blur();const me=P[0];if(!api.live()||st.phase!=='aim'||!me.alive||(least&&me.safe)||me.ball)return;dropBall(me);SFX.drop()};
    $('pkRe').onclick=e=>{e.currentTarget.blur();const me=P[0];if(!me.redrop||st.phase!=='choice')return;me.redrop=false;$('pkRe').style.display='none';dropBall(me);SFX.drop();st.phase='drop'};
    api.on('pointerdown',e=>{st.drag=true;P[0].aimX=clamp(local(e)[0],PX0+8,PX1-8)});api.on('pointermove',e=>{if(st.drag&&st.phase==='aim'&&!P[0].ball)P[0].aimX=clamp(local(e)[0],PX0+8,PX1-8)});
    api.on('pointerup',()=>st.drag=false);api.on('pointercancel',()=>st.drag=false);
    api.key(k=>{if(k==='ArrowLeft')st.keys.l=true;if(k==='ArrowRight')st.keys.r=true;if(k===' '||k==='Enter')$('pkDrop').click()});
    api.keyUp(k=>{if(k==='ArrowLeft')st.keys.l=false;if(k==='ArrowRight')st.keys.r=false});
    P.slice(1).forEach(p=>{p.aimX=PX0+20+r()*(PX1-PX0-40)});
    const step=(b,h)=>{b.vy+=900*h;b.x+=b.vx*h;b.y+=b.vy*h;
      for(const [px,py] of pegs){const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy);if(d<BR+PR&&d>0){const nx=dx/d,ny=dy/d;b.x=px+nx*(BR+PR);b.y=py+ny*(BR+PR);const vn=b.vx*nx+b.vy*ny;if(vn<0){b.vx-=1.5*vn*nx;b.vy-=1.5*vn*ny;b.vx+=(r()-.5)*18;tone(900+r()*300,.02,'sine',.015)}}}
      if(b.x<PX0+BR){b.x=PX0+BR;b.vx=Math.abs(b.vx)*.5}if(b.x>PX1-BR){b.x=PX1-BR;b.vx=-Math.abs(b.vx)*.5}
      if(b.y>SLOTY){for(let k=1;k<NS;k++){const dx=PX0+k*SW;if(Math.abs(b.x-dx)<BR+1.5){b.x=b.x<dx?dx-BR-1.5:dx+BR+1.5;b.vx*=-.4}}}
      if(b.y>=BOTY-BR){b.y=BOTY-BR;b.vy=0;b.vx*=.5;b.done=true}};
    const resolve=()=>{const rp=inRound();rp.forEach(p=>{const k=clamp(Math.floor((p.ball.x-PX0)/SW),0,NS-1);p.val=st.slots[k]});
      const sorted=rp.slice().sort((a,b)=>a.val-b.val||(r()-.5));
      if(!least){
        if(rp.length===2){const [lo,hi]=sorted;hi.place=1;lo.place=2;lo.alive=false;lo.elimR=st.round;st.log=`${hi.n} wins with ${hi.val}!`;st.done=true}
        else{const lo=sorted[0];lo.alive=false;lo.elimR=st.round;lo.place=rp.length;st.log=`${lo.n} is out with ${lo.val}`}
      }else{
        if(st.round<totalRounds){const hi=sorted[sorted.length-1];hi.safe=true;st.log=`${hi.n} is safe with ${hi.val}`}
        else{const lo=sorted[0];lo.alive=false;lo.elimR=st.round;lo.place=P.length;st.log=`${lo.n} is eliminated with ${lo.val}`;st.done=true;live().sort((a,b)=>(b.safe?1:0)-(a.safe?1:0)).forEach((p,i)=>p.place=i+1)}
      }
      sync();SFX.tick()};
    sync();
    return{
      frame(t,dt){
        const g=api.g,me=P[0];
        if(api.live()&&!st.done){
          if(st.phase==='aim'){st.pt+=dt;if(!me.ball){if(st.keys.l)me.aimX=clamp(me.aimX-180*dt,PX0+8,PX1-8);if(st.keys.r)me.aimX=clamp(me.aimX+180*dt,PX0+8,PX1-8)}
            P.slice(1).forEach(p=>{if(p.alive&&!(least&&p.safe)&&!p.ball&&st.pt>1+(p.n.length%3)*1.3)dropBall(p)});
            const meDone=!me.alive||(least&&me.safe)||me.ball;if(st.pt>=AIM||(meDone&&inRound().every(p=>p.ball))){lockAll()}}
          if(st.phase==='drop'){let all=true;inRound().forEach(p=>{if(!p.ball.done){for(let k=0;k<6;k++)step(p.ball,dt/6);all=all&&p.ball.done}});if(all){st.pt=0;if(me.redrop&&inRound().includes(me)){st.phase='choice';$('pkRe').style.display=''}else{st.phase='reveal';resolve()}}}
          else if(st.phase==='choice'){st.pt+=dt;if(st.pt>3.5){$('pkRe').style.display='none';st.phase='reveal';st.pt=0;resolve()}}
          else if(st.phase==='reveal'){st.pt+=dt;if(st.pt>3.2){if(st.done){api.finish()}else{st.round++;st.phase='aim';st.pt=0;st.slots=shuffle(VALS);P.forEach(p=>{p.ball=null;p.val=null;if(!p.me)p.aimX=PX0+20+r()*(PX1-PX0-40)});$('pkDrop').disabled=false;sync()}}}
        }
        /* draw */
        PLK.board(g,{PX0,PX1,TOP,SLOTY,BOTY,NS,SW,PR,pegs,slots:st.slots});
        P.forEach(p=>{if(!p.alive&&!p.ball)return;if(st.phase==='aim'&&!p.ball&&!(least&&p.safe)&&p.alive&&(p.me||st.pt>.4)){g.globalAlpha=p.me?1:.5;g.fillStyle=p.col;g.beginPath();g.moveTo(p.aimX,TOP-4);g.lineTo(p.aimX-8,TOP-16);g.lineTo(p.aimX+8,TOP-16);g.fill();g.globalAlpha=1}
          if(p.ball){ball(g,p.ball.x,p.ball.y,BR+.6,p.col,p.me?'#ffffff':undefined)}});
        panel(g,8,8,W-16,64,10);g.fillStyle='#f6ead0';g.textAlign='center';
        g.font='18px "Lilita One",sans-serif';g.fillText(st.done?'Game over':`Round ${st.round} of ${totalRounds}`+(st.phase==='aim'?` · drop in ${Math.max(0,Math.ceil(AIM-st.pt))}`:''),W/2,26);
        g.font='700 13px "Fredoka",sans-serif';g.fillText(P.map(p=>`${p.me?'You':p.n}${!p.alive?' ✗':p.safe?' ✓':''}`).join('   '),W/2,48);
        if(st.phase==='choice'){panel(g,30,236,W-60,44,10);g.fillStyle='#7fe08a';g.font='18px "Lilita One",sans-serif';g.fillText('Not happy? Re-drop in '+Math.ceil(3.5-st.pt),W/2,258)}
        if(st.log&&st.phase==='reveal'||st.done){panel(g,30,236,W-60,44,10);g.fillStyle='#ffd77a';g.font='20px "Lilita One",sans-serif';g.fillText(st.log,W/2,258)}
        if(least&&me.safe&&!st.done){g.fillStyle='#7fe08a';g.font='700 14px "Fredoka",sans-serif';g.fillText('You are safe this game',W/2,64)}
        if(!me.alive&&!st.done){g.fillStyle='#ff6b5b';g.font='700 14px "Fredoka",sans-serif';g.fillText('You are out: watching',W/2,64)}
      }
    };
  }
};

/* =========================================================== FACE OFF */
const FACEQ=['Who is the least help around camp?','Who thinks they know what is going on but is mistaken?','Who would flip on their alliance first?','Who is most likely to find a hidden idol?','Who would sneak extra rice when no one is looking?','Who complains the most?','Who is playing the hardest right now?','Who would win a fire-making challenge?','Who talks the most at tribal council?','Who would cry first at a loved-ones visit?'];
const FACE={
  id:'face-off',name:'Face Off',
  rules:'A question about the tribe appears. Pick the player you think most of the tribe will pick, yourself included. You score a point every time you match the most popular answer. If every name gets one vote, there is no majority and nobody scores. Most points after all the questions wins.',
  settings:[
    {id:'n',label:'Number of questions',type:'number',def:6,min:3,max:20},
    {id:'secs',label:'Seconds per question',type:'number',def:12,min:5,max:60},
    {id:'qs',label:'Your own questions (one per line, used first)',type:'area',def:''},
    {id:'adv',label:'Advantage: double points on question 1',type:'check',def:false}],
  noTime:true,
  limitFor:o=>clamp((Number(o.n)||6)*((Number(o.secs)||12)+5)+10,30,1800),
  score:s=>s.sc||0,
  label:(p,s)=>(s.pts||0)+' pts',
  makeBot:n=>({n}),
  bot:botLive,
  mount(api){
    const o=api.opts,r=mkRng(api.seed),N=clamp(Number(o.n)||6,3,20),SEC=clamp(Number(o.secs)||12,5,60);
    const own=String(o.qs||'').split('\n').map(s=>s.trim()).filter(Boolean);
    const pool=FACEQ.slice();for(let i=pool.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
    const qs=own.concat(pool).slice(0,N);while(qs.length<N)qs.push(pool[qs.length%pool.length]);
    const names=['You',...BOTS],pts=[0,0,0,0];
    const st={q:0,phase:'ask',pt:0,pick:null,votes:null,top:[]};
    api.ctrl(`<div id="foBtns" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%">${names.map((n,i)=>`<button id="fo${i}">${i===0?'Me':esc(n)}</button>`).join('')}</div>`);
    const sync=()=>{names.forEach((n,i)=>{const s={pts:pts[i],sc:pts[i]+(i===0?.001:0),p:pts[i]/N};if(i===0)api.report(s);else LIVE[n]=s})};
    const choose=i=>{if(!api.live()||st.phase!=='ask')return;st.pick=i;SFX.tap();names.forEach((n,k)=>$('fo'+k).setAttribute('aria-pressed',k===i))};
    names.forEach((n,k)=>$('fo'+k).onclick=e=>{e.currentTarget.blur();choose(k)});
    api.key(k=>{if(k>='1'&&k<='4')choose(Number(k)-1)});
    const reveal=()=>{const fav=Math.floor(r()*4),votes=[st.pick];
      for(let v=1;v<4;v++){votes.push(r()<.6?fav:Math.floor(r()*4))}
      const cnt=[0,0,0,0];votes.forEach(v=>{if(v!=null)cnt[v]++});const mx=Math.max(...cnt);st.top=mx<=1?[]:cnt.map((c,i)=>c===mx?i:-1).filter(i=>i>=0);
      votes.forEach((v,i)=>{if(v!=null&&st.top.includes(v))pts[i]+=(i===0&&o.adv&&st.q===0)?2:1});st.votes=votes;st.cnt=cnt;
      if(st.pick!=null&&st.top.includes(st.pick))SFX.good();else SFX.bad();sync()};
    sync();
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){st.pt+=dt;
          if(st.phase==='ask'&&st.pt>=SEC){st.phase='reveal';st.pt=0;reveal()}
          else if(st.phase==='reveal'&&st.pt>=5){st.q++;st.pt=0;st.pick=null;st.votes=null;names.forEach((n,k)=>$('fo'+k).setAttribute('aria-pressed',false));if(st.q>=N){api.finish()}else st.phase='ask'}}
        scene(g,'tribal',0,'#1a1c4a');
        const q=qs[Math.min(st.q,N-1)];
        g.fillStyle='#f0d48a';g.font='700 14px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`Question ${Math.min(st.q+1,N)} of ${N}`+(o.adv&&st.q===0?' · double points':''),W/2,30);
        g.fillStyle='#fff';g.font='24px "Lilita One",sans-serif';const words=q.split(' '),lines=[];let ln='';words.forEach(w=>{const tst=ln?ln+' '+w:w;if(g.measureText(tst).width>W-40){lines.push(ln);ln=w}else ln=tst});lines.push(ln);
        {panel(g,12,50,W-24,lines.length*30+26,12)}lines.forEach((l,i)=>txt(g,l,W/2,78+i*30,24,'#fff'));
        const y0=110+lines.length*30;
        names.forEach((n,i)=>{const y=y0+i*62,isTop=st.phase==='reveal'&&st.top.includes(i);block(g,24,y,W-48,54,'',isTop?'green':'wood',9);
          if(st.pick===i&&st.phase==='ask'){g.strokeStyle='#ff8a2a';g.lineWidth=3;rrect(g,24,y,W-48,52,10);g.stroke()}
          txt(g,n+(i===0?' (you)':''),40,y+27,21,i===0?'#ffcf6a':'#fff','left');
          g.textAlign='right';g.font='700 15px "Fredoka",sans-serif';
          if(st.phase==='reveal'){txt(g,(st.cnt[i]||0)+' vote'+(st.cnt[i]===1?'':'s'),W-40,y+19,16,'#fff','right');g.fillStyle='#2c1405';g.font='700 12px "Fredoka",sans-serif';const by=st.votes.map((v,k)=>v===i?names[k]:null).filter(Boolean).join(', ');g.fillText(by,W-40,y+38)}
          else{txt(g,pts[i]+' pts',W-40,y+27,17,'#fff','right')}});
        g.textAlign='center';g.font='700 15px "Fredoka",sans-serif';
        if(st.phase==='ask'){g.fillStyle='#f0d48a';g.fillText(st.pick!=null?'Locked in · '+Math.ceil(SEC-st.pt)+'s':'Pick below · '+Math.ceil(Math.max(0,SEC-st.pt))+'s',W/2,H-24)}
        else{const ok=st.pick!=null&&st.top.includes(st.pick);g.fillStyle=ok?'#7fe08a':'#ff6b5b';g.font='22px "Lilita One",sans-serif';g.fillText(!st.top.length?'No majority: no points':st.pick==null?'No answer':ok?'You matched the tribe!':'Not the tribe\u2019s pick',W/2,H-24)}
      }
    };
  }
};

/* =========================================================== GRAB THE COOKIES (top-down) */
const COOKIES={
  id:'cookies',name:'Grab the Cookies',
  rules:'Everyone grabs from the same plate of cookies, seen from above. You can only take a cookie with nothing on top of it; take the top ones to uncover the ones underneath. Chocolate chip is 1 point, sprinkles 2, strawberry 3 and golden 5. Once someone grabs a cookie it is gone. Most points when the plate is empty wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:60,min:15,max:300},
    {id:'count',label:'Cookies on the plate',type:'number',def:40,min:12,max:80},
    {id:'bots',label:'Bot speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: start grabbing 2 seconds early',type:'check',def:false}],
  noTime:true,
  score:s=>s.sc||0,
  label:(p,s)=>(s.pts||0)+' pts',
  makeBot:n=>({n}),
  bot:botLive,
  mount(api){
    const o=api.opts,r=mkRng(api.seed),N=clamp(Number(o.count)||40,12,80),BS=({slow:1.5,normal:1,fast:.7})[o.bots]||1;
    const CX=W/2,CY=262,PR=158;
    const KIND=[{pts:1,base:'#d9a25a',top:'#4a2a14',kind:'chip'},{pts:2,base:'#e8c58a',top:null,kind:'sprinkle'},{pts:3,base:'#f2b8c6',top:'#e0384a',kind:'straw'},{pts:5,base:'#ffd34a',top:'#fff4b0',kind:'gold'}];
    const cookies=[];
    for(let i=0;i<N;i++){const k=r(),kind=k<.55?0:k<.8?1:k<.93?2:3,rad=24+r()*6;const a=r()*6.283,d=Math.sqrt(r())*(PR-rad-6);
      const dots=[];for(let j=0;j<7;j++){const aa=r()*6.283,dd=r()*rad*.7;dots.push([Math.cos(aa)*dd,Math.sin(aa)*dd,r()])}
      cookies.push({x:CX+Math.cos(a)*d,y:CY+Math.sin(a)*d,rad,kind,z:i,owner:null,fly:0,dots,rot:r()*6})}
    const names=['You',...BOTS],pts=[0,0,0,0],COL=['#ff8a2a','#ff6b5b','#7fe08a','#4fb3ff'];
    const covered=c=>cookies.some(d=>d.owner==null&&d.z>c.z&&Math.hypot(d.x-c.x,d.y-c.y)<d.rad+c.rad-8);
    const free=()=>cookies.filter(c=>c.owner==null&&!covered(c));
    const st={pops:[],next:[1.2,1.6,2].map(v=>v*BS)};
    api.ctrl(`<p class="note">Tap a cookie with nothing on top of it</p>`);
    const sync=()=>names.forEach((n,i)=>{const s={pts:pts[i],sc:pts[i],p:pts[i]/50};if(i===0)api.report(s);else LIVE[n]=s});
    const grab=(c,i)=>{c.owner=i;c.fly=1;pts[i]+=KIND[c.kind].pts;st.pops.push({x:c.x,y:c.y-10,txt:(i===0?'+':names[i]+' +')+KIND[c.kind].pts,c:COL[i],l:.9});if(i===0)SFX.good();else tone(500,.04,'triangle',.02);sync();if(!cookies.some(d=>d.owner==null))later(()=>api.finish(),600)};
    const early=o.adv?2:0;
    api.on('pointerdown',e=>{if(api.over()||api.t()<-early||api.t()<-90)return;const [x,y]=local(e);
      const hits=cookies.filter(c=>c.owner==null&&Math.hypot(x-c.x,y-c.y)<=c.rad).sort((a,b)=>b.z-a.z);if(!hits.length)return;const top=hits[0];
      if(covered(top)){SFX.bad();st.pops.push({x,y:y-10,txt:'Covered!',c:'#ff6b5b',l:.6});return}grab(top,0)});
    sync();
    const drawCookie=(g,c,x,y,s,isFree)=>cookieArt(g,c,x,y,s,isFree||c.owner!=null);
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){for(let b=1;b<4;b++){st.next[b-1]-=dt;if(st.next[b-1]<=0){const f=free();if(f.length){const pick=r()<.5?f.sort((a,c)=>c.kind-a.kind)[0]:f[Math.floor(r()*f.length)];grab(pick,b)}st.next[b-1]=(.75+r()*1.1)*BS}}}
        cookieTable(g,CX,CY,PR);
        const fr=free();
        cookies.forEach(c=>{if(c.owner!=null)return;drawCookie(g,c,c.x,c.y,1,fr.includes(c))});
        cookies.forEach(c=>{if(c.owner==null||c.fly<=0)return;c.fly-=dt*2.2;const k=1-c.fly,tx=[50,135,225,310][c.owner];drawCookie(g,c,c.x+(tx-c.x)*k,c.y+(520-c.y)*k,1-k*.5,true)});
        st.pops.forEach(p=>{p.l-=dt;p.y-=40*dt;g.globalAlpha=Math.max(0,p.l);g.fillStyle=p.c;g.font='18px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(p.txt,p.x,p.y)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        names.forEach((n,i)=>{const x=[50,135,225,310][i];panel(g,x-38,496,76,52,9);g.fillStyle=COL[i];g.font='700 13px "Fredoka",sans-serif';g.textAlign='center';g.fillText(n,x,511);g.fillStyle='#fff';g.font='20px "Lilita One",sans-serif';g.fillText(pts[i],x,533)});
        panel(g,W/2-80,10,160,32,9);g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.fillText(cookies.filter(c=>c.owner==null).length+' cookies left',W/2,26);
        if(early&&t<0&&t>-early){g.fillStyle='#7fe08a';g.font='20px "Lilita One",sans-serif';g.fillText('Head start! Grab now',W/2,70)}
      }
    };
  }
};

/* =========================================================== COCONUT CHOP (button mash) */
const CHOP={
  id:'coconut-chop',name:'Coconut Chop',
  rules:'Chop down your coconut tree as fast as you can. Every tap of Chop (or the space bar) is one swing of the axe. Just mash. First tree to fall wins; if time runs out, the deepest cut wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:45,min:10,max:300},
    {id:'chops',label:'Chops to fell the tree',type:'number',def:120,min:20,max:600},
    {id:'adv',label:'Advantage: tree starts 15% chopped',type:'check',def:false}],
  botTime:o=>(Number(o.chops)||120)/7.2,
  label:(p,s)=>s.done?'Timber!':Math.round(p*100)+'% chopped',
  mount(api){
    const o=api.opts,N=clamp(Number(o.chops)||120,20,600);
    const st={n:o.adv?Math.round(N*.15):0,swing:0,chips:[],fall:0,rate:[],shake:0};
    api.ctrl(`<button class="big" id="chChop" style="min-width:220px;min-height:80px;font-size:28px">CHOP!</button>`);
    const report=()=>api.report({p:st.n>=N?1:Math.min(.99,st.n/N),done:st.n>=N});report();
    const chop=()=>{if(!api.live()||st.n>=N)return;st.n++;st.swing=1;st.shake=.12;st.rate.push(pnow());tone(180+rnd()*60,.05,'square',.05,.6);
      for(let i=0;i<3;i++)st.chips.push({x:150,y:430,vx:-40-rnd()*120,vy:-120-rnd()*160,l:.8});report();if(st.n>=N){SFX.win();api.finish()}};
    $('chChop').addEventListener('pointerdown',e=>{e.preventDefault();chop()});
    api.on('pointerdown',()=>chop());
    api.key(k=>{if(k===' '||k==='Enter')chop()});
    api.play=(t,dt,z)=>{z.w=(z.w||.2)-dt;if(z.w>0)return;z.tapKey(' ');z.w=1/(3.7+3.4*z.q)*(.7+z.r()*.6)};
    return{
      frame(t,dt){
        const g=api.g;const k=st.n/N;
        if(st.n>=N)st.fall=Math.min(1,st.fall+dt*1.2);
        st.swing=Math.max(0,st.swing-dt*7);st.shake=Math.max(0,st.shake-dt);
        const now=pnow();st.rate=st.rate.filter(x=>now-x<1000);
        scene(g,'cove',0,'#86cde8');
        /* palm: pivots at the cut when it falls */
        const bx=180,by=440,sh=st.shake>0?Math.sin(t*80)*2:0;
        g.save();g.translate(bx+sh,by-8);g.rotate(st.fall*st.fall*1.45);
        spr(g,'cpalm',0,0);
        g.restore();
        /* stump and the notch growing as you chop */
        spr(g,'stump',bx,by+16);
        const nd=Math.min(27,k*27);if(nd>1){g.beginPath();g.moveTo(bx-16,by-19);g.lineTo(bx-15+nd,by-6);g.lineTo(bx-16,by+7);g.closePath();g.fillStyle=lin(g,bx-16,0,bx+14,0,'#fff0c4','#d99a52');g.fill();g.strokeStyle='#22180f';g.lineWidth=2;g.stroke();g.strokeStyle='rgba(120,70,24,.5)';g.lineWidth=1;g.beginPath();g.moveTo(bx-14,by-10);g.lineTo(bx-17+nd*.8,by-6);g.moveTo(bx-14,by);g.lineTo(bx-17+nd*.8,by-5);g.stroke()}
        st.chips.forEach(c=>{c.vy+=500*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.l-=dt;g.save();g.globalAlpha=Math.max(0,Math.min(1,c.l*2));g.translate(c.x,c.y);g.rotate(c.x*.2);g.fillStyle='#f3d79c';g.fillRect(-3.4,-2,6.8,4);g.strokeStyle='#5a3414';g.lineWidth=1;g.strokeRect(-3.4,-2,6.8,4);g.restore()});st.chips=st.chips.filter(c=>c.l>0);
        /* castaway with an axe */
        const px=112,py=458;
        const cpn=st.fall>0?'cheer':st.swing>.45?'axswing':st.rate.length?'axup':'axdown';
        const cp=drawAv(g,px-4,py+17,86,{flip:true,pose:cpn});
        if(!cp){g.fillStyle='#2f6ea8';g.fillRect(px-8,py-10,16,26);g.fillStyle='#ff8a2a';rrect(g,px-11,py-36,22,28,6);g.fill();
        g.fillStyle='#e8b088';g.beginPath();g.arc(px,py-48,11,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(px,py-52,11,Math.PI,0);g.fill();}
        if(cp!=='pose'){g.save();g.translate(px+6,py-30);g.rotate(-1.6+(1-st.swing)*1.5);spr(g,'axe',0,0,.9);g.restore()}
        /* meters */
        panel(g,16,12,W-32,58,12);bar(g,30,45,W-60,15,k);
        g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(`${Math.min(st.n,N)} / ${N} chops`,30,30);g.textAlign='right';g.fillText(`${st.rate.length} per second`,W-30,30);
        if(st.fall>0){txt(g,'TIMBER!',W/2,150,52,'#ffd34a','center',10)}
      }
    };
  }
};
/* =========================================================== FROM LEAST GAMES */
/* Six Least Games, remade as ranked island challenges: nobody is knocked out of the challenge, everyone is ranked. */
const lin=(g,x0,y0,x1,y1,c0,c1)=>{const q=g.createLinearGradient(x0,y0,x1,y1);q.addColorStop(0,c0);q.addColorStop(1,c1);return q};
const hud=(g,left,right)=>{panel(g,10,10,W-20,40,10);g.fillStyle='#f6ead0';g.font='700 16px "Fredoka",sans-serif';g.textBaseline='middle';
  g.textAlign='left';g.fillText(left,22,30);if(right){g.textAlign='right';g.fillText(right,W-22,30)}};
const banner=(g,txt,col='#ffd34a',y=H/2,size=40)=>{g.save();g.fillStyle=col;g.strokeStyle='rgba(0,0,0,.75)';g.lineWidth=6;g.font=size+'px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';
  String(txt).split('\n').forEach((ln,i)=>{g.strokeText(ln,W/2,y+i*size*1.1);g.fillText(ln,W/2,y+i*size*1.1)});g.restore()};
const castaway=(g,x,y,s=1,shirt='#ff8a2a',walk,pose)=>{if(drawAv(g,x,y+2,64*s,{walk,pose}))return;g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(0,2,12,4,0,0,7);g.fill();
  g.fillStyle='#2f6ea8';g.fillRect(-7,-16,6,16);g.fillRect(1,-16,6,16);g.fillStyle=shirt;rrect(g,-10,-40,20,26,6);g.fill();
  g.fillStyle='#e8b088';g.beginPath();g.arc(0,-50,10,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(0,-54,10,Math.PI,0);g.fill();g.restore()};

/* ---------- RED LIGHT, GREEN LIGHT ---------- */
const lightPlan=seed=>{const r=mkRng(seed+77),segs=[{c:'green',from:0,to:3}];let t=3;
  while(t<1000){const red=1.8+r()*1.7;segs.push({c:'red',from:t,to:t+red});t+=red;const gr=1.3+r()*3.2;segs.push({c:'green',from:t,to:t+gr});t+=gr}return segs};
const REDLIGHT={
  id:'red-light',name:'Red Light, Green Light',
  rules:'Race up the beach to the tiki. Hold Run (or the space bar) to move. When the tiki turns around and its eyes glow red, let go right away. Get caught moving on red and you go back to the start. First one to touch the tiki wins; if time runs out, whoever got furthest wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:75,min:30,max:300},
    {id:'caught',label:'Caught on red sends you',type:'select',def:'to the start',opts:['to the start','back halfway']},
    {id:'speed',label:'Run speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: the first catch is forgiven',type:'check',def:false}],
  botTime:o=>({slow:40,normal:30,fast:22})[o.speed]||30,
  makeBot:(n,r,o)=>({n,rate:(({slow:5.5,normal:7.5,fast:10})[o.speed]||7.5)*(.35+r()*.3),catchAt:r()<.45?6+r()*30:1e9,half:o.caught==='back halfway'}),
  bot:(b,t)=>{let d=t*b.rate;if(t>b.catchAt)d=(b.half?b.catchAt*b.rate*.5:0)+(t-b.catchAt-1)*b.rate;d=clamp(d,0,100);
    if(d>=100){const at=b.catchAt<1e9?(b.catchAt+1+(100-(b.half?b.catchAt*b.rate*.5:0))/b.rate):100/b.rate;return{p:1,done:true,at,d:100}}return{p:Math.min(.99,d/100),d:Math.round(d)}},
  label:(p,s)=>s.done?'Touched the tiki':Math.round((s.d!=null?s.d:p*100))+'% up the beach'+(s.k?' · caught '+s.k+'×':''),
  mount(api){
    const o=api.opts,segs=lightPlan(api.seed),SPD=({slow:5.5,normal:7.5,fast:10})[o.speed]||7.5,GRACE=.3;
    const st={d:0,k:0,free:o.adv?1:0,hold:false,flash:0,flashTxt:'',fin:false,dust:[],run:0};
    const lightAt=t=>{if(t<0)return{c:'wait',f:0};for(const s of segs)if(t>=s.from&&t<s.to)return{c:s.c==='green'&&s.to-t<.65?'yellow':s.c,f:t-s.from};return{c:'green',f:0}};
    api.ctrl(`<button class="big" id="rlRun" style="min-width:240px;min-height:84px;font-size:26px;touch-action:none">HOLD TO RUN</button>`);
    const btn=$('rlRun');
    const down=e=>{e&&e.preventDefault();st.hold=true;btn.classList.add('sel')},up=()=>{st.hold=false;btn.classList.remove('sel')};
    btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up);btn.addEventListener('contextmenu',e=>e.preventDefault());
    api.key(k=>{if(k===' ')st.hold=true});api.keyUp(k=>{if(k===' ')up()});
    const report=()=>api.report({p:st.fin?1:Math.min(.99,st.d/100),d:Math.round(st.d),k:st.k,done:st.fin});report();
    api.play=(t,dt,z)=>{const L=lightAt(t),c=L.c;if(z.c!==c){z.c=c;if(c==='green')z.at=t+.12+z.r()*.4;if(c==='yellow')z.at=z.r()<.2*(1.15-z.q)?1e9:t+.1+z.r()*.45}
      const run=c==='green'?t>=z.at:c==='yellow'?t<z.at:z.at===1e9&&L.f<GRACE+.1;if(z.k&&!st.hold){z.keyUp(' ');z.k=0}else if(run&&!z.k){z.key(' ');z.k=1}else if(!run&&z.k){z.keyUp(' ');z.k=0}};
    return{
      frame(t,dt){
        const g=api.g,L=lightAt(t);
        if(api.live()&&!st.fin&&st.hold){
          if(L.c==='red'&&L.f>GRACE){
            if(st.free>0){st.free--;st.flashTxt='Forgiven! Freeze!';st.flash=1.4;up()}
            else{st.k++;st.d=o.caught==='back halfway'?st.d*.5:0;st.flashTxt=o.caught==='back halfway'?'CAUGHT! Back halfway':'CAUGHT! Back to the start';st.flash=1.6;up();SFX.bad();report()}
          }else{st.d=Math.min(100,st.d+SPD*dt);st.run+=dt;if(rnd()<dt*14)st.dust.push({x:0,y:0,l:.5,vx:(rnd()-.5)*30});
            if(st.d>=100){st.fin=true;SFX.win();report();api.finish()}else report()}
        }
        /* beach running up to the tiki */
        scene(g,'lane',0,'#ecd08a');
        /* Peff Jobst guards the finish */
        const red=L.c==='red',gl=red?'#ff3b2a':L.c==='yellow'?'#ffd34a':'#3fd36a';
        spr(g,'ped',180,176,.9);txt(g,'FINISH',180,192,13,'#fff');
        if(red||L.c==='yellow'){const rg=g.createRadialGradient(180,92,10,180,92,red?92:70);rg.addColorStop(0,red?'rgba(255,59,42,.55)':'rgba(255,211,74,.4)');rg.addColorStop(1,'rgba(255,59,42,0)');g.fillStyle=rg;g.fillRect(80,0,200,190)}
        const pf=red?'face_angry':L.c==='yellow'?'face_scared':'face_happy',shk=red?Math.sin(t*30)*1.6:0;
        if(!drawFace(g,GUARD(api.seed),pf,180+shk,98,104)){g.fillStyle='#e8b088';g.beginPath();g.arc(180,98,34,0,7);g.fill();g.fillStyle='#2a1808';g.beginPath();g.arc(168,92,4,0,7);g.arc(192,92,4,0,7);g.fill();g.fillRect(166,112,28,4)}
        /* light pill */
        const lc={wait:'#9aa',green:'#3fd36a',yellow:'#ffd34a',red:'#ff4b3a'}[L.c];
        panel(g,W-118,62,106,38,19);glow(g,W-96,81,24,L.c==='red'?'255,70,50':L.c==='yellow'?'255,210,80':'70,230,120',.55);ball(g,W-96,81,10.6,L.c==='wait'?'#99a0a8':lc);
        g.fillStyle='#f6ead0';g.font='700 15px "Fredoka",sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText({wait:'READY',green:'GO',yellow:'GO',red:'STOP'}[L.c],W-80,81);
        /* runner */
        const y=520-(st.d/100)*340,bob=st.hold&&api.live()?Math.abs(Math.sin(st.run*14))*4:0;
        st.dust.forEach(d=>{d.l-=dt;d.x+=d.vx*dt;d.y+=20*dt;puffs(g,180+d.x,y+4+d.y,9,Math.max(0,d.l*1.5),'196,160,100')});st.dust=st.dust.filter(d=>d.l>0);
        castaway(g,180,y,1.1+st.d/400*-1,'#ff8a2a',st.hold&&api.live()?st.run*10:undefined,st.fin?'cheer':st.flash>0?'stunned':st.hold&&api.live()?undefined:api.live()?'tiptoe':'neutral');
        hud(g,Math.floor(st.d)+'% up the beach',st.k?'Caught '+st.k+'×':st.free?'1 free catch':'');
        if(st.flash>0){st.flash-=dt;banner(g,st.flashTxt.replace('! ','!\n'),'#ff6b5b',300,32)}
        else if(st.fin)banner(g,'TAG!\nYou touched it','#ffd34a',300,36);
      }
    };
  }
};

/* ---------- DALGONA ---------- */
const DGM=120;
const DG_D={easy:{tol:7,near:6.5,fast:125,wob:2.2,lift:4},normal:{tol:5.5,near:5.4,fast:92,wob:2.8,lift:7},hard:{tol:3.8,near:4.2,fast:62,wob:3.2,lift:11}};
const dgShape=kind=>{const pts=[],cx=150,cy=150;
  const poly=v=>{const sg=v.map((a,i)=>[a,v[(i+1)%v.length]]),ln=sg.map(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1])),tot=ln.reduce((a,b)=>a+b,0);
    for(let k=0;k<DGM;k++){let d=k/DGM*tot,i=0;while(d>ln[i]){d-=ln[i];i++}const [a,b]=sg[i],u=d/ln[i];pts.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}};
  if(kind==='circle')for(let k=0;k<DGM;k++){const a=k/DGM*Math.PI*2;pts.push([cx+Math.cos(a)*95,cy+Math.sin(a)*95])}
  else if(kind==='triangle')poly([[150,45],[255,235],[45,235]]);
  else if(kind==='star'){const v=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?48:112;v.push([cx+Math.cos(a)*rr,cy+8+Math.sin(a)*rr])}poly(v)}
  else if(kind==='palm tree'){poly([[140,250],[146,150],[100,170],[70,150],[112,128],[80,96],[130,104],[150,62],[170,104],[220,96],[188,128],[230,150],[200,170],[156,150],[162,250]])}
  else{const v=[];for(let i=0;i<=16;i++){const a=Math.PI+i/16*Math.PI;v.push([150+Math.cos(a)*110,150+Math.sin(a)*95])}v.push([160,150],[160,230],[140,250],[118,236],[126,228],[140,238],[148,228],[148,150]);poly(v)}
  return pts};
const DG_SHAPES=['circle','triangle','star','umbrella','palm tree'];
const DALGONA={
  id:'dalgona',name:'Dalgona',
  rules:'A shape is pressed into your honey cookie. Press and drag to trace it with the needle. It has to be one line, so keep your finger down: every time you lift it, the cookie cracks a little and you have to pick up where you left off. Stay right on the line and take it slow, because wandering off it or rushing cracks it too. If it breaks, you are done with what you traced so far. First to trace the whole shape wins; otherwise the most traced wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:120,min:30,max:600},
    {id:'shape',label:'Shape',type:'select',def:'random',opts:['random'].concat(DG_SHAPES)},
    {id:'diff',label:'Difficulty',type:'select',def:'normal',opts:['easy','normal','hard']},
    {id:'adv',label:'Advantage: a wider line that is easier to follow',type:'check',def:false}],
  makeBot:(n,r)=>({n,T:35+r()*60,crack:r()<.35?8+r()*45:1e9}),
  bot:(b,t)=>{const tt=Math.min(t,b.crack),p=Math.min(1,tt/b.T);if(p>=1)return{p:1,done:true,at:b.T};if(t>=b.crack)return{p:p*.99,cracked:true,ended:1};return{p:p*.99}},
  label:(p,s)=>s.done?'Traced it all':(s.cracked?'Cracked at ':'')+Math.round(p*100)+'% traced',
  endText:y=>y.done?'Perfect!':y.cracked?'It cracked!':Math.round((y.p||0)*100)+'% traced',
  mount(api){
    const o=api.opts,shape=o.shape==='random'||!DG_SHAPES.includes(o.shape)?DG_SHAPES[api.seed%DG_SHAPES.length]:o.shape;
    const pts=dgShape(shape),D=Object.assign({},DG_D[o.diff]||DG_D.normal);if(o.adv){D.tol+=3;D.near+=3;D.fast*=1.25}
    const S=1.12,OX=180-150*S,OY=300-150*S,toC=p=>[(p[0]-OX)/S,(p[1]-OY)/S];
    const cov=new Array(DGM).fill(false);let meter=0,cracked=false,drawing=false,last=null,lastT=0,spd=0,fastT=0,trail=[],lraw=null;const got=i=>cov[(i%DGM+DGM)%DGM];
    const pct=()=>{const n=cov.filter(Boolean).length/DGM;return n>=.98?1:n};
    const report=()=>{const p=pct();api.report({p:p>=1?1:p*.99,done:p>=1,cracked});};report();
    const wob=tt=>[Math.sin(tt/137)*D.wob+Math.sin(tt/53)*D.wob*.4,Math.cos(tt/151)*D.wob+Math.sin(tt/61)*D.wob*.4];
    let any=false;const visit=(p,len,rush)=>{let best=1e9;for(let i=0;i<DGM;i++){const d=Math.hypot(pts[i][0]-p[0],pts[i][1]-p[1]);if(d<best)best=d;/* the line only grows from where it already is */if(!rush&&d<D.near&&!cov[i]&&(!any||got(i-1)||got(i+1)||got(i-2)||got(i+2))){cov[i]=true;any=true}}
      if(best>D.tol)meter+=len*(.45+Math.min(1.5,(best-D.tol)*.04));if(rush)meter+=len*.34};
    const stroke=e=>{if(!drawing||!api.live()||cracked)return;const tt=e.timeStamp||pnow(),w=wob(tt),raw=toC(local(e)),p=[raw[0]+w[0],raw[1]+w[1]];
      trail.push(p);if(trail.length>40)trail.shift();
      if(!last){visit(p,1,false);last=p;lraw=raw;lastT=tt;spd=0;report();return}
      const dist=Math.hypot(p[0]-last[0],p[1]-last[1]);const rd=Math.hypot(raw[0]-lraw[0],raw[1]-lraw[1]);lraw=raw;if(dist>45){meter+=8;last=p;lastT=tt;return}
      const dts=(tt-lastT)/1000;if(dts>0){const a=Math.min(1,dts/.09);spd=spd*(1-a)+rd/Math.max(dts,.002)*a}const rush=spd>D.fast;if(rush)fastT=.7;
      const n=Math.max(1,Math.ceil(dist/2));for(let k=1;k<=n;k++)visit([last[0]+(p[0]-last[0])*k/n,last[1]+(p[1]-last[1])*k/n],dist/n,rush);
      last=p;lastT=tt;
      if(meter>=100){meter=100;cracked=true;drawing=false;SFX.bad();report();api.finish();return}
      if(pct()>=1){SFX.win();report();api.finish();return}
      report()};
    api.on('pointerdown',e=>{if(!api.live()||cracked)return;drawing=true;last=null;trail=[];if(any){meter+=D.lift;SFX.bad()}stroke(e)});
    api.on('pointermove',e=>{if(!drawing)return;const l=e.getCoalescedEvents?e.getCoalescedEvents():[];if(l.length)l.forEach(stroke);else stroke(e)});
    api.on('pointerup',()=>{drawing=false;last=null;trail=[]});api.on('pointercancel',()=>{drawing=false;last=null;trail=[]});
    api.ctrl(`<div style="opacity:.8;font-size:14px;text-align:center">Shape: <b>${esc(shape)}</b>. Keep your finger down and go slowly.</div>`);
    api.play=(t,dt,z)=>{if(cracked)return;if(!z.L){z.L=[0];for(let i=1;i<=DGM;i++){const a=pts[i-1],b=pts[i%DGM];z.L.push(z.L[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}z.d=0;z.ex=z.ey=0;z.w=.4+z.r()*1.5;z.i=0;z.sg=1.3+(1-z.q)*2.4;z.v=34+24*z.q}z.w-=dt;if(z.w>0)return;
      const nz=()=>(z.r()+z.r()+z.r()-1.5)*2*z.sg*Math.sqrt(5*dt);z.ex+=-z.ex*2.5*dt+nz();z.ey+=-z.ey*2.5*dt+nz();const all=z.L[DGM],d=z.d%all;if(d<z.L[z.i])z.i=0;while(z.i<DGM-1&&z.L[z.i+1]<d)z.i++;const a=pts[z.i],b=pts[(z.i+1)%DGM],u=(d-z.L[z.i])/Math.max(.01,z.L[z.i+1]-z.L[z.i]),x=OX+(a[0]+(b[0]-a[0])*u+z.ex)*S,y=OY+(a[1]+(b[1]-a[1])*u+z.ey)*S;if(!z.on){z.on=1;z.down(x,y)}else z.move(x,y);z.d+=z.v*dt};
    return{
      frame(t,dt){
        const g=api.g;fastT=Math.max(0,fastT-dt);
        scene(g,'table',0,'#5b3820');
        const X=x=>OX+x*S,Y=y=>OY+y*S;
        spr(g,'tin',180,300,.955);
        g.lineCap=g.lineJoin='round';const SH=(o,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(X(p[0])+o,Y(p[1])+o*1.6):g.moveTo(X(p[0])+o,Y(p[1])+o*1.6));g.closePath();g.stroke()};SH(1,'rgba(255,240,190,.7)',8);SH(0,'#6e3a06',7.4);SH(-.4,'#93540f',4.6);
        for(const[c,w]of[['#0a5a78',8],['#2fd6ff',5],['#d8f8ff',1.8]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let i=0;i<DGM;i++)if(cov[i]){const a=pts[i],b=pts[(i+1)%DGM];g.moveTo(X(a[0]),Y(a[1]));g.lineTo(X(b[0]),Y(b[1]))}g.stroke()}
        if(!drawing&&any&&!cracked&&pct()<1)for(let i=0;i<DGM;i++)if(cov[i]&&(!got(i+1)||!got(i-1))){const q=pts[i];g.strokeStyle='#fff';g.lineWidth=2.5;g.beginPath();g.arc(X(q[0]),Y(q[1]),9+Math.sin(t*6)*2,0,7);g.stroke()}
        if(cracked){g.fillStyle='rgba(60,24,0,.35)';g.beginPath();g.arc(180,300,158,0,7);g.fill()}
        if(trail.length){g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=2;g.beginPath();trail.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke()}
        if(meter>33||cracked){const n=cracked?7:meter>66?4:2,CR=()=>{g.beginPath();for(let k=0;k<n;k++){const a=k*(cracked?.9:2.1)+.4;g.moveTo(180+Math.cos(a)*157,300+Math.sin(a)*157);g.lineTo(180+Math.cos(a+.16)*130,300+Math.sin(a+.16)*130);g.lineTo(180+Math.cos(a+.05)*104,300+Math.sin(a+.05)*104);g.lineTo(180+Math.cos(a+.2)*78,300+Math.sin(a+.2)*78);if(cracked){g.lineTo(180+Math.cos(a-.1)*40,300+Math.sin(a-.1)*40);g.lineTo(184,304)}g.moveTo(180+Math.cos(a+.16)*130,300+Math.sin(a+.16)*130);g.lineTo(180+Math.cos(a+.34)*116,300+Math.sin(a+.34)*116)}};g.lineJoin='miter';g.save();g.translate(1,1.6);CR();g.strokeStyle='rgba(255,236,180,.65)';g.lineWidth=3;g.stroke();g.restore();CR();g.strokeStyle='#3b1c02';g.lineWidth=cracked?4.4:3;g.stroke()}
        panel(g,18,488,W-36,54,12);bar(g,32,498,W-64,16,meter/100,meter>66?['#ff9a8a','#ff4b3c','#a01a12']:meter>33?['#fff0a0','#ffc93a','#b5790c']:['#c4f5b8','#5fcf64','#2b8438']);g.fillStyle='#f6ead0';g.font='700 13px "Fredoka",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('crack meter',180,528);
        hud(g,Math.round(pct()*100)+'% traced',cracked?'BROKEN':fastT>0?'Too fast!':meter>66?'Cracking!':meter>33?'Careful':'');
        if(api.over());else if(cracked)banner(g,'IT CRACKED!','#ff6b5b',300);else if(pct()>=1)banner(g,'PERFECT!','#ffd34a',300);
      }
    };
  }
};

/* ---------- MEMORY TILES ---------- */
const MT_COL=['#ff4b5c','#2fd6ff','#38e08c','#ffd23f','#ff5fd2','#8b3dff','#ff9a3c','#4fb3ff','#c6ff4f'],MT_NOTE=[262,294,330,392,440,523,587,659,784];
const MEMORY={
  id:'memory-tiles',name:'Memory Tiles',
  rules:'The carved stones light up one at a time, each with its own note. When it says Your turn, tap them back in the same order. Every level adds one more stone. One wrong tap and you are done. Highest level wins; if two players tie, whoever got there first wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:180,min:30,max:900},
    {id:'start',label:'Stones in the first pattern',type:'number',def:3,min:2,max:6},
    {id:'speed',label:'Pattern speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: one wrong tap forgiven (the pattern replays)',type:'check',def:false}],
  noTime:true,
  score:s=>s.k||0,
  label:(p,s)=>(s.out?'Out at level ':'Level ')+(s.lv||0),
  endText:y=>(y.out?'Wrong stone! ':'')+'Level '+(y.lv||0),
  makeBot:(n,r)=>({n,target:2+Math.floor(r()*9),per:5+r()*3}),
  bot:(b,t,L)=>{const lv=Math.min(b.target,Math.floor(t/b.per)),at=lv*b.per;const out=lv>=b.target;return{lv,out,k:lv+.5*(1-at/L),p:Math.min(.99,lv/15),ended:out?1:undefined}},
  mount(api){
    const o=api.opts,L=api.limit,r=mkRng(api.seed+5),seq=Array.from({length:80},()=>Math.floor(r()*9)),N0=clamp(Number(o.start)||3,2,6);
    const SP=({slow:1.3,normal:1,fast:.75})[o.speed]||1;
    const st={lv:0,phase:'wait',pos:0,q:[],lit:new Array(9).fill(0),free:o.adv?1:0,at:0,out:false,msg:'',msgT:0};
    const report=()=>api.report({lv:st.lv,out:st.out,k:st.lv+.5*(1-st.at/L),p:Math.min(.99,st.lv/15)});report();
    const cell=i=>{const c=i%3,rw=Math.floor(i/3);return[30+c*104,130+rw*112,92,100]};
    const play=i=>{st.lit[i]=.25;tone(MT_NOTE[i],.22,'triangle',.08)};
    const show=()=>{const n=st.lv+N0,on=Math.max(.26,.56-st.lv*.028)*SP,gap=.17*SP;st.phase='show';st.q=[];let tt=api.t()+.5;
      for(let k=0;k<n;k++){st.q.push({t:tt,i:seq[k],on});tt+=on+gap}st.q.push({t:tt,i:-1});st.msg='Watch…'};
    const tap=i=>{if(st.phase!=='input'||!api.live())return;play(i);
      if(i!==seq[st.pos]){if(st.free>0){st.free--;st.msg='Forgiven! Watch again';st.msgT=1.4;SFX.bad();st.phase='pause';later(()=>{if(!api.over())show()},900);return}
        st.out=true;st.phase='out';SFX.bad();report();api.finish();return}
      st.pos++;if(st.pos>=st.lv+N0){st.lv++;st.at=api.t();SFX.good();report();st.phase='pause';st.msg='Nice!';later(()=>{if(!api.over())show()},700)}};
    api.on('pointerdown',e=>{const [x,y]=local(e);for(let i=0;i<9;i++){const [cx,cy,w,h]=cell(i);if(x>=cx&&x<=cx+w&&y>=cy&&y<=cy+h){tap(i);break}}});
    api.key(k=>{const n='123456789'.indexOf(k);if(n>=0)tap(n)});
    api.play=(t,dt,z)=>{if(st.phase!=='input'){z.w=.3+z.r()*.3;return}z.w-=dt;if(z.w>0)return;let i=seq[st.pos];if(z.r()<(.012+st.lv*.013)*(1.35-z.q))i=(i+1+Math.floor(z.r()*8))%9;z.tapKey('123456789'[i]);z.w=.22+z.r()*.3};
    /* on the stream the stones are shuffled, differently for everybody, so watching it never helps */
    const VL=[0,1,2,3,4,5,6,7,8];if(api.veil){const q=mkRng(api.veil);for(let i=8;i>0;i--){const j=Math.floor(q()*(i+1));[VL[i],VL[j]]=[VL[j],VL[i]]}}
    return{
      frame(t,dt){
        const g=api.g;
        if(st.phase==='wait'&&t>=0)show();
        if(st.phase==='show'){while(st.q.length&&t>=st.q[0].t){const q=st.q.shift();if(q.i<0){st.phase='input';st.pos=0;st.msg='Your turn'}else{st.lit[q.i]=q.on;tone(MT_NOTE[q.i],q.on,'triangle',.08)}}}
        scene(g,'temple',0,'#22403a');cached(g,'mtslab',340,360,6,10,116,q=>{q.save();q.shadowColor='rgba(0,0,0,.6)';q.shadowBlur=20;q.fillStyle='rgba(12,20,18,.72)';rrect(q,4,4,332,352,20);q.fill();q.restore();q.strokeStyle='rgba(217,166,83,.6)';q.lineWidth=1.6;rrect(q,6,6,328,348,18);q.stroke()});
        for(const pass of[0,1])for(let i=0;i<9;i++){const [x,y,w,h]=cell(i);if(!pass)st.lit[VL[i]]=Math.max(0,st.lit[VL[i]]-dt);const on=st.lit[VL[i]]>0;if(on!==!!pass)continue;
          if(!spr(g,'mt'+i+(on?'on':''),x+46,y+50+(on?2:0),on?.98:1)){g.fillStyle=on?MT_COL[i]:'#4a4c46';rrect(g,x,y,w,h,16);g.fill()}}
        hud(g,'Level '+st.lv,st.free?'1 free miss':'');
        st.msgT=Math.max(0,st.msgT-dt);
        g.fillStyle='#f6ead0';g.font='24px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';
        txt(g,st.out?'Wrong stone!':st.phase==='input'?'Your turn: '+st.pos+'/'+(st.lv+N0):st.msg,W/2,512,27,st.out?'#ff8a76':st.phase==='input'?'#9af0a0':'#ffe08a');
      }
    };
  }
};

/* ---------- GLASS BRIDGE ---------- */
const GLASS={
  id:'glass-bridge',name:'Glass Bridge',
  rules:'Cross a bridge of glass panels over the lagoon. Each step has a left and a right panel: one is safe, one shatters. Tap Left or Right (or the arrow keys). Fall and you go back to the start, but the panels you have tested stay marked, unless the host picked From memory, where the marks vanish after a fall. First across wins; otherwise the furthest step reached wins, and ties go to whoever got there first.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:90,min:30,max:600},
    {id:'steps',label:'Steps',type:'number',def:16,min:6,max:30},
    {id:'mode',label:'Mode',type:'select',def:'normal',opts:['normal','from memory']},
    {id:'adv',label:'Advantage: the first 3 safe panels are shown',type:'check',def:false}],
  noTime:true,
  score:s=>s.done?100+(1-(s.at||0)/1000):(s.k||0),
  label:(p,s)=>s.done?'Made it across':'Best step '+(s.best||0)+(s.f?' · fell '+s.f+'×':''),
  makeBot:(n,r)=>({n,think:1.4+r()*2.4,walk:.35+r()*.35,seed:Math.floor(r()*1e9)}),
  bot:(b,t,L,o)=>{const N=clamp(Number(o.steps)||16,6,30),rr=mkRng(b.seed),know=new Array(N).fill(false),lay=Array.from({length:N},()=>rr()<.5?0:1);
    let tt=0,pos=0,best=0,f=0,bestAt=0,mem=o.mode==='from memory';
    while(pos<N){const d=know[pos]?b.walk:b.think;if(tt+d>t)break;tt+=d;if(know[pos])pos++;else{know[pos]=true;if((rr()<.5?0:1)===lay[pos])pos++;else{f++;pos=0;tt+=3;if(mem&&rr()<.5)know.fill(false)}}if(pos>best){best=pos;bestAt=tt}}
    return best>=N?{done:true,at:bestAt,best,f,p:1}:{best,f,k:best+.5*(1-bestAt/L),p:Math.min(.99,best/N)}},
  mount(api){
    const o=api.opts,L=api.limit,N=clamp(Number(o.steps)||16,6,30),r=mkRng(api.seed+4242),lay=Array.from({length:N},()=>r()<.5?0:1),mem=o.mode==='from memory';
    const know=new Array(N).fill(''),broke={};if(o.adv)for(let i=0;i<Math.min(3,N);i++)know[i]='LR'[lay[i]];
    const st={pos:0,side:-1,best:0,bestAt:0,f:0,wait:0,wipe:false,shards:[],fall:0,fin:false,view:0};
    const report=()=>api.report(st.fin?{done:true,best:N,f:st.f,p:1}:{best:st.best,f:st.f,k:st.best+.5*(1-st.bestAt/L),p:Math.min(.99,st.best/N)});report();
    const step=sd=>{if(!api.live()||st.fin||st.wait>0)return;
      if(lay[st.pos]===sd){know[st.pos]='LR'[sd];st.side=sd;st.pos++;SFX.good();if(st.pos>st.best){st.best=st.pos;st.bestAt=api.t()}
        if(st.pos>=N){st.fin=true;SFX.win();report();api.finish();return}report()}
      else{know[st.pos]='LR'[1-sd];broke[st.pos]=sd;st.f++;SFX.bad();st.fall=1;st.wait=3;
        for(let k=0;k<14;k++)st.shards.push({x:sx(st.pos,sd)?250:110,y:0,vx:(rnd()-.5)*160,vy:-rnd()*120,l:1.2,row:st.pos});
        st.fallRow=st.pos;st.fallSide=sd;st.pos=0;st.side=-1;if(mem)st.wipe=true;report()}};
    api.ctrl(`<div style="display:flex;gap:10px;justify-content:center;width:100%"><button class="big" id="gbL" style="flex:1;min-height:70px">◀ Left</button><button class="big" id="gbR" style="flex:1;min-height:70px">Right ▶</button></div>`);
    $('gbL').addEventListener('pointerdown',e=>{e.preventDefault();step(0)});$('gbR').addEventListener('pointerdown',e=>{e.preventDefault();step(1)});
    api.key(k=>{if(k==='ArrowLeft')step(0);if(k==='ArrowRight')step(1)});
    api.on('pointerdown',e=>{const [x]=local(e);step(x<W/2?0:1)});
    api.play=(t,dt,z)=>{if(st.wait>0||st.fin){z.w=.4;return}z.w=(z.w||.8)-dt;if(z.w>0)return;const M=z.m||(z.m={}),k=know[st.pos]||(z.r()<.55+.4*z.q?M[st.pos]:''),sd=k?(k==='L'?0:1):z.r()<.5?0:1,p=st.pos;z.tapKey(sd?'ArrowRight':'ArrowLeft');M[p]=know[p]||M[p];const nk=know[st.pos]||M[st.pos];z.w=nk?.3+z.r()*.25:.7+z.r()*1.1};
    /* on the stream left and right are swapped at random on every row, differently for everybody, so nobody can copy the way across */
    const vq=api.veil?mkRng(api.veil):null,SW=Array.from({length:N+1},()=>vq&&vq()<.5?1:0),sx=(i,sd)=>sd<0?sd:sd^(SW[i]||0);
    return{
      frame(t,dt){
        const g=api.g;
        if(st.wait>0){st.wait-=dt;if(st.wait<=0&&st.wipe){st.wipe=false;know.fill('');for(const k in broke)delete broke[k]}}
        st.view+=(st.pos-st.view)*Math.min(1,dt*6);
        const RH=58,base=470,rowY=i=>base-(i-st.view+1)*RH,LX=70,RX=200,PW=90,PH=40;
        tileScene(g,'chasm',st.view*26);
        rope(g,[[LX-10,-8],[LX-10,H+8]],7);rope(g,[[RX+PW+10,-8],[RX+PW+10,H+8]],7);
        for(let i=-1;i<=N;i++){const y=rowY(i);if(y<-50||y>H+10)continue;
          if(i===-1||i===N){spr(g,'plat',LX-6,y-6);txt(g,i<0?'START':'FINISH',180,y+PH/2,23,i<0?'#fff':'#ffe08a');continue}
          g.fillStyle='#22180f';g.fillRect(LX-10,y+PH/2-3.4,RX+PW-LX+20,6.8);g.fillStyle='#b98a50';g.fillRect(LX-10,y+PH/2-2,RX+PW-LX+20,3.4);
          for(const sd of[0,1]){const x=sx(i,sd)?RX:LX;const kn=know[i];const shown=!(mem&&st.wait>0&&false);
            const safeKnown=kn==='LR'[sd],badKnown=kn&&kn!=='LR'[sd];
            spr(g,badKnown&&broke[i]===sd?'panegone':safeKnown?'paneok':badKnown?'panebad':'pane',x,y)}}
        st.shards.forEach(s=>{s.l-=dt;s.vy+=420*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;{const yy=rowY(s.row)+s.y+20,q=4+Math.abs(s.vx)*.03;g.save();g.globalAlpha=Math.max(0,Math.min(1,s.l*1.4));g.translate(s.x,yy);g.rotate(s.l*s.vx*.08);g.beginPath();g.moveTo(-q,q*.6);g.lineTo(0,-q);g.lineTo(q,q*.3);g.closePath();g.fillStyle='#d6f6ff';g.fill();g.strokeStyle='#fff';g.lineWidth=.8;g.stroke();g.restore()}});st.shards=st.shards.filter(s=>s.l>0);
        if(st.wait<=0||!st.fall){const y=rowY(st.pos-1)+PH/2+4,x=st.side<0?180:(sx(st.pos-1,st.side)?RX:LX)+PW/2;castaway(g,x,y,.9)}
        hud(g,'Step '+st.pos+'/'+N+' · best '+st.best,(mem?'From memory · ':'')+(st.f?'fell '+st.f+'×':''));
        if(st.fin)banner(g,'MADE IT\nACROSS!');
        else if(st.wait>0)banner(g,mem?'SPLASH!\nMemorize it: '+Math.ceil(st.wait):'SPLASH!\nBack to start: '+Math.ceil(st.wait),'#ff6b5b',260,30);
      }
    };
  }
};

/* ---------- WHACK-A-PARENT ---------- */
const WK_PTS={face:10,gold:30,bomb:-20,spark:-30};
const whackPlan=seed=>{const r=mkRng(seed+919),pops=[];let t=.6;
  while(t<900){const life=Math.max(.62,1.15-t*.008),busy=new Set(pops.filter(p=>p.at+p.life>t).map(p=>p.cell)),free=[0,1,2,3,4,5,6,7,8].filter(c=>!busy.has(c));
    const cell=free.length?free[Math.floor(r()*free.length)]:Math.floor(r()*9),x=r();
    pops.push({at:t,life,cell,kind:x<.16?'bomb':x<.23?'gold':x<.29?'spark':'face',face:Math.floor(r()*24),star:r()<.5?'ferb':'chickie'});t+=Math.max(.3,.72-t*.007)*(.7+r()*.6)}return pops};
const WHACK={
  id:'whack-a-parent',name:'Whack-a-Parent',
  rules:'Heads pop out of the sand holes. Tap them before they duck back down: 10 points each. Golden Ferb and Chickie heads are worth 30. Do not tap the coconut bombs: they cost 20. And never, ever hit Sparkles the unicorn: that costs 30 and makes her cry. It gets faster as it goes. Most points when time runs out wins.',
  settings:[
    {id:'time',label:'Round length (seconds)',type:'number',def:60,min:20,max:300},
    {id:'bombs',label:'Coconut bombs',type:'select',def:'some',opts:['none','some','lots']},
    {id:'adv',label:'Advantage: heads stay up a little longer',type:'check',def:false}],
  noTime:true,
  score:s=>s.pts||0,
  label:(p,s)=>(s.pts||0)+' pts',
  makeBot:(n,r)=>({n,rate:.9+r()*1.3,bomb:.05+r()*.15}),
  bot:(b,t)=>{const h=Math.floor(t*b.rate),bo=Math.floor(t*b.bomb);return{pts:Math.max(0,h*10+Math.floor(h/9)*20-bo*20),h,p:Math.min(.99,h/80)}},
  mount(api){
    const o=api.opts,pops=whackPlan(api.seed),hit=new Set(),stay=o.adv?1.25:1;
    pops.forEach(p=>{if(o.bombs==='none'&&p.kind==='bomb')p.kind='face';if(o.bombs==='lots'&&p.kind==='face'&&(p.face%5===0))p.kind='bomb'});
    const st={pts:0,h:0,b:0,tags:[],fx:[]};
    const report=()=>api.report({pts:st.pts,h:st.h,p:Math.min(.99,st.h/80)});report();
    const C=i=>[70+(i%3)*110,190+Math.floor(i/3)*120];
    const active=(cell,t)=>{for(let i=0;i<pops.length;i++){const p=pops[i];if(p.at>t)break;if(p.cell===cell&&t<p.at+p.life*stay&&!hit.has(i))return i}return-1};
    const tap=(x,y)=>{if(!api.live())return;const t=api.t();let best=-1,bd=60;for(let c=0;c<9;c++){const [cx,cy]=C(c),d=Math.hypot(cx-x,cy-50-y);if(d<bd){bd=d;best=c}}if(best<0)return;
      const i=active(best,t);if(i<0||(pops[i].kind==='spark'&&!sparkReady()))return;hit.add(i);const p=pops[i],v=WK_PTS[p.kind];st.fx.push({p,cell:best,t0:t});st.pts=Math.max(0,st.pts+v);if(p.kind==='bomb')st.b++;else if(p.kind==='spark')st.sp=(st.sp||0)+1;else st.h++;
      (v>0?SFX.good:SFX.bad)();const [cx,cy]=C(best);st.tags.push({x:cx,y:cy-60,txt:(v>0?'+':'')+v,c:v>0?'#ffd34a':'#ff6b5b',l:.6});report()};
    api.on('pointerdown',e=>{const [x,y]=local(e);tap(x,y)});
    api.key(k=>{const n='789456123'.indexOf(k);if(n>=0){const [x,y]=C(n);tap(x,y-50)}});
    /* Every community member takes a turn: the faces are dealt from a shuffled deck, and nobody comes back until everyone has been up (Ferb and Chickie are the gold ones). Only a face whose picture has arrived is used, and it is chosen once, so a head never turns into someone else. */
    const cast=Object.keys(SPR).filter(k=>!['overalls','jeans','survivorhost'].includes(k)&&POSES[k]),wr=mkRng((api.seed>>>0)+77),mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(wr()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};mix(cast);
    let deck=[],last=[];const ready=k=>!!poseOf(k),warm=()=>['overalls','jeans',...cast].forEach(poseOf);warm();
    const deal=()=>{for(let go=0;go<2;go++){const i=deck.findIndex(k=>ready(k)&&!last.includes(k));if(i>=0){const k=deck.splice(i,1)[0];last=[k,...last].slice(0,6);return k}if(!go)deck=deck.concat(mix(cast.filter(k=>!deck.includes(k))))}const ok=cast.filter(ready);return ok.length?ok[Math.floor(wr()*ok.length)]:''};
    const who=p=>{if(!p.who)p.who=p.kind==='gold'?(p.star==='ferb'?'overalls':'jeans'):deal();return p.who};
    const face=(g,p,x,y,s,age,life,over)=>{
      if(p.kind==='spark'){sparkles(g,over?'cry':age>life*.6?'beg':'happy',x,y+s*.62,s*1.32,{head:1});return}
      if(p.kind==='bomb'){spr(g,'cocobomb',x,y+4,s*.44/19);glow(g,x+s*.4,y-s*.52,10+rnd()*8,'255,200,80',.8);return}
      if(p.kind==='gold'){glow(g,x,y,s*.8,'255,215,70',.95);g.fillStyle='#ffd34a';g.strokeStyle='#a86a08';g.lineWidth=2.4;g.beginPath();g.arc(x,y,s*.5,0,7);g.fill();g.stroke()}
      const k=who(p);if(k&&drawFace(g,k,over||(age>life*.7?'face_scared':'face_happy'),x,y+4,s*(p.kind==='gold'?.92:1.05),p.face%2))return;
      /* no picture yet (slow internet): your own avatar pops up instead */
      const a=CUR.av;if(a&&a.img&&a.img.complete&&a.img.naturalWidth){const q=s*1.25/a.w;g.drawImage(a.img,0,0,a.w,a.h*.62,x-a.w*q/2,y-s*.5,a.w*q,a.h*.62*q)}};
    api.play=(t,dt,z)=>{z.w=(z.w||0)-dt;if(z.w>0)return;const c0=Math.floor(z.r()*9);for(let q=0;q<9;q++){const c=(c0+q)%9,i=active(c,t);if(i<0)continue;const p=pops[i];if(p.kind==='spark'||t-p.at<.2+(1-z.q)*.3||(p.kind==='bomb'&&z.r()>.01))continue;const[x,y]=C(c);z.tap(x,y-50);z.w=.18+z.r()*.25+(1-z.q)*.4;break}};
    return{
      frame(t,dt){
        const g=api.g;if(t<3){warm();sparkReady()}scene(g,'holes',0,'#ecd08a');
        for(let c=0;c<9;c++){const [x,y]=C(c);if(!artOK()){g.fillStyle='#3b2a12';g.beginPath();g.ellipse(x,y,40,14,0,0,7);g.fill()}
          const i=t>=0&&api.live()?active(c,t):-1;
          if(i>=0){const p=pops[i],age=t-p.at,life=p.life*stay,up=Math.min(1,age/.12,(life-age)/.12);
            g.save();g.beginPath();g.rect(x-55,y-130,110,130);g.ellipse(x,y,39,15,0,0,7);g.clip('nonzero');face(g,p,x,y+7-up*52,92,age,life);g.restore();
            cached(g,'wklip',110,34,2,x-55,y-4,q=>{q.beginPath();q.moveTo(14,4);q.quadraticCurveTo(55,33,96,4);q.quadraticCurveTo(108,6,105,14);q.quadraticCurveTo(80,32,55,31);q.quadraticCurveTo(30,32,5,14);q.quadraticCurveTo(2,6,14,4);q.fillStyle=lin(q,0,4,0,31,'#fdeab8','#dcb068');q.fill();const r=mkRng(9);for(let i=0;i<26;i++){const u=r(),a=8+u*94,b=12+Math.sin(u*3.14)*14+r()*4;q.beginPath();q.ellipse(a,b,1.4+r()*2.6,1+r()*1.6,0,0,7);q.fillStyle=r()<.5?'#fff2cc':'#c99a50';q.fill()}q.beginPath();q.moveTo(14,4);q.quadraticCurveTo(55,33,96,4);q.strokeStyle='rgba(110,66,24,.75)';q.lineWidth=1.8;q.stroke()})}}
        st.fx=st.fx.filter(f=>t-f.t0<.4);st.fx.forEach(f=>{if(f.p.kind==='bomb')return;const [x,y]=C(f.cell),a=(t-f.t0)/.4;g.save();g.beginPath();g.rect(x-55,y-130,110,130);g.ellipse(x,y,39,15,0,0,7);g.clip('nonzero');g.globalAlpha=1-a;face(g,f.p,x+Math.sin(a*30)*4,y+7-52+a*52,92,0,1,f.p.kind==='gold'?null:'face_angry');g.restore()});
        st.tags.forEach(p=>{p.l-=dt;p.y-=60*dt;g.globalAlpha=Math.max(0,p.l*1.7);txt(g,p.txt,p.x,p.y,28,p.c)});st.tags=st.tags.filter(p=>p.l>0);g.globalAlpha=1;
        hud(g,st.pts+' pts','hits '+st.h+(st.b?' · bombs '+st.b:'')+(st.sp?' · Sparkles '+st.sp:''));
      }
    };
  }
};

/* ---------- STEADY HAND ---------- */
const stDist=t=>t<=0?0:80*t+2*t*t;
const river=seed=>{const r=mkRng(seed+333),f1=150+r()*80,f2=60+r()*35,p1=r()*6.28,p2=r()*6.28,amp=y=>Math.min(92,18+y/45);
  return{cx:y=>150+amp(y)*(.62*Math.sin(y/f1+p1)+.38*Math.sin(y/f2+p2))*Math.min(1,y/300),hw:y=>Math.max(15,50-y/420)}};
const STEADY={
  id:'steady-hand',name:'Steady Hand',
  rules:'Paddle your canoe up a winding river that keeps getting faster and narrower. Drag anywhere on the screen (or hold the arrow keys) to steer. Touch the bank and you capsize, and your distance stops there. Whoever paddles the furthest wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:90,min:20,max:600},
    {id:'speed',label:'River speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: one bump off the bank forgiven',type:'check',def:false}],
  noTime:true,
  score:s=>s.m||0,
  label:(p,s)=>(s.cap?'Capsized at ':'')+(s.m||0)+' m',
  endText:y=>(y.cap?'Capsized! ':'')+(y.m||0)+' m',
  makeBot:(n,r,o,L)=>({n,crash:8+r()*Math.max(20,L*.8),sp:({slow:.8,normal:1,fast:1.25})[o.speed]||1}),
  bot:(b,t)=>{const tt=Math.min(t,b.crash),m=Math.floor(stDist(tt)*b.sp/10);const p=Math.min(.99,m/1000);return t>=b.crash?{m,cap:true,ended:1,p}:{m,p}},
  mount(api){
    const o=api.opts,T=river(api.seed),SP=({slow:.8,normal:1,fast:1.25})[o.speed]||1,R=7,S=W/300;
    const st={d:0,x:T.cx(0),key:0,cap:false,free:o.adv?1:0,last:null,grace:0};
    const m=()=>Math.floor(st.d/10);
    const report=()=>api.report({m:m(),cap:st.cap,p:Math.min(.99,m()/1000)});report();
    api.on('pointerdown',e=>{st.last=local(e)[0]});api.on('pointermove',e=>{if(st.last==null)return;const x=local(e)[0];st.x=clamp(st.x+(x-st.last)/S,0,300);st.last=x});
    api.on('pointerup',()=>{st.last=null});api.on('pointercancel',()=>{st.last=null});
    api.key(k=>{if(k==='ArrowLeft')st.key=-1;if(k==='ArrowRight')st.key=1});api.keyUp(k=>{if(k==='ArrowLeft'||k==='ArrowRight')st.key=0});
    let lastRep=0;
    api.play=(t,dt,z)=>{const y=st.d+8,amp=(1.25-z.q)*T.hw(y)*(.5+t*.026),tx=T.cx(y)+Math.sin(t*1.7+z.ph)*Math.sin(t*.63+z.ph*2)*amp;if(!z.on){z.on=1;z.px=180;z.down(180,300)}const v=190*dt;z.px+=clamp(tx-st.x,-v,v)*S;if(z.px<20||z.px>340){z.up(z.px,300);z.px=180;z.down(180,300)}else z.move(z.px,300)};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()&&!st.cap){st.x=clamp(st.x+st.key*220*dt,0,300);st.grace=Math.max(0,st.grace-dt);const nd=Math.max(st.d,stDist(t)*SP);
          for(let y=st.d;y<=nd;y+=4){if(st.grace<=0&&Math.abs(st.x-T.cx(y))+R>T.hw(y)){if(st.free>0){st.free--;st.grace=1.2;st.x=T.cx(y);SFX.bad();api.status('Bump! Forgiven')}else{st.cap=true;st.d=y;SFX.bad();report();api.finish();break}}}
          if(!st.cap)st.d=nd;if(t-lastRep>.3){lastRep=t;report()}}
        const dotY=H*.74,top=st.d+dotY/S,bot=st.d-(H-dotY)/S,sy=y=>dotY-(y-st.d)*S,stp=6,Y0=y=>Math.max(0,y);
        const hh=n=>{let h=Math.imul((n|0)^0x9e3779b9,2654435761);h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;return(h>>>0)/4294967296};
        const edge=(sd,off)=>{g.beginPath();for(let y=bot;y<=top+stp;y+=stp)g.lineTo((T.cx(Y0(y))+sd*(T.hw(Y0(y))+off))*S,sy(y))};
        /* grass */
        g.fillStyle=lin(g,0,0,0,H,'#3f8f3a','#2f7a2f');g.fillRect(-EX,0,W+2*EX,H);
        for(let y=Math.floor(bot/26)*26;y<=top+26;y+=26)for(let k=EX?-4:0;k<(EX?7:3);k++){const r=hh(y*7+k*131);g.fillStyle=r>.5?'rgba(20,70,20,.22)':'rgba(140,210,90,.16)';g.beginPath();g.ellipse((k<0||k>2?(k+r)*110:(r*300*((k+1)*.37%1)+k*90)%300)*S,sy(y),(14+r*20)*S,(7+r*8)*S,0,0,7);g.fill()}
        /* sandy banks */
        g.fillStyle='#e9d08e';g.beginPath();for(let y=bot;y<=top+stp;y+=stp)g.lineTo((T.cx(Y0(y))-T.hw(Y0(y))-13)*S,sy(y));for(let y=top+stp;y>=bot;y-=stp)g.lineTo((T.cx(Y0(y))+T.hw(Y0(y))+13)*S,sy(y));g.closePath();g.fill();
        g.strokeStyle='#cfae62';g.lineWidth=2.5*S;[-1,1].forEach(sd=>{edge(sd,13);g.stroke()});
        for(let y=Math.floor(bot/18)*18;y<=top+18;y+=18){const yy=Y0(y),r=hh(y*3),sd=r>.5?1:-1,px=T.cx(yy)+sd*(T.hw(yy)+3+r*8);g.fillStyle=hh(y*5)>.5?'#b9a06a':'#f4e6b8';g.beginPath();g.ellipse(px*S,sy(y),(1.5+r*1.5)*S,(1+r)*S,r*3,0,7);g.fill()}
        /* water */
        g.fillStyle='#2b97b8';g.beginPath();for(let y=bot;y<=top+stp;y+=stp)g.lineTo((T.cx(Y0(y))-T.hw(Y0(y)))*S,sy(y));for(let y=top+stp;y>=bot;y-=stp)g.lineTo((T.cx(Y0(y))+T.hw(Y0(y)))*S,sy(y));g.closePath();g.fill();
        g.save();g.clip();
        /* deeper channel down the middle and shallow edges */
        g.strokeStyle='rgba(10,70,110,.35)';g.lineWidth=T.hw(st.d)*S*.9;g.beginPath();for(let y=bot;y<=top+stp;y+=stp)g.lineTo(T.cx(Y0(y))*S,sy(y));g.stroke();
        g.strokeStyle='rgba(150,235,240,.42)';g.lineWidth=11*S;[-1,1].forEach(sd=>{edge(sd,0);g.stroke()});
        /* flowing streaks */
        g.lineCap='round';for(let y=Math.floor(bot/16)*16;y<=top+16;y+=16){const yy=Y0(y),r=hh(y*11),r2=hh(y*17+3),cx=T.cx(yy),hw=T.hw(yy),x=cx+(r*2-1)*(hw-6),len=10+r2*16;g.strokeStyle=`rgba(255,255,255,${.1+r2*.2})`;g.lineWidth=(1+r*1.4)*S;g.beginPath();g.moveTo(x*S+Math.sin(t*1.4+y)*1.5,sy(y));g.lineTo(x*S+Math.sin(t*1.4+y)*1.5,sy(y)-len*S);g.stroke()}
        /* lily pads and a few drifting leaves */
        for(let y=Math.floor(bot/70)*70;y<=top+70;y+=70){const yy=Y0(y),r=hh(y*13);if(r<.45)continue;const sd=r>.72?1:-1,px=T.cx(yy)+sd*(T.hw(yy)-7-r*4);g.fillStyle='#3d9a3a';g.beginPath();g.arc(px*S,sy(y),5.5*S,.4,6.0);g.lineTo(px*S,sy(y));g.fill();g.fillStyle='#ff8fb8';if(r>.8){g.beginPath();g.arc(px*S+1,sy(y)-1,2*S,0,7);g.fill()}}
        g.restore();
        /* foam along both banks */
        g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2.4*S;[-1,1].forEach(sd=>{edge(sd,-1);g.stroke()});g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.6*S;g.setLineDash([7*S,9*S]);g.lineDashOffset=-(t*30)%32;[-1,1].forEach(sd=>{edge(sd,-4);g.stroke()});g.setLineDash([]);
        /* rocks poking into the water, bushes and trees on the shore */
        for(let y=Math.floor(top/34)*34+34;y>=bot-34;y-=34){const yy=Y0(y),r=hh(y*19),r2=hh(y*23+9),cx=T.cx(yy),hw=T.hw(yy),py=sy(y);
          if(r>.62){const sd=r2>.5?1:-1,rx=cx+sd*(hw-1);g.fillStyle='rgba(0,0,0,.22)';g.beginPath();g.ellipse((rx+1.5)*S,py+3*S,7*S,4.5*S,0,0,7);g.fill();g.fillStyle=lin(g,rx*S,py-6*S,rx*S,py+6*S,'#a6aba4','#5b605a');g.beginPath();g.ellipse(rx*S,py,6.5*S,5*S,r*3,0,7);g.fill();g.fillStyle='rgba(255,255,255,.3)';g.beginPath();g.ellipse((rx-1.6)*S,py-1.8*S,2.4*S,1.4*S,0,0,7);g.fill()}
          if(EX)for(let k=0;k<8;k++){/* the woods go on */const rr=hh(y*37+k*113+5);if(rr<.5)continue;const sd=k%2?1:-1,tx=150+sd*(175+hh(y*53+k*71+9)*330),px=tx*S,pz=py+(rr-.5)*26*S;if(Math.abs(tx-cx)<hw+30)continue;mprop(g,rr>.86?'palm'+(k%2):rr>.66?'tree'+(Math.floor(rr*100)%4):rr>.58?'bush1':'bush0',px,pz+6*S,(rr>.86?.9:rr>.66?.8:1)*S)}
          [-1,1].forEach((sd,k)=>{const rr=hh(y*29+k*7);if(rr<.45)return;const tx=cx+sd*(hw+22+rr*42);if(tx<-24||tx>324)return;const px=tx*S,pz=py+(rr-.5)*16*S,big=rr>.8;
            if(mprop(g,rr>.7?(k?'palm1':'palm0'):rr>.62?'tree'+(Math.floor(rr*100)%4):rr>.55?'bush1':'bush0',px,pz+6*S,(rr>.7?.8:rr>.62?.72:1)*S))return;if(rr>.7){g.save();g.translate(px,pz);g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(3*S,4*S,15*S,10*S,0,0,7);g.fill();for(let f=0;f<8;f++){g.save();g.rotate(f*.785+rr*4+Math.sin(t*1.3+y+f)*.04);g.fillStyle=f%2?'#2f8a34':'#3fa23f';g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(7*S,-3*S,17*S,0);g.quadraticCurveTo(7*S,3*S,0,0);g.fill();g.restore()}g.fillStyle='#6b4423';g.beginPath();g.arc(0,0,3*S,0,7);g.fill();g.restore()}
            else{g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(px+3*S,pz+4*S,(big?17:12)*S,(big?12:9)*S,0,0,7);g.fill();g.fillStyle='#1f5a22';g.beginPath();g.arc(px,pz,(big?16:12)*S,0,7);g.fill();g.fillStyle='#2f8a34';g.beginPath();g.arc(px-1.5*S,pz-1.5*S,(big?13:9.5)*S,0,7);g.fill();g.fillStyle='#4fb04a';g.beginPath();g.arc(px-4*S,pz-4*S,(big?6:4.5)*S,0,7);g.fill();if(rr>.55&&rr<.62){g.fillStyle='#ff5b6b';[[3,2],[-4,3],[1,-5]].forEach(([a,b])=>{g.beginPath();g.arc(px+a*S,pz+b*S,1.6*S,0,7);g.fill()})}}})}
        /* the canoe, seen from above */
        const ang=Math.atan2(T.cx(st.d+6)-T.cx(Math.max(0,st.d-6)),12)+(st.cap?.9:0),Lc=R*3.5*S,Wd=R*1.25*S,px=st.x*S;
        if(!st.cap){g.save();g.translate(px,dotY);g.rotate(ang);
          g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2*S;[-1,1].forEach(sd=>{g.beginPath();g.moveTo(sd*Wd*.9,Lc*.7);g.quadraticCurveTo(sd*Wd*2.4,Lc*1.9,sd*Wd*4.2,Lc*3.4);g.stroke()});
          g.strokeStyle='rgba(255,255,255,.18)';for(let k=1;k<4;k++){g.beginPath();g.ellipse(0,Lc*(.9+k*.55),Wd*(1.2+k*.5),3*S,0,0,7);g.stroke()}g.restore()}
        g.save();g.translate(px,dotY);g.rotate(ang);if(st.grace>0&&Math.floor(t*10)%2)g.globalAlpha=.5;
        g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(2*S,3*S,Wd*1.5,Lc*1.05,0,0,7);g.fill();
        const hull=()=>{g.beginPath();g.moveTo(0,-Lc);g.quadraticCurveTo(Wd*1.7,-Lc*.25,Wd*1.35,Lc*.55);g.quadraticCurveTo(Wd*.9,Lc*.95,0,Lc);g.quadraticCurveTo(-Wd*.9,Lc*.95,-Wd*1.35,Lc*.55);g.quadraticCurveTo(-Wd*1.7,-Lc*.25,0,-Lc);g.closePath()};
        hull();g.fillStyle=lin(g,-Wd*1.7,0,Wd*1.7,0,st.cap?'#8a3a2a':'#d68a46',st.cap?'#6a2a1c':'#9a5a24');g.fill();g.strokeStyle='#5a3216';g.lineWidth=1.6*S;g.stroke();
        if(!st.cap){g.save();g.translate(0,0);g.scale(.74,.82);hull();g.fillStyle='#7a4620';g.fill();g.restore();
          g.strokeStyle='rgba(255,220,160,.35)';g.lineWidth=1.2*S;[-.55,-.1,.35,.75].forEach(f=>{g.beginPath();g.moveTo(-Wd*.95*Math.sqrt(Math.max(0,1-f*f*.6)),Lc*f);g.lineTo(Wd*.95*Math.sqrt(Math.max(0,1-f*f*.6)),Lc*f);g.stroke()});
          g.fillStyle='#e8b070';[-.4,.5].forEach(f=>{g.fillRect(-Wd*1.1,Lc*f-1.5*S,Wd*2.2,3*S)});
          /* paddler: shoulders, then the avatar's face looking ahead */
          const pa=Math.sin(t*5.5)*.5;g.save();g.rotate(0);
          g.fillStyle='#ff8a2a';g.beginPath();g.ellipse(0,Lc*.06,Wd*1.0,Wd*.62,0,0,7);g.fill();g.strokeStyle='rgba(60,30,5,.5)';g.lineWidth=1.2*S;g.stroke();
          g.strokeStyle='#3b2410';g.lineWidth=2.2*S;g.lineCap='round';g.beginPath();g.moveTo(-Wd*2.1*Math.cos(pa),Lc*.1-Wd*2.1*Math.sin(pa));g.lineTo(Wd*2.1*Math.cos(pa),Lc*.1+Wd*2.1*Math.sin(pa));g.stroke();
          g.fillStyle='#d6a15a';[-1,1].forEach(sd=>{g.save();g.translate(sd*Wd*2.1*Math.cos(pa),Lc*.1+sd*Wd*2.1*Math.sin(pa));g.rotate(pa);g.beginPath();g.ellipse(0,0,2.4*S,5.4*S,0,0,7);g.fill();g.strokeStyle='#7a4a1a';g.lineWidth=1;g.stroke();g.restore()});
          const hk=CUR.av&&CUR.av.k;g.rotate(-ang*.6);if(!hk||!drawFace(g,hk,'face_happy',0,-Wd*.05,Wd*2.3)){g.fillStyle='#e8b088';g.beginPath();g.arc(0,0,Wd*.62,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(0,-Wd*.1,Wd*.62,Math.PI,0);g.fill()}
          g.restore()}
        g.restore();g.globalAlpha=1;
        if(st.cap){const hk=CUR.av&&CUR.av.k;g.save();g.translate(px+14*S,dotY-3*S);g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2*S;for(let k=0;k<3;k++){g.beginPath();g.arc(0,0,(6+k*6+(t*14)%6)*S,0,7);g.stroke()}if(!hk||!drawFace(g,hk,'face_scared',0,-2*S,20*S)){g.fillStyle='#e8b088';g.beginPath();g.arc(0,0,7*S,0,7);g.fill()}g.restore()}
        hud(g,m()+' m',st.free?'1 bump forgiven':'');
        if(st.cap)banner(g,'CAPSIZED!\n'+m()+' m','#ff6b5b',240);
      }
    };
  }
};

const BEARS={
  id:'airport-bears',name:'Bear Alert',
  rules:'Welcome to an American airport. Bears are charging through the terminal, so shoot them! Tap a bear to fire (or press space for the closest one). Brown bears go down in 1 hit: 10 points. Polar bears take 3 hits but are worth 40. A bear that reaches you bites for -20. It gets busier as it goes. Most points when time runs out wins.',
  settings:[
    {id:'time',label:'Round length (seconds)',type:'number',def:60,min:20,max:300},
    {id:'rate',label:'How many bears',type:'select',def:'busy',opts:['calm','busy','swarm']},
    {id:'polar',label:'Polar bears',type:'select',def:'some',opts:['none','some','lots']},
    {id:'adv',label:'Advantage: bears walk slower',type:'check',def:false}],
  noTime:true,
  score:s=>s.pts||0,
  label:(p,s)=>(s.pts||0)+' pts',
  makeBot:(n,r)=>({n,rate:.42+r()*.6,bite:.04+r()*.12}),
  bot:(b,t)=>{const k=Math.floor(t*b.rate),bi=Math.floor(t*b.bite),po=Math.floor(k/6);return{pts:Math.max(0,k*10+po*30-bi*20),k,p:Math.min(.99,k/75)}},
  mount(api){
    const o=api.opts,r=mkRng(api.seed),LIM=api.limit||60;
    /* calm is the old busy, busy is the old swarm, and swarm now comes faster, in packs */
    const wild=o.rate==='swarm',base=({calm:1.0,busy:.68,swarm:.52})[o.rate]??.68,pPol=(({none:0,some:.2,lots:.4})[o.polar]??.2)*(wild?1.25:1),slow=(o.adv?1.3:1)*(wild?.88:1);
    const plan=[];{let tt=1.2;while(tt<LIM){const polar=r()<pPol,k=Math.min(1,tt/LIM);plan.push({at:tt,lane:30+r()*300,polar,dur:(polar?5.2:3.6-1.3*k)*slow,hp:polar?3:1,ph:r()*6});
      if(wild&&tt>7&&r()<.13){/* a pack charges side by side */const L0=40+r()*90;for(let q=0;q<2+(k>.5);q++)plan.push({at:tt+.12+q*.1,lane:L0+q*85,polar:false,dur:(3.3-1.2*k)*slow,hp:1,ph:r()*6});tt+=.5}
      tt+=base*(1-.45*k)*(.7+r()*.6)}}
    const dead=new Array(plan.length).fill(false),flash=new Array(plan.length).fill(0),hpL=plan.map(b=>b.hp);
    const st={pts:0,k:0,bites:0,shake:0,red:0,aim:-1.2,tags:[],fx:[],shots:[]};
    const report=()=>api.report({pts:st.pts,k:st.k,p:Math.min(.99,st.k/75)});report();
    const CX=W/2,PY=H-14;
    const posOf=(b,t)=>{const p=(t-b.at)/b.dur,q=Math.max(0,p),s=(b.polar?1.2:1)*(.3+.95*q),y=150+380*Math.pow(q,1.3),x=CX+(b.lane-CX)*(.4+.6*q);return{p,s,x,y,h:(b.polar?118:100)*(.3+.95*q)*(b.polar?1.2:1)/1.0}};
    const alive=t=>{const a=[];for(let i=0;i<plan.length;i++){const b=plan[i];if(b.at>t)break;if(dead[i])continue;const q=posOf(b,t);if(q.p>=0&&q.p<1)a.push({i,q})}return a};
    const damage=(i,x,y)=>{hpL[i]--;flash[i]=.12;if(hpL[i]<=0){dead[i]=true;const b=plan[i],v=b.polar?40:10;st.pts+=v;st.k++;st.fx.push({x,y,s:posOf(b,api.t()).s,polar:b.polar,l:.5});st.tags.push({x,y:y-70,txt:'+'+v,c:b.polar?'#9ad8ff':'#ffd34a',l:.7});SFX.good()}else SFX.tap();report()};
    const shoot=(x,y)=>{if(!api.live())return;const t=api.t();let best=null,bd=1e9;
      for(const a of alive(t)){const q=a.q,d=Math.hypot(q.x-x,(q.y-q.h*.5)-y),R=Math.max(34,q.h*.5);if(d<R&&(best==null||q.y>best.q.y))best=a}
      st.aim=Math.atan2(y-(PY-60),x-(CX+14));const gx=poseSet()?CX+(x<CX?-46:46):CX+14,gy=poseSet()?PY-57:PY-62;st.shots.push({x1:gx,y1:gy,x2:x,y2:y,l:.09});
      if(best){damage(best.i,best.q.x,best.q.y)}else tone(300,.04,'square',.03)};
    const front=()=>{const a=alive(api.t());if(!a.length)return null;a.sort((u,v)=>v.q.y-u.q.y);return a[0]};
    api.on('pointerdown',e=>{const [x,y]=local(e);shoot(x,y)});
    let kT=0;/* space picks the closest bear by itself, so it reloads for a moment */api.key(k=>{if((k===' '||k==='Enter')&&pnow()-kT>260){kT=pnow();const f=front();if(f)shoot(f.q.x,f.q.y-f.q.h*.5);else shoot(CX,H*.5)}});
    // airport backdrop, painted once
    const XW=FS?440:0,XN=FS?4:0;const bg=document.createElement('canvas');bg.width=(W+XW*2)*2;bg.height=H*2;{const c=bg.getContext('2d');c.scale(2,2);c.translate(XW,0);
      const wl=c.createLinearGradient(0,0,0,150);wl.addColorStop(0,'#dfe6ee');wl.addColorStop(1,'#b3bfcc');c.fillStyle=wl;c.fillRect(-XW,0,W+XW*2,150);
      for(let i=-XN;i<3+XN;i++){const x=14+i*115,w=104;c.clearRect(x,40,w,92);
        c.fillStyle='#8c949c';c.fillRect(x,112,w,20);c.fillStyle='#fff';c.fillRect(x,121,w,2);
        c.fillStyle='#6d7783';c.fillRect(x-3,38,w+6,4);c.fillRect(x-3,130,w+6,4);c.fillRect(x+w/2-1.5,40,3,92)}
      c.fillStyle='#1b3f78';rrect(c,10-XW,135,W-20+XW*2,17,5);c.fill();c.fillStyle='#fff';c.font='400 13px "Lilita One",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('ARRIVALS  \u25B8   WELCOME TO AMERICA',W/2,144);if(XW){c.fillText('\u25C2  BAGGAGE CLAIM  1 to 6',-90,144);c.fillText('FOOD COURT   RESTROOMS  \u25B8',W+92,144);c.fillText('GATES A',-300,144);c.fillText('GATES B',W+300,144)}
      for(let i=-XN*5;i<14+XN*5;i++){c.fillStyle=i%2?'#c2272d':'#fff';c.fillRect(10+i*(W-20)/14,152,(W-20)/14,3)}
      const fl=c.createLinearGradient(0,150,0,H);fl.addColorStop(0,'#e4ded0');fl.addColorStop(.5,'#c4bba8');fl.addColorStop(1,'#a0957f');c.fillStyle=fl;c.fillRect(-XW,150,W+XW*2,H-150);
      /* polished tiles in perspective */const FY=k=>150+Math.pow(k/11,1.7)*(H-150),FX=(k,y)=>CX+k*(14+(y-150)/(H-150)*81),fr=mkRng(77);
      for(let k=0;k<11;k++)for(let q=-(XW?46:9);q<(XW?46:9);q++){const a=FY(k),b=FY(k+1),v=fr();c.beginPath();c.moveTo(FX(q,a),a);c.lineTo(FX(q+1,a),a);c.lineTo(FX(q+1,b),b);c.lineTo(FX(q,b),b);c.closePath();c.fillStyle=(k+q)&1?`rgba(120,98,66,${.1+v*.1})`:`rgba(255,250,236,${.06+v*.16})`;c.fill();c.strokeStyle='rgba(84,68,44,.32)';c.lineWidth=.5+k*.1;c.stroke()}
      /* window light falling across the floor */c.save();c.globalCompositeOperation='screen';for(let i=-XN;i<3+XN;i++){const x=14+i*115;c.beginPath();c.moveTo(x,152);c.lineTo(x+104,152);c.lineTo(CX+(x+104-CX)*2.3,420);c.lineTo(CX+(x-CX)*2.3,420);c.closePath();const q=c.createLinearGradient(0,150,0,420);q.addColorStop(0,'rgba(190,226,255,.5)');q.addColorStop(1,'rgba(190,226,255,0)');c.fillStyle=q;c.fill()}c.restore();
      const vg=c.createRadialGradient(CX,330,XW?420:150,CX,330,XW?760:400);vg.addColorStop(0,'rgba(30,18,6,0)');vg.addColorStop(1,'rgba(30,18,6,.5)');c.fillStyle=vg;c.fillRect(-XW,150,W+XW*2,H-150);
      /* rope barriers */for(const sd of[-1,1])for(let i=0;i<3;i++){const y=[214,300,430][i],x=CX+sd*[138,158,172][i],z=[.6,.9,1.4][i];c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x+3,y,10*z,3*z,0,0,7);c.fill();c.fillStyle=lin(c,x-3*z,0,x+3*z,0,'#fff0b0','#8a6414');c.strokeStyle='#22180f';c.lineWidth=1.2;rrect(c,x-2.4*z,y-40*z,4.8*z,40*z,2);c.fill();c.stroke();c.beginPath();c.ellipse(x,y-1,8*z,2.8*z,0,0,7);c.fill();c.stroke();c.beginPath();c.arc(x,y-41*z,4*z,0,7);c.fill();c.stroke();if(i<2){const Y=[214,300,430][i+1],X=CX+sd*[138,158,172][i+1],Z=[.6,.9,1.4][i+1];for(const[k,w]of[['#22180f',5.4*z],['#b3202c',3.6*z]]){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y-36*z);c.quadraticCurveTo((x+X)/2,(y+Y)/2-14*Z,X,Y-36*Z);c.stroke()}}}
      const suit=(x,y,w,h,col)=>{c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.ellipse(x+w/2,y+h,w*.6,3,0,0,7);c.fill();c.fillStyle=lin(c,x,0,x+w,0,'#ffffff55','#00000044');const cc=c.fillStyle;c.fillStyle=col;rrect(c,x,y,w,h,3);c.fill();c.fillStyle=cc;c.fill();c.strokeStyle='#22180f';c.lineWidth=1.4;c.stroke();c.fillStyle='rgba(0,0,0,.3)';c.fillRect(x+w*.3,y-3,w*.4,3);c.fillRect(x+3,y+h*.5,w-6,2)};
      suit(10,160,22,26,'#2d6a9f');suit(34,166,16,20,'#b4452e');suit(310,158,24,28,'#3a8a4a');suit(290,168,16,18,'#c9a23a');if(XW){/* rows of seats, plants and forgotten bags */for(const s of[-1,1])for(let r=0;r<2;r++){const z=1+r*.75,y=[236,372][r];for(let k=0;k<4;k++){const x=CX+s*([250,330][r]+k*34*z)-14*z;c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.ellipse(x+14*z,y+34*z,18*z,4*z,0,0,7);c.fill();c.fillStyle=k%2?'#2f6fb0':'#3b82c8';c.strokeStyle='#22180f';c.lineWidth=1.6;rrect(c,x,y-24*z,28*z,30*z,5*z);c.fill();c.stroke();c.fillStyle='#245a92';rrect(c,x-1*z,y+4*z,30*z,12*z,4*z);c.fill();c.stroke();c.fillStyle='#8a949e';c.fillRect(x+4*z,y+16*z,3*z,17*z);c.fillRect(x+21*z,y+16*z,3*z,17*z)}}suit(-120,300,34,42,'#b4452e');suit(-78,312,26,30,'#c9a23a');suit(W+90,300,34,44,'#7a4fb0');suit(-210,470,54,60,'#3a8a4a');suit(W+170,476,56,62,'#2d6a9f')}
      c.fillStyle='#e8c33a';c.beginPath();c.moveTo(330,200);c.lineTo(345,200);c.lineTo(337.5,186);c.closePath();c.fill();c.fillStyle='#222';c.font='700 6px sans-serif';c.fillText('BEARS',337.5,197)}
    /* what you see through the terminal windows: a busy airfield with planes taking off and landing */
    const sc=document.createElement('canvas');sc.width=(W+XW*2)*2;sc.height=300;{const c=sc.getContext('2d');c.scale(2,2);c.translate(XW,0);
      const sk=c.createLinearGradient(0,40,0,100);sk.addColorStop(0,'#5fb2e6');sk.addColorStop(1,'#d9f1fa');c.fillStyle=sk;c.fillRect(-XW,0,W+XW*2,100);
      for(let o=-(XW?2:0);o<=(XW?2:0);o++){c.save();c.translate(o*360,0);c.fillStyle='#9fc2cf';c.beginPath();c.moveTo(0,92);c.quadraticCurveTo(50,70,110,90);c.quadraticCurveTo(170,74,230,92);c.quadraticCurveTo(290,72,360,90);c.lineTo(360,100);c.lineTo(0,100);c.fill();
      c.fillStyle='#7faa8a';c.beginPath();c.moveTo(0,96);c.quadraticCurveTo(80,86,160,96);c.quadraticCurveTo(250,88,360,96);c.lineTo(360,104);c.lineTo(0,104);c.fill();c.restore()}
      /* control tower and hangar far off */
      c.fillStyle='#c9d1d8';c.fillRect(294,70,6,30);c.fillStyle='#8fb7d0';c.fillRect(288,62,18,9);c.fillStyle='#4a5a68';c.fillRect(286,60,22,3);c.fillStyle='#eaeff3';c.fillRect(296,54,2,7);
      c.fillStyle='#aeb7c0';c.fillRect(18,86,54,14);c.fillStyle='#8d97a1';c.beginPath();c.moveTo(18,86);c.quadraticCurveTo(45,72,72,86);c.fill();
      c.fillStyle='#6b7480';c.fillRect(34,92,22,8);
      const gr=c.createLinearGradient(0,98,0,130);gr.addColorStop(0,'#6a727a');gr.addColorStop(1,'#4a5057');c.fillStyle=gr;c.fillRect(-XW,98,W+XW*2,40);
      c.fillStyle='#f1c40f';c.fillRect(-XW,98,W+XW*2,1.5);c.fillStyle='rgba(255,255,255,.85)';for(let x=-10-34*(XW?13:0);x<W+XW;x+=34)c.fillRect(x,106,18,2.2);
      c.fillStyle='rgba(255,255,255,.25)';for(let x=6;x<W;x+=22)c.fillRect(x,100,8,1);
      c.fillStyle='#f3c431';for(let x=XW?-456:0;x<W+XW;x+=24){c.fillRect(x,112,12,1.6)}}
    const jet=(g,x,y,dir,pitch,tail,t,gear)=>{g.save();g.translate(x,y);g.scale(dir,1);g.rotate(pitch);
      g.fillStyle='rgba(0,0,0,.2)';if(gear>.5){g.beginPath();g.ellipse(2,12-gear*0,26,2.4,0,0,7);g.fill()}
      /* far wing, tail plane, fin */
      g.fillStyle='#aeb8c2';g.beginPath();g.moveTo(-4,-1);g.lineTo(-16,-8);g.lineTo(-10,-8);g.lineTo(6,-2);g.fill();
      g.fillStyle='#cfd7de';g.beginPath();g.moveTo(-26,-2);g.lineTo(-34,-6);g.lineTo(-30,-6);g.lineTo(-20,-1);g.fill();
      g.fillStyle=tail;g.beginPath();g.moveTo(-23,-3);g.lineTo(-33,-17);g.lineTo(-27,-17);g.lineTo(-14,-3);g.closePath();g.fill();
      /* fuselage */
      g.fillStyle=lin(g,0,-6,0,6,'#ffffff','#c9d3dc');g.beginPath();g.moveTo(-32,-1);g.quadraticCurveTo(-24,-6,-10,-6.5);g.lineTo(18,-6);g.quadraticCurveTo(32,-5,34,0);g.quadraticCurveTo(30,5.5,16,6);g.lineTo(-14,5.5);g.quadraticCurveTo(-26,4,-32,-1);g.fill();
      g.strokeStyle='rgba(60,70,85,.55)';g.lineWidth=.8;g.stroke();
      g.fillStyle=tail;g.fillRect(-10,1.5,36,1.6);
      g.fillStyle='#35546e';g.beginPath();g.moveTo(24,-4.5);g.quadraticCurveTo(30,-4.2,32,-1.5);g.lineTo(24,-1.5);g.fill();
      g.fillStyle='#4a6a86';for(let k=0;k<9;k++)g.fillRect(-14+k*4,-3.2,2,2);
      /* near wing and engine */
      g.fillStyle='#d6dde4';g.beginPath();g.moveTo(4,1);g.lineTo(-14,10);g.lineTo(-7,10);g.lineTo(14,2);g.fill();g.strokeStyle='rgba(60,70,85,.5)';g.lineWidth=.7;g.stroke();
      g.fillStyle='#8f9aa6';g.beginPath();g.ellipse(4,7.5,5.5,2.6,0,0,7);g.fill();g.fillStyle='#4a5560';g.beginPath();g.ellipse(9,7.5,1.3,2.2,0,0,7);g.fill();
      if(gear>.5){g.strokeStyle='#3a4048';g.lineWidth=1.4;g.beginPath();g.moveTo(14,5);g.lineTo(14,11);g.moveTo(-6,5);g.lineTo(-6,11);g.stroke();g.fillStyle='#202428';g.beginPath();g.arc(14,12,2.2,0,7);g.arc(-6,12,2.6,0,7);g.fill()}
      g.restore()};
    const lerp=(a,b,u)=>a+(b-a)*u,ease=u=>u*u*(3-2*u);
    const airfield=(g,t)=>{g.drawImage(sc,-XW,0,W+XW*2,150);
      [[20,52,1.0,7],[150,64,.7,5],[250,46,.9,9],[330,70,.6,6]].forEach(([x,y,s,sp])=>{const xx=((x*(XW?3:1)+t*sp)%(W+120+XW*2))-60-XW;g.fillStyle='rgba(255,255,255,.85)';[[0,0,9],[10,-3,11],[22,0,9],[11,3,10]].forEach(([dx,dy,r])=>{g.beginPath();g.arc(xx+dx*s,y+dy*s,r*s,0,7);g.fill()})});
      /* a far plane crossing high up with a contrail */
      {const u=(t/26)%1,fx=-30-XW+u*(W+60+XW*2),fy=52-u*6;g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1.8;g.beginPath();g.moveTo(fx-70,fy+1);g.lineTo(fx-9,fy);g.stroke();g.save();g.translate(fx,fy);g.scale(.32,.32);jet(g,0,0,1,-.04,'#2a6ab8',t,0);g.restore()}
      /* departing: roll, lift off, climb away */
      {const P=15,u=(t%P)/P,rollEnd=.34,rx=-40-XW+Math.min(1,u/rollEnd)**1.8*(210+XW);let x,y,pitch=0,gear=1;
        if(u<rollEnd){x=rx;y=103}else{const k=(u-rollEnd)/(1-rollEnd);x=170+k*(260+XW);y=103-ease(Math.min(1,k*1.6))*70-k*k*20;pitch=-.1-Math.min(1,k*2)*.2;gear=k<.18?1:0}
        if(x<W+50+XW)jet(g,x,y,1,pitch,'#d7263d',t,gear)}
      /* arriving: glide in from the far right, flare, touch down and brake */
      {const P=19,u=((t+8)%P)/P;let x,y,pitch=0,gear=1;
        if(u<.32){const k=u/.32;x=lerp(420+XW,250,k);y=lerp(40,100,k*k*.6+k*.4);pitch=.12*(1-k*.4)}
        else if(u<.82){const k=(u-.32)/.5;x=250-(1-(1-k)*(1-k))*(300+XW);y=103;pitch=k<.1?.05*(1-k*10):0}
        else{x=-900;y=103}
        if(x>-50-XW)jet(g,x,y,-1,pitch,'#1f7a3a',t,gear)}
      /* a baggage tractor trundles along */
      {const bx=((t*12)%(W+80+XW*2))-40-XW,by=118;g.fillStyle='#f2b01e';g.fillRect(bx,by-6,12,6);g.fillStyle='#2b6cb0';g.fillRect(bx-20,by-5,18,5);g.fillRect(bx-40,by-5,18,5);g.fillStyle='#222';[bx+2,bx+9,bx-17,bx-6,bx-36,bx-25].forEach(wx=>{g.beginPath();g.arc(wx,by,1.6,0,7);g.fill()})}
    };
    const bear=(g,x,y,s,polar,tt,ph,fl,rot)=>{const q=tt*11+ph,f=Math.sin(q)>0?1:0;g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.ellipse(x,y,36*s,8*s,0,0,7);g.fill();spr(g,(polar?'polar':'brown')+f,x,y+2*s-Math.abs(Math.sin(q))*4*s,s*1.02,{rot:(rot||0)+Math.sin(q)*.05})};
    const me=(g,t)=>{const sh=st.shake>0?Math.sin(t*90)*3:0;g.save();g.translate(sh,0);
      const bp=drawAv(g,CX,PY,100,{shadow:true,pf:st.aim<-Math.PI/2,pose:st.red>0?'stunned':st.shots.some(s=>s.l>0)?'recoil':'blaster'});
      if(!bp){g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(CX,PY,22,6,0,0,7);g.fill();g.fillStyle='#2f6ea8';g.fillRect(CX-12,PY-34,24,34);g.fillStyle='#ff8a2a';rrect(g,CX-15,PY-66,30,34,8);g.fill();g.fillStyle='#e8b088';g.beginPath();g.arc(CX,PY-78,14,0,7);g.fill();g.fillStyle='#ff6b5b';g.fillRect(CX-16,PY-88,32,6)}
      if(bp!=='pose'){g.translate(CX+14,PY-60);g.rotate(Math.max(-2.6,Math.min(-.3,st.aim)));g.fillStyle='#2b2b30';g.fillRect(0,-4,30,8);g.fillStyle='#55555c';g.fillRect(22,-6,10,4)}g.restore()};
    api.play=(t,dt,z)=>{z.w=(z.w||0)-dt;if(z.w>0)return;const f=front();if(!f||f.q.p<.22)return;const e=(1.2-z.q)*f.q.h*.95+4;z.tap(f.q.x+(z.r()-.5)*e,f.q.y-f.q.h*.5+(z.r()-.5)*e);z.w=.26+z.r()*.25+(1-z.q)*.34};
    return{
      frame(t,dt){const g=api.g;airfield(g,Math.max(0,t)+3);g.drawImage(bg,-XW,0,W+XW*2,H);
        if(st.shake>0)st.shake-=dt;if(st.red>0)st.red-=dt;
        const now=Math.max(0,t),vis=[];
        if(api.live()||t>0){for(let i=0;i<plan.length;i++){const b=plan[i];if(b.at>now)break;if(dead[i])continue;const q=posOf(b,now);
            if(q.p>=1){dead[i]=true;st.bites++;st.pts=Math.max(0,st.pts-20);st.shake=.35;st.red=.35;st.tags.push({x:CX,y:PY-120,txt:'-20 Bitten!',c:'#ff6b5b',l:.9});SFX.bad();report();continue}
            if(flash[i]>0)flash[i]-=dt;vis.push({i,b,q})}}
        vis.sort((u,v)=>u.q.y-v.q.y);
        for(const v of vis){const{b,q}=v;bear(g,q.x,q.y,q.s,b.polar,now,b.ph,flash[v.i],0);
          if(flash[v.i]>0){g.save();g.globalAlpha=.55;g.fillStyle='#fff';g.beginPath();g.ellipse(q.x,q.y-q.h*.5,q.s*30,q.s*40,0,0,7);g.fill();g.restore()}
          if(b.polar){for(let k=0;k<3;k++){g.fillStyle=k<hpL[v.i]?'#ff6b5b':'rgba(0,0,0,.4)';g.fillRect(q.x-q.s*22+k*q.s*15,q.y-q.h-q.s*18,q.s*13,q.s*6)}}}
        for(const f of st.fx){f.l-=dt;const k=1-f.l/.5;g.save();g.globalAlpha=Math.max(0,f.l*2);bear(g,f.x,f.y+k*10,f.s,f.polar,0,0,0,k*1.5);g.restore();
          g.fillStyle='rgba(235,235,235,'+Math.max(0,f.l)+')';for(let d=0;d<5;d++){g.beginPath();g.arc(f.x+Math.cos(d*1.3)*k*30*f.s,f.y-20*f.s-k*20,6+k*10,0,7);g.fill()}}
        st.fx=st.fx.filter(f=>f.l>0);
        for(const s of st.shots){s.l-=dt;g.strokeStyle='rgba(255,230,120,'+Math.max(0,s.l*10)+')';g.lineWidth=3;g.beginPath();g.moveTo(s.x1,s.y1);g.lineTo(s.x2,s.y2);g.stroke();g.fillStyle='rgba(255,240,160,'+Math.max(0,s.l*10)+')';g.beginPath();g.arc(s.x2,s.y2,8,0,7);g.fill()}
        st.shots=st.shots.filter(s=>s.l>0);
        me(g,t);
        if(st.red>0){g.fillStyle='rgba(200,20,20,'+st.red*.9+')';g.fillRect(-EX,0,W+2*EX,H)}
        st.tags.forEach(p=>{p.l-=dt;p.y-=50*dt;g.globalAlpha=Math.max(0,Math.min(1,p.l*1.7));g.fillStyle=p.c;g.font='26px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='rgba(0,0,0,.6)';g.strokeText(p.txt,p.x,p.y);g.fillText(p.txt,p.x,p.y)});st.tags=st.tags.filter(p=>p.l>0);g.globalAlpha=1;
        hud(g,st.pts+' pts','bears '+st.k+(st.bites?' · bites '+st.bites:''));
      }
    };
  }
};


/* ---- shared-board games added later (their boards live in sv-shared2.js) ---- */
const sharedMeta=(id,name,rules,settings,limitFor)=>({id,name,rules,settings,noTime:true,limitFor,score:s=>s.sc||0,label:(p,s)=>s.lab||(s.pts||0)+' pts',endText:y=>y.lab||'Done',makeBot:n=>({n}),bot:botLive,mount(){return{frame(){}}}});
const QDRAW=sharedMeta('quick-draw','Quick Draw','A knockout tournament of one-on-one duels. The bracket shows who you face. A signal comes after a random wait: tap the moment it says FIRE, and the faster tap wins the duel and moves on. Tap too early and you lose the duel. One loss and you are out. The semifinals and the final are played one duel at a time, and the last player left wins. If the numbers are uneven, a few players get a free pass in the first round.',[],()=>170);
const DBLINK=sharedMeta('dont-blink','Don\u2019t Blink','The screen starts red. Wait for it to turn green, then tap as fast as you can. Yellow and blue flashes are fakes: tapping on those counts as jumping the gun. First tap wins 3 points, second 2, third 1. Jump the gun and you lose a point. Most points after all the rounds wins.',[{id:'n',label:'Number of rounds',type:'number',def:8,min:3,max:20}],o=>(clamp(Number(o.n)||8,3,20))*15+20);
const ISLANDP=sharedMeta('island-push','Get Off My Island','Everyone starts on the same small island, and it keeps shrinking. Drag to move and press Push to shove whoever is closest in front of you. Get between them and the middle, then send them into the water. Fall in and you are out. The last player standing wins. If time runs out, whoever pushed the most people in is on top.',[{id:'time',label:'Time limit (seconds)',type:'number',def:80,min:30,max:240}]);
const BOMBS=sharedMeta('bombs-away','Bombs Away','Everyone is in the same arena of crates and pillars. Drop a bomb (one at a time): after two seconds it blasts two squares in each direction and blows up crates and chains into other bombs. Stand in a blast and you are out. When only a few are left, or at half time, stone walls drop in from the edges and close the arena. Get squashed and you are out. From then on you can have two bombs out and they blast farther. Last player standing wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:120,min:40,max:300}]);
const FISHY=sharedMeta('fishy-business','Fishy Business','Everyone fishes the same pond. Tap a fish to hook it, then keep tapping to reel it in before it gets away. Minnows are 1 point, perch 2, bass 4 and the golden fish 10, but the bigger ones take more taps. Reel in a boot and you lose 3. Once you hook a fish nobody else can take it. Most points wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:75,min:30,max:240}]);
const SNAKEG=sharedMeta('snake-grass','Carrot Patch Showdown','Everyone is a carrot growing in the same garden bed. Swipe or use the arrows to steer. Eat baby carrots to grow longer, and golden carrots grow you even more. Hit a wall, any other carrot, or yourself and you are out, and your body turns into baby carrots for everyone else. Last carrot standing wins. If time runs out, the longest carrot wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:100,min:30,max:300},{id:'walls',label:'Walls',type:'select',def:'deadly',opts:['deadly','wrap']}]);
const CONVC=sharedMeta('conveyor-chaos','Conveyor Chaos','You are running on a conveyor belt that keeps changing direction. Use the arrows to run (it carries you along, so run against it). JUMP over the crates and hold DUCK to get under the drones. Grab coins for 1 point and golden coins for 3. Hitting a crate or a drone costs you 2. Fall off either end and you lose 3 and respawn. Most points when time runs out wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:75,min:30,max:240}]);
const TOWERT=sharedMeta('tower-trouble','Tower of Trouble','Stack a pile of odd things as high as you can: baby carrots, unicorn horns, microphones, bongs, anvils and all kinds of strange shapes. Slide each one into place, TURN it until it looks right, then LOWER it. It comes down slowly on a rope and lets go when it touches, so nothing bounces off. They really balance, roll and fall, and anything that falls off the stand is gone. The tallest tower standing when time runs out wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:90,min:30,max:240}]);
const JUNKD=sharedMeta('defend-junk','Defend Your Junk','Pick the junk you want to guard: 5 ounces, baby carrots, Sparkles\u2019 horn, Ferb\u2019s Corolla Cross and more. Between waves you have a few seconds to build around it. Tap a square to put up a wall, and tap the same wall again to stack it higher (1 scrap each time). Taller walls take longer to chew through, and a wall 3 high or more blocks the birds too. Spike boards hurt whatever walks over them. Then rats, raccoons and birds attack: tap them to bonk them, and every one you stop earns scrap. The last wave ends with the Trash Goblin. The waves keep getting bigger, and your hammer can only swing so fast, so you will need walls and spikes too. Most junk left wins, and if yours is gone, whoever held out longer places higher.',[{id:'waves',label:'Number of waves',type:'number',def:4,min:2,max:8}],o=>(clamp(Number(o.waves)||4,2,8))*25+8+14);
const ESCAPE=sharedMeta('great-escape','Great Escape','Race through a jungle obstacle course. Everyone runs it at the same time, and it is a new course every game. Hold the arrows to run and tap JUMP, holding it longer to jump higher. Ride the moving logs, bounce on the mushrooms and dodge spikes, swinging logs, rolling barrels and fire. Fall in the water and you go back to the last flag. First to the finish wins.',[{id:'diff',label:'Difficulty (hard is made for controllers)',type:'select',def:'medium',opts:['easy','medium','hard']},{id:'len',label:'Course length (number of sections)',type:'number',def:10,min:4,max:30},{id:'after',label:'Seconds left once the first player finishes',type:'number',def:45,min:5,max:300},{id:'time',label:'Time limit (seconds)',type:'number',def:180,min:60,max:600}]);
const JUMPC=sharedMeta('jump-conclusions','Jumping to Conclusions','Jump across the platforms to the other side of the lava. Some platforms move, some crumble, some blink in and out, and some are traps that drop the moment you land on them. Traps give themselves away with a little shiver and some falling dust, so look before you leap. Fall and you go back to the last flag. Fastest to the end wins.',[{id:'diff',label:'Difficulty (hard is made for controllers)',type:'select',def:'medium',opts:['easy','medium','hard']},{id:'len',label:'Course length (number of sections)',type:'number',def:9,min:4,max:30},{id:'after',label:'Seconds left once the first player finishes',type:'number',def:45,min:5,max:300},{id:'time',label:'Time limit (seconds)',type:'number',def:180,min:60,max:600}]);
const FALLA=sharedMeta('falling-apart','Falling Apart','The floor is collapsing under everyone. Move with the thumb stick (or the arrow keys) and tap JUMP to clear the gaps. Every tile can only take so many footsteps. Each time somebody walks on one it cracks a little more, and when it has had enough it turns red, shakes and drops. The floor gets weaker as time goes on, near the end the most walked-on tiles start to go by themselves, and if you stand still for too long the tile under you goes too. Fall through and you are out. The last player standing wins.',[{id:'time',label:'How long the floor lasts (seconds)',type:'number',def:75,min:40,max:240}]);
const CLAIMF=sharedMeta('claim-fame','Claim to Fame','Run across the floor to claim squares in your color. Cross someone else\u2019s squares and they become yours. Grab the roller to paint wider, the boots to run faster, and the bomb to claim everything around it. Whoever owns the most squares when time runs out wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:75,min:30,max:300}]);
const SPEEDW=sharedMeta('screwball-speedway','Screwball Speedway','Everyone races karts on the same track, and it is a new track every game. Your kart drives itself: you steer with the arrows. Hold DRIFT while turning to slide around sharp corners, then let go for a boost. Hit the blue pads to go faster, steer around oil slicks and cones, and stay on the road because the dirt slows you down. First across the finish line after the last lap wins.',[{id:'laps',label:'Laps',type:'number',def:4,min:1,max:10},{id:'after',label:'Seconds left once the first player finishes',type:'number',def:30,min:5,max:300},{id:'time',label:'Time limit (seconds)',type:'number',def:180,min:60,max:600}]);
const PUSHIT=sharedMeta('push-it','Push It Real Good','A crate puzzle. Push every crate onto a red target to clear the room, then move on to the next one. You can push one crate at a time and you can never pull, so do not get one stuck in a corner. If you do, use Undo or start the room over. Everyone gets the same rooms. First to clear them all wins, and if time runs out, whoever got the furthest wins.',[{id:'rooms',label:'Number of rooms',type:'number',def:3,min:1,max:8},{id:'after',label:'Seconds left once the first player finishes',type:'number',def:60,min:5,max:600},{id:'time',label:'Time limit (seconds)',type:'number',def:240,min:60,max:900}]);
const DERBY=sharedMeta('home-run-derby','Home Run Derby','Peff is pitching and everyone gets the same pitches. Tap right on the ball just as it reaches the plate. The closer your timing and your aim, the farther it flies. Swing early and it pulls left, late and it goes right, and too far off is a foul. Clear the wall for a home run. Most home runs wins, and the longest one breaks a tie.',[{id:'pitches',label:'Number of pitches',type:'number',def:12,min:3,max:30}],o=>clamp(Math.round(Number(o.pitches))||12,3,30)*6.6+15);
const HOOPS=sharedMeta('free-throws','Free Throw Frenzy','Make as many shots as you can before time runs out. Hold SHOOT to fill the meter and let go inside the green. Every shot is from a new spot: close shots are worth 1, middle shots 2 and long shots 3, and the green gets smaller the farther out you are. Make three in a row and you are on fire: every shot counts double until you miss. In the last 15 seconds the hoop starts moving. Most points wins.',[{id:'time',label:'Time limit (seconds)',type:'number',def:60,min:20,max:240}]);
const FGOAL=sharedMeta('field-goal','Field Goal Frenzy','Everyone gets the same kicks, and each one is farther out than the last. Read the wind, then tap to stop the arrow and set your aim, and tap again to stop the power bar. A kick inside 40 yards is worth 3 points, 40 to 49 is worth 4, and 50 or more is worth 5. Most points wins, and the longest kick breaks a tie.',[{id:'kicks',label:'Number of kicks',type:'number',def:8,min:3,max:12}],o=>clamp(Math.round(Number(o.kicks))||8,3,12)*9.5+15);
const TRACKM=sharedMeta('track-meet','Track Meet','Three events, everyone side by side. In the 100 meter dash, tap LEFT and RIGHT back and forth as fast as you can (the same foot twice slows you down). Watch out for Sparkles the unicorn: she wanders onto the track, so tap JUMP to clear her. The hurdles are the same, but tap JUMP to clear each one. In the long jump, build up speed, then hold JUMP at the white board and let go at a good angle. You get two jumps and the best one counts. The top finishers in each event score the most points, and the most points overall wins.',[],()=>104);
const LANDS=42;
const HOOPJ=sharedMeta('jump-hoops','Jumping Through Hoops','Everyone is on the same circus map, and it keeps rolling along with all of you. You run by yourself, and there are three floors. Tap JUMP to hop through a hoop, hold it to go up a floor, and press DOWN to drop to the one below. Only the first player through a hoop gets the points: bronze is 1, silver is 2 and gold is 3. Trampolines throw you up high, bears on balls knock you back, and the bottom floor has holes with a ball pit under them. The last 15 seconds are a gold rush. Most points wins.',[{id:'time',label:'How long it lasts (seconds)',type:'number',def:75,min:30,max:240}]);
const RPSG=sharedMeta('rps-tourney','Rock Paper Scissors','A knockout tournament. Everybody gets matched up and all the matches in a round happen at the same time. Pick rock, paper or scissors on your phone before the time runs out. Rock breaks scissors, scissors cut paper and paper covers rock. Win your match and you advance to the next round. Lose and you are out. The last one left is the champion.',[{id:'best',label:'To win a match',type:'select',def:'first to 2',opts:['one throw','first to 2','first to 3']}],()=>1500);RPSG.noClock=1;RPSG.max=32;
const STREETS=sharedMeta('busy-streets','Busy Streets','You are balancing on a ball, and there are five busy streets between you and the finish. Everyone is on the same map. Steer with the stick. The ball takes a moment to speed up and to stop, so wait for a gap and go for it. If a car hits you, you and your ball get knocked back. Bumping into other people is allowed. First one across the last street wins.',[{id:'lvl',label:'Traffic',type:'select',def:'normal',opts:['easy','normal','hard']},{id:'after',label:'Seconds left once the first player finishes',type:'number',def:40,min:5,max:200},{id:'time',label:'Time limit (seconds)',type:'number',def:150,min:40,max:400}]);STREETS.noSide=1;
const SIDES=sharedMeta('pick-side','Pick a Side','There are two floors over a pit of Dookie. Every round you have a few seconds to pick a side, and you can run back and forth right up until the alarm. Then a wall comes up, nobody can move, and one of the two floors drops out. Everyone on it is out. If the whole group is on one side, it gets too crowded and one unlucky player gets pushed off. It keeps going until one player is left.',[{id:'secs',label:'Seconds to choose (it gets shorter every round)',type:'number',def:8,min:5,max:20}],()=>1500);SIDES.noClock=1;SIDES.noSide=1;
const PBALL=sharedMeta('parent-ball','Bad Parent Ball','Two teams and one giant ball. Run into the ball to push it, and get it into the other team\u2019s goal. Press BOOST to charge forward and hit it much harder. On your phone your team always scores at the top. The team with the most goals wins. If it is tied when time runs out, the next goal wins it.',[{id:'time',label:'Playing time (seconds)',type:'number',def:120,min:30,max:600},{id:'to',label:'Goals to win early',type:'number',def:5,min:1,max:20}],o=>(Number(o.time)||120)*3+240);PBALL.noClock=1;PBALL.noSide=1;
const PIXELP=sharedMeta('pixel-painter','Pixel Painter','You get shown a random pattern of lit and unlit squares, 5 across and 5 down, and you have the same squares on the floor in front of you. When you walk on a square it lights up. Walk on it again and it turns off. Move around and jump over the squares you do not want until your floor matches the pattern. The faster you match it, the more points you get. More squares light up as you go.',[{id:'rounds',label:'Number of patterns',type:'number',def:5,min:1,max:12},{id:'secs',label:'Seconds for each pattern',type:'number',def:45,min:15,max:120}],()=>1500);PIXELP.noClock=1;
const LASERD=sharedMeta('laser-dodge','Laser Dodge','Everyone is on the same line and lasers come flying at all of you. Yellow ones are down low, so jump over them. Blue ones are up high, so hold duck and let them pass over your head. Red ones stand straight up, so move left or right to get between them. They keep getting faster, and later they come together. Run out of hearts and you are out. The last one standing wins.',[{id:'hp',label:'Hearts',type:'select',def:'2 hearts',opts:['one hit and out','2 hearts','3 hearts']}],()=>600);LASERD.noClock=1;LASERD.noSide=1;
/* ===================== TOWER STACK: the swinging block. Anything over the edge is sliced off ===================== */
const TS={W:300,B:180,H:26,sp:l=>Math.min(150+l*8,400)};
const tsCol=i=>`hsl(${(i*23+330)%360} 78% 58%)`,tsEdge=i=>`hsl(${(i*23+330)%360} 70% 34%)`,tsTop=i=>`hsl(${(i*23+330)%360} 95% 76%)`;
const tsBlock=(g,x,y,w,h,i)=>{if(w<=0)return;const r=Math.min(5,w/3,h/3);if(i<0){g.fillStyle='#5b4a72'}else{const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,tsTop(i));q.addColorStop(.25,tsCol(i));q.addColorStop(1,tsEdge(i));g.fillStyle=q}rrect(g,x,y,w,h-1,r);g.fill();g.strokeStyle='#160c05';g.lineWidth=1.6;g.stroke();if(h>13&&w>16){g.fillStyle='rgba(255,255,255,.5)';g.fillRect(x+4,y+3,Math.max(0,w-8),2);g.fillStyle='rgba(255,240,170,.75)';const n=Math.floor((w-10)/17);for(let k=0;k<n;k++)g.fillRect(x+w/2-(n*17-8)/2+k*17,y+h*.42,9,h*.32)}};
const TOWERS={
  id:'tower-stack',name:'Tower Stack',
  rules:'A block swings back and forth. Tap to drop it on your tower. Anything hanging over the edge gets sliced off, so your next block is smaller. Line it up perfectly and it keeps its full size, and three perfect drops in a row make it a little wider. Miss completely and your tower falls. Tallest tower wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:90,min:20,max:600},
    {id:'speed',label:'Block speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: start with a wider block',type:'check',def:false}],
  noTime:true,
  score:s=>s.h||0,
  label:(p,s)=>s.dead?'Fell at '+(s.h||0):'Height '+(s.h||0),
  endText:y=>y.dead?'Your tower fell!':'Time!',
  makeBot:(n,r)=>({n,every:1.5+r()*1.3,err:5+r()*13,seed:Math.floor(r()*1e9),b:null}),
  bot:(b,t)=>{const r=mkRng(b.seed);const B=[[(TS.W-TS.B)/2,TS.B]];let tt=1,dead=0;while(tt<t&&!dead){const top=B[B.length-1],e=(r()+r()+r()-1.5)*b.err*(1+B.length*.02),d=Math.abs(e)<3?0:e,L=Math.max(top[0]+d,top[0]),R=Math.min(top[0]+d+top[1],top[0]+top[1]);if(R-L<2)dead=1;else B.push([Math.round(L),Math.round(R-L)]);tt+=b.every*(.7+r()*.6)}return{h:B.length-1,b:B.slice(-14),dead,p:Math.min(.99,(B.length-1)/40),ended:dead?1:0}},
  mount(api){
    const o=api.opts,r=mkRng(api.seed),SP=({slow:.75,normal:1,fast:1.3})[o.speed]||1,off=Array.from({length:500},()=>r()),bw=o.adv?TS.B+34:TS.B;
    const st={B:[[(TS.W-bw)/2,bw]],cur:null,cam:0,run:0,dead:0,cut:[],flash:'',fT:0,shake:0,land:0,tilt:0};
    const next=()=>{const top=st.B[st.B.length-1],l=st.B.length;st.cur={x:(off[l%500]<.5?0:1)*(TS.W-top[1]),w:top[1],d:off[l%500]<.5?1:-1}};next();
    const report=()=>api.report({h:st.B.length-1,b:st.B.slice(-14),dead:st.dead,p:Math.min(.99,(st.B.length-1)/40)});report();
    const drop=()=>{if(!api.live()||st.dead)return;const top=st.B[st.B.length-1],lv=st.B.length;let {x,w}=st.cur;const near=Math.abs(x-top[0])<=5;if(near)x=top[0];const L=Math.max(x,top[0]),R=Math.min(x+w,top[0]+top[1]);
      if(R-L<=1){st.dead=1;st.cut.push({x,w,lv,vx:st.cur.d*40,vy:0,a:0,va:st.cur.d*2,dy:0});st.shake=.5;SFX.bad();report();later(()=>api.finish(),1100);return}
      if(near){st.run++;let nw=R-L,nx=L;if(st.run%3===0){nw=Math.min(bw,nw+14);nx=Math.max(0,Math.min(TS.W-nw,L-7));st.flash='Perfect ×'+st.run+'! Wider!'}else st.flash='Perfect!';st.fT=.8;st.B.push([nx,nw]);SFX.good()}
      else{st.run=0;st.B.push([Math.round(L*10)/10,Math.round((R-L)*10)/10]);const left=x<top[0];st.cut.push({x:left?x:R,w:left?L-x:x+w-R,lv,vx:(left?-1:1)*50,vy:-20,a:0,va:left?-2.4:2.4,dy:0});SFX.tap()}
      st.land=.16;next();report()};
    api.ctrl('<button class="big" id="tsDrop" style="width:100%;min-height:78px">DROP</button>');$('tsDrop').addEventListener('pointerdown',e=>{e.preventDefault();drop()});api.on('pointerdown',drop);api.key(k=>{if(k===' '||k==='Enter'||k==='ArrowDown')drop()});
    api.play=(t,dt,z)=>{if(st.dead)return;const n=st.B.length,c=st.cur,top=st.B[n-1][0];if(z.n!==n){z.n=n;z.e=(z.r()+z.r()-1)*(1.15-z.q)*17*(1+n*.02);z.at=t+.35+z.r()*.4}if(t>=z.at&&(c.x-top-z.e)*c.d>=0&&Math.abs(c.x-top-z.e)<9)z.tapKey(' ')};
    const S=W/TS.W*.93,X0=(W-TS.W*S)/2,BH=TS.H*S,GY=H-54,yOf=i=>GY-(i+1)*BH+st.cam;
    return{frame(t,dt){const g=api.g;const lv=st.B.length;if(api.live()&&!st.dead){const c=st.cur,m=TS.W-c.w;c.x+=c.d*TS.sp(lv)*SP*dt;if(c.x>m){c.x=m;c.d=-1}if(c.x<0){c.x=0;c.d=1}}
      const want=Math.max(0,(lv+5)*BH-(GY-150));st.cam+=(want-st.cam)*Math.min(1,dt*7);if(st.land>0)st.land-=dt;if(st.shake>0)st.shake-=dt;if(st.dead)st.tilt+=dt*dt*9*3;
      /* the sky gets darker the higher you build */
      const k=clamp(lv/38,0,1),mx=(a,b)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k)),q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,`rgb(${mx([62,140,220],[14,8,46])})`);q.addColorStop(1,`rgb(${mx([190,232,250],[86,44,140])})`);g.fillStyle=q;g.fillRect(-EX,0,W+2*EX,H);
      if(k>.35){const s=mkRng(9);for(let i=0;i<60;i++){g.fillStyle=`rgba(255,255,255,${(k-.35)*(.4+s()*.9)*(.6+.4*Math.sin(t*2+i))})`;g.fillRect(-EX+s()*(W+2*EX),(s()*H+st.cam*.05)%H,2,2)}}
      {const s=mkRng(31);for(let i=0;i<(EX?16:7);i++){const cx=(s()*(W+2*EX)+t*(4+i))%(W+140+2*EX)-70-EX,cy=((s()*H*1.6-H*.4+st.cam*.45)%(H*1.5))-60,z=.7+s()*.7;g.fillStyle=`rgba(255,255,255,${.75-k*.55})`;[[0,0,17],[20,4,13],[-20,5,12],[8,-9,13]].forEach(([a,b,c])=>{g.beginPath();g.arc(cx+a*z,cy+b*z,c*z,0,7);g.fill()})}}
      const sy=GY+st.cam*.6;{const s=mkRng(77);for(let i=EX?-14:0;i<(EX?26:12);i++){const w=26+s()*24,h=60+s()*120;g.fillStyle=i%2?'#5a4a94':'#6d5aa8';const x=i*32-10;g.fillRect(x,sy-h,w,h+300);g.fillStyle='rgba(255,226,140,.65)';for(let a=0;a<Math.floor(h/18);a++)for(let b=0;b<3;b++)if(s()<.6)g.fillRect(x+5+b*(w-10)/3,sy-h+7+a*18,4,6)}}
      g.save();if(st.shake>0)g.translate((rnd()-.5)*10*st.shake,0);
      const gy=GY+st.cam;g.fillStyle='#4e9a3a';g.fillRect(-EX,gy,W+2*EX,H);g.fillStyle='#62b44a';g.fillRect(-EX,gy,W+2*EX,6);
      if(st.dead){g.translate(W/2,gy);g.rotate(Math.min(1.5,st.tilt)*(st.cur.d||1));g.translate(-W/2,-gy)}
      st.B.forEach(([x,w],i)=>{const y=yOf(i);if(y>H+20||y<-40)return;const sq=i===lv-1&&st.land>0?Math.sin(st.land/.16*3.14)*4:0;tsBlock(g,X0+x*S,y+sq,w*S,BH-sq,i-1)});
      if(!st.dead){const c=st.cur,y=yOf(lv)-46;g.globalAlpha=t<0?.45:1;g.strokeStyle='#160c05';g.lineWidth=2;g.beginPath();g.moveTo(X0+(c.x+c.w/2)*S,y);g.lineTo(X0+(c.x+c.w/2)*S,-10);g.stroke();tsBlock(g,X0+c.x*S,y,c.w*S,BH,lv-1);g.globalAlpha=1;{const x=X0+(st.B[lv-1][0]+st.B[lv-1][1]/2)*S;if(!drawAv(g,x,yOf(lv-1)+1,Math.min(44,30+st.B[lv-1][1]*.1),{pose:st.fT>0?'cheer':'neutral'})){}}}
      g.restore();
      st.cut.forEach(c=>{c.vy+=620*dt;c.dy+=c.vy*dt;c.x+=c.vx*dt;c.a+=c.va*dt;const y=yOf(c.lv)+c.dy;if(y>H+60)return;g.save();g.translate(X0+(c.x+c.w/2)*S,y+BH/2);g.rotate(c.a);tsBlock(g,-c.w*S/2,-BH/2,c.w*S,BH,c.lv-1);g.restore()});st.cut=st.cut.filter(c=>c.dy<900);
      panel(g,W/2-74,8,148,46,12);txt(g,String(lv-1),W/2,32,30,'#ffe14a');if(st.fT>0){st.fT-=dt;g.globalAlpha=Math.min(1,st.fT*3);txt(g,st.flash,W/2,84,24,'#7dffae');g.globalAlpha=1}}}
  }
};
/* everybody's tower side by side, on the stream */
export const towerWatch=()=>{const V={};return(g,vw,vh,api,t,dt)=>{const cs=api.cs();if(!cs.us)return;const L=api.lv?api.lv():{},R=cs.rank||[],by={};R.forEach((r,i)=>{by[r.u]=Object.assign({i},r)});const n=cs.us.length,q=g.createLinearGradient(0,0,0,vh);q.addColorStop(0,'#140a34');q.addColorStop(.6,'#5a2f9c');q.addColorStop(1,'#c46aa8');g.fillStyle=q;g.fillRect(0,0,vw,vh);const s=mkRng(5);for(let i=0;i<110;i++){g.fillStyle=`rgba(255,255,255,${.3+.5*Math.abs(Math.sin(t+i))})`;g.fillRect(s()*vw,s()*vh*.6,2,2)}
  for(let i=0;i<30;i++){const w=vw*(.03+s()*.03),h=vh*(.12+s()*.22),x=i*vw/29-w/2;g.fillStyle=i%2?'#3a2470':'#472c84';g.fillRect(x,vh*.7-h,w,h);g.fillStyle='rgba(255,226,140,.5)';for(let a=0;a<h/(vh*.032)-1;a++)for(let b=0;b<3;b++)if(s()<.5)g.fillRect(x+w*(.2+b*.24),vh*.7-h+vh*(.012+a*.032),w*.1,vh*.013)}g.fillStyle='#2f1a5c';g.fillRect(0,vh*.69,vw,vh*.4);g.fillStyle='#4ff0dc';g.fillRect(0,vh*.69,vw,vh*.005);
  const X=vw*.02,A=vw*.77,cw=Math.min(vw*.16,A/n),x0=X+A/2-cw*n/2,k=cw*.86/TS.W,bh=Math.min(vh*.034,TS.H*Math.max(k,.55)),gy=vh*.69;cs.us.forEach((u,i)=>{const l=L[u]||{},B=l.b||[[(TS.W-TS.B)/2,TS.B]],hh=l.h||0,base=hh+1-B.length,v=V[u]=V[u]||{c:0};const want=Math.max(0,(hh+1)*bh-vh*.36);v.c+=(want-v.c)*Math.min(1,dt*5);const cx=x0+i*cw+cw/2;g.save();g.beginPath();g.rect(x0+i*cw,vh*.1,cw,gy-vh*.1);g.clip();if(l.dead){g.globalAlpha=.55;g.translate(cx,gy);g.rotate(.16);g.translate(-cx,-gy)}
    for(let j=0;j<base;j++){const y=gy-(j+1)*bh+v.c;if(y<gy&&y>-bh)tsBlock(g,cx-TS.B*k/2,y,TS.B*k,bh,j-1)}B.forEach(([x,w],j)=>tsBlock(g,cx-TS.W*k/2+x*k,gy-(base+j+1)*bh+v.c,Math.max(2,w*k),bh,base+j-1));const top=B[B.length-1],a=api.av(u);if(a&&a.img)drawAvFor(a,g,cx-TS.W*k/2+(top[0]+top[1]/2)*k,gy-(hh+1)*bh+v.c+1,Math.min(vh*.1,cw*.8),{pose:l.dead?'stunned':(by[u]||{}).i===0&&t>3?'cheer':'neutral'});g.restore();
    const f=Math.min(vh*.028,cw*.19);txt(g,api.name(u).slice(0,12),cx,gy+vh*.024,f,'#fff');txt(g,String(hh)+(l.dead?' ✕':''),cx,gy+vh*.056,f*1.35,l.dead?'#ff9c9c':(by[u]||{}).i===0?'#ffe14a':'#d3b2ff')})}};

/* ===================== CLOCK OUT: count in your head ===================== */
/* a game about guessing the time must never show one */
const coRounds=(seed,n,mode)=>{const r=mkRng((seed||1)+31);return Array.from({length:n},(_,i)=>({m:mode==='hold only'?'hold':mode==='count only'?'count':i%2?'count':'hold',T:5+Math.floor(r()*8)}))};
const coPts=(m,el,T)=>m==='hold'&&el>T?0:Math.max(0,Math.round(1000-Math.abs(el-T)*180));
const CLOCKO={
  id:'clock-out',name:'Clock Out',noClock:1,
  rules:'How good is the clock in your head? HOLD rounds: press and hold. The countdown shows for 2 seconds and then disappears. Let go when you think it hits zero, but go over and you score nothing. COUNT rounds: tap START, count in your head, and tap STOP at the target time. The closer you are, the more points you get. Highest total wins.',
  settings:[
    {id:'n',label:'Rounds',type:'number',def:3,min:1,max:8},
    {id:'mode',label:'Kinds of rounds',type:'select',def:'both',opts:['both','hold only','count only']},
    {id:'adv',label:'Advantage: the countdown stays up 2 seconds longer',type:'check',def:false}],
  noTime:true,limitFor:o=>clamp(Number(o.n)||3,1,8)*21+6,
  score:s=>s.pts||0,
  label:(p,s)=>(s.pts||0).toLocaleString('en-US')+' pts',
  endText:y=>(y.pts||0).toLocaleString('en-US')+' points',
  makeBot:(n,r)=>({n,seed:Math.floor(r()*1e9),sk:.25+r()*1.2}),
  bot:(b,t,L,o)=>{const r=mkRng(b.seed),n=clamp(Number(o.n)||3,1,8);let tt=0,pts=0,k=0;const R=[];for(;k<n;k++){tt+=10+r()*7;if(tt>t)break;const e=(r()+r()-1)*b.sk*2,hold=o.mode==='hold only'||(o.mode!=='count only'&&k%2===0),q=hold&&e>0?0:Math.max(0,Math.round(1000-Math.abs(e)*180));R.push(q);pts+=q}return{pts,r:R,p:k/n*.99,done:k>=n,at:k>=n?tt:undefined}},
  mount(api){
    const o=api.opts,n=clamp(Number(o.n)||3,1,8),RD=coRounds(api.seed,n,o.mode),SEE=o.adv?4:2;const st={i:0,ph:'ready',t0:0,res:[],last:null,wait:0};
    const tot=()=>st.res.reduce((a,b)=>a+b,0),report=x=>api.report(Object.assign({pts:tot(),r:st.res.slice(),p:st.i/n*.99},x));report();const now=()=>pnow()/1000;
    api.ctrl('<button class="big" id="coB" style="width:100%;min-height:96px;touch-action:none">PRESS AND HOLD</button>');const B=$('coB');
    const end=()=>{const R=RD[st.i],el=now()-st.t0,p=coPts(R.m,el,R.T);st.last={el,T:R.T,p,m:R.m};st.res.push(p);st.i++;st.ph='show';st.wait=2.4;p>700?SFX.good():p?SFX.tap():SFX.bad();report()};
    const down=()=>{if(!api.live()||st.i>=n)return;const R=RD[st.i];if(st.ph==='ready'){st.ph=R.m==='hold'?'hold':'count';st.t0=now();SFX.tick()}else if(st.ph==='count')end()},up=()=>{if(st.ph==='hold')end()};
    B.addEventListener('pointerdown',e=>{e.preventDefault();try{B.setPointerCapture(e.pointerId)}catch(_){}down()});B.addEventListener('pointerup',up);B.addEventListener('pointercancel',up);B.addEventListener('contextmenu',e=>e.preventDefault());let kd=false;api.key(k=>{if((k===' '||k==='Enter')&&!kd){kd=true;down()}});api.keyUp(k=>{if(k===' '||k==='Enter'){kd=false;up()}});
    api.play=(t,dt,z)=>{if(st.i>=n)return;const R=RD[st.i];if(st.ph==='ready'){if(z.i!==st.i){z.i=st.i;z.at=t+.6+z.r()*1.4}if(t>=z.at){z.key(' ');if(R.m!=='hold')z.keyUp(' ');z.at=t+R.T+(R.m==='hold'?(z.r()-.8)*(1.2-z.q)*2:(z.r()-.5)*(1.2-z.q)*2.6)}}else if(st.ph==='hold'&&t>=z.at)z.keyUp(' ');else if(st.ph==='count'&&t>=z.at)z.tapKey(' ')};
    const face=(g,x,y,R,a,c)=>{g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.arc(x+3,y+8,R+10,0,7);g.fill();const q=g.createLinearGradient(x-R,y-R,x+R,y+R);q.addColorStop(0,'#ffe9a0');q.addColorStop(.5,'#e0a52c');q.addColorStop(1,'#8a5a10');g.fillStyle=q;g.beginPath();g.arc(x,y,R+9,0,7);g.fill();g.strokeStyle='#160c05';g.lineWidth=3;g.stroke();const f=g.createRadialGradient(x-R*.3,y-R*.4,4,x,y,R);f.addColorStop(0,'#3b2478');f.addColorStop(1,'#140a2e');g.fillStyle=f;g.beginPath();g.arc(x,y,R,0,7);g.fill();g.stroke();for(let i=0;i<60;i++){const b=i*.10472,L=i%5?4:10;g.strokeStyle=i%5?'rgba(211,178,255,.5)':'#ffe14a';g.lineWidth=i%5?1.4:3;g.beginPath();g.moveTo(x+Math.sin(b)*(R-6),y-Math.cos(b)*(R-6));g.lineTo(x+Math.sin(b)*(R-6-L),y-Math.cos(b)*(R-6-L));g.stroke()}if(a!=null){g.strokeStyle=c;g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(a)*(R-24),y-Math.cos(a)*(R-24));g.stroke();g.fillStyle='#ffe14a';g.beginPath();g.arc(x,y,7,0,7);g.fill();g.stroke()}};
    return{frame(t,dt){const g=api.g;const q=g.createRadialGradient(W/2,190,10,W/2,230,420);q.addColorStop(0,'#5a2fa8');q.addColorStop(1,'#160a33');g.fillStyle=q;g.fillRect(-EX,0,W+2*EX,H);g.save();g.translate(W/2,215);g.globalAlpha=.07;for(let i=0;i<14;i++){g.rotate(6.2832/14);g.fillStyle='#fff';g.beginPath();g.moveTo(0,0);g.lineTo(-40,-520);g.lineTo(40,-520);g.fill()}g.restore();
      if(st.ph==='show'){st.wait-=dt;if(st.wait<=0){if(st.i>=n){st.ph='done';report({done:true,p:1});api.finish()}else st.ph='ready'}}
      const R=RD[Math.min(st.i,n-1)],el=now()-st.t0,see=st.ph==='hold'&&el<SEE,run=st.ph==='hold'||st.ph==='count';let big='',sub='',ti='',col='#fff',an=0;
      if(st.ph==='show'||st.ph==='done'){const L=st.last;ti=L.m==='hold'?'HOLD':'COUNT';big=L.el.toFixed(2)+'s';an=(L.el/L.T)*6.2832;const over=L.m==='hold'&&L.el>L.T;col=L.p>800?'#7dffae':L.p?'#ffe14a':'#ff8a8a';sub=over?'Went over! 0 points':'Target '+L.T+'.00s · +'+L.p}
      else if(R.m==='hold'){ti='HOLD FOR '+R.T+' SECONDS';if(st.ph==='hold'){big=see?Math.max(0,R.T-el).toFixed(1):'? ? ?';sub=see?'Watch it… it disappears':'Let go when it hits zero!';an=see?(el/R.T)*6.2832:null}else{big=R.T+'.0';sub='Going over scores nothing'}}
      else{ti='COUNT TO '+R.T+' SECONDS';big=run?'? ? ?':R.T+'.0';sub=run?'Tap STOP when the time is up':'Tap START, then count in your head';an=run?null:0}
      face(g,W/2,232,118+(run?Math.sin(now()*3)*1.5:0),an,col==='#fff'?'#4ff0dc':col);txt(g,big,W/2,232+(an!=null?46:0),run&&!see?46:38,col);
      panel(g,14,14,W-28,56,12);txt(g,`Round ${Math.min(st.i+(st.ph==='show'||st.ph==='done'?0:1),n)} of ${n}`,W/2,31,15,'#d3b2ff');txt(g,ti,W/2,52,21,'#ffe14a');txt(g,sub,W/2,392,19,'#fff');
      /* a bar for every round so far */
      const w=Math.min(56,(W-40)/n-8);RD.forEach((_,i)=>{const x=W/2-(n*(w+8)-8)/2+i*(w+8),p=st.res[i];rrect(g,x,432,w,84,8);g.fillStyle='rgba(8,3,20,.55)';g.fill();if(p!=null){const h=Math.max(6,76*p/1000);rrect(g,x+4,512-h,w-8,h,6);g.fillStyle=p>800?'#4ce08a':p?'#ffc93a':'#e8505a';g.fill();txt(g,String(p),x+w/2,538,14,'#fff')}else txt(g,_.m==='hold'?'HOLD':'COUNT',x+w/2,538,11,'#b9a3e8')});
      const lb=!api.live()?(st.ph==='done'?'DONE':'GET READY'):st.ph==='show'?'…':st.i>=n?'DONE':R.m==='hold'?(st.ph==='hold'?'LET GO AT ZERO':'PRESS AND HOLD'):st.ph==='count'?'STOP':'START';if(B.textContent!==lb)B.textContent=lb}}
  }
};
/* games that ask about the people playing: nobody knows each other yet in the first two */
export const EARLY=2,tooEarly=(id,played)=>id==='face-off'&&played<EARLY;
export const GAMES=[LETTER,FIRE,SIM,DIG,OUNCE,POLE,MAZE,SNACK,DRUMS,BRANCH,PLINKO,FACE,COOKIES,CHOP,REDLIGHT,DALGONA,MEMORY,GLASS,WHACK,STEADY,BEARS,TOWERS,CLOCKO,QDRAW,DBLINK,ISLANDP,BOMBS,FISHY,SNAKEG,CONVC,TOWERT,JUNKD,ESCAPE,JUMPC,FALLA,CLAIMF,SPEEDW,PUSHIT,DERBY,HOOPS,FGOAL,TRACKM,HOOPJ,RPSG,STREETS,SIDES,PBALL,PIXELP,LASERD];
/* these four put everyone on one shared board; they need a live multiplayer version, coming next */
export const SHARED=new Set(['snack-attack','plinko','face-off','cookies','quick-draw','dont-blink','island-push','bombs-away','fishy-business','snake-grass','conveyor-chaos','tower-trouble','defend-junk','great-escape','jump-conclusions','falling-apart','claim-fame','screwball-speedway','push-it','home-run-derby','free-throws','field-goal','track-meet','jump-hoops','rps-tourney','busy-streets','pick-side','parent-ball','pixel-painter','laser-dodge']);
export const LIVE_WRITERS=new Set(['snack-attack']);
export const gameById=id=>GAMES.find(g=>g.id===id);
export const defaults=gm=>{const o={};gm.settings.forEach(s=>o[s.id]=s.def);return o};
export const limitOf=(gm,o)=>gm.limitFor?gm.limitFor(o):clamp(Number(o.time)||120,20,900);
export const isSurvival=(gm,o)=>{CUR.opts=o;return!!gm.survival};
/* a head start only helps in races and score games: in a survival game it is just more time to fall out */
export const headAllowed=(gm,o)=>!SHARED.has(gm.id)&&!isSurvival(gm,o||{});
/* ranking key: higher is better; players who failed or fell out sort below everyone still in */
export const rankKey=(gm,o,s,limit)=>{if(!s)return-1e9;CUR.opts=o;
  if(s.fail)return -1000+(s.at||0)/(limit||1);
  if(gm.score)return gm.score(s);
  if(gm.survival)return s.done?2:(s.p||0);
  return s.done?2-(s.at||0)/(limit||1):(s.p||0)};
export const labelOf=(gm,o,s)=>{CUR.opts=o;try{return gm.label((s&&s.p)||0,Object.assign({len:String(o.word||'').length,total:9},s||{}))}catch(e){return''}};
const drawAvFor=(av,g,x,y,h,o)=>{if(!av)return false;const s=CUR.av;CUR.av=av;try{return drawAv(g,x,y,h,o)}finally{CUR.av=s}};
/* what to play each game with on a computer. Shown before every game */
const MOUSE=new Set('letter-stack dig-puzzle dalgona whack-a-parent airport-bears cookies fishy-business defend-junk which-cult-member cornered who-dookied cult-domination home-run-derby memory-tiles face-off bad-parent-party tiki-drums five-ounces steady-hand bowling'.split(' ')),PADS=new Set('snack-attack island-push bombs-away snake-grass conveyor-chaos great-escape jump-conclusions falling-apart claim-fame screwball-speedway push-it jump-hoops busy-streets pick-side parent-ball pixel-painter laser-dodge corrupt-sparkles track-meet'.split(' '));
export const bestWith=id=>MOUSE.has(id)?'\u{1F5B1}\uFE0F On a computer: easier with a mouse and keyboard than a controller':PADS.has(id)?'\u{1F3AE} On a computer: a controller works great, and so does a keyboard':'\u{1F44D} On a computer: a keyboard, mouse or controller all work fine';
/* what is running right now, for games that keep things of their own */
export const running=()=>VC;
export {$,pnow,rnd,later,unlock,SFX,W,H,clamp,fmt,tone,mkRng,rrect,sky,local,esc,FACEQ,drawAv,drawAvFor};

/* run one challenge on this device. t0 is the start time in performance.now() terms. */
export function runChallenge({canvas,ctrlEl,msgEl,statEl,clockEl,gameId,opts,seed,t0,adv,head=0,fog=false,onReport,onEnd,mount,extra,avatar,tape,rp,wide,full}){
  const gm=gameById(gameId);if(!rp){FS=full?(FULLW.has(gm.id)?2:1):0;VW=wide||W;if(FS){const r=canvas.getBoundingClientRect();VW=Math.max(W,H*(r.width||W)/(r.height||H))}}if(!rp)window.__padGame=gameId;const o=Object.assign(defaults(gm),opts||{},{adv:!!adv});CUR.opts=o;CUR.av=avatar||null;
  cv=canvas;const limit=limitOf(gm,o)+head;t0-=head*1000;
  /* the tape: every frame time and every touch, a few letters each */
  const rec=tape||rp==='rec',vc=tape||rp?{T:-2e4,r:mkRng((seed||1)^0x5bd1e9),q:[],root:rp?ctrlEl:null,cv:canvas,show:false,nil:rp?nilCtx(canvas):null}:null;if(vc)VC=vc;
  let buf='',bufT=0,lastR=-2e4,tapeEnd=0;const stamp=()=>{const T=Math.max(vc.T,Math.round(performance.now()-t0));vc.T=T;return T},note=(k,a)=>{if(tapeEnd&&vc.T>tapeEnd)return;const d=vc.T-lastR;lastR=vc.T;buf+=k==='f'&&d<90?String.fromCharCode(36+d):'!'+k+d+(a?','+a:'')+';'};
  let handlers={},keyFn=null,keyUpFn=null,ended=false,stopped=false,lastCount=null,statusMsg='',statusT=0;
  const you={p:0,done:false,fail:false,at:null};
  ctrlEl.innerHTML='';if(msgEl)msgEl.innerHTML='';
  const tNow=()=>vc?vc.T/1000:(performance.now()-t0)/1000;
  let repT=0;const send=force=>{const n=performance.now();if(!force&&n-repT<350)return;repT=n;onReport&&onReport(Object.assign({},you))};
  const endMsg=()=>{if(msgEl)msgEl.innerHTML=`${gm.endText?esc(gm.endText(you)):you.fail&&gm.survival?'Out!':you.fail?'Out!':you.done&&!gm.survival?'Done!':gm.survival?'Survived!':'Time!'}<small>Waiting for everyone else</small>`;send(true);onEnd&&onEnd(Object.assign({},you))};
  const api={opts:o,seed,limit,g:null,wide:!rp&&FS===2?VW:wide||0,get vw(){return rp?W:VW},get rc(){/* how much of the right side the buttons take */if(rp||FS!==2)return 0;const q=ctrlEl.getBoundingClientRect(),r=canvas.getBoundingClientRect();return Math.min(VW*.4,Math.max(0,(r.right-q.left+10)/r.height*H))},
    ctrl:h=>{ctrlEl.innerHTML=h},
    on:(ev,f)=>{(handlers[ev]=handlers[ev]||[]).push(f)},
    key:f=>{keyFn=f},keyUp:f=>{keyUpFn=f},
    t:()=>tNow(),
    live:()=>tNow()>=0&&!ended,
    over:()=>ended,
    report:x=>{Object.assign(you,x);if(x.done&&you.at==null)you.at=tNow()-head;send(false)},
    finish:()=>{if(ended)return;ended=true;if(you.done&&you.at==null)you.at=tNow()-head;if(gm.survival&&!you.fail){you.done=true;you.at=limit-head}endMsg()},
    fail:()=>{if(ended)return;you.fail=true;you.at=tNow()-head;ended=true;endMsg()},
    status:m=>{statusMsg=m;statusT=1.6}};
  const evs=['pointerdown','pointermove','pointerup','pointercancel'];
  const pe=ev=>e=>{if(ev==='pointerdown'){e.preventDefault();try{canvas.setPointerCapture(e.pointerId)}catch(_){}}if(tape){if(!handlers[ev])return;stamp();const[a,b]=local(e),q=[Math.round(a*10),Math.round(b*10),(e.pointerId||0)%1000,e.buttons||e.pointerType==='touch'?1:0];note(EVC[ev],q.join());return poke(ev,q)}(handlers[ev]||[]).forEach(f=>f(e))};
  const poke=(ev,q)=>{const e={type:ev,lx:q[0]/10,ly:q[1]/10,pointerId:q[2],buttons:q[3]?1:0,pointerType:'mouse',timeStamp:pnow(),preventDefault(){},target:canvas,currentTarget:canvas};(handlers[ev]||[]).forEach(f=>f(e))};
  const peH=evs.map(ev=>[ev,pe(ev)]);if(!rp)peH.forEach(([ev,f])=>canvas.addEventListener(ev,f));
  const cm=e=>e.preventDefault();canvas.addEventListener('contextmenu',cm);
  const kd=e=>{if(e.target.closest&&e.target.closest('input,select,textarea'))return;if(!keyFn)return;if(e.key===' '||e.key==='Enter'||e.key.startsWith('Arrow')){if(document.activeElement&&document.activeElement.tagName==='BUTTON'&&e.key==='Enter')return;e.preventDefault()}if(tape){stamp();note('k',encodeURIComponent(e.key))}keyFn(e.key)};
  const ku=e=>{if(!keyUpFn)return;if(tape){stamp();note('K',encodeURIComponent(e.key))}keyUpFn(e.key)};
  const bt=e=>{const i=[...ctrlEl.querySelectorAll('*')].indexOf(e.target);if(i<0)return;stamp();note('b',i+','+BEV.indexOf(e.type))};if(tape)BEV.forEach(t=>ctrlEl.addEventListener(t,bt,true));
  if(!rp){addEventListener('keydown',kd);addEventListener('keyup',ku)}
  if(extra)Object.assign(api,extra);
  const engine=(mount||gm.mount)(api);
  let last=performance.now(),lastT=null;const due=()=>{if(!vc.q.length)return;const q=vc.q.filter(x=>x[0]<=vc.T);if(!q.length)return;vc.q=vc.q.filter(x=>x[0]>vc.T);q.sort((a,b)=>a[0]-b[0]).forEach(x=>{try{x[1]()}catch(e){console.error('game',gameId,e)}})};
  const loop=now=>{if(stopped)return;let dt=Math.min(.05,(now-last)/1000);last=now;if(tape){stamp();note('f')}else if(rec)note('f');if(vc){dt=lastT==null?0:Math.min(.05,(vc.T-lastT)/1000);lastT=vc.T;due()}const t=tNow();
    if(rec&&ended&&!tapeEnd)tapeEnd=vc.T+2500;if(tape){if(buf&&now-bufT>380){bufT=now;const b=buf;buf='';tape(b)}}
    api.g=ctxFor();
    if(!ended&&t>=limit)api.finish();
    try{engine.frame(t,dt)}catch(e){console.error('game',gameId,e)}
    if(t<0){const c=Math.ceil(-t);if(c!==lastCount&&c<=5){lastCount=c;if(msgEl)msgEl.innerHTML=c;SFX.tick()}}
    else if(lastCount!==0&&!ended){lastCount=0;if(msgEl)msgEl.innerHTML=''}
    if(fog){const f=t>=0&&t<10;const want=f?'blur('+(t<7?5:5*(10-t)/3).toFixed(1)+'px) brightness(.55)':'';if(canvas.style.filter!==want)canvas.style.filter=want}
    if(clockEl)clockEl.textContent=gm.noClock?'':fmt(limit-Math.max(0,Math.min(limit,t)));
    if(statEl){if(statusT>0){statusT-=dt;statEl.textContent=statusMsg}else if(t>=0){const rk=api.cs&&(api.cs().rank||[]).find(r=>r.u===api.me);const lb=rk?rk.lab:mount?gm.name:labelOf(gm,o,you);if(extra&&extra.ico){if(statEl._l!==lb){statEl._l=lb;statEl.innerHTML=extra.ico(lb)}}else statEl.textContent=lb}else statEl.textContent='Get ready'}
    if(!rp)requestAnimationFrame(loop)};
  if(rp)return{you,limit,gm,vc,poke,note,api,take(){const b=buf;buf='';return b},handles:ev=>!!handlers[ev],frame:loop,key:k=>keyFn&&keyFn(k),keyUp:k=>keyUpFn&&keyUpFn(k),get ended(){return ended}};
  requestAnimationFrame(loop);
  return{you,limit,gm,stop(){if(tape&&buf)try{tape(buf)}catch(_){}if(VC===vc)VC=null;BEV.forEach(t=>ctrlEl.removeEventListener(t,bt,true));if(window.__padGame===gameId)window.__padGame=null;stopped=true;ended=true;canvas.style.filter='';peH.forEach(([ev,f])=>canvas.removeEventListener(ev,f));canvas.removeEventListener('contextmenu',cm);removeEventListener('keydown',kd);removeEventListener('keyup',ku);ctrlEl.innerHTML=''},endNow(){api.finish()}};
}
const EVC={pointerdown:'d',pointermove:'m',pointerup:'u',pointercancel:'c'},EVN={d:'pointerdown',m:'pointermove',u:'pointerup',c:'pointercancel'},BEV=['pointerdown','pointerup','pointercancel','pointerleave','lostpointercapture','click'];
/* a canvas that draws nothing, for the frames of a replay nobody will see */
const nilCtx=c=>{const nop=()=>{},gr=()=>({addColorStop:nop}),t={canvas:c,globalAlpha:1,lineWidth:1,font:'10px a',measureText:()=>({width:40,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2}),createLinearGradient:gr,createRadialGradient:gr,createConicGradient:gr,createPattern:()=>null,getTransform:()=>new DOMMatrix(),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h})};return new Proxy(t,{get:(o,k)=>k in o?o[k]:nop,set:(o,k,v)=>{o[k]=v;return true}})};
/* play a phone's tape back: the same game, with the same seed, fed the same touches at the same moments. feed() adds tape, run(ms) plays up to that moment and draws the last frame when show is set */
/* a practice player: the real game, played by a program pressing the real buttons, a little better or worse each time. step(ms) plays up to that moment, take() hands over the tape */
export function autoplay({gameId,opts,seed,avatar,mount,extra,adv,head,skill,onReport,onEnd}){
  const root=document.createElement('div'),msg=document.createElement('div'),canvas=document.createElement('canvas');canvas.width=36;canvas.height=56;let R=null,T=-3000,last=null,off=0,bad=0;
  const inside=f=>{const a=VC,b=CUR.opts,c=CUR.av,d=cv;try{if(R){VC=R.vc;CUR.opts=R.o;CUR.av=avatar||null;cv=canvas}return f()}catch(e){if(bad++<3)console.error('autoplay',gameId,e)}finally{VC=a;CUR.opts=b;CUR.av=c;cv=d}};
  inside(()=>{const q=runChallenge({canvas,ctrlEl:root,msgEl:msg,gameId,opts,seed,t0:0,adv,head,avatar,mount,extra,onReport,onEnd,rp:'rec'});q.o=CUR.opts;R=q});
  const pt=ev=>(x,y)=>{if(!R.handles(ev))return;const q=[Math.round(x*10),Math.round(y*10),1,1];R.note(EVC[ev],q.join());R.poke(ev,q)},z={q:skill==null?.3+Math.random()*.55:skill,r:Math.random,ph:Math.random()*9,down:pt('pointerdown'),move:pt('pointermove'),up:pt('pointerup'),
    key(k){R.note('k',encodeURIComponent(k));R.key(k)},keyUp(k){R.note('K',encodeURIComponent(k));R.keyUp(k)},tapKey(k){z.key(k);z.keyUp(k)},tap(x,y){z.down(x,y);z.up(x,y)},
    hold(k,g='h'){if(z['_'+g]===k)return;if(z['_'+g])z.keyUp(z['_'+g]);z['_'+g]=k;if(k)z.key(k)},
    btn(el,ty){const i=[...root.querySelectorAll('*')].indexOf(el);if(i<0||el.disabled)return;R.note('b',i+','+BEV.indexOf(ty));el.dispatchEvent(new Event(ty,{bubbles:true,cancelable:true}))}};
  return{get you(){return R&&R.you},get over(){return off>0&&T>off+2600},take(){return R?R.take():''},
    step(to){if(!R)return;if(to-T>4000)T=to-1500;inside(()=>{let n=0;while(T+33<=to&&n++<60){T+=33;R.vc.T=T;const t=T/1000;R.frame(0);if(R.ended){if(!off)off=T;continue}if(t>=0&&R.api.play)R.api.play(t,last==null?.033:Math.min(.05,(T-last)/1000),z);last=T}})}};
}
/* a shared board on the stream: the same board the phones show, watched by nobody in particular */
export function spectate({gameId,opts,seed,mount,extra,w,h}){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const root=document.createElement('div'),msg=document.createElement('div');let R=null,T=-2e4,bad=0;
  const inside=f=>{const a=VC,b=CUR.opts,c=CUR.av,d=cv;try{if(R){VC=R.vc;CUR.opts=R.o;CUR.av=null;cv=canvas}return f()}catch(e){if(bad++<3)console.error('spectate',gameId,e)}finally{VC=a;CUR.opts=b;CUR.av=c;cv=d}};
  inside(()=>{const q=runChallenge({canvas,ctrlEl:root,msgEl:msg,gameId,opts,seed,t0:0,mount,extra,rp:1});q.o=CUR.opts;q.vc.show=true;R=q});
  return{canvas,draw(ms){if(!R)return;inside(()=>{T=Math.max(T,Math.round(ms));R.vc.T=T;R.frame(0)})}};
}
export function replay({gameId,opts,seed,avatar,adv,head,w,h,mount,extra}){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const root=document.createElement('div'),msg=document.createElement('div');let tp='',at=0,T=-2e4,R=null,bad=0;
  const inside=f=>{const a=VC,b=CUR.opts,c=CUR.av,d=cv;try{if(R){VC=R.vc;CUR.opts=R.o;CUR.av=avatar||null;cv=canvas}return f()}catch(e){if(bad++<3)console.error('replay',gameId,e)}finally{VC=a;CUR.opts=b;CUR.av=c;cv=d}};
  inside(()=>{const q=runChallenge({canvas,ctrlEl:root,msgEl:msg,gameId,opts,seed,t0:0,adv,head,avatar,mount,extra,rp:1});q.o=CUR.opts;R=q});
  const next=()=>{/* the next entry: [kind, time, rest], or null when the tape runs out */if(at>=tp.length)return null;if(tp[at]!=='!')return['f',T+tp.charCodeAt(at)-36,null,at+1];const e=tp.indexOf(';',at);if(e<0)return null;const a=tp.slice(at+2,e).split(',');return[tp[at+1],T+Number(a[0]),a.slice(1),e+1]};
  return{canvas,get you(){return R&&R.you},feed(x){tp+=x},get T(){return T},get ended(){return !!R&&R.ended},get text(){return msg.firstChild?msg.firstChild.textContent:''},
    run(to,show,max=240){let n=0,drew=false;if(!R)return false;inside(()=>{let e=next();while(e&&e[1]<=to&&n<max){T=e[1];at=e[3];R.vc.T=T;const k=e[0],a=e[2];if(k==='f'){n++;R.vc.show=show&&!((()=>{/* only the last frame of this batch is drawn */let q=at,tt=T;while(q<tp.length&&tp[q]==='!'){const z=tp.indexOf(';',q);if(z<0)return false;tt+=Number(tp.slice(q+2,z).split(',')[0]);if(tp[q+1]==='f')return tt<=to&&n<max;q=z+1}return q<tp.length&&tt+tp.charCodeAt(q)-36<=to&&n<max})());drew=drew||R.vc.show;R.frame(0)}
      else if(EVN[k])R.poke(EVN[k],a.map(Number));else if(k==='k')R.key(decodeURIComponent(a[0]));else if(k==='K')R.keyUp(decodeURIComponent(a[0]));else if(k==='b'){const el=root.querySelectorAll('*')[Number(a[0])],ty=BEV[Number(a[1])];if(el){const ev=new Event(ty,{bubbles:ty!=='pointerleave',cancelable:true});el.dispatchEvent(ev)}}
      if(at>4e3){tp=tp.slice(at);at=0}e=next()}});return drew}};
}
