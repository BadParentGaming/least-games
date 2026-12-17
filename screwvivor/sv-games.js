// SCREWVIVOR challenges: the mini games from the challenge test page, run one at a time on a phone.
// Each game reports its own progress; the host ranks everyone.
const BOTS=['Chickie','Duke','Puppet'];
const CUR={opts:{}};
const W=360,H=560;
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mkRng=s=>{s=s>>>0||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}};
const fmt=s=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- sound ---------- */
let AC=null;
const unlock=()=>{try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){AC=null}};
const tone=(f,d=.08,type='square',vol=.05,slide=1,delay=0)=>{if(!AC)return;try{const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide!==1)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02)}catch(e){}};
const SFX={tap:()=>tone(620,.05),drop:()=>tone(240,.12,'triangle',.07,.6),land:()=>tone(150,.1,'triangle',.08),good:()=>tone(880,.1,'triangle',.06,1.3),bad:()=>tone(160,.3,'sawtooth',.05,.45),win:()=>[523,659,784,1046].forEach((f,i)=>tone(f,.16,'triangle',.06,1,i*.11)),tick:()=>tone(980,.04,'square',.03)};

/* ---------- canvas ---------- */
let cv=null;
const ctxFor=()=>{const r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const g=cv.getContext('2d');g.setTransform(w/W,0,0,h/H,0,0);return g};
const local=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]};
const rrect=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
const sky=(g,top,bot)=>{const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,top);gr.addColorStop(1,bot);g.fillStyle=gr;g.fillRect(0,0,W,H)};

