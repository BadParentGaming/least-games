/* Controllers (Xbox, PlayStation and most others) for every game page on a computer.
   Stick or D-pad = the arrow keys, or a pointer in games that are played by tapping. The right stick always moves the pointer, and the right trigger clicks it.
   It only turns controller input into the same keys and taps the games already understand, so no game needs to know about it. */
(function(){
  if(!navigator.getGamepads)return;
  var S=' ',MOVE={m:'k',a:S};
  var MAP={
    'fire-rope':{a:S,h:'A: stoke the fire'},'simmotion':{l:'ArrowLeft',r:'ArrowRight',x:'ArrowLeft',b:'ArrowRight',a:S,h:'Left or right (stick, or LB and RB): catch on that side. A: send it back in'},'five-ounces':{a:S,b:'Enter',h:'Hold A: pour, B: pour it back'},'pole-balance':{h:'Stick: lean left or right'},'ball-maze':{h:'Stick: tilt the board'},
    'snack-attack':{a:S,h:'Stick: move, A: hop'},'tiki-drums':{dl:'d',dr:'f',x:'j',b:'k',a:'j',l:'d',r:'k',h:'D-pad left and right, X and B: the four drums'},'branch-leap':{h:'Stick or D-pad: jump left or right'},'plinko':{a:S,h:'Stick: aim, A: drop'},
    'coconut-chop':{a:S,b:S,x:S,y:S,h:'Mash any button'},'red-light':{a:S,h:'Hold A: run'},'glass-bridge':{l:'ArrowLeft',r:'ArrowRight',h:'Left or right: pick a pane'},'steady-hand':{h:'Stick: steer'},'tower-stack':{a:S,h:'A: drop'},'clock-out':{a:S,h:'Hold A, let go on time'},
    'quick-draw':{a:S,r:S,h:'A: draw!'},'dont-blink':{a:S,h:'A: react'},'island-push':{a:S,h:'Stick: move, A: shove'},'bombs-away':{four:1,a:S,h:'Stick: move, A: drop a bomb'},'snake-grass':{four:1,h:'Stick: steer'},'conveyor-chaos':{a:S,h:'Stick: move, A: jump'},
    'tower-trouble':{noUp:1,a:S,b:'r',x:'r',h:'Stick: move, B: turn, A: drop'},'great-escape':{noUp:1,a:S,h:'Stick: run, A: jump'},'jump-conclusions':{noUp:1,a:S,h:'Stick: run, A: jump'},'falling-apart':{a:S,h:'Stick: move, A: jump'},'claim-fame':{h:'Stick: move'},
    'screwball-speedway':{a:S,r:S,h:'Stick: steer, A: drift'},'push-it':{four:1,b:'z',y:'r',h:'Stick: push, B: undo, Y: start over'},'bowling':{noUp:1,rep:1,a:S,h:'Stick: line up, A: bowl'},'home-run-derby':{a:S,h:'A: swing'},'free-throws':{a:S,h:'Hold A, let go in the green'},'field-goal':{a:S,h:'A: set the aim, then the power'},
    'track-meet':{l:'ArrowLeft',r:'ArrowRight',a:S,h:'LB, RB, LB, RB: run. A: jump'},'jump-hoops':{noUp:1,a:S,h:'Stick: run, A: jump'},'rps-tourney':{m:'c',x:'1',y:'2',b:'3',h:'X: rock, Y: paper, B: scissors'},'busy-streets':{h:'Stick: roll'},'pick-side':{h:'Stick: run'},'parent-ball':{a:S,h:'Stick: run, A: boost'},
    'pixel-painter':{a:S,h:'Stick: move, A: jump'},'laser-dodge':{noUp:1,a:S,h:'Stick: move, A: jump, down: duck'},'corrupt-sparkles':{a:S,b:'e',x:'q',y:'x',h:'Stick: walk, A: main action'},
    'airport-bears':{m:'c',h:'Stick: aim, A: shoot'},'whack-a-parent':{m:'c',h:'Stick: aim, A: bonk'},'letter-stack':{m:'c',b:S,h:'Stick and A: pick a letter, B: drop it'},'cornered':{m:'c',x:'r',y:'f',b:'Enter',h:'Stick and A: place a piece, X: turn, Y: flip'},'bad-parent-party':{m:'c',h:'Stick: point, A: press'}
  };
  var CUR={m:'c',h:'Stick: point, A: press'};
  var AX={ArrowLeft:0,ArrowRight:0,ArrowUp:0,ArrowDown:0},held={},prev=[],cur=null,cx=innerWidth/2,cy=innerHeight*.45,shown=0,downEl=null,last=0,ps=false,game=null,on=false,tip=null,tipT=0,repAt={},aTap=false;
  var CODE={' ':'Space',Enter:'Enter',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown'};
  function key(t,k){var e=new KeyboardEvent(t,{key:k,code:CODE[k]||(/^[a-z]$/.test(k)?'Key'+k.toUpperCase():/^\d$/.test(k)?'Digit'+k:k),bubbles:true,cancelable:true});var f=document.activeElement;if(f&&f.tagName==='BUTTON')f.blur();document.body.dispatchEvent(e)}
  function press(id,k,v){if(!k)return;var h=held[k]||(held[k]={});if(v){var was=Object.keys(h).length;h[id]=1;if(!was){key('keydown',k);repAt[k]=performance.now()+260}}else if(h[id]){delete h[id];if(!Object.keys(h).length)key('keyup',k)}}
  function free(){Object.keys(held).forEach(function(k){if(Object.keys(held[k]).length)key('keyup',k)});held={};aTap=false;if(downEl)tap('pointerup')}
  function el(){return document.elementFromPoint(cx,cy)||document.body}
  function tap(t){var e=t==='pointerup'||t==='pointermove'&&downEl?downEl:el();if(t==='pointerdown')downEl=e;var o={bubbles:true,cancelable:true,composed:true,clientX:cx,clientY:cy,pointerId:77,pointerType:'mouse',isPrimary:true,button:t==='pointermove'?-1:0,buttons:t==='pointerup'?0:downEl?1:0};
    if(!e||!e.isConnected){downEl=null;return}e.dispatchEvent(new PointerEvent(t,o));
    if(t==='pointerup'){var q=el(),d=downEl;downEl=null;var c=d.closest&&d.closest('button,a,label,input,select,textarea,[role=button]');if(c&&(c===q||c.contains(q))){if(/^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName))c.focus();if(c.click)c.click()}else if(d===q&&d.click)d.click()}}
  function draw(v){if(!cur){cur=document.createElement('div');cur.style.cssText='position:fixed;left:0;top:0;width:38px;height:38px;margin:-19px 0 0 -19px;z-index:99999;pointer-events:none;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #120925,inset 0 0 0 2px #120925,0 0 14px #4ff0dc;transition:opacity .2s';cur.innerHTML='<i style="position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#ffd84d"></i>';document.body.append(cur)}
    if(!cur.isConnected)document.body.append(cur);cur.style.opacity=v?1:0;cur.style.transform='translate('+cx+'px,'+cy+'px) scale('+(downEl?.8:1)+')'}
  function say(s){if(!s)return;if(ps)s=s.replace(/\bA\b/g,'\u2715').replace(/\bB\b/g,'\u25CB').replace(/\bX\b/g,'\u25A1').replace(/\bY\b/g,'\u25B3').replace(/\bLB\b/g,'L1').replace(/\bRB\b/g,'R1');
    if(!tip){tip=document.createElement('div');tip.setAttribute('role','status');tip.style.cssText='position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99998;pointer-events:none;background:#120925f2;color:#fff;border:2px solid #4ff0dc;border-radius:12px;padding:8px 16px;font:600 16px Fredoka,system-ui,sans-serif;text-align:center;max-width:88vw;transition:opacity .4s'}
    if(!tip.isConnected)document.body.append(tip);tip.textContent='\uD83C\uDFAE '+s;tip.style.opacity=1;tipT=performance.now()+5500}
  /* between games: a page with a big picture you walk around on (the island, the older Least Games) moves with the stick, anything else is a menu */
  function idle(){var c=document.querySelectorAll('canvas');for(var i=0;i<c.length;i++){var r=c[i].getBoundingClientRect();if(r.width>240&&r.height>240&&!c[i].closest('[hidden]'))return window.__padIdle||MOVE}return CUR}
  function dz(x,y){var m=Math.hypot(x,y);return m<.18?[0,0]:[x/m*Math.min(1,(m-.18)/.78),y/m*Math.min(1,(m-.18)/.78)]}
  function loop(now){requestAnimationFrame(loop);var dt=Math.min(.05,(now-last)/1000)||0;last=now;if(tip&&now>tipT)tip.style.opacity=0;
    var L=navigator.getGamepads(),p=null;for(var i=0;i<L.length;i++)if(L[i]&&L[i].connected){if(!p||L[i].buttons.some(function(b){return b.pressed}))p=L[i]}
    /* a mini game running in a frame looks after the controller itself */
    if(p&&!window.__padGame){var F=document.querySelectorAll('iframe');for(i=0;i<F.length;i++){var fr=F[i].getBoundingClientRect();if(fr.width>200&&fr.height>200&&getComputedStyle(F[i]).visibility!=='hidden')p=null}}
    if(!p||document.hidden){if(on){on=false;free();draw(0)}return}
    if(!on){on=true;ps=/054c|sony|dualsense|dualshock|playstation/i.test(p.id);say('Controller connected. Stick: point, A: press')}
    var g=window.__padGame||null;if(g!==game){free();game=g;prev=[];if(g)say((MAP[g]||CUR).h);if(g&&((MAP[g]||CUR).m||(MAP[g]?'k':'c'))==='c'){var cv=document.getElementById('chalCv'),r=cv&&cv.getBoundingClientRect();if(r){cx=r.left+r.width/2;cy=r.top+r.height/2}}}
    var M=g?MAP[g]||CUR:idle(),mode=M.m||(MAP[g]?'k':'c'),B=function(n){var b=p.buttons[n];return !!b&&(b.pressed||b.value>.45)},s=dz(p.axes[0]||0,p.axes[1]||0),r2=dz(p.axes[2]||0,p.axes[3]||0);
    var dx=(B(15)?1:0)-(B(14)?1:0),dy=(B(13)?1:0)-(B(12)?1:0),x=s[0]||(M.dl?0:dx),y=s[1]||dy,px=r2[0],py=r2[1];if(g&&mode==='k'&&Math.hypot(px,py)<.25)px=py=0;
    if(mode==='c'){px=px||x;py=py||y}
    else{var ax=x,ay=y,t=.34;if(M.four){if(Math.abs(ax)>=Math.abs(ay))ay=0;else ax=0}press('s','ArrowLeft',ax<-t);press('s','ArrowRight',ax>t);press('s','ArrowUp',!M.noUp&&ay<-t);press('s','ArrowDown',ay>t);
      if(M.rep)['ArrowLeft','ArrowRight'].forEach(function(k){if(held[k]&&Object.keys(held[k]).length&&now>repAt[k]){repAt[k]=now+45;key('keydown',k)}})}
    if(px||py){var f=Math.hypot(px,py),v=Math.min(innerWidth,innerHeight*1.2)*1.25*f;var x0=2,x1=innerWidth-2,y0=2,y1=innerHeight-2;if(g&&mode==='c'){var bd=document.getElementById('chalCv');if(bd){bd=bd.getBoundingClientRect();if(bd.width>80){x0=bd.left+2;x1=bd.right-2;y0=bd.top+2}}}cx=Math.max(x0,Math.min(x1,cx+px*v*dt));cy=Math.max(y0,Math.min(y1,cy+py*v*dt));shown=now;if(downEl||mode==='c')tap('pointermove');
      if(!g){var ed=cy>innerHeight-30&&py>0?1:cy<30&&py<0?-1:0;if(ed)scrollBy(0,ed*700*dt*f)}}
    var vis=mode==='c'||now-shown<4000;draw(vis);
    var N=[[0,'a'],[1,'b'],[2,'x'],[3,'y'],[4,'l'],[5,'r'],[14,'dl'],[15,'dr']];
    N.forEach(function(q){var v=B(q[0]);if(v===!!prev[q[0]])return;prev[q[0]]=v;var k=M[q[1]];/* in a game where A does something, A always does it: a bumped or drifting right stick must never turn it into a click (the right trigger clicks) */
      var act=g&&mode==='k'&&M.a;if(q[1]==='a'&&(v?mode==='c'||!act&&vis&&!downEl&&now-shown<4000:aTap)){aTap=v;tap(v?'pointerdown':'pointerup');return}if(q[1]==='a'&&!k)k=g?S:null;if(k)press(q[0],k,v)});
    var rt=B(7);if(rt!==!!prev[7]){prev[7]=rt;if(mode==='c'||vis)tap(rt?'pointerdown':'pointerup');else if(M.a)press(7,M.a,rt)}}
  requestAnimationFrame(loop);
})();
