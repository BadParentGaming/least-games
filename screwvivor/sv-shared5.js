// SCREWVIVOR shared-board challenges, part 5: Quick Draw (duel bracket), Conveyor Chaos (belt runner),
// Tower of Trouble (shapes and weights) and Block Drop (the old swinging-block tower, renamed).
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 13px "Fredoka",sans-serif';
  const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
  const pops = [];
  const drawPops = (g, dt) => { for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.l -= dt; if (p.l <= 0) { pops.splice(i, 1); continue; } p.y -= 38 * dt; g.globalAlpha = Math.min(1, p.l * 1.6); T(g, p.txt, p.x, p.y, (p.big ? '30px ' : '22px ') + L, p.c); g.globalAlpha = 1; } };
  const pop = (x, y, txt, c, big) => pops.push({ x, y, txt, c, l: 1, big });
  const rankPts = (c, cs, labFn, scale) => { const k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: labFn(u), p: Math.max(0, (cs.pts[u] || 0) / scale), done: !!cs.done })); };

  /* the old swinging-block tower keeps working, under a new name */
  SH['block-drop'] = SH['tower-trouble'];

  /* ===================================================== QUICK DRAW: a duel bracket */
  const qbMatches = (al) => { const m = []; for (let i = 0; i + 1 < al.length; i += 2) m.push({ a: al[i], b: al[i + 1], w: '', ra: 0, rb: 0, ea: 0, eb: 0 }); if (al.length % 2) m.push({ a: al[al.length - 1], b: '', w: al[al.length - 1], ra: 0, rb: 0, ea: 0, eb: 0, bye: 1 }); return m; };
  SH['quick-draw'] = {
    host: {
      init(c) {
        const r = mkRng(hashStr(c.seed + ':qb')), al = c.us.slice(); for (let i = al.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [al[i], al[j]] = [al[j], al[i]]; }
        c.R = Math.max(1, Math.ceil(Math.log2(Math.max(2, al.length)))); c.rng = r; c.rt = {}; c.alive = al;
        const g0 = c.startAt + 2600 + 1800 + r() * 3000;
        c.cs = { us: c.us, rd: 0, R: c.R, m: qbMatches(al), phase: 'wait', goAt: g0, endsAt: g0, out: {}, champ: '', done: false };
        if (al.length === 1) { c.cs.champ = al[0]; c.cs.done = true; c.cs.phase = 'reveal'; }
      },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || m.r !== cs.rd || c.t() < 0 || cs.phase === 'reveal') return;
        const i = cs.m.findIndex((x) => !x.bye && (x.a === u || x.b === u)); if (i < 0) return; const x = Object.assign({}, cs.m[i]), a = x.a === u, ek = a ? 'ea' : 'eb', rk = a ? 'ra' : 'rb';
        if (x[ek] || x[rk]) return;
        if (m.early) { if (cs.phase !== 'wait') return; x[ek] = 1; }
        else if (m.rt != null && c.now() >= cs.goAt - 250) x[rk] = clamp(Math.round(Number(m.rt)) || 3000, 90, 3000);
        else return;
        cs.m = cs.m.map((q, j) => (j === i ? x : q)); (c.at = c.at || {})[u] = c.now();
        if (cs.phase === 'go' && cs.m.every((q) => q.bye || q.ea || q.eb || (q.ra && q.rb))) cs.endsAt = Math.min(cs.endsAt, c.now() + 300); c.pub();
      },
      tick(c) {
        const cs = c.cs; if (cs.done || c.now() < cs.endsAt) return;
        if (cs.phase === 'wait') { cs.phase = 'go'; cs.endsAt = Math.min(cs.goAt + 2600, c.now() + 2600); if (cs.m.every((q) => q.bye || q.ea || q.eb || (q.ra && q.rb))) cs.endsAt = c.now() + 300; c.pub(); return; }
        if (cs.phase === 'go') {
          const out = Object.assign({}, cs.out);
          cs.m = cs.m.map((q) => {
            if (q.bye) return q; const x = Object.assign({}, q); let w, why = '';
            if (x.ea && x.eb) { w = c.rng() < 0.5 ? x.a : x.b; why = 'both'; } else if (x.ea) { w = x.b; why = 'early'; } else if (x.eb) { w = x.a; why = 'early'; }
            else if (x.ra && x.rb) w = x.ra <= x.rb ? x.a : x.b; else if (x.ra) w = x.a; else if (x.rb) w = x.b; else { w = c.rng() < 0.5 ? x.a : x.b; why = 'asleep'; }
            const l = w === x.a ? x.b : x.a, lrt = (w === x.a ? x.eb || !x.rb : x.ea || !x.ra) ? 3000 : (w === x.a ? x.rb : x.ra); x.w = w; x.why = why; out[l] = cs.rd; c.rt[l] = lrt; return x;
          });
          cs.out = out; cs.phase = 'reveal'; cs.endsAt = c.now() + 3600; c.pub(); return;
        }
        const win = cs.m.map((q) => q.w).filter(Boolean);
        if (win.length <= 1) { cs.champ = win[0] || ''; cs.done = true; c.pub(); return; }
        cs.rd++; cs.m = qbMatches(win); cs.phase = 'wait'; cs.goAt = c.now() + 1500 + 1800 + c.rng() * 3000; cs.endsAt = cs.goAt; c.pub();
      },
      rank(c) {
        const cs = c.cs, key = (u) => (cs.champ === u ? 1000 : cs.out[u] == null ? 500 + cs.rd : cs.out[u] * 10 + (3000 - ((c.rt || {})[u] || 3000)) / 3000 * 9);
        return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: cs.champ === u ? 'Champion!' : cs.out[u] == null ? 'Round ' + (cs.rd + 1) + ' of ' + cs.R : 'Out in round ' + (cs.out[u] + 1), p: cs.champ === u ? 1 : cs.out[u] == null ? (cs.rd + 1) / (cs.R + 1) : cs.out[u] / (cs.R + 1), done: cs.champ === u || cs.out[u] != null }));
      }
    },
    mount(api) {
      const st = { rd: -1, sent: false, early: false, goSeen: 0, lph: '', myRt: 0, shotAt: -9 };
      api.ctrl(`<button class="big" id="qdBtn" style="min-height:96px;width:100%">FIRE</button><p class="note">A bracket of one-on-one duels. Wait for the signal, then tap first. Tap early and you lose the duel.</p>`);
      const phaseNow = (cs) => (cs.phase === 'wait' && api.now() >= (cs.goAt || cs.endsAt) ? 'go' : cs.phase);
      const myMatch = (cs) => (cs.m || []).find((x) => !x.bye && (x.a === api.me || x.b === api.me));
      const tap = () => {
        const cs = api.cs(); if (!api.live() || !cs.m || cs.done || st.sent) return; const mm = myMatch(cs); if (!mm || mm.w) return; const ph = phaseNow(cs);
        if (ph === 'wait') { st.sent = true; st.early = true; api.send({ r: cs.rd, early: 1 }); SFX.bad && SFX.bad(); }
        else if (ph === 'go') { st.sent = true; st.myRt = Math.round(performance.now() - st.goSeen); st.shotAt = performance.now(); api.send({ r: cs.rd, rt: st.myRt }); SFX.tap && SFX.tap(); }
      };
      document.getElementById('qdBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
      api.on('pointerdown', tap); api.key((k) => { if (k === ' ' || k === 'Enter') tap(); });
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; {
        const b = bg.getContext('2d'), r = mkRng(5); let gr = b.createLinearGradient(0, 0, 0, 380); gr.addColorStop(0, '#3b1d5a'); gr.addColorStop(0.5, '#d2645a'); gr.addColorStop(1, '#f6b26b'); b.fillStyle = gr; b.fillRect(0, 0, W, 380);
        b.fillStyle = '#ffe9a8'; b.beginPath(); b.arc(180, 300, 62, 0, 7); b.fill(); b.fillStyle = '#7a3a4a'; b.beginPath(); b.moveTo(0, 380); for (let x = 0; x <= W; x += 30) b.lineTo(x, 330 - (Math.sin(x * 0.03) * 22 + 20)); b.lineTo(W, 380); b.fill();
        gr = b.createLinearGradient(0, 380, 0, H); gr.addColorStop(0, '#b8794a'); gr.addColorStop(1, '#7a4a30'); b.fillStyle = gr; b.fillRect(0, 380, W, H - 380);
        for (let i = 0; i < 40; i++) { b.fillStyle = r() > 0.5 ? 'rgba(60,30,20,.25)' : 'rgba(255,220,170,.18)'; b.beginPath(); b.ellipse(r() * W, 390 + r() * 170, 6 + r() * 16, 2 + r() * 4, 0, 0, 7); b.fill(); }
      }
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(), now = api.now(); if (!cs.m) { sky(g, '#222', '#111'); return; }
          if (cs.rd !== st.rd) { st.rd = cs.rd; st.sent = false; st.early = false; st.goSeen = 0; st.myRt = 0; st.lph = ''; st.shotAt = -9; }
          const ph = cs.done ? 'reveal' : phaseNow(cs); if (ph !== st.lph) { st.lph = ph; if (ph === 'go') { st.goSeen = performance.now(); SFX.good && SFX.good(); } }
          const mm = myMatch(cs), tm = performance.now() / 1000, since = st.goSeen ? (performance.now() - st.goSeen) / 1000 : 0; if (cs.done && !api.over()) api.finish();
          const nm = (u) => (u ? (u === api.me ? 'You' : shortName(api.name(u))) : '');
          const btn = document.getElementById('qdBtn'); if (btn) btn.style.opacity = mm && !mm.w && !st.sent && !cs.done ? 1 : 0.35;
          g.drawImage(bg, 0, 0);
          const head = cs.done ? 'THE BRACKET IS DONE' : cs.rd === cs.R - 1 ? 'THE FINAL' : cs.rd === cs.R - 2 && cs.R > 2 ? 'SEMIFINAL' : 'ROUND ' + (cs.rd + 1) + ' OF ' + cs.R;
          g.fillStyle = 'rgba(20,10,30,.72)'; rrect(g, 10, 8, W - 20, 34, 10); g.fill(); T(g, head, W / 2, 25, '20px ' + L, '#ffe14a');
          if (mm && !cs.done) {
            const opp = mm.a === api.me ? mm.b : mm.a, won = mm.w === api.me, lost = mm.w && mm.w !== api.me, shotSince = (performance.now() - st.shotAt) / 1000;
            const oav = api.av && api.av(opp), MX = 96, OX = 264, YY = 440, hh = 170;
            if (ph === 'go' && !mm.w) { g.save(); g.translate(W / 2, 140); g.fillStyle = '#2a0a0a'; g.font = '74px ' + L; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#2a0a0a'; g.rotate(-0.05); g.strokeText('FIRE!', 0, 0); g.fillStyle = '#ffe14a'; g.fillText('FIRE!', 0, 0); g.restore(); }
            const mePose = lost ? 'knocked' : won ? 'cheer' : st.early ? 'stunned' : st.sent ? (shotSince < 0.4 ? 'blaster' : 'neutral') : ph === 'go' ? 'blaster' : 'crouch';
            const opPose = won ? 'knocked' : lost ? 'cheer' : ph === 'go' ? 'blaster' : 'crouch';
            if (!drawAv(g, MX, YY, hh, { pose: mePose, flip: true })) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(MX, YY - 80, 30, 0, 7); g.fill(); }
            if (!(oav && drawAvFor(oav, g, OX, YY, hh, { pose: opPose }))) { g.fillStyle = '#6ab0ff'; g.beginPath(); g.arc(OX, YY - 80, 30, 0, 7); g.fill(); }
            T(g, 'You', MX, YY + 22, '22px ' + L, '#ffd77a'); T(g, nm(opp), OX, YY + 22, '22px ' + L, '#fff');
            if (ph === 'wait') { T(g, st.early ? 'Too early! You lose the duel.' : 'Steady\u2026', W / 2, 110, '34px ' + L, st.early ? '#ffb0a0' : '#fff'); }
            if (st.sent && !st.early && ph !== 'reveal' && !mm.w) T(g, st.myRt + ' ms', W / 2, 200, '40px ' + L, '#fff');
            if (mm.w) { const big = won ? 'YOU WIN!' : 'YOU LOSE'; T(g, big, W / 2, 120, '54px ' + L, won ? '#7dffae' : '#ff9a8a'); const mine = mm.a === api.me ? mm.ra : mm.rb, theirs = mm.a === api.me ? mm.rb : mm.ra, me_e = mm.a === api.me ? mm.ea : mm.eb, th_e = mm.a === api.me ? mm.eb : mm.ea;
              T(g, me_e ? 'You jumped the gun' : mine ? 'You: ' + mine + ' ms' : 'You did not fire', W / 2, 170, F, '#fff'); T(g, th_e ? nm(opp) + ' jumped the gun' : theirs ? nm(opp) + ': ' + theirs + ' ms' : nm(opp) + ' did not fire', W / 2, 192, F, '#fff'); }
          } else {
            const bye = (cs.m || []).some((x) => x.bye && x.w === api.me), outR = cs.out ? cs.out[api.me] : null;
            T(g, cs.done ? (cs.champ === api.me ? 'YOU ARE THE CHAMPION!' : nm(cs.champ) + ' is the champion!') : bye ? 'Bye: you move on!' : outR != null ? 'You are out. Watch the bracket.' : 'Watch the duels', W / 2, 66, '24px ' + L, cs.champ === api.me ? '#7dffae' : '#fff');
            if (cs.done && cs.champ) { const cav = api.av && api.av(cs.champ); if (cav) drawAvFor(cav, g, W / 2, 400, 170, { pose: 'cheer' }); }
            const list = cs.m || [], show = cs.done ? [] : list.slice(0, 11), rh = Math.min(40, 400 / Math.max(1, show.length));
            show.forEach((x, i) => { const y = 84 + i * rh; g.fillStyle = 'rgba(20,10,30,.7)'; rrect(g, 14, y, W - 28, rh - 4, 8); g.fill(); if (x.bye) { T(g, nm(x.a) + '  (bye)', W / 2, y + rh / 2 - 2, '700 15px "Fredoka",sans-serif', '#c8d6e0'); return; }
              const wa = x.w === x.a, wb = x.w === x.b; T(g, nm(x.a), 24, y + rh / 2 - 2, '700 16px "Fredoka",sans-serif', wa ? '#7dffae' : x.w ? 'rgba(255,255,255,.4)' : '#fff', 'left'); T(g, 'vs', W / 2, y + rh / 2 - 2, '700 12px "Fredoka",sans-serif', '#f0d48a'); T(g, nm(x.b), W - 24, y + rh / 2 - 2, '700 16px "Fredoka",sans-serif', wb ? '#7dffae' : x.w ? 'rgba(255,255,255,.4)' : '#fff', 'right'); if (x.w) T(g, (wa ? x.ra : x.rb) ? (wa ? x.ra : x.rb) + ' ms' : x.why === 'early' ? 'jumped the gun' : 'lucky', W / 2, y + rh / 2 + 12, '700 11px "Fredoka",sans-serif', '#ffd77a'); });
            if (list.length > 11 && !cs.done) T(g, '+ ' + (list.length - 11) + ' more duels', W / 2, 84 + 11 * rh + 6, F, '#fff');
          }
          if (t < 0) { g.fillStyle = 'rgba(20,10,30,.7)'; g.fillRect(0, 50, W, 480); T(g, String(Math.ceil(-t)), W / 2, 250, '90px ' + L, '#ffd77a'); T(g, 'Duel bracket!', W / 2, 330, '28px ' + L, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs; if (cs.done) return; const x = (cs.m || []).find((q) => !q.bye && (q.a === b.u || q.b === b.u)); if (!x || x.w) return; const s = b.sh;
      if (cs.phase === 'go' && s.qbr !== cs.rd) { if (s.qbg !== cs.rd) { s.qbg = cs.rd; s.qrt = 220 + Math.random() * 480; s.qat = now() + s.qrt; } else if (now() >= s.qat) { s.qbr = cs.rd; send({ r: cs.rd, rt: Math.round(s.qrt) }); } }
      else if (cs.phase === 'wait' && s.qbr !== cs.rd && Math.random() < dt * 0.01) { s.qbr = cs.rd; send({ r: cs.rd, early: 1 }); }
    }
  };

  /* ===================================================== CONVEYOR CHAOS: run on the belt, grab coins, dodge junk */
  const CB = { Y: 400, TH: 38, SPD: 150 };
  function cbPlan(seed, limit) {
    const r = mkRng(hashStr(seed + ':cb2')), seg = []; let t = 0, dir = r() < 0.5 ? 1 : -1, k = 0;
    while (t < limit + 15) { const d = 5.5 + r() * 3.5; seg.push({ t0: t, t1: t + d, v: dir * Math.min(112, 66 + k * 6) }); t += d; dir = -dir; k++; }
    const ev = []; let te = 1.2, i = 0;
    while (te < limit + 2) {
      const q = r(), fast = Math.min(1, te / 80);
      if (q < 0.22) ev.push({ i: i++, t: te, k: 'crate', h: 0 }); else if (q < 0.34) ev.push({ i: i++, t: te, k: 'drone', h: 1 });
      else if (q < 0.42) ev.push({ i: i++, t: te, k: 'gold', h: r() < 0.5 ? 0 : 1 });
      else if (q < 0.55) { const h = r() < 0.6 ? 1 : 0; for (let j = 0; j < 5; j++) ev.push({ i: i++, t: te + j * 0.2, k: 'coin', h }); te += 0.7; }
      else ev.push({ i: i++, t: te, k: 'coin', h: r() < 0.35 ? 1 : 0 });
      te += (0.75 - fast * 0.28) * (0.75 + r() * 0.5);
    }
    return { seg, ev };
  }
  const cbV = (plan, t) => { const s = plan.seg; for (let i = 0; i < s.length; i++) if (t < s[i].t1) return s[i].v; return s[s.length - 1].v; };
  const cbFlipIn = (plan, t) => { const s = plan.seg; for (let i = 0; i < s.length; i++) if (t < s[i].t1) return s[i].t1 - t; return 9; };
  SH['conveyor-chaos'] = {
    host: {
      init(c) { c.cs = { us: c.us, pts: {}, done: false }; c.us.forEach((u) => { c.cs.pts[u] = 0; }); },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0) return; const t = c.t(), s = clamp(Math.round(Number(m.s)), 0, Math.floor(10 + t * 9)); if (!Number.isFinite(s)) return;
        if (s !== cs.pts[u]) { if (s > (cs.pts[u] || 0)) (c.at = c.at || {})[u] = c.now(); cs.pts = put(cs.pts, u, s); c.pub(); }
      },
      tick() { },
      rank(c) { return rankPts(c, c.cs, (u) => (c.cs.pts[u] || 0) + ' pts', 110); }
    },
    mount(api) {
      const plan = cbPlan(api.seed, api.limit), P = { x: W / 2, h: 0, vy: 0, face: 1, stun: 0, inv: 0, fall: 0, walk: 0, moving: 0 };
      const S = { items: [], ni: 0, sc: 0, sentAt: 0, sentS: -1, belt: 0, keys: { l: 0, r: 0 }, flash: 0, shake: 0, warned: -1, lastDir: 0 };
      api.ctrl(`<div style="display:flex;gap:8px"><button class="big" id="cbL" style="flex:1;min-height:84px">◀</button><button class="big" id="cbJ" style="flex:1.3;min-height:84px">JUMP</button><button class="big" id="cbR" style="flex:1;min-height:84px">▶</button></div><p class="note">You are on a conveyor belt. Run against it to stay put! Grab coins, jump crates, stay LOW under drones. If the belt flips, flip with it. Do not fall off the ends.</p>`);
      const hold = (id, k) => { const el = document.getElementById(id), on = (e) => { e.preventDefault(); S.keys[k] = 1; }, off = () => { S.keys[k] = 0; }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off); };
      hold('cbL', 'l'); hold('cbR', 'r');
      const jump = () => { if (!api.live() || api.over() || P.h > 1 || P.stun > 0 || P.fall > 0) return; P.vy = 400; SFX.tap && SFX.tap(); };
      document.getElementById('cbJ').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
      api.key((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') S.keys.l = 1; if (k === 'ArrowRight' || k === 'd' || k === 'D') S.keys.r = 1; if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') jump(); });
      api.keyUp((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') S.keys.l = 0; if (k === 'ArrowRight' || k === 'd' || k === 'D') S.keys.r = 0; });
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; {
        const b = bg.getContext('2d'), r = mkRng(31); let gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16222e'); gr.addColorStop(1, '#2c3a46'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
        for (let i = 0; i < 6; i++) { b.fillStyle = 'rgba(255,255,255,.04)'; b.fillRect(0, 70 + i * 52, W, 2); }
        for (let i = 0; i < 4; i++) { b.fillStyle = '#3a4a58'; b.fillRect(20 + i * 92, 60, 14, 250); b.fillStyle = '#4a5c6c'; b.fillRect(20 + i * 92, 60, 4, 250); }
        for (let i = 0; i < 5; i++) { b.fillStyle = '#243240'; b.fillRect(20, 110 + i * 40, W - 40, 7); }
        for (let i = 0; i < 3; i++) { b.fillStyle = '#ffd54a'; b.beginPath(); b.arc(60 + i * 120, 40, 7, 0, 7); b.fill(); b.fillStyle = 'rgba(255,213,74,.12)'; b.beginPath(); b.moveTo(60 + i * 120 - 8, 44); b.lineTo(60 + i * 120 + 8, 44); b.lineTo(60 + i * 120 + 70, 330); b.lineTo(60 + i * 120 - 70, 330); b.fill(); }
        b.fillStyle = '#10161c'; b.fillRect(0, CB.Y + CB.TH, W, H - CB.Y - CB.TH);
        b.fillStyle = '#ff7a1a'; for (let x = 0; x < 14; x++) { b.globalAlpha = 0.35; b.fillRect(x * 26 - 4, CB.Y + CB.TH + 30, 14, 90); } b.globalAlpha = 1;
      }
      const cx0 = (it) => it.x, cy0 = (it) => CB.Y - 14 - it.h * 46;
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; } dt = Math.min(dt, 0.05);
          if (api.over() && t >= api.limit) { } if (cs.done && !api.over()) api.finish();
          const v = t >= 0 ? cbV(plan, t) : 0, flipIn = t >= 0 ? cbFlipIn(plan, t) : 9;
          if (t >= 0 && !api.over()) {
            S.belt = (S.belt + v * dt) % 40;
            while (S.ni < plan.ev.length && plan.ev[S.ni].t <= t) { const e = plan.ev[S.ni++]; S.items.push({ i: e.i, k: e.k, h: e.h, x: v > 0 ? -22 : W + 22, ph: e.i * 1.7, hit: 0 }); }
            S.items.forEach((it) => { it.x += v * dt; }); S.items = S.items.filter((it) => it.x > -70 && it.x < W + 70 && !it.gone);
            if (P.fall > 0) { P.fall -= dt; if (P.fall <= 0) { P.x = W / 2; P.h = 0; P.vy = 0; P.inv = 1.3; } }
            else {
              const dirIn = (S.keys.r ? 1 : 0) - (S.keys.l ? 1 : 0); if (P.stun > 0) P.stun -= dt;
              if (P.stun <= 0) { P.x += dirIn * CB.SPD * dt; if (dirIn) { P.face = dirIn; P.walk += dt * 12; } } P.moving = P.stun <= 0 && dirIn !== 0;
              if (P.h <= 0.01 && P.vy <= 0) { P.x += v * dt; P.h = 0; P.vy = 0; } else { P.vy -= 1050 * dt; P.h += P.vy * dt; P.x += v * dt * 0.25; if (P.h <= 0) { P.h = 0; P.vy = 0; } }
              if (P.inv > 0) P.inv -= dt;
              if (P.x < 6 || P.x > W - 6) { if (P.h < 6) { P.fall = 1.0; S.sc = Math.max(0, S.sc - 3); S.shake = 0.3; SFX.bad && SFX.bad(); pop(clamp(P.x, 30, W - 30), CB.Y - 40, '-3 SPLASH', '#ff6b5b', 1); } else P.x = clamp(P.x, 6, W - 6); }
              S.items.forEach((it) => {
                if (it.gone) return; const dx = Math.abs(it.x - P.x), py = P.h, iy = it.h * 46;
                if (it.k === 'coin' || it.k === 'gold') { if (dx < 20 && Math.abs(py + 22 - (iy + 14)) < 30) { it.gone = 1; const d = it.k === 'gold' ? 3 : 1; S.sc += d; SFX.good && SFX.good(); pop(it.x, CB.Y - 50 - iy, '+' + d, '#ffd77a'); } }
                else if (P.inv <= 0 && P.stun <= 0) { const hitCrate = it.k === 'crate' && dx < 20 && py < 22, hitDrone = it.k === 'drone' && dx < 22 && py > 14; if (hitCrate || hitDrone) { it.gone = 1; S.sc = Math.max(0, S.sc - 2); P.stun = 0.5; P.inv = 1.2; P.x += (v > 0 ? 1 : -1) * 16; S.shake = 0.25; S.flash = 0.25; SFX.bad && SFX.bad(); pop(it.x, CB.Y - 60, '-2', '#ff6b5b'); } }
              });
            }
            if (flipIn < 1.3 && S.warned !== Math.round(t + flipIn)) { S.warned = Math.round(t + flipIn); SFX.bad && SFX.bad(); }
            if (t - S.sentAt > 0.35 && S.sc !== S.sentS) { S.sentAt = t; S.sentS = S.sc; api.send({ s: S.sc }); }
          }
          g.save(); if (S.shake > 0) { S.shake -= dt; g.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7); }
          g.drawImage(bg, 0, 0);
          /* the belt */
          g.fillStyle = '#1b2026'; rrect(g, 0, CB.Y, W, CB.TH, 6); g.fill(); g.fillStyle = '#3a4350'; g.fillRect(0, CB.Y, W, 6);
          g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 3; for (let x = -40 + S.belt; x < W + 40; x += 40) { g.beginPath(); g.moveTo(x, CB.Y + 8); g.lineTo(x + 10 * Math.sign(v || 1), CB.Y + 19); g.lineTo(x, CB.Y + 30); g.stroke(); }
          g.fillStyle = '#c9a12a'; for (let x = 0; x < W; x += 24) g.fillRect(x, CB.Y + CB.TH - 6, 12, 6);
          [8, W - 8].forEach((x) => { g.fillStyle = '#ff7a1a'; g.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 150); g.fillRect(x - 8, CB.Y - 70, 16, 70); g.globalAlpha = 1; });
          /* things riding the belt */
          S.items.forEach((it) => {
            const x = cx0(it), y = CB.Y - it.h * 46;
            if (it.k === 'coin' || it.k === 'gold') { const sx = Math.abs(Math.cos(performance.now() / 260 + it.ph)), gd = it.k === 'gold'; g.save(); g.translate(x, y - 14); g.scale(Math.max(0.25, sx), 1); g.fillStyle = gd ? '#ffe566' : '#f5b81c'; g.strokeStyle = '#6b4a00'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, gd ? 11 : 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(-2, -3, gd ? 4 : 3, 0, 7); g.fill(); g.restore(); if (gd) { g.strokeStyle = 'rgba(255,240,150,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 14, 15 + Math.sin(performance.now() / 120) * 2, 0, 7); g.stroke(); } }
            else if (it.k === 'crate') { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, CB.Y + 1, 17, 4, 0, 0, 7); g.fill(); g.fillStyle = '#b87a3e'; g.strokeStyle = '#2a1608'; g.lineWidth = 2.5; rrect(g, x - 15, CB.Y - 30, 30, 30, 3); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 15, CB.Y - 30); g.lineTo(x + 15, CB.Y); g.moveTo(x + 15, CB.Y - 30); g.lineTo(x - 15, CB.Y); g.stroke(); }
            else { const by = CB.Y - 58 + Math.sin(performance.now() / 180 + it.ph) * 3; g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, CB.Y + 1, 12, 3, 0, 0, 7); g.fill(); g.strokeStyle = '#ff6b5b'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, by - 14); g.lineTo(x, by - 22); g.stroke(); g.fillStyle = '#7d8896'; g.strokeStyle = '#1a1e24'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, by, 17, 11, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x, by, 5, 0, 7); g.fill(); g.strokeStyle = '#ff6b5b'; g.beginPath(); g.moveTo(x - 10, by + 10); g.lineTo(x - 18, by + 18); g.moveTo(x + 10, by + 10); g.lineTo(x + 18, by + 18); g.stroke(); }
          });
          /* me */
          if (P.fall <= 0) { const blink = P.inv > 0 && Math.floor(performance.now() / 80) % 2; if (!blink) { const pose = P.stun > 0 ? 'stunned' : P.h > 4 ? 'jump' : P.moving ? (Math.floor(P.walk) % 2 ? 'run1' : 'run2') : 'neutral'; if (!drawAv(g, P.x, CB.Y - P.h, 70, { pose, flip: P.face > 0, shadow: true })) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(P.x, CB.Y - P.h - 30, 18, 0, 7); g.fill(); } } }
          drawPops(g, dt); g.restore();
          if (S.flash > 0) { S.flash -= dt; g.fillStyle = `rgba(255,40,30,${S.flash * 0.5})`; g.fillRect(0, 0, W, H); }
          strip(g, api, Object.assign({}, cs.pts, { [api.me]: S.sc }));
          /* belt direction sign */
          const dirL = v > 0 ? 'BELT  \u25B6  \u25B6  \u25B6' : 'BELT  \u25C0  \u25C0  \u25C0', warn = flipIn < 1.6 && t >= 0;
          g.fillStyle = warn ? (Math.floor(performance.now() / 150) % 2 ? '#ff5a4a' : '#7a1f18') : 'rgba(10,14,20,.85)'; rrect(g, 60, 52, W - 120, 34, 10); g.fill(); T(g, warn ? 'REVERSING!' : dirL, W / 2, 69, '20px ' + L, '#fff');
          T(g, 'Your coins: ' + S.sc, W / 2, 104, '24px ' + L, '#ffd77a');
          if (t < 0) { g.fillStyle = 'rgba(10,14,20,.7)'; g.fillRect(0, 120, W, 260); T(g, String(Math.ceil(-t)), W / 2, 230, '90px ' + L, '#ffd77a'); T(g, 'Run against the belt!', W / 2, 310, '26px ' + L, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const t = sx.t(), s = b.sh; if (t < 0 || sx.cs.done) return; const cv = s.cv || (s.cv = { next: 0, s: 0, sk: 0.4 + Math.random() * 0.6 }); if (now() < cv.next) return; cv.next = now() + 500 + Math.random() * 400;
      const r = Math.random(); if (r < 0.55 * cv.sk + 0.2) cv.s += Math.random() < 0.15 ? 3 : 1; else if (r > 0.92) cv.s = Math.max(0, cv.s - 2); send({ s: cv.s });
    }
  };

  /* ===================================================== TOWER OF TROUBLE: stack shapes of different weights, place them, hope it stands */
  const TWP = [
    { id: 'plank', w: 112, h: 14, d: 1.0, col: '#c98f4a', ed: '#6b4420', tag: '' }, { id: 'brick', w: 64, h: 26, d: 1.2, col: '#c0563a', ed: '#5a1f12', tag: '' }, { id: 'cube', w: 44, h: 44, d: 1.0, col: '#4aa3d9', ed: '#16405a', tag: '' },
    { id: 'tall', w: 30, h: 62, d: 1.1, col: '#7bc96a', ed: '#2a5a1e', tag: '' }, { id: 'slab', w: 92, h: 22, d: 2.8, col: '#7d8796', ed: '#262b33', tag: 'HEAVY' }, { id: 'foam', w: 84, h: 32, d: 0.28, col: '#f5e9b0', ed: '#8a7a3a', tag: 'LIGHT' }, { id: 'anvil', w: 54, h: 32, d: 5, col: '#2d313b', ed: '#0c0e12', tag: 'ANVIL' }
  ];
  const TWG = { L: 90, R: 270, BASE: 480 };
  const twPiece = (seed, i) => { const r = mkRng(hashStr(seed + ':tw' + i)), q = r(); const k = q < 0.16 ? 0 : q < 0.34 ? 1 : q < 0.5 ? 2 : q < 0.64 ? 3 : q < 0.77 ? 4 : q < 0.9 ? 5 : 6; return k; };
  const twMk = (k, rot) => { const d = TWP[k], w = rot ? d.h : d.w, h = rot ? d.w : d.h; return { k, w, h, m: d.w * d.h * d.d / 100, x: W / 2, col: d.col, ed: d.ed, tag: d.tag }; };
  function twCheck(bl) {
    let worst = 1, wi = -1;
    for (let i = 0; i < bl.length; i++) {
      const l = i === 0 ? TWG.L : Math.max(bl[i].x - bl[i].w / 2, bl[i - 1].x - bl[i - 1].w / 2), r = i === 0 ? TWG.R : Math.min(bl[i].x + bl[i].w / 2, bl[i - 1].x + bl[i - 1].w / 2);
      let M = 0, MX = 0; for (let j = i; j < bl.length; j++) { M += bl[j].m; MX += bl[j].m * bl[j].x; } const X = MX / M, mg = (r - l) > 0 ? Math.min(X - l, r - X) / (r - l) : -1;
      if (mg < worst) { worst = mg; wi = i; }
    }
    return { ok: worst >= 0, margin: worst, at: wi };
  }
  SH['tower-trouble'] = {
    host: {
      init(c) { c.cs = { us: c.us, pts: {}, best: {}, tp: {}, done: false }; c.us.forEach((u) => { c.cs.pts[u] = 0; c.cs.best[u] = 0; c.cs.tp[u] = 0; }); },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0) return; const t = c.t(), cap = Math.min(500, Math.floor(t * 9) + 25);
        const h = clamp(Math.round(Number(m.h)) || 0, 0, cap), b = clamp(Math.round(Number(m.b)) || 0, 0, cap), k = clamp(Math.round(Number(m.k)) || 0, 0, 99);
        cs.pts = put(cs.pts, u, h); cs.best = put(cs.best, u, Math.max(cs.best[u] || 0, b, h)); cs.tp = put(cs.tp, u, k); if (h >= (cs.best[u] || 0)) (c.at = c.at || {})[u] = c.now(); c.pub();
      },
      tick() { },
      rank(c) { const cs = c.cs, key = (u) => (cs.pts[u] || 0) * 10 + (cs.best[u] || 0) * 0.01; return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: (cs.pts[u] || 0) + ' ft' + (cs.tp[u] ? ' (' + cs.tp[u] + ' toppled)' : ''), p: (cs.pts[u] || 0) / 60, done: !!cs.done })); }
    },
    mount(api) {
      const S = { bl: [], i: 0, rot: 0, px: W / 2, best: 0, tops: 0, fall: [], cam: 0, flash: 0, shake: 0, sentAt: 0, nextAt: 0, ban: 0, banT: '', lastMsg: '' };
      api.ctrl(`<div style="display:flex;gap:8px"><button class="big" id="twT" style="flex:1;min-height:84px">TURN</button><button class="big" id="twP" style="flex:1.6;min-height:84px">PLACE</button></div><p class="note">Drag to slide the piece. TURN lays it on its side. PLACE puts it on the tower. Heavy pieces low and in the middle, light ones up high. If the tower tips, it all comes down and you start over!</p>`);
      const cur = () => twMk(twPiece(api.seed, S.i), S.rot);
      const height = () => S.bl.reduce((a, b) => a + b.h, 0), ft = () => Math.round(height() / 10);
      const report = (force) => { const t = api.t(); if (!force && t - S.sentAt < 0.25) return; S.sentAt = t; api.send({ h: ft(), b: S.best, k: S.tops }); };
      const place = () => {
        if (!api.live() || api.over() || api.t() < 0 || performance.now() < S.nextAt || S.fall.length) return; S.nextAt = performance.now() + 220;
        const p = cur(), x = clamp(S.px, p.w / 2, W - p.w / 2); p.x = x; const below = S.bl.length ? S.bl[S.bl.length - 1] : null;
        const l = below ? Math.max(x - p.w / 2, below.x - below.w / 2) : Math.max(x - p.w / 2, TWG.L), r = below ? Math.min(x + p.w / 2, below.x + below.w / 2) : Math.min(x + p.w / 2, TWG.R);
        S.i++; S.rot = 0;
        if (r - l < 3) { S.fall.push(Object.assign(p, { y: TWG.BASE - height() - p.h - 54, vx: (x < W / 2 ? -1 : 1) * 60, vy: 100, r: 0, vr: (x < W / 2 ? -1 : 1) * 3, y0: 1, miss: 1 })); SFX.bad && SFX.bad(); pop(x, 250, 'MISSED', '#ff9a8a'); return; }
        p.dy = 46; S.bl.push(p); const chk = twCheck(S.bl);
        if (!chk.ok) {
          S.tops++; S.shake = 0.5; S.flash = 0.45; SFX.bad && SFX.bad(); let yb = TWG.BASE; S.bl.forEach((b, i) => { b.y = yb - b.h; yb -= b.h; S.fall.push(Object.assign(b, { vx: (Math.random() - 0.5) * 220 + (i > chk.at ? (b.x < W / 2 ? -1 : 1) * 80 : 0), vy: -80 - Math.random() * 120, r: 0, vr: (Math.random() - 0.5) * 6, y0: 0 })); });
          S.bl = []; S.ban = 1.8; S.banT = 'TOPPLED! Start over'; report(true); return;
        }
        SFX.good && SFX.good(); S.best = Math.max(S.best, ft()); report(true);
      };
      document.getElementById('twP').addEventListener('pointerdown', (e) => { e.preventDefault(); place(); });
      document.getElementById('twT').addEventListener('pointerdown', (e) => { e.preventDefault(); if (S.fall.length) return; S.rot = S.rot ? 0 : 1; SFX.tap && SFX.tap(); });
      api.on('pointerdown', (e) => { const [x] = local(e); S.px = x; }); api.on('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') S.px = local(e)[0]; });
      api.key((k) => { if (k === 'ArrowLeft') S.px -= 8; if (k === 'ArrowRight') S.px += 8; if (k === ' ' || k === 'Enter') place(); if (k === 'ArrowUp' || k === 'r' || k === 'R') { S.rot = S.rot ? 0 : 1; } });
      const block = (g, b, x, y, wob) => { g.save(); g.translate(x + wob, y); g.fillStyle = b.col; g.strokeStyle = b.ed; g.lineWidth = 3; rrect(g, -b.w / 2, 0, b.w, b.h, 4); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-b.w / 2 + 3, 3, b.w - 6, Math.min(5, b.h / 4));
        if (b.tag === 'HEAVY' || b.tag === 'ANVIL') { g.fillStyle = 'rgba(255,255,255,.55)'; [[-b.w / 2 + 6, 6], [b.w / 2 - 6, 6], [-b.w / 2 + 6, b.h - 6], [b.w / 2 - 6, b.h - 6]].forEach(([a, c]) => { g.beginPath(); g.arc(a, c, 2, 0, 7); g.fill(); }); }
        if (b.tag && b.h >= 20 && b.w >= 40) T(g, b.tag, 0, b.h / 2 + 1, '700 ' + (b.tag === 'ANVIL' ? 11 : 12) + 'px "Fredoka",sans-serif', b.tag === 'LIGHT' ? '#8a7a3a' : '#fff'); else if (b.tag === 'LIGHT') T(g, 'L', 0, b.h / 2, '700 11px "Fredoka",sans-serif', '#8a7a3a'); g.restore(); };
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; {
        const b = bg.getContext('2d'); let gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b3f6a'); gr.addColorStop(0.7, '#6a7fb0'); gr.addColorStop(1, '#a9b9d6'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
        const r = mkRng(3); for (let i = 0; i < 6; i++) { b.fillStyle = 'rgba(255,255,255,.22)'; b.beginPath(); b.ellipse(r() * W, 100 + r() * 280, 40 + r() * 40, 10 + r() * 8, 0, 0, 7); b.fill(); }
      }
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; } dt = Math.min(dt, 0.05); if (cs.done && !api.over()) api.finish();
          const H0 = height(), top = TWG.BASE - H0, want = Math.max(0, 330 - top); S.cam += (want - S.cam) * Math.min(1, dt * 4);
          const chk = S.bl.length ? twCheck(S.bl) : { margin: 1, at: -1 };
          g.save(); if (S.shake > 0) { S.shake -= dt; g.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9); } g.drawImage(bg, 0, 0); g.translate(0, S.cam);
          g.fillStyle = '#4a7a3a'; g.fillRect(-20, TWG.BASE, W + 40, 200); g.fillStyle = '#6aa24e'; g.fillRect(-20, TWG.BASE, W + 40, 8); g.fillStyle = '#8c8f98'; g.strokeStyle = '#3a3d46'; g.lineWidth = 3; rrect(g, TWG.L - 4, TWG.BASE - 3, TWG.R - TWG.L + 8, 14, 3); g.fill(); g.stroke();
          let yb = TWG.BASE; const wobAmp = chk.margin < 0.16 && S.bl.length > 1 ? (0.16 - Math.max(0, chk.margin)) * 40 : 0;
          S.bl.forEach((b, i) => { const y = yb - b.h; if (b.dy > 0) b.dy = Math.max(0, b.dy - dt * 520); block(g, b, b.x, y - b.dy, i >= chk.at && wobAmp ? Math.sin(performance.now() / 55 + i) * wobAmp : 0); yb = y; });
          S.fall.forEach((b) => { b.vy += 900 * dt; b.x += b.vx * dt; if (b.y0) { b.y += b.vy * dt; } else { b.y += b.vy * dt; } b.r += b.vr * dt; g.save(); g.translate(b.x, b.y + b.h / 2); g.rotate(b.r); g.translate(-b.x, -(b.y + b.h / 2)); block(g, b, b.x, b.y, 0); g.restore(); });
          S.fall = S.fall.filter((b) => b.y < 900); if (S.ban > 0) S.ban -= dt;
          if (!S.fall.length && t >= 0 && !api.over()) {
            const p = cur(), x = clamp(S.px, p.w / 2, W - p.w / 2), py = top - p.h - 54 + Math.sin(performance.now() / 300) * 3; g.save(); g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.setLineDash([5, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(x, py + p.h); g.lineTo(x, top); g.stroke(); g.setLineDash([]); g.restore(); block(g, p, x, py, 0);
          }
          drawPops(g, dt); g.restore();
          if (S.flash > 0) { S.flash -= dt; g.fillStyle = `rgba(255,40,30,${S.flash * 0.5})`; g.fillRect(0, 0, W, H); }
          strip(g, api, Object.assign({}, cs.pts, { [api.me]: ft() }));
          g.fillStyle = 'rgba(10,16,30,.8)'; rrect(g, 10, 50, 150, 54, 10); g.fill(); T(g, 'HEIGHT', 20, 63, '700 11px "Fredoka",sans-serif', '#bcd0ff', 'left'); T(g, ft() + ' ft', 20, 86, '26px ' + L, '#fff', 'left'); T(g, 'best ' + S.best + '   toppled ' + S.tops, 20, 99, '700 11px "Fredoka",sans-serif', '#9fb4e8', 'left');
          const nx = twMk(twPiece(api.seed, S.i + 1), 0); g.fillStyle = 'rgba(10,16,30,.8)'; rrect(g, W - 110, 50, 100, 54, 10); g.fill(); T(g, 'NEXT', W - 60, 62, '700 11px "Fredoka",sans-serif', '#bcd0ff'); { const sc = Math.min(1, 60 / nx.w, 30 / nx.h); g.save(); g.translate(W - 60, 88 - (nx.h * sc) / 2); g.scale(sc, sc); block(g, nx, 0, 0, 0); g.restore(); }
          if (S.ban > 0) { g.globalAlpha = Math.min(1, S.ban); T(g, S.banT, W / 2, 200, '36px ' + L, '#ff9a8a'); g.globalAlpha = 1; }
          if (t < 0) { g.fillStyle = 'rgba(10,16,30,.65)'; g.fillRect(0, 120, W, 330); T(g, String(Math.ceil(-t)), W / 2, 240, '90px ' + L, '#ffd77a'); T(g, 'Stack it high!', W / 2, 320, '28px ' + L, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const t = sx.t(), s = b.sh; if (t < 0 || sx.cs.done) return; const tw = s.tw || (s.tw = { next: 0, h: 0, b: 0, k: 0, sk: 0.5 + Math.random() * 0.6 }); if (now() < tw.next) return; tw.next = now() + 2200 + Math.random() * 1800;
      if (Math.random() < 0.13 / tw.sk && tw.h > 4) { tw.h = 0; tw.k++; } else tw.h += 1 + Math.round(Math.random() * 3 * tw.sk); tw.b = Math.max(tw.b, tw.h); send({ h: tw.h, b: tw.b, k: tw.k });
    }
  };
}