/* =========================================================== LETTER STACK */
const LETTER={
  id:'letter-stack',name:'Letter Stack',
  rules:'The finished tower must spell the word reading from the top down, so you build it from the bottom up starting with the last letter. Pick the next letter from your rack. It slides across the top: tap the screen or Drop to let it fall. Blocks that land off-center hang over the edge. The taller the tower, the more it sways, and an off-center tower keeps leaning further until you balance it with blocks on the other side. Lean too far and it topples, so you start over. A wrong letter cannot come off, so knock the tower down and rebuild.',
  settings:[
    {id:'word',label:'Word (8 to 14 letters)',type:'text',def:'IMMUNITY'},
    {id:'time',label:'Time limit (seconds)',type:'number',def:150,min:30,max:900},
    {id:'wob',label:'Tower wobble',type:'select',def:'normal',opts:['gentle','normal','wild']},
    {id:'hide',label:'Hide the word after 5 seconds',type:'check',def:false},
    {id:'adv',label:'Advantage: bottom 3 letters already stacked',type:'check',def:false}],
  check:o=>{const w=String(o.word||'').toUpperCase().trim();if(!/^[A-Z]+$/.test(w))return 'The word can only use the letters A to Z.';if(w.length<8)return 'The word needs at least 8 letters.';if(w.length>14)return 'Keep the word to 14 letters or fewer.';return ''},
  botTime:o=>40+String(o.word).length*9,
  label:(p,s)=>s.done?'Spelled it':Math.round(p*s.len)+'/'+s.len+' letters',
  mount(api){
    const o=api.opts,word=String(o.word).toUpperCase().trim(),len=word.length,r=mkRng(api.seed);
    /* the tower reads top to bottom, so it is built from the last letter up: level 0 needs the last letter */
    const need=word.split('').reverse().join('');
    const BW=58,BH=34,BASE=500,PLW=116;
    const advN=o.adv?3:0,WOB=({gentle:.6,normal:1,wild:1.5})[o.wob]||1;
    const decoys=[];for(let i=0;i<4;i++)decoys.push(String.fromCharCode(65+Math.floor(r()*26)));
    const rackSrc=(need.slice(advN)+decoys.join('')).split('');
    for(let i=rackSrc.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[rackSrc[i],rackSrc[j]]=[rackSrc[j],rackSrc[i]]}
    const rack=rackSrc.map((ch,i)=>({ch,i,used:false}));
    const st={stack:[],slider:null,fall:null,debris:[],camY:0,sel:null,phase:r()*6,shake:0,risk:0,rest:0,flash:'',lean:0,sw:0,swT:r()*6};
    for(let i=0;i<advN;i++)st.stack.push({ch:need[i],x:180,adv:true});
    api.ctrl(`<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center" id="lsRack">${rack.map(t=>`<button class="tile" data-i="${t.i}" aria-label="Letter ${t.ch}">${t.ch}</button>`).join('')}</div>
      <button class="big" id="lsDrop">Drop</button><button id="lsKnock">Knock down</button>`);
    const rackBtns=[...document.querySelectorAll('#lsRack .tile')];
    const syncRack=()=>rackBtns.forEach((b,k)=>{const t=rack[k];b.disabled=t.used;b.classList.toggle('sel',st.slider&&st.slider.t===t)});
    const correct=()=>{let n=0;for(let i=0;i<st.stack.length;i++){if(st.stack[i].ch===need[i])n++;else break}return n};
    const report=()=>{const c=correct(),done=c===len&&st.stack.length===len;api.report({p:c/len,done,len});return done};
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
    syncRack();
    const drawBlock=(g,ch,x,y,adv,tint)=>{g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x-BW/2+3,y+4,BW,BH);
      g.fillStyle=adv?'#e0b066':tint||'#c98a4a';rrect(g,x-BW/2,y,BW,BH,5);g.fill();g.lineWidth=3;g.strokeStyle='#7a4a22';g.stroke();
      g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x-BW/2+4,y+3,BW-8,4);
      g.fillStyle='#3b2410';g.font='26px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,x,y+BH/2+2);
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
        sky(g,'#7ec8e8','#d7f0f2');
        g.fillStyle='#3aa0c4';g.fillRect(0,330+st.camY*.3,W,60);g.fillStyle='#62bfd8';for(let x=0;x<W;x+=24)g.fillRect(x+(t*20%24),340+st.camY*.3,10,2);
        g.save();g.translate(0,st.camY);
        g.fillStyle='#ecd08a';g.fillRect(0,BASE+30,W,200);g.fillStyle='#d9b866';for(let i=0;i<40;i++)g.fillRect((i*73)%W,BASE+40+(i*37)%120,3,2);
        /* pedestal */
        g.fillStyle='#7fb03c';g.fillRect(168,BASE+2,8,30);g.fillRect(184,BASE+2,8,30);g.fillStyle='#5d8a2a';g.fillRect(166,BASE+12,28,3);
        g.fillStyle='#8a6239';rrect(g,180-PLW/2,BASE,PLW,10,3);g.fill();g.fillStyle='#a87a4a';g.fillRect(180-PLW/2+3,BASE+1,PLW-6,2);
        /* tower with sway */
        st.stack.forEach((bk,i)=>{const x=ex(i),y=topY(i+1),tilt=Math.atan(((i?off(i)-off(i-1):off(0)))/BH)*.8;
          g.save();g.translate(x,y+BH/2);g.rotate(tilt);drawBlock(g,bk.ch,0,-BH/2,bk.adv,bk.ch!==need[i]&&i<len?'#c27a5a':null);g.restore()});
        if(st.slider&&api.live()){const y=topY(st.stack.length)-110,x=sliderX();g.strokeStyle='rgba(255,255,255,.5)';g.setLineDash([4,6]);g.beginPath();g.moveTo(x,y+BH);g.lineTo(x,topY(st.stack.length));g.stroke();g.setLineDash([]);drawBlock(g,st.slider.ch,x,y)}
        if(st.fall)drawBlock(g,st.fall.ch,st.fall.x,st.fall.y);
        st.debris.forEach(d=>{g.save();g.translate(d.x,d.y+BH/2);g.rotate(d.rot);drawBlock(g,d.ch,0,-BH/2);g.restore()});
        g.restore();
        /* word banner */
        const hidden=o.hide&&t>5,cw=Math.min(30,(W-24)/len),x0=(W-cw*len)/2,c=correct();
        g.fillStyle='rgba(10,32,25,.82)';rrect(g,x0-8,10,cw*len+16,44,10);g.fill();
        for(let i=0;i<len;i++){const lv=len-1-i,placed=st.stack[lv],ok=placed&&placed.ch===need[lv],bad=placed&&!ok;
          g.fillStyle=ok?'#7fe08a':bad?'#ff6b5b':'#f6ead0';g.font=`${Math.round(cw*.85)}px "Lilita One",sans-serif`;g.textAlign='center';g.textBaseline='middle';
          g.fillText(hidden&&!placed?'?':(bad?placed.ch:word[i]),x0+cw*i+cw/2,33)}
        g.fillStyle='rgba(246,234,208,.75)';g.font='700 12px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText('Reads top to bottom: build from the last letter up',W/2,62);
        if(st.risk>.55&&api.live()){g.fillStyle='#ff6b5b';g.font='700 16px "Pixelify Sans",sans-serif';g.textAlign='center';{let top=st.stack.length-1,dir=0;for(let j=Math.max(advN,0);j<=top;j++)dir+=ex(j)-(j===0?180:ex(j-1));g.fillText(dir>0?'Leaning right!':'Leaning left!',W/2,86)}}
        if(c<st.stack.length&&api.live()){g.fillStyle='#ffd77a';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText('Wrong letter: knock it down to fix it',W/2,106)}
        if(st.flash){api.status(st.flash);st.flash=''}
        if(!st.slider&&!st.fall&&api.live()&&st.stack.length<len){g.fillStyle='rgba(10,32,25,.75)';rrect(g,W/2-110,H-44,220,32,10);g.fill();g.fillStyle='#f0d48a';g.font='700 16px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText('Pick your next letter',W/2,H-27)}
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
      if(inZone&&!dup){st.f=Math.min(1.12,st.f+.12*(1-.25*st.f));st.lastPass=ps;SFX.good();st.hint='Good!';st.hintT=.6;for(let i=0;i<14;i++)st.parts.push({x:180+(Math.random()-.5)*50,y:GROUND-20,vx:(Math.random()-.5)*80,vy:-160-Math.random()*200,l:1})}
      else{st.f=Math.max(0,st.f-.045);st.lastPass=ps;SFX.bad();st.hint=inZone&&dup?'Too much!':'Smothered';st.hintT=.8;for(let i=0;i<8;i++)st.smoke.push({x:180+(Math.random()-.5)*60,y:GROUND-30-st.f*120,vx:(Math.random()-.5)*30,vy:-40-Math.random()*40,r:10+Math.random()*10,l:1})}};
    $('frStoke').onclick=e=>{e.currentTarget.blur();stoke()};api.on('pointerdown',stoke);api.key(k=>{if(k===' '||k==='Enter')stoke()});
    const flamePoly=(g,base,hgt,wid,col,t,k)=>{g.fillStyle=col;g.beginPath();g.moveTo(180-wid,base);
      for(let i=0;i<=12;i++){const u=i/12,x=180-wid+u*wid*2,env=Math.sin(u*Math.PI),nz=Math.sin(t*9+i*1.7+k)*.18+Math.sin(t*13+i*2.9)*.12;g.lineTo(x+Math.sin(t*6+i)*4,base-hgt*env*(.75+nz)*(i%2?1:.72))}
      g.closePath();g.fill()};
    return{
      frame(t,dt){
        const g=api.g;
        if(t>=0&&!api.over()){st.f=Math.max(0,st.f-dt*(.02+.016*st.f));if(st.f>=.9&&st.snapT<0){st.b=Math.min(1,st.b+dt/6);if(st.b>=1){st.snapT=t;SFX.win();report();api.finish()}}report()}
        st.peak=Math.max(st.peak,st.f);
        sky(g,'#2b1b48','#e0784a');
        g.fillStyle='#f4c07a';g.beginPath();g.arc(70,330,26,0,7);g.fill();
        g.fillStyle='#1a3a4a';g.fillRect(0,350,W,70);g.fillStyle='#2b5a6a';for(let x=0;x<W;x+=22)g.fillRect(x+(t*14%22),360,9,2);
        g.fillStyle='#6a4a2a';g.fillRect(0,GROUND-10,W,H-GROUND+10);g.fillStyle='#8a6038';g.fillRect(0,GROUND-10,W,6);
        /* posts and rope */
        [[44],[316]].forEach(([x])=>{g.fillStyle='#4e3520';g.fillRect(x-7,ROPE-40,14,GROUND-ROPE+30);g.fillStyle='#6b4a2b';g.fillRect(x-7,ROPE-40,5,GROUND-ROPE+30)});
        const burnt=st.b,snapped=st.snapT>=0,drop=snapped?Math.min(1,(t-st.snapT)*2):0;
        g.lineWidth=7;g.lineCap='round';
        if(!snapped){g.strokeStyle='#c9a35a';g.beginPath();g.moveTo(44,ROPE);g.quadraticCurveTo(180,ROPE+10,316,ROPE);g.stroke();
          g.strokeStyle=`rgba(40,20,10,${.3+burnt*.7})`;g.lineWidth=7+burnt*2;g.beginPath();g.moveTo(180-18-burnt*14,ROPE+5);g.lineTo(180+18+burnt*14,ROPE+5);g.stroke();
          if(st.f>=.9){g.fillStyle='rgba(255,200,80,.8)';g.beginPath();g.arc(180,ROPE+5,6+Math.sin(t*20)*2,0,7);g.fill()}
          g.strokeStyle='#a8843f';g.lineWidth=2;for(let x=56;x<310;x+=12){g.beginPath();g.moveTo(x,ROPE-2+(x-180)**2/9000*-4+6);g.lineTo(x+6,ROPE+3+6-(x-180)**2/9000*4);g.stroke()}}
        else{g.strokeStyle='#c9a35a';g.lineWidth=7;g.beginPath();g.moveTo(44,ROPE);g.lineTo(44+90*Math.cos(drop*1.3),ROPE+90*Math.sin(drop*1.3));g.stroke();g.beginPath();g.moveTo(316,ROPE);g.lineTo(316-90*Math.cos(drop*1.3),ROPE+90*Math.sin(drop*1.3));g.stroke()}
        /* banner held by the rope: drops when it burns */
        const by=snapped?ROPE-60-drop*0:ROPE-60;
        if(snapped){g.fillStyle='#ff8a2a';rrect(g,110,ROPE-70-drop*40,140,50,8);g.fill();g.fillStyle='#2a1406';g.font='30px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('IMMUNE',180,ROPE-45-drop*40)}
        /* pit */
        g.fillStyle='#3a2a20';g.beginPath();g.ellipse(180,GROUND-6,74,16,0,0,7);g.fill();
        g.fillStyle='#5a3a20';g.fillRect(130,GROUND-20,100,10);g.fillStyle='#7a5030';g.fillRect(130,GROUND-20,100,3);g.fillStyle='#5a3a20';g.save();g.translate(180,GROUND-16);g.rotate(.5);g.fillRect(-50,-5,100,10);g.restore();
        /* flame */
        const fh=20+Math.min(1.12,st.f)*(GROUND-ROPE-10);
        if(st.f>.02){g.globalCompositeOperation='lighter';const gl=g.createRadialGradient(180,GROUND-fh*.35,10,180,GROUND-fh*.35,fh*.8);gl.addColorStop(0,'rgba(255,150,60,.35)');gl.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=gl;g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
          flamePoly(g,GROUND-14,fh,40+st.f*30,'#e8401a',t,0);flamePoly(g,GROUND-14,fh*.78,30+st.f*22,'#ff8a1f',t,1);flamePoly(g,GROUND-14,fh*.5,18+st.f*14,'#ffd34a',t,2);flamePoly(g,GROUND-14,fh*.25,10+st.f*8,'#fff4c0',t,3)}
        st.parts.forEach(p=>{p.vy+=60*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt*.9;g.fillStyle=`rgba(255,${180+Math.random()*60|0},80,${p.l})`;g.fillRect(p.x,p.y,3,3)});st.parts=st.parts.filter(p=>p.l>0);
        if(st.f>.3&&Math.random()<dt*20*st.f)st.parts.push({x:180+(Math.random()-.5)*40,y:GROUND-fh*.6,vx:(Math.random()-.5)*40,vy:-80-Math.random()*90,l:.8});
        st.smoke.forEach(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;s.r+=dt*14;s.l-=dt*.6;g.fillStyle=`rgba(90,90,96,${s.l*.6})`;g.beginPath();g.arc(s.x,s.y,s.r,0,7);g.fill()});st.smoke=st.smoke.filter(s=>s.l>0);
        /* rope target marker */
        if(!snapped){g.strokeStyle='rgba(255,255,255,.35)';g.setLineDash([3,5]);g.beginPath();g.moveTo(80,ROPE+14);g.lineTo(280,ROPE+14);g.stroke();g.setLineDash([])}
        /* stoke meter */
        const mx=40,mw=W-80,my=508,w=win*(1-.15*Math.min(1,st.f));
        g.fillStyle='rgba(10,20,16,.85)';rrect(g,mx-10,my-12,mw+20,36,12);g.fill();
        g.fillStyle='#3a2a20';rrect(g,mx,my,mw,12,6);g.fill();
        const zg=g.createLinearGradient(mx+mw*(.5-w/2),0,mx+mw*(.5+w/2),0);zg.addColorStop(0,'#ff8a1f');zg.addColorStop(.5,'#ffd34a');zg.addColorStop(1,'#ff8a1f');g.fillStyle=zg;rrect(g,mx+mw*(.5-w/2),my,mw*w,12,6);g.fill();
        const m=t>=0&&!api.over()?marker(t):.5;g.fillStyle='#fff';g.beginPath();g.moveTo(mx+mw*m,my-6);g.lineTo(mx+mw*m-7,my-14);g.lineTo(mx+mw*m+7,my-14);g.closePath();g.fill();g.fillRect(mx+mw*m-2,my-6,4,24);
        /* flame + rope gauge */
        g.fillStyle='rgba(10,20,16,.8)';rrect(g,10,70,40,190,10);g.fill();g.fillStyle='#3a2a20';g.fillRect(22,82,16,166);
        const fv=Math.min(1,st.f);g.fillStyle=fv>=.9?'#ffd34a':'#ff8a1f';g.fillRect(22,248-166*fv,16,166*fv);g.fillStyle='#fff';g.fillRect(18,82+166*.1,24,2);
        g.fillStyle='#f6ead0';g.font='700 12px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText('FIRE',30,276);
        g.fillStyle='rgba(10,20,16,.8)';rrect(g,W-110,70,100,40,10);g.fill();g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.fillText('Rope '+Math.round(st.b*100)+'%',W-60,95);
        if(st.hintT>0){st.hintT-=dt;g.globalAlpha=Math.min(1,st.hintT*2);g.fillStyle=st.hint==='Good!'?'#7fe08a':'#ff6b5b';g.font='28px "Lilita One",sans-serif';g.fillText(st.hint,180,GROUND-fh-26>ROPE+40?GROUND-fh-26:ROPE+50);g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== SIMMOTION */
const SIM={
  id:'simmotion',name:'Simmotion',
  rules:'Balls roll down the sculpture and drop out at the bottom left and bottom right. Tap a ball before it hits the sand to catch it, then tap the funnel at the top (or Drop in) to send it back down. You have two hands. A new ball joins every few seconds. Let one hit the sand and you are out. Last one standing wins.',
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
    api.key(k=>{if(k===' '||k==='Enter')dropIn()});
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
        sky(g,'#86cde8','#e5f4ee');
        g.fillStyle='#3aa0c4';g.fillRect(0,402,W,60);
        g.fillStyle='#ecd08a';g.fillRect(0,GROUND,W,H-GROUND);g.fillStyle='#d9b866';for(let i=0;i<30;i++)g.fillRect((i*61)%W,GROUND+6+(i*29)%14,3,2);
        g.fillStyle='#e3c272';g.fillRect(0,462,W,GROUND-462);
        /* frame */
        g.fillStyle='#5a3a20';g.fillRect(14,70,12,GROUND-70);g.fillRect(334,70,12,GROUND-70);g.fillRect(14,70,332,10);
        g.fillStyle='#7a5030';g.fillRect(14,70,4,GROUND-70);g.fillRect(334,70,4,GROUND-70);
        /* rails */
        PATHS.forEach((P,k)=>{g.lineCap='round';g.lineJoin='round';g.strokeStyle='#4e3520';g.lineWidth=14;g.beginPath();P.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]+7):g.moveTo(p[0],p[1]+7));g.stroke();
          g.strokeStyle=k?'#b8874c':'#a5733e';g.lineWidth=8;g.beginPath();P.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]+6):g.moveTo(p[0],p[1]+6));g.stroke()});
        [[30,366],[330,366]].forEach(([x,y])=>{g.fillStyle='#ff8a2a';g.beginPath();g.moveTo(x,y+14);g.lineTo(x+(x<180?-12:12),y+26);g.lineTo(x+(x<180?12:-12),y+26);g.closePath();g.fill()});
        /* funnel */
        g.fillStyle='#8a6239';g.beginPath();g.moveTo(130,30);g.lineTo(230,30);g.lineTo(194,88);g.lineTo(166,88);g.closePath();g.fill();
        g.fillStyle='#a87a4a';g.fillRect(130,30,100,6);g.fillStyle='#3b2410';g.fillRect(166,80,28,8);
        if(st.hands.length&&api.live()){g.strokeStyle=`rgba(255,255,255,${.5+.4*Math.sin(t*8)})`;g.lineWidth=3;g.beginPath();g.arc(FUN.x,FUN.y,FUN.r,0,7);g.stroke()}
        /* flipper */
        g.save();g.translate(180,100);g.rotate(st.flip?.5:-.5);g.fillStyle='#ff8a2a';g.fillRect(-3,-2,6,20);g.restore();
        /* balls */
        st.balls.concat(st.ghosts).forEach(b=>{g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(b.x,b.state==='fall'?GROUND:b.y+9,8,3,0,0,7);g.fill();
          g.fillStyle=b.col;g.beginPath();g.arc(b.x,b.y,9,0,7);g.fill();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=2;g.stroke();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.arc(b.x-3,b.y-3,3,0,7);g.fill();
          if(b.state!=='track'&&api.live()){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2;g.beginPath();g.arc(b.x,b.y,16+Math.sin(t*14)*2,0,7);g.stroke()}});
        /* hands */
        for(let i=0;i<2;i++){const x=W/2-34+i*68,y=H-16;g.fillStyle='rgba(10,20,16,.7)';g.beginPath();g.arc(x,y-6,20,Math.PI,0);g.fill();if(st.hands[i]){g.fillStyle=st.hands[i];g.beginPath();g.arc(x,y-12,9,0,7);g.fill()}}
        g.fillStyle='rgba(10,32,25,.8)';rrect(g,W-122,8,114,30,9);g.fill();g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Balls '+(st.balls.length+st.hands.length),W-65,24);
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);g.fillStyle=st.flash==='Hands full'?'#ff6b5b':'#fff';g.font='26px "Lilita One",sans-serif';g.fillText(st.flash,W/2,150);g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== DIG-UP PUZZLE */
const DIG={
  id:'dig-puzzle',name:'Dig-up Puzzle',
  rules:'Your puzzle pieces are buried in the sand. Rub the sand away to uncover them: once a piece is mostly showing it jumps out. When you have them all, drag each piece onto the board. Tap a piece to turn it. A piece only locks in when it is in the right spot and the right way up.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:180,min:30,max:900},
    {id:'grid',label:'Puzzle size',type:'select',def:'3x3',opts:['3x3','4x4']},
    {id:'depth',label:'Sand depth',type:'select',def:'normal',opts:['shallow','normal','deep']},
    {id:'adv',label:'Advantage: 2 pieces already on the board',type:'check',def:false}],
  botTime:o=>(o.grid==='4x4'?120:85)*(({shallow:.85,normal:1,deep:1.2})[o.depth]||1),
  label:(p,s)=>s.done?'Puzzle solved':s.phase==='dig'?'Dug '+(s.found||0)+'/'+(s.total||9):'Placed '+(s.placed||0)+'/'+(s.total||9),
  mount(api){
    const o=api.opts,N=o.grid==='4x4'?4:3,r=mkRng(api.seed),S=270,PS=S/N,total=N*N;
    const ERASE=({shallow:.34,normal:.2,deep:.12})[o.depth]||.2;
    /* puzzle picture: a tribal sunset emblem, clearly one way up */
    const img=document.createElement('canvas');img.width=S;img.height=S;
    {const g=img.getContext('2d');const gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'#3b1f5a');gr.addColorStop(.45,'#ff7a3a');gr.addColorStop(.62,'#ffd06a');g.fillStyle=gr;g.fillRect(0,0,S,S);
      g.fillStyle='#ffe9a8';g.beginPath();g.arc(190,160,46,0,7);g.fill();
      g.fillStyle='#1f6f8a';g.fillRect(0,175,S,95);g.fillStyle='#4fb3cf';for(let y=185;y<270;y+=12)for(let x=(y%24);x<S;x+=34)g.fillRect(x,y,18,3);
      g.fillStyle='#e3c272';g.beginPath();g.ellipse(90,232,110,34,0,0,7);g.fill();
      g.strokeStyle='#3b2410';g.lineWidth=9;g.beginPath();g.moveTo(70,226);g.quadraticCurveTo(60,150,92,92);g.stroke();
      g.fillStyle='#1d5424';[[-2.6,70],[-1.9,64],[-1.2,58],[-.5,66],[.2,56]].forEach(([a,l])=>{g.save();g.translate(92,92);g.rotate(a);g.beginPath();g.ellipse(l/2,0,l/2,9,0,0,7);g.fill();g.restore()});
      g.fillStyle='#6b4a2b';g.fillRect(218,150,8,80);g.fillStyle='#ff8a1f';g.beginPath();g.moveTo(222,118);g.quadraticCurveTo(238,140,222,152);g.quadraticCurveTo(206,140,222,118);g.fill();g.fillStyle='#ffd34a';g.beginPath();g.arc(222,142,6,0,7);g.fill();
      g.fillStyle='#fff';g.font='54px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle='#3b1f5a';g.strokeText('BPG',135,44);g.fillText('BPG',135,44);
      g.strokeStyle='#3b2410';g.lineWidth=6;g.strokeRect(3,3,S-6,S-6)}
    const pieces=[];for(let i=0;i<total;i++){const c=document.createElement('canvas');c.width=PS;c.height=PS;const g=c.getContext('2d');g.drawImage(img,(i%N)*PS,Math.floor(i/N)*PS,PS,PS,0,0,PS,PS);g.strokeStyle='rgba(59,36,16,.9)';g.lineWidth=3;g.strokeRect(1.5,1.5,PS-3,PS-3);
      pieces.push({i,c,rot:Math.floor(r()*4),x:0,y:0,bx:0,by:0,found:false,locked:false,anim:0})}
    const BX=(W-S)/2,BY=46;
    const advIdx=o.adv?[0,total-1]:[];
    advIdx.forEach(i=>{const p=pieces[i];p.found=p.locked=true;p.rot=0;p.x=BX+(i%N)*PS;p.y=BY+Math.floor(i/N)*PS});
    /* bury the rest at seeded spots that don't overlap */
    const D=Math.min(PS,88),placed=[];
    pieces.filter(p=>!p.found).forEach(p=>{for(let k=0;k<400;k++){const x=16+r()*(W-32-D),y=70+r()*(H-150-D);if(placed.every(q=>Math.abs(q[0]-x)>D+6||Math.abs(q[1]-y)>D+6)||k>380){p.bx=x;p.by=y;placed.push([x,y]);break}}});
    const sand=document.createElement('canvas');sand.width=W;sand.height=H;
    {const g=sand.getContext('2d');g.fillStyle='#e8c97e';g.fillRect(0,0,W,H);const rr=mkRng(api.seed+9);for(let i=0;i<2600;i++){g.fillStyle=rr()<.5?'#d9b866':'#f3dc9c';g.fillRect(rr()*W,rr()*H,2,2)}for(let i=0;i<18;i++){g.fillStyle='rgba(180,140,70,.25)';g.beginPath();g.ellipse(rr()*W,rr()*H,30+rr()*40,8+rr()*10,rr()*3,0,7);g.fill()}}
    const sg=sand.getContext('2d',{willReadFrequently:true});
    const st={phase:pieces.every(p=>p.found)?'build':'dig',last:null,drag:null,checkT:0,flash:'',flashT:0,doneT:-1};
    api.ctrl(`<p class="note" id="dgNote"></p>`);
    const counts=()=>({found:pieces.filter(p=>p.found).length,placed:pieces.filter(p=>p.locked).length});
    const report=()=>{const c=counts(),done=c.placed===total;api.report({p:done?1:(c.found/total)*.5+(c.placed/total)*.5,done,phase:st.phase,found:c.found,placed:c.placed,total});
      $('dgNote').textContent=st.phase==='dig'?`Rub the sand: ${c.found} of ${total} pieces found`:`Drag pieces onto the board, tap to turn: ${c.placed} of ${total} placed`;return done};
    report();
    const startBuild=()=>{st.phase='build';let k=0;const loose=pieces.filter(p=>!p.locked);for(let i=loose.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[loose[i],loose[j]]=[loose[j],loose[i]]}loose.forEach(p=>{if(p.locked)return;const col=k%4,row=Math.floor(k/4);p.x=14+col*86+r()*6;p.y=BY+S+22+row*(PS*.72+8);k++});SFX.win();st.flash='All found! Build it';st.flashT=1.4;report()};
    const rub=(x,y)=>{sg.save();sg.globalCompositeOperation='destination-out';const gr=sg.createRadialGradient(x,y,4,x,y,26);gr.addColorStop(0,`rgba(0,0,0,${ERASE})`);gr.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=gr;sg.beginPath();sg.arc(x,y,26,0,7);sg.fill();sg.restore()};
    const checkFound=()=>{pieces.forEach(p=>{if(p.found)return;const d=sg.getImageData(Math.round(p.bx),Math.round(p.by),Math.round(D),Math.round(D)).data;let a=0,n=0;for(let i=3;i<d.length;i+=16){a+=d[i];n++}if(a/n/255<.38){p.found=true;p.anim=1;SFX.good();report()}});if(pieces.every(p=>p.found)&&st.phase==='dig')startBuild()};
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
    return{
      frame(t,dt){
        const g=api.g;
        if(st.phase==='dig'&&api.live()){st.checkT-=dt;if(st.checkT<=0){st.checkT=.18;checkFound()}}
        if(st.phase==='dig'){
          g.fillStyle='#b8955a';g.fillRect(0,0,W,H);
          pieces.forEach(p=>{if(p.found)return;g.save();g.translate(p.bx+D/2,p.by+D/2);g.rotate(p.rot*Math.PI/2);g.drawImage(p.c,-D/2,-D/2,D,D);g.restore()});
          g.drawImage(sand,0,0,W,H);
          pieces.forEach(p=>{if(!p.anim)return;p.anim=Math.max(0,p.anim-dt*1.6);const k=1-p.anim;g.globalAlpha=p.anim;g.save();g.translate(p.bx+D/2,p.by+D/2-k*60);g.rotate(p.rot*Math.PI/2+k*3);g.drawImage(p.c,-D/2,-D/2,D,D);g.restore();g.globalAlpha=1});
          const c=counts();g.fillStyle='rgba(10,32,25,.82)';rrect(g,10,10,W-20,40,10);g.fill();
          for(let i=0;i<total;i++){const x=W/2-(total*16)/2+i*16+8;g.fillStyle=i<c.found?'#ffd34a':'rgba(255,255,255,.25)';g.beginPath();g.arc(x,30,6,0,7);g.fill()}
        }else{
          sky(g,'#2f6a54','#173e31');
          g.fillStyle='#e3c272';g.fillRect(BX-10,BY-10,S+20,S+20);g.fillStyle='#8a6239';g.fillRect(BX-6,BY-6,S+12,S+12);g.fillStyle='#3b2a18';g.fillRect(BX,BY,S,S);
          g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;for(let i=1;i<N;i++){g.beginPath();g.moveTo(BX+i*PS,BY);g.lineTo(BX+i*PS,BY+S);g.moveTo(BX,BY+i*PS);g.lineTo(BX+S,BY+i*PS);g.stroke()}
          g.globalAlpha=.07;g.drawImage(img,BX,BY);g.globalAlpha=1;
          pieces.forEach(p=>{if(!p.found)return;const big=p.locked||(st.drag&&st.drag.p===p&&st.drag.big),sz=big?PS:PS*.72;
            g.save();g.translate(p.x+sz/2,p.y+sz/2);g.rotate(p.rot*Math.PI/2);if(!p.locked){g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=8;g.shadowOffsetY=3}g.drawImage(p.c,-sz/2,-sz/2,sz,sz);g.restore()});
          g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Drag onto the board · tap to turn',W/2,22);
        }
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);g.fillStyle='#fff';g.font='28px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=5;g.strokeStyle='rgba(0,0,0,.5)';g.strokeText(st.flash,W/2,H/2);g.fillText(st.flash,W/2,H/2);g.globalAlpha=1}
      }
    };
  }
};

/* =========================================================== SHAD'S 5 OUNCES */
const OUNCE={
  id:'five-ounces',name:"Shad's 5 Ounces",
  rules:"Your cup on the left is partly full. Hold Pour to fill the cup on the right, and let go to stop. No measuring marks: just your eyes. When it looks right, press Pour it in to tip it into your first cup. Get it as close to the top as you can. Spill over and you lose. Closest to full without going over wins.",
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:60,min:20,max:300},
    {id:'shape',label:'Cup shapes',type:'select',def:'different',opts:['same','different']},
    {id:'speed',label:'Pour speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: slower pour, easier to stop on time',type:'check',def:false}],
  noTime:true,
  score:s=>s.fail?-1-(s.over||0):s.done?1+(s.frac||0):0,
  label:(p,s)=>s.fail?'Overflowed!':s.done?Math.round((s.frac||0)*100)+'% full':'Pouring…',
  endText:y=>y.fail?'Overflow!':y.frac>=.985?'Perfect pour!':Math.round((y.frac||0)*100)+'% full',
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
    const down=e=>{e.preventDefault();if(api.live()&&st.phase==='fill'){st.pouring=true;try{pb.setPointerCapture(e.pointerId)}catch(_){}}};
    const up=()=>{st.pouring=false};
    pb.addEventListener('pointerdown',down);['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(t=>pb.addEventListener(t,up));
    pb.addEventListener('contextmenu',e=>e.preventDefault());
    api.on('pointerdown',e=>{if(api.live()&&st.phase==='fill')st.pouring=true});api.on('pointerup',up);api.on('pointercancel',up);
    const pourIn=()=>{if(!api.live()||st.phase!=='fill'||st.vb<=0)return;st.pouring=false;st.phase='transfer';st.tr=0;st.vb0=st.vb;SFX.drop()};
    ib.onclick=e=>{e.currentTarget.blur();pourIn()};
    api.key(k=>{if(k===' ')st.pouring=api.live()&&st.phase==='fill';if(k==='Enter')pourIn()});
    api.keyUp(k=>{if(k===' ')st.pouring=false});
    api.report({p:0});
    const cupPath=(g,c,ox,oy)=>{g.beginPath();g.moveTo(ox-c.rt,oy-c.h);g.lineTo(ox-c.rb,oy);g.lineTo(ox+c.rb,oy);g.lineTo(ox+c.rt,oy-c.h)};
    const drawCup=(g,c,ox,oy,vol,glass)=>{
      g.save();cupPath(g,c,ox,oy);g.closePath();g.fillStyle='rgba(220,240,255,.16)';g.fill();g.clip();
      const lv=c.level(Math.min(vol,c.cap));if(lv>0){const y=oy-lv;g.fillStyle='#efe6cf';g.fillRect(ox-c.rt-4,y,c.rt*2+8,lv+2);g.fillStyle='#fffaf0';g.fillRect(ox-c.rt-4,y,c.rt*2+8,3);g.fillStyle='rgba(200,185,150,.35)';g.fillRect(ox+c.rb*.4,y+4,c.rt*.5,lv)}
      g.restore();
      g.lineWidth=4;g.strokeStyle=glass||'rgba(255,255,255,.85)';cupPath(g,c,ox,oy);g.stroke();
      g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=3;g.beginPath();g.moveTo(ox-c.rt+10,oy-c.h+12);g.lineTo(ox-c.rb+8,oy-10);g.stroke();
      g.fillStyle='rgba(255,255,255,.85)';g.fillRect(ox-c.rb-2,oy-2,c.rb*2+4,5)};
    const finish=()=>{const frac=st.va/A.cap;if(frac>1.0005){st.res='over';api.report({fail:true,over:frac-1});SFX.bad();setTimeout(()=>api.fail(),500)}else{st.res='ok';api.report({done:true,frac,p:frac});SFX.win();setTimeout(()=>api.finish(),500)}};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){
          if(st.phase==='fill'){
            if(st.pouring){st.vb=Math.min(B.cap,st.vb+rate*dt);if(Math.random()<.6)st.drops.push({x:B.x+(Math.random()-.5)*6,y:130,vy:200})}
            if(t>=api.limit-3.2&&!st.warn){st.warn=true;if(st.vb>0){pourIn();api.status('Time! Pouring it in')}}
          }else if(st.phase==='transfer'){
            st.tr+=dt/2.6;const k=Math.min(1,st.tr),u=clamp((k-.42)/.4,0,1),moved=st.vb0*u;if(st.va0==null)st.va0=st.va;st.vb=st.vb0-moved;st.va=st.va0+moved;
            if(st.va>A.cap)st.spill=Math.min(1,st.spill+dt*2);
            if(k>=1){st.phase='done';st.back=0;finish()}
          }
        }
        /* scene */
        sky(g,'#6fc0e0','#e2f3f0');
        g.fillStyle='#3aa0c4';g.fillRect(0,300,W,40);
        g.fillStyle='#8a6239';g.fillRect(0,BOT,W,H-BOT);g.fillStyle='#a87a4a';g.fillRect(0,BOT,W,8);g.fillStyle='#6b4a2b';for(let x=0;x<W;x+=40)g.fillRect(x,BOT+8,2,H-BOT);
        g.fillStyle='#f6ead0';g.font='26px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText("Shad's 5 Ounces",W/2,30);
        /* jug */
        const tilt=st.pouring?-.9:-.2;g.save();g.translate(B.x+50,100);g.rotate(tilt);
        g.fillStyle='#c97a3a';rrect(g,-8,-40,46,58,10);g.fill();g.fillStyle='#a85f28';g.fillRect(-8,-6,46,8);g.strokeStyle='#c97a3a';g.lineWidth=7;g.beginPath();g.arc(42,-12,14,-1.2,1.2);g.stroke();
        g.fillStyle='#c97a3a';g.beginPath();g.moveTo(-8,-38);g.lineTo(-22,-46);g.lineTo(-8,-26);g.fill();g.restore();
        if(st.pouring){g.fillStyle='#efe6cf';const top=90,bot=BOT-B.level(st.vb);g.fillRect(B.x-2.5+Math.sin(t*30)*.8,top,5,Math.max(0,bot-top))}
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
          g.lineWidth=4;g.strokeStyle='rgba(255,255,255,.85)';g.beginPath();g.moveTo(poly[0][0],poly[0][1]);g.lineTo(poly[1][0],poly[1][1]);g.lineTo(poly[2][0],poly[2][1]);g.lineTo(poly[3][0],poly[3][1]);g.stroke();
          if(st.phase==='transfer'&&st.vb>1&&k>.42){const lip=poly[0],sy=BOT-A.level(Math.min(st.va,A.cap));g.fillStyle='#efe6cf';g.fillRect(lip[0]-3,lip[1],6,Math.max(0,sy-lip[1]))}
        }
        g.fillStyle='rgba(10,32,25,.75)';rrect(g,A.x-44,BOT+18,88,26,8);g.fill();rrect(g,B.x-44,BOT+18,88,26,8);g.fill();
        g.fillStyle='#f6ead0';g.font='700 14px "Pixelify Sans",sans-serif';g.fillText('Fill this',A.x,BOT+31);g.fillText('Pour cup',B.x,BOT+31);
      }
    };
  }
};

/* =========================================================== POLE BALANCE */
const POLE={
  id:'pole-balance',name:'Pole Balance',
  rules:'You are standing on a pole above the water. Hold Left or Right (or the arrow keys, or press and hold either side of the screen) to lean against the tilt. The wind picks up the longer you last. Small, steady corrections work best. Lean too far and you fall. Last one standing wins.',
  settings:[
    {id:'time',label:'Time limit (seconds)',type:'number',def:150,min:30,max:900},
    {id:'diff',label:'Wind',type:'select',def:'normal',opts:['calm','normal','stormy']},
    {id:'adv',label:'Advantage: wider safe zone for the first 30 seconds',type:'check',def:false}],
  survival:true,
  label:(p,s)=>s.fail?'Fell at '+fmt(s.at||0):s.done?'Survived':'Balancing',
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
        /* scene */
        sky(g,'#7ec8e8','#cdeff2');
        g.fillStyle='#2b8fb8';g.fillRect(0,420,W,H-420);g.fillStyle='#5fc0dc';for(let y=430;y<H;y+=16)for(let x=((y/16)%2)*20;x<W;x+=40)g.fillRect(x+(t*20%40),y,18,2);
        g.fillStyle='#6b4a2b';g.fillRect(170,330,20,H-330);g.fillStyle='#8a6239';g.fillRect(170,330,6,H-330);g.fillStyle='#5a3a20';rrect(g,150,322,60,12,4);g.fill();
        /* castaway */
        const drop=st.fell?Math.min(260,st.fallT*st.fallT*300):0;
        g.save();g.translate(180,322+drop);g.rotate(st.th);
        g.strokeStyle='#3b2410';g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(-8,0);g.lineTo(-4,-46);g.moveTo(8,0);g.lineTo(4,-46);g.stroke();
        g.fillStyle='#2f6ea8';rrect(g,-14,-56,28,16,4);g.fill();
        g.fillStyle='#ff8a2a';rrect(g,-15,-98,30,44,8);g.fill();
        const arm=-.15+(st.w||0)*.25;g.strokeStyle='#e8b088';g.lineWidth=6;g.beginPath();g.moveTo(-12,-90);g.lineTo(-52,-88+arm*30);g.moveTo(12,-90);g.lineTo(52,-88-arm*30);g.stroke();
        g.fillStyle='#e8b088';g.beginPath();g.arc(0,-114,15,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(0,-120,15,Math.PI,0);g.fill();g.fillStyle='#ff6b5b';g.fillRect(-16,-122,32,5);
        g.fillStyle='#2a1406';g.fillRect(-6,-115,3,3);g.fillRect(4,-115,3,3);
        g.restore();
        if(st.fell&&drop>=90){g.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<10;i++){g.beginPath();g.arc(180+(i-5)*9,420-Math.abs(Math.sin(i+st.fallT*6))*16,4,0,7);g.fill()}}
        /* meter */
        const L=lim(Math.max(0,t)),cx=W/2,cy=110,R=76;
        g.fillStyle='rgba(10,32,25,.8)';rrect(g,cx-100,42,200,86,14);g.fill();
        g.lineWidth=12;g.lineCap='butt';g.strokeStyle='#ff6b5b';g.beginPath();g.arc(cx,cy,R-20,-Math.PI/2-1.1,-Math.PI/2+1.1);g.stroke();
        g.strokeStyle='#7fe08a';g.beginPath();g.arc(cx,cy,R-20,-Math.PI/2-L*1.1/.82,-Math.PI/2+L*1.1/.82);g.stroke();
        const a=-Math.PI/2+clamp(st.th/.82*1.1,-1.3,1.3);g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*(R-10),cy+Math.sin(a)*(R-10));g.stroke();
        if(st.gust&&api.live()){g.fillStyle='rgba(255,255,255,.85)';g.font='700 14px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(st.gust>0?'Wind  ➜':'⬅  Wind',cx,cy+8)}
        if(o.adv&&t<30&&t>=0&&api.live()){g.fillStyle='#ffd77a';g.font='700 13px "Pixelify Sans",sans-serif';g.fillText('Wide zone: '+Math.ceil(30-t)+'s',cx,148)}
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
    if(o.adv)st.checkpoint=[sx,sy];
    api.ctrl(`<p class="note">Drag or use the arrow keys to tilt. The ball rolls the opposite way.</p>`);
    api.on('pointerdown',e=>{const [x,y]=local(e);st.joy={ox:x,oy:y,x,y}});
    api.on('pointermove',e=>{if(!st.joy)return;const [x,y]=local(e);st.joy.x=x;st.joy.y=y});
    const endJ=()=>{st.joy=null};api.on('pointerup',endJ);api.on('pointercancel',endJ);
    const map={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d'};
    api.key(k=>{if(map[k])st.keys[map[k]]=true});api.keyUp(k=>{if(map[k])st.keys[map[k]]=false});
    const report=done=>api.report({p:done?1:Math.min(.98,st.best/(path.length-1)),done});
    report(false);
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
        g.fillStyle='#173e31';g.fillRect(0,0,W,H);
        const tl=st.tilt||[0,0];g.fillStyle='rgba(0,0,0,.35)';g.fillRect(X0-tl[0]*6+4,Y0-tl[1]*6+6,cell*C,cell*Rw);
        g.fillStyle='#c8a56a';g.fillRect(X0,Y0,cell*C,cell*Rw);
        if(tl[0]||tl[1]){const gr=g.createLinearGradient(X0+cell*C/2-tl[0]*cell*C/2,Y0+cell*Rw/2-tl[1]*cell*Rw/2,X0+cell*C/2+tl[0]*cell*C/2,Y0+cell*Rw/2+tl[1]*cell*Rw/2);gr.addColorStop(0,'rgba(0,0,0,.16)');gr.addColorStop(1,'rgba(255,255,255,.12)');g.fillStyle=gr;g.fillRect(X0,Y0,cell*C,cell*Rw)}
        g.fillStyle='rgba(120,80,40,.12)';for(let i=0;i<60;i++)g.fillRect(X0+((i*97)%(cell*C)),Y0+((i*53)%(cell*Rw)),cell*.6,2);
        g.fillStyle='rgba(255,138,42,.25)';const [s0x,s0y]=ctr(path[0][0],path[0][1]);g.beginPath();g.arc(s0x,s0y,cell*.34,0,7);g.fill();
        if(o.adv){const [mx,my]=ctr(path[midI][0],path[midI][1]);g.strokeStyle='rgba(255,215,122,.8)';g.lineWidth=2;g.setLineDash([4,4]);g.beginPath();g.arc(mx,my,cell*.34,0,7);g.stroke();g.setLineDash([])}
        const showAll=o.holes!=='hidden'||t<3;
        holes.forEach(h=>{if(!showAll&&!st.seen.has(h))return;g.fillStyle='#1b120a';g.beginPath();g.arc(h[0],h[1],HR,0,7);g.fill();g.strokeStyle='#7a5a30';g.lineWidth=2;g.stroke()});
        if(o.holes==='hidden'&&t>=0&&t<3&&api.live()){g.fillStyle='#ffd77a';g.font='700 16px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText('Memorize the holes! '+Math.ceil(3-t),W/2,H-12)}
        g.fillStyle='#6b4a2b';walls.forEach(([x,y,w,h])=>g.fillRect(x,y,w,h));g.fillStyle='#8a6239';walls.forEach(([x,y,w,h])=>g.fillRect(x,y,w,Math.min(h,3)));
        g.fillStyle='#5a3a20';g.fillRect(goal[0]-1,goal[1]-cell*.32,3,cell*.5);g.fillStyle='#ff8a2a';g.beginPath();g.moveTo(goal[0]+2,goal[1]-cell*.32);g.lineTo(goal[0]+cell*.28,goal[1]-cell*.22);g.lineTo(goal[0]+2,goal[1]-cell*.12);g.fill();
        const fs=st.fall>0?Math.max(.1,st.fall/.7):1,bx=st.fall>0?st.fx+(st.x-st.fx)*fs:st.x,by=st.fall>0?st.fy+(st.y-st.fy)*fs:st.y;
        g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.arc(bx+2,by+3,BR*fs,0,7);g.fill();
        const gr=g.createRadialGradient(bx-BR*.4,by-BR*.4,1,bx,by,BR*fs);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#9aa3a8');g.fillStyle=gr;g.beginPath();g.arc(bx,by,BR*fs,0,7);g.fill();
        if(st.joy){g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=2;g.beginPath();g.arc(st.joy.ox,st.joy.oy,45,0,7);g.stroke();g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.arc(st.joy.ox+clamp(st.joy.x-st.joy.ox,-45,45),st.joy.oy+clamp(st.joy.y-st.joy.oy,-45,45),14,0,7);g.fill()}
        g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(Math.round(Math.min(.98,st.best/(path.length-1))*100)+'% of the way',W/2,24);
      }
    };
  }
};

const LIVE={};
const botLive=(b)=>LIVE[b.n]||{p:0};
/* =========================================================== SNACK ATTACK (shared board) */
const SNACK={
  id:'snack-attack',name:'Snack Attack',
  rules:'Everyone shares one beach and food falls from the sky. Slide your cup left and right (drag, or the arrow keys) to catch it. Other cups block your way, so hop over them: tap a Hop button, or press Up or Space to hop the way you are facing. You can catch things in mid-air too. Coconuts and bananas are 1 point, fish 2, golden coconuts 5. Catch a boulder and you are stunned for a few seconds. Most points when time runs out wins.',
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
    const icon=(g,type,x,y)=>{
      if(type==='rock'){g.fillStyle='#6e726c';g.beginPath();g.arc(x,y,13,0,7);g.fill();g.fillStyle='#8f948b';g.beginPath();g.arc(x-4,y-4,6,0,7);g.fill();return}
      if(type==='coco'||type==='gold'){g.fillStyle=type==='gold'?'#ffd34a':'#6b4423';g.beginPath();g.arc(x,y,11,0,7);g.fill();g.fillStyle=type==='gold'?'#fff4b0':'#8a5a2b';g.beginPath();g.arc(x-3,y-3,4,0,7);g.fill();return}
      if(type==='banana'){g.strokeStyle='#ffd23a';g.lineWidth=7;g.lineCap='round';g.beginPath();g.arc(x,y-8,12,.4,2.7);g.stroke();return}
      g.fillStyle='#4fb3ff';g.beginPath();g.ellipse(x,y,13,7,0,0,7);g.fill();g.beginPath();g.moveTo(x+10,y);g.lineTo(x+19,y-7);g.lineTo(x+19,y+7);g.fill()};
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
        sky(g,'#7ec8e8','#f3e2b0');
        g.fillStyle='#3aa0c4';g.fillRect(0,360,W,50);g.fillStyle='#ecd08a';g.fillRect(0,410,W,H-410);
        if(t>=0)for(const d of drops){if(d.gone||t<d.t)continue;const y=yOf(d,t);if(y<-20)continue;icon(g,d.type,d.x,y)}
        P.forEach(p=>{const lf=lift(p);if(lf){g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(p.x,CY+30,CW*(1-lf/140),5,0,0,7);g.fill()}g.save();g.translate(p.x,CY-lf);if(p.stun>0)g.globalAlpha=.5+.3*Math.sin(t*20);
          g.fillStyle='#6b4423';g.beginPath();g.moveTo(-CW,0);g.quadraticCurveTo(-CW,28,0,28);g.quadraticCurveTo(CW,28,CW,0);g.closePath();g.fill();
          g.fillStyle=p.col;g.fillRect(-CW,-4,CW*2,7);
          if(p.shield){g.strokeStyle='rgba(127,224,138,.8)';g.lineWidth=3;g.beginPath();g.arc(0,8,CW+8,Math.PI*1.05,Math.PI*1.95);g.stroke()}
          g.globalAlpha=1;g.fillStyle=p.col;g.font='700 12px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(p.me?'You':p.n,0,42);g.restore()});
        st.pops.forEach(p=>{p.l-=dt;p.y-=40*dt;g.globalAlpha=Math.max(0,p.l);g.fillStyle=p.c;g.font='20px "Lilita One",sans-serif';g.textAlign='center';g.fillText(p.txt,p.x,p.y)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        g.fillStyle='rgba(10,32,25,.8)';rrect(g,8,8,W-16,34,10);g.fill();g.font='700 14px "Pixelify Sans",sans-serif';g.textBaseline='middle';
        P.forEach((p,i)=>{g.fillStyle=p.col;g.textAlign='center';g.fillText(`${p.me?'You':p.n} ${p.pts}`,8+(W-16)*(i+.5)/4,25)});
      }
    };
  }
};
/* =========================================================== TIKI DRUMS */
const DRUMS={
  id:'tiki-drums',name:'Tiki Drums',
  rules:'Notes fall down four lanes. Hit the matching drum (or the D, F, J and K keys) as each note crosses the line. Perfect timing scores most, and a streak of hits builds a combo bonus. In Score mode the most points wins. In Elimination mode you are out after too many misses, and the notes keep speeding up.',
  settings:[
    {id:'time',label:'Round length (seconds)',type:'number',def:60,min:20,max:300},
    {id:'mode',label:'Mode',type:'select',def:'score',opts:['score','elimination']},
    {id:'lives',label:'Misses allowed (elimination)',type:'number',def:5,min:1,max:30},
    {id:'speed',label:'Note speed',type:'select',def:'normal',opts:['slow','normal','fast']},
    {id:'adv',label:'Advantage: first 3 misses forgiven',type:'check',def:false}],
  get survival(){return (CUR.opts||{}).mode==='elimination'},
  noTime:true,
  get score(){return this.survival?undefined:(s=>s.p||0)},
  label:(p,s)=>s.fail?'Out at '+fmt(s.at||0):DRUMS.survival?(s.done?'Survived':'Still drumming'):(s.pts!=null?s.pts:Math.round(p*(DRUMS.max||1000)))+' pts',
  get makeBot(){return this.survival?undefined:((n,r)=>({n,f:.45+r()*.45}))},
  get bot(){return this.survival?undefined:((b,t,L)=>({p:b.f*Math.min(1,t/L)}))},
  mount(api){
    const o=api.opts,r=mkRng(api.seed),L=api.limit,elim=o.mode==='elimination';
    const Tt=({slow:1.9,normal:1.5,fast:1.15})[o.speed]||1.5,SP=({slow:.8,normal:1,fast:1.2})[o.speed]||1;
    const notes=[];let t0=1.2,last=-1,rep=0;
    while(t0<L-.6){const u=t0/L,gap=Math.max(.24,(.6-.3*u)/SP)*(elim?Math.max(.6,1-t0/240):1);let lane=Math.floor(r()*4);if(lane===last){rep++;if(rep>1){lane=(lane+1+Math.floor(r()*3))%4;rep=0}}else rep=0;last=lane;
      notes.push({t:t0,lane,hit:null});if(r()<.12+.1*u){let l2=(lane+1+Math.floor(r()*3))%4;notes.push({t:t0,lane:l2,hit:null})}
      t0+=gap*(r()<.2?.5:1)}
    let mx=0,cb=0;notes.forEach(()=>{cb++;mx+=Math.round(100*Math.min(3,1+Math.floor(cb/10)*.5))});DRUMS.max=mx;
    const COL=['#ff6b5b','#ffd34a','#7fe08a','#4fb3ff'],KEYS={d:0,f:1,j:2,k:3,D:0,F:1,J:2,K:3},LX=i=>45+i*90,HY=470;
    const st={pts:0,combo:0,miss:0,free:o.adv?3:0,pops:[],flash:[0,0,0,0]};
    api.ctrl(`<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%">${COL.map((c,i)=>`<button id="dr${i}" style="min-height:64px;background:${c};border-color:${c};color:#2a1406;font-size:22px" aria-label="Drum ${i+1}">${'DFJK'[i]}</button>`).join('')}</div>`);
    const report=()=>api.report(elim?{p:clamp(api.t()/L,0,1)}:{p:mx?st.pts/mx:0,pts:st.pts});report();
    const missOne=()=>{st.combo=0;if(st.free>0){st.free--;st.pops.push({x:W/2,y:300,txt:'Forgiven',c:'#7fe08a',l:.8});return}st.miss++;if(elim&&st.miss>Number(o.lives||5)){SFX.bad();api.fail()}};
    const hit=lane=>{if(!api.live())return;const t=api.t();st.flash[lane]=.15;tone(330+lane*110,.08,'triangle',.06);
      let best=null,bd=.15;for(const n of notes){if(n.hit||n.lane!==lane)continue;const d=Math.abs(n.t-t);if(d<bd){bd=d;best=n}if(n.t>t+.2)break}
      if(!best)return;const perfect=bd<.07;best.hit=perfect?'p':'g';st.combo++;const m=Math.min(3,1+Math.floor(st.combo/10)*.5),gain=Math.round((perfect?100:50)*m);st.pts+=gain;
      st.pops.push({x:LX(lane),y:HY-30,txt:perfect?'Perfect':'Good',c:perfect?'#ffd34a':'#fff',l:.6});report()};
    COL.forEach((c,i)=>{const b=$('dr'+i);b.addEventListener('pointerdown',e=>{e.preventDefault();hit(i)});b.addEventListener('contextmenu',e=>e.preventDefault())});
    api.on('pointerdown',e=>{const [x,y]=local(e);if(y>360)hit(clamp(Math.floor((x)/90),0,3))});
    api.key(k=>{if(k in KEYS)hit(KEYS[k])});
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){for(const n of notes){if(n.hit)continue;if(t-n.t>.15){n.hit='m';missOne()}else if(n.t>t)break}report()}
        sky(g,'#24163a','#5a2a3a');
        for(let i=0;i<4;i++){g.fillStyle=i%2?'rgba(255,255,255,.04)':'rgba(255,255,255,.07)';g.fillRect(LX(i)-45,0,90,H);if(st.flash[i]>0){st.flash[i]-=dt;g.fillStyle=COL[i]+'44';g.fillRect(LX(i)-45,0,90,H)}}
        g.fillStyle='rgba(255,255,255,.85)';g.fillRect(0,HY-2,W,4);
        for(let i=0;i<4;i++){g.strokeStyle=COL[i];g.lineWidth=4;g.beginPath();g.ellipse(LX(i),HY,30,12,0,0,7);g.stroke()}
        for(const n of notes){if(n.hit&&n.hit!=='m')continue;const y=HY-(n.t-t)/Tt*(HY-40);if(y<-20)break;if(y>H+20)continue;
          g.fillStyle=n.hit==='m'?'#555':COL[n.lane];g.beginPath();g.ellipse(LX(n.lane),y,28,11,0,0,7);g.fill();g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.ellipse(LX(n.lane)-6,y-3,10,4,0,0,7);g.fill()}
        st.pops.forEach(p=>{p.l-=dt;p.y-=50*dt;g.globalAlpha=Math.max(0,p.l*1.6);g.fillStyle=p.c;g.font='20px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(p.txt,p.x,p.y)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        g.fillStyle='rgba(10,10,20,.75)';rrect(g,8,8,W-16,40,10);g.fill();g.fillStyle='#f6ead0';g.font='700 16px "Pixelify Sans",sans-serif';g.textAlign='left';g.textBaseline='middle';
        g.fillText(elim?`Misses ${st.miss}/${o.lives||5}`+(st.free?` · ${st.free} free`:''):st.pts+' pts',20,28);g.textAlign='right';g.fillText(st.combo>=10?'Combo '+st.combo+' ×'+Math.min(3,1+Math.floor(st.combo/10)*.5):'Combo '+st.combo,W-20,28);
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
    return{
      frame(t,dt){
        const g=api.g;
        if(st.stun>0)st.stun-=dt;if(st.slip>0)st.slip-=dt;if(st.hopT>0)st.hopT-=dt;
        if(api.live())for(const n of nuts){if(n.hit||n.done||t<n.t)continue;if(n.y0==null)n.y0=-st.cam-60;
          n.y=n.y0+(t-n.t)*430;if(n.y>H-st.cam+40){n.done=true;continue}
          if(st.lv>0&&n.side===sideOf(st.lv)&&Math.abs(n.y-(yOfLv(st.lv)-20))<18){n.hit=true;st.lv=Math.max(0,st.lv-3);st.stun=.9;st.hits++;st.flash='Bonk! Down 3';st.flashT=1;SFX.bad();report()}}
        const target=Math.max(0,st.lv*GAP-260);st.cam+=(target-st.cam)*Math.min(1,dt*6);const off=st.cam;
        const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#6cc0e8');gr.addColorStop(1,'#bfe6d0');g.fillStyle=gr;g.fillRect(0,0,W,H);
        g.fillStyle='rgba(40,110,50,.35)';for(let i=0;i<8;i++){const y=((i*130+off*.4)%(H+160))-80;g.beginPath();g.arc(i%2?20:W-20,y,60,0,7);g.fill()}
        g.save();g.translate(0,off);
        const top=-off-40,bot=H-off+40;
        g.fillStyle='#7a5230';g.fillRect(TX-TW/2,top,TW,bot-top);g.fillStyle='#5e3e22';for(let y=Math.floor(top/22)*22;y<bot;y+=22)g.fillRect(TX-TW/2+((Math.abs(y/22))%2?4:14),y,12,3);
        g.fillStyle='#3a8a2e';g.fillRect(0,BASEY+20,W,200);
        const lo=Math.max(1,Math.floor((BASEY-bot)/GAP)),hi=Math.ceil((BASEY-top)/GAP);
        g.textAlign='center';g.textBaseline='middle';
        for(let i=lo;i<=hi;i++){const y=yOfLv(i),d=sideOf(i);
          g.fillStyle='#6b4423';g.beginPath();g.moveTo(TX+d*TW/2,y-4);g.lineTo(TX+d*(TW/2+92),y-2);g.lineTo(TX+d*(TW/2+92),y+4);g.lineTo(TX+d*TW/2,y+8);g.fill();
          g.fillStyle='#3f9a3c';g.beginPath();g.ellipse(TX+d*(TW/2+92),y-4,16,8,0,0,7);g.fill();
          if(i%10===0){g.fillStyle='rgba(255,255,255,.85)';g.font='700 12px "Pixelify Sans",sans-serif';g.fillText(i,TX,y+2)}
          if(i===st.lv+1&&api.live()){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;g.setLineDash([4,4]);g.strokeRect(TX+(d<0?-TW/2-96:TW/2),y-12,96,22);g.setLineDash([])}}
        nuts.forEach(n=>{if(n.done||n.hit||t<n.t||n.y==null)return;const x=TX+n.side*(TW/2+50);g.fillStyle='#5a381c';g.beginPath();g.arc(x,n.y,10,0,7);g.fill();g.fillStyle='#7a5030';g.beginPath();g.arc(x-3,n.y-3,4,0,7);g.fill()});
        const d=sideOf(st.lv),cy=yOfLv(st.lv)-20-(st.hopT>0?Math.sin(st.hopT/.14*Math.PI)*10:0)+(st.slip>0?Math.sin(st.slip*30)*3:0),cx=TX+d*(TW/2+56);
        g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(cx,cy+20,11,3,0,0,7);g.fill();
        g.fillStyle='#2f6ea8';g.fillRect(cx-7,cy+4,14,14);g.fillStyle='#ff8a2a';rrect(g,cx-9,cy-10,18,16,5);g.fill();
        g.fillStyle='#e8b088';g.beginPath();g.arc(cx,cy-18,9,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(cx,cy-21,9,Math.PI,0);g.fill();g.fillStyle='#ff6b5b';g.fillRect(cx-10,cy-23,20,4);
        if(st.stun>0){g.fillStyle='#ffd34a';g.font='14px sans-serif';g.fillText('★',cx-10+Math.sin(t*12)*6,cy-34)}
        g.restore();
        g.fillStyle='rgba(10,32,25,.8)';rrect(g,8,8,W-16,34,10);g.fill();g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`Branch ${st.lv}`+(st.hits?` · bonked ${st.hits}×`:''),W/2,25);
        if(st.flashT>0){st.flashT-=dt;g.globalAlpha=Math.min(1,st.flashT*2);g.fillStyle='#ff6b5b';g.font='26px "Lilita One",sans-serif';g.fillText(st.flash,W/2,90);g.globalAlpha=1}
      }
    };
  }
};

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
        sky(g,'#3b1f5a','#7a3a5a');
        g.fillStyle='rgba(10,10,20,.35)';g.fillRect(PX0,TOP-10,PX1-PX0,BOTY-TOP+14);
        pegs.forEach(([x,y])=>{g.fillStyle='#ffd77a';g.beginPath();g.arc(x,y,PR,0,7);g.fill()});
        for(let k=0;k<NS;k++){const x=PX0+k*SW,v=st.slots[k];g.fillStyle=v>=200?'#ff8a2a':v>=80?'#c0607a':'#4a2a5a';g.fillRect(x+1,SLOTY,SW-2,BOTY-SLOTY);g.fillStyle='#fff';g.font='15px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(v,x+SW/2,BOTY+14)}
        g.fillStyle='#e0d0f0';for(let k=0;k<=NS;k++)g.fillRect(PX0+k*SW-1.5,SLOTY-6,3,BOTY-SLOTY+6);
        P.forEach(p=>{if(!p.alive&&!p.ball)return;if(st.phase==='aim'&&!p.ball&&!(least&&p.safe)&&p.alive&&(p.me||st.pt>.4)){g.globalAlpha=p.me?1:.5;g.fillStyle=p.col;g.beginPath();g.moveTo(p.aimX,TOP-4);g.lineTo(p.aimX-8,TOP-16);g.lineTo(p.aimX+8,TOP-16);g.fill();g.globalAlpha=1}
          if(p.ball){g.fillStyle=p.col;g.beginPath();g.arc(p.ball.x,p.ball.y,BR,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=p.me?3:1.5;g.stroke()}});
        g.fillStyle='rgba(10,10,20,.8)';rrect(g,8,8,W-16,64,10);g.fill();g.fillStyle='#f6ead0';g.textAlign='center';
        g.font='18px "Lilita One",sans-serif';g.fillText(st.done?'Game over':`Round ${st.round} of ${totalRounds}`+(st.phase==='aim'?` · drop in ${Math.max(0,Math.ceil(AIM-st.pt))}`:''),W/2,26);
        g.font='700 13px "Pixelify Sans",sans-serif';g.fillText(P.map(p=>`${p.me?'You':p.n}${!p.alive?' ✗':p.safe?' ✓':''}`).join('   '),W/2,48);
        if(st.phase==='choice'){g.fillStyle='rgba(10,10,20,.85)';rrect(g,30,236,W-60,44,10);g.fill();g.fillStyle='#7fe08a';g.font='18px "Lilita One",sans-serif';g.fillText('Not happy? Re-drop in '+Math.ceil(3.5-st.pt),W/2,258)}
        if(st.log&&st.phase==='reveal'||st.done){g.fillStyle='rgba(10,10,20,.85)';rrect(g,30,236,W-60,44,10);g.fill();g.fillStyle='#ffd77a';g.font='20px "Lilita One",sans-serif';g.fillText(st.log,W/2,258)}
        if(least&&me.safe&&!st.done){g.fillStyle='#7fe08a';g.font='700 14px "Pixelify Sans",sans-serif';g.fillText('You are safe this game',W/2,64)}
        if(!me.alive&&!st.done){g.fillStyle='#ff6b5b';g.font='700 14px "Pixelify Sans",sans-serif';g.fillText('You are out: watching',W/2,64)}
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
        sky(g,'#123a4a','#0a2019');
        g.fillStyle='rgba(255,138,42,.15)';g.beginPath();g.arc(W/2,600,300,0,7);g.fill();
        const q=qs[Math.min(st.q,N-1)];
        g.fillStyle='#f0d48a';g.font='700 14px "Pixelify Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`Question ${Math.min(st.q+1,N)} of ${N}`+(o.adv&&st.q===0?' · double points':''),W/2,30);
        g.fillStyle='#fff';g.font='24px "Lilita One",sans-serif';const words=q.split(' '),lines=[];let ln='';words.forEach(w=>{const tst=ln?ln+' '+w:w;if(g.measureText(tst).width>W-40){lines.push(ln);ln=w}else ln=tst});lines.push(ln);
        lines.forEach((l,i)=>g.fillText(l,W/2,80+i*30));
        const y0=110+lines.length*30;
        names.forEach((n,i)=>{const y=y0+i*62,isTop=st.phase==='reveal'&&st.top.includes(i);g.fillStyle=isTop?'rgba(127,224,138,.25)':'rgba(255,255,255,.07)';rrect(g,24,y,W-48,52,10);g.fill();
          if(st.pick===i&&st.phase==='ask'){g.strokeStyle='#ff8a2a';g.lineWidth=3;rrect(g,24,y,W-48,52,10);g.stroke()}
          g.fillStyle=i===0?'#ff8a2a':'#f6ead0';g.textAlign='left';g.font='20px "Lilita One",sans-serif';g.fillText(n+(i===0?' (you)':''),40,y+26);
          g.textAlign='right';g.font='700 15px "Pixelify Sans",sans-serif';
          if(st.phase==='reveal'){g.fillStyle='#fff';g.fillText((st.cnt[i]||0)+' vote'+(st.cnt[i]===1?'':'s'),W-40,y+18);g.fillStyle='#bcd4c6';g.font='12px system-ui';const by=st.votes.map((v,k)=>v===i?names[k]:null).filter(Boolean).join(', ');g.fillText(by,W-40,y+38)}
          else{g.fillStyle='#bcd4c6';g.fillText(pts[i]+' pts',W-40,y+26)}});
        g.textAlign='center';g.font='700 15px "Pixelify Sans",sans-serif';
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
    const grab=(c,i)=>{c.owner=i;c.fly=1;pts[i]+=KIND[c.kind].pts;st.pops.push({x:c.x,y:c.y-10,txt:(i===0?'+':names[i]+' +')+KIND[c.kind].pts,c:COL[i],l:.9});if(i===0)SFX.good();else tone(500,.04,'triangle',.02);sync();if(!cookies.some(d=>d.owner==null))setTimeout(()=>api.finish(),600)};
    const early=o.adv?2:0;
    api.on('pointerdown',e=>{if(api.over()||api.t()<-early||api.t()<-90)return;const [x,y]=local(e);
      const hits=cookies.filter(c=>c.owner==null&&Math.hypot(x-c.x,y-c.y)<=c.rad).sort((a,b)=>b.z-a.z);if(!hits.length)return;const top=hits[0];
      if(covered(top)){SFX.bad();st.pops.push({x,y:y-10,txt:'Covered!',c:'#ff6b5b',l:.6});return}grab(top,0)});
    sync();
    const drawCookie=(g,c,x,y,s,isFree)=>{const K=KIND[c.kind],R=c.rad*s;
      g.fillStyle='rgba(0,0,0,.22)';g.beginPath();g.arc(x+3*s,y+4*s,R,0,7);g.fill();
      g.fillStyle=K.base;g.beginPath();g.arc(x,y,R,0,7);g.fill();
      g.fillStyle='rgba(120,70,20,.35)';g.beginPath();g.arc(x,y,R,0,7);g.arc(x,y,R*.82,0,7,true);g.fill();
      if(K.kind==='chip'){g.fillStyle=K.top;c.dots.forEach(([dx,dy])=>{g.beginPath();g.arc(x+dx*s,y+dy*s,3*s,0,7);g.fill()})}
      else if(K.kind==='sprinkle'){c.dots.forEach(([dx,dy,h])=>{g.fillStyle=['#ff6b5b','#4fb3ff','#7fe08a','#ffd34a','#ff5fd2'][Math.floor(h*5)];g.save();g.translate(x+dx*s,y+dy*s);g.rotate(h*6);g.fillRect(-3*s,-1*s,6*s,2*s);g.restore()})}
      else if(K.kind==='straw'){g.fillStyle=K.top;g.beginPath();g.arc(x,y,R*.45,0,7);g.fill()}
      else{g.fillStyle=K.top;g.beginPath();g.arc(x-R*.25,y-R*.25,R*.3,0,7);g.fill()}
      if(!isFree&&c.owner==null){g.fillStyle='rgba(30,15,5,.35)';g.beginPath();g.arc(x,y,R,0,7);g.fill()}};
    return{
      frame(t,dt){
        const g=api.g;
        if(api.live()){for(let b=1;b<4;b++){st.next[b-1]-=dt;if(st.next[b-1]<=0){const f=free();if(f.length){const pick=r()<.5?f.sort((a,c)=>c.kind-a.kind)[0]:f[Math.floor(r()*f.length)];grab(pick,b)}st.next[b-1]=(.75+r()*1.1)*BS}}}
        g.fillStyle='#5a3a2a';g.fillRect(0,0,W,H);g.fillStyle='#6b4834';for(let y=0;y<H;y+=46)g.fillRect(0,y,W,3);
        g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.arc(CX+5,CY+8,PR+14,0,7);g.fill();
        g.fillStyle='#f4f4f0';g.beginPath();g.arc(CX,CY,PR+12,0,7);g.fill();g.fillStyle='#e2e2da';g.beginPath();g.arc(CX,CY,PR-6,0,7);g.fill();
        const fr=free();
        cookies.forEach(c=>{if(c.owner!=null)return;drawCookie(g,c,c.x,c.y,1,fr.includes(c))});
        cookies.forEach(c=>{if(c.owner==null||c.fly<=0)return;c.fly-=dt*2.2;const k=1-c.fly,tx=[50,135,225,310][c.owner];drawCookie(g,c,c.x+(tx-c.x)*k,c.y+(520-c.y)*k,1-k*.5,true)});
        st.pops.forEach(p=>{p.l-=dt;p.y-=40*dt;g.globalAlpha=Math.max(0,p.l);g.fillStyle=p.c;g.font='18px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(p.txt,p.x,p.y)});st.pops=st.pops.filter(p=>p.l>0);g.globalAlpha=1;
        names.forEach((n,i)=>{const x=[50,135,225,310][i];g.fillStyle='rgba(10,32,25,.85)';rrect(g,x-38,496,76,52,9);g.fill();g.fillStyle=COL[i];g.font='700 13px "Pixelify Sans",sans-serif';g.textAlign='center';g.fillText(n,x,511);g.fillStyle='#fff';g.font='20px "Lilita One",sans-serif';g.fillText(pts[i],x,533)});
        g.fillStyle='rgba(10,32,25,.8)';rrect(g,W/2-80,10,160,32,9);g.fill();g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.fillText(cookies.filter(c=>c.owner==null).length+' cookies left',W/2,26);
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
    const chop=()=>{if(!api.live()||st.n>=N)return;st.n++;st.swing=1;st.shake=.12;st.rate.push(performance.now());tone(180+Math.random()*60,.05,'square',.05,.6);
      for(let i=0;i<3;i++)st.chips.push({x:150,y:430,vx:-40-Math.random()*120,vy:-120-Math.random()*160,l:.8});report();if(st.n>=N){SFX.win();api.finish()}};
    $('chChop').addEventListener('pointerdown',e=>{e.preventDefault();chop()});
    api.on('pointerdown',()=>chop());
    api.key(k=>{if(k===' '||k==='Enter')chop()});
    return{
      frame(t,dt){
        const g=api.g;const k=st.n/N;
        if(st.n>=N)st.fall=Math.min(1,st.fall+dt*1.2);
        st.swing=Math.max(0,st.swing-dt*7);st.shake=Math.max(0,st.shake-dt);
        const now=performance.now();st.rate=st.rate.filter(x=>now-x<1000);
        const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#7ec8e8');gr.addColorStop(1,'#e6f4ea');g.fillStyle=gr;g.fillRect(0,0,W,H);
        g.fillStyle='#3aa0c4';g.fillRect(0,330,W,50);g.fillStyle='#ecd08a';g.fillRect(0,380,W,H-380);
        /* palm: pivots at the cut when it falls */
        const bx=180,by=440,sh=st.shake>0?Math.sin(t*80)*2:0;
        g.save();g.translate(bx+sh,by-8);g.rotate(st.fall*st.fall*1.45);
        for(let i=0;i<14;i++){const y=-i*26;g.fillStyle=i%2?'#8a6a3d':'#7a5a32';g.fillRect(-13+i*.6,y-26,26-i*.6,27)}
        const topY=-14*26;g.fillStyle='#2a6e2a';[-2.6,-2.0,-1.3,-.6,0].forEach(a=>{g.save();g.translate(8,topY);g.rotate(a);g.beginPath();g.ellipse(48,0,52,11,0,0,7);g.fill();g.restore()});
        g.fillStyle='#3f9a3c';[-2.3,-1,-.3].forEach(a=>{g.save();g.translate(8,topY);g.rotate(a);g.beginPath();g.ellipse(40,0,42,8,0,0,7);g.fill();g.restore()});
        g.fillStyle='#5a381c';[[0,6],[12,10],[-8,10]].forEach(([x,y])=>{g.beginPath();g.arc(x+8,topY+y,8,0,7);g.fill()});
        g.restore();
        /* stump and the notch growing as you chop */
        g.fillStyle='#7a5a32';g.fillRect(bx-13,by-8,26,28);
        const nd=Math.min(26,k*26);g.fillStyle='#e8c890';g.beginPath();g.moveTo(bx-13,by-14);g.lineTo(bx-13+nd,by-4);g.lineTo(bx-13,by+6);g.fill();
        st.chips.forEach(c=>{c.vy+=500*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.l-=dt;g.fillStyle=`rgba(232,200,144,${Math.max(0,c.l)})`;g.fillRect(c.x,c.y,4,3)});st.chips=st.chips.filter(c=>c.l>0);
        /* castaway with an axe */
        const px=112,py=458;g.fillStyle='#2f6ea8';g.fillRect(px-8,py-10,16,26);g.fillStyle='#ff8a2a';rrect(g,px-11,py-36,22,28,6);g.fill();
        g.fillStyle='#e8b088';g.beginPath();g.arc(px,py-48,11,0,7);g.fill();g.fillStyle='#3b2410';g.beginPath();g.arc(px,py-52,11,Math.PI,0);g.fill();
        g.save();g.translate(px+6,py-30);g.rotate(-1.6+(1-st.swing)*1.5);g.fillStyle='#6b4423';g.fillRect(0,-3,46,6);g.fillStyle='#b8c0c8';g.beginPath();g.moveTo(40,-4);g.lineTo(56,-14);g.lineTo(58,8);g.lineTo(40,4);g.fill();g.restore();
        /* meters */
        g.fillStyle='rgba(10,32,25,.85)';rrect(g,16,12,W-32,58,12);g.fill();g.fillStyle='#3b2a18';rrect(g,30,46,W-60,14,7);g.fill();
        g.fillStyle='#ff8a2a';rrect(g,30,46,(W-60)*Math.min(1,k),14,7);g.fill();
        g.fillStyle='#f6ead0';g.font='700 15px "Pixelify Sans",sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(`${Math.min(st.n,N)} / ${N} chops`,30,30);g.textAlign='right';g.fillText(`${st.rate.length} per second`,W-30,30);
        if(st.fall>0){g.fillStyle='#ffd34a';g.font='44px "Lilita One",sans-serif';g.textAlign='center';g.fillText('TIMBER!',W/2,150)}
      }
    };
  }
};
export const GAMES=[LETTER,FIRE,SIM,DIG,OUNCE,POLE,MAZE,SNACK,DRUMS,BRANCH,PLINKO,FACE,COOKIES,CHOP];
/* these four put everyone on one shared board; they need a live multiplayer version, coming next */
export const SHARED=new Set(['snack-attack','plinko','face-off','cookies']);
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
export {unlock,SFX,W,H,clamp,fmt,tone,mkRng,rrect,sky,local,esc,FACEQ};

/* run one challenge on this device. t0 is the start time in performance.now() terms. */
export function runChallenge({canvas,ctrlEl,msgEl,statEl,clockEl,gameId,opts,seed,t0,adv,head=0,fog=false,onReport,onEnd,mount,extra}){
  const gm=gameById(gameId);const o=Object.assign(defaults(gm),opts||{},{adv:!!adv});CUR.opts=o;
  cv=canvas;const limit=limitOf(gm,o)+head;t0-=head*1000;
  let handlers={},keyFn=null,keyUpFn=null,ended=false,stopped=false,lastCount=null,statusMsg='',statusT=0;
  const you={p:0,done:false,fail:false,at:null};
  ctrlEl.innerHTML='';if(msgEl)msgEl.innerHTML='';
  const tNow=()=>(performance.now()-t0)/1000;
  let repT=0;const send=force=>{const n=performance.now();if(!force&&n-repT<350)return;repT=n;onReport&&onReport(Object.assign({},you))};
  const endMsg=()=>{if(msgEl)msgEl.innerHTML=`${gm.endText?esc(gm.endText(you)):you.fail&&gm.survival?'Out!':you.fail?'Out!':you.done&&!gm.survival?'Done!':gm.survival?'Survived!':'Time!'}<small>Waiting for everyone else</small>`;send(true);onEnd&&onEnd(Object.assign({},you))};
  const api={opts:o,seed,limit,g:null,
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
  const pe=ev=>e=>{if(ev==='pointerdown'){e.preventDefault();try{canvas.setPointerCapture(e.pointerId)}catch(_){}}(handlers[ev]||[]).forEach(f=>f(e))};
  const peH=evs.map(ev=>[ev,pe(ev)]);peH.forEach(([ev,f])=>canvas.addEventListener(ev,f));
  const cm=e=>e.preventDefault();canvas.addEventListener('contextmenu',cm);
  const kd=e=>{if(e.target.closest&&e.target.closest('input,select,textarea'))return;if(!keyFn)return;if(e.key===' '||e.key==='Enter'||e.key.startsWith('Arrow')){if(document.activeElement&&document.activeElement.tagName==='BUTTON'&&e.key==='Enter')return;e.preventDefault()}keyFn(e.key)};
  const ku=e=>{if(keyUpFn)keyUpFn(e.key)};
  addEventListener('keydown',kd);addEventListener('keyup',ku);
  if(extra)Object.assign(api,extra);
  const engine=(mount||gm.mount)(api);
  let last=performance.now();
  const loop=now=>{if(stopped)return;const dt=Math.min(.05,(now-last)/1000);last=now;const t=tNow();
    api.g=ctxFor();
    if(!ended&&t>=limit)api.finish();
    engine.frame(t,dt);
    if(t<0){const c=Math.ceil(-t);if(c!==lastCount&&c<=5){lastCount=c;if(msgEl)msgEl.innerHTML=c;SFX.tick()}}
    else if(lastCount!==0&&!ended){lastCount=0;if(msgEl)msgEl.innerHTML=''}
    if(fog){const f=t>=0&&t<10;const want=f?'blur('+(t<7?5:5*(10-t)/3).toFixed(1)+'px) brightness(.55)':'';if(canvas.style.filter!==want)canvas.style.filter=want}
    if(clockEl)clockEl.textContent=fmt(limit-Math.max(0,Math.min(limit,t)));
    if(statEl){if(statusT>0){statusT-=dt;statEl.textContent=statusMsg}else if(t>=0){const rk=api.cs&&(api.cs().rank||[]).find(r=>r.u===api.me);statEl.textContent=rk?rk.lab:mount?gm.name:labelOf(gm,o,you)}else statEl.textContent='Get ready'}
    requestAnimationFrame(loop)};
  requestAnimationFrame(loop);
  return{you,limit,gm,stop(){stopped=true;ended=true;canvas.style.filter='';peH.forEach(([ev,f])=>canvas.removeEventListener(ev,f));canvas.removeEventListener('contextmenu',cm);removeEventListener('keydown',kd);removeEventListener('keyup',ku);ctrlEl.innerHTML=''},endNow(){api.finish()}};
}
