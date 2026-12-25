// SCREWVIVOR shared-board challenges, part 7: Falling Apart (the floor collapses, last one standing)
// and Claim to Fame (walk over squares to claim them, cross other people's to steal them).
import { panel, spr, has as artOK } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, drawAvFor, local } from './sv-games.js';
import { T, drawGuy, follow } from './sv-shared6.js';

const L = '"Lilita One",sans-serif', F = '700 14px "Fredoka",sans-serif', OL = '#22180f';
const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
/* drag anywhere to steer: how far you drag from where you first touched is the direction */
export function stick(api) {
  const S = { id: null, ox: 0, oy: 0, x: 0, y: 0, k: {} };
  api.on('pointerdown', (e) => { if (S.id != null) return; S.id = e.pointerId; [S.ox, S.oy] = local(e); S.x = S.ox; S.y = S.oy; });
  api.on('pointermove', (e) => { if (e.pointerId !== S.id) return; [S.x, S.y] = local(e); const d = Math.hypot(S.x - S.ox, S.y - S.oy); if (d > 46) { S.ox = S.x - (S.x - S.ox) / d * 46; S.oy = S.y - (S.y - S.oy) / d * 46; } });
  const up = (e) => { if (e.pointerId === S.id) S.id = null; }; api.on('pointerup', up); api.on('pointercancel', up);
  S.dir = () => { let x = 0, y = 0; const k = S.k; if (k.ArrowLeft || k.a) x--; if (k.ArrowRight || k.d) x++; if (k.ArrowUp || k.w) y--; if (k.ArrowDown || k.s) y++; if (!x && !y && (S.px || S.py)) return [S.px, S.py]; if (!x && !y && S.id != null) { x = S.x - S.ox; y = S.y - S.oy; if (Math.hypot(x, y) < 7) return [0, 0]; } const m = Math.hypot(x, y); return m ? [x / m, y / m] : [0, 0]; };
  S.draw = (g) => { if (S.id == null) return; g.fillStyle = 'rgba(255,255,255,.14)'; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(S.ox, S.oy, 40, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(S.x, S.y, 17, 0, 7); g.fill(); };
  /* a thumb stick in the controls, so your finger does not cover the board */
  S.pad = (id) => { const el = document.getElementById(id); if (!el) return; const kn = el.firstElementChild; let pid = null; const mv = (e) => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const d = Math.hypot(x, y) || 1, m = Math.min(1, d / (R * 0.62)); S.px = d < R * 0.16 ? 0 : x / d; S.py = d < R * 0.16 ? 0 : y / d; kn.style.transform = `translate(${x / d * m * R * 0.5}px,${y / d * m * R * 0.5}px)`; };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { el.setPointerCapture(pid); } catch (_) { } mv(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === pid) mv(e); }); const up = (e) => { if (e.pointerId !== pid) return; pid = null; S.px = S.py = 0; kn.style.transform = ''; }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => el.addEventListener(n, up)); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
  return S;
}
export const PADH = (id, s = 112) => `<div id="${id}" aria-label="Move" style="width:${s}px;height:${s}px;flex:none;border-radius:50%;background:radial-gradient(circle,#4a3018,#2b1a0f);border:3px solid #d9a653;box-shadow:inset 0 0 18px #000a;display:grid;place-items:center;touch-action:none;user-select:none;-webkit-user-select:none"><span style="width:${s * 0.44}px;height:${s * 0.44}px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff3c4,#ffb63e 45%,#b8640f);box-shadow:0 3px 7px #000a;pointer-events:none"></span></div>`;

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;

  /* ===================================================== FALLING APART */
  const HX = { n: 8, m: 14, w: 41, h: 29.5, x0: 16, y0: 108 }, NT = HX.n * HX.m;
  const TX = [], TY = []; for (let r = 0; r < HX.m; r++) for (let c = 0; c < HX.n; c++) { TX.push(HX.x0 + 20 + c * HX.w + (r % 2 ? 20.5 : 0)); TY.push(HX.y0 + r * HX.h); }
  const tileAt = (x, y) => { let b = -1, bd = 1e9; for (let i = 0; i < NT; i++) { const dx = (TX[i] - x) / 20.5, dy = (TY[i] - y) / 19, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = i; } } return bd < 1.28 ? b : -1; };
  const scCache = {};
  /* when each tile drops. The floor that is left always stays connected by jumps, and a few tiles hang on to the end */
  const sched = (seed, limit) => {
    const key = seed + ':' + limit; if (scCache[key]) return scCache[key]; const r = mkRng(hashStr(key + ':fall')), left = new Set(Array.from({ length: NT }, (_, i) => i)), S = new Array(NT).fill(0), order = [];
    const near = []; for (let i = 0; i < NT; i++) { near.push([]); for (let j = 0; j < NT; j++) if (i !== j && Math.hypot(TX[i] - TX[j], (TY[i] - TY[j]) * 1.25) < 86) near[i].push(j); }
    const ok = (x) => { left.delete(x); const st = [left.values().next().value], seen = new Set(st); while (st.length) near[st.pop()].forEach((j) => { if (left.has(j) && !seen.has(j)) { seen.add(j); st.push(j); } }); const g = seen.size === left.size; left.add(x); return g; };
    let focus = Math.floor(r() * NT); while (left.size > 1) { const a = [...left]; let x; if (r() < 0.55) { a.sort((p, q) => Math.hypot(TX[p] - TX[focus], TY[p] - TY[focus]) - Math.hypot(TX[q] - TX[focus], TY[q] - TY[focus])); x = a[Math.floor(r() * Math.min(5, a.length))]; } else x = a[Math.floor(r() * a.length)]; if (r() < 0.16) focus = Math.floor(r() * NT); let tr = 0; while (!ok(x) && tr++ < 60) x = a[Math.floor(r() * a.length)]; left.delete(x); order.push(x); } order.push([...left][0]);
    /* waves: small at first, bigger later, then the last six go one at a time */
    const END = limit - 2, tail = 6, body = order.length - tail, t0 = 5, t1 = END - tail * 2.4, waves = Math.max(6, Math.round((t1 - t0) / 3.1)); let k = 0; for (let w = 0; w < waves; w++) { const upto = Math.round(body * Math.pow((w + 1) / waves, 1.25)), tw = t0 + (t1 - t0) * (w + 0.4) / waves; for (; k < upto; k++) S[order[k]] = tw + r() * 0.7; } for (; k < order.length; k++) S[order[k]] = t1 + (k - body + 1) * 2.4; S[order[order.length - 1]] = END;
    return (scCache[key] = S);
  };
  const dropAt = (S, f, lf, i) => Math.min(S[i], f && f[i] != null ? f[i] : 1e9, lf && lf[i] != null ? lf[i] : 1e9);
  const hexP = (g, x, y, s) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.5236; g.lineTo(x + Math.cos(a) * 23 * s, y + Math.sin(a) * 18.4 * s); } g.closePath(); };
  let hexArt = null; const tiles = () => { if (hexArt) return hexArt; hexArt = []; for (let v = 0; v < 6; v++) { const c = document.createElement('canvas'); c.width = 156; c.height = 186; const g = c.getContext('2d'); g.scale(3, 3); const x = 26, y = 22, r = mkRng(40 + v * 7), warm = v >= 4;
    g.beginPath(); g.moveTo(x - 20, y + 9); g.lineTo(x - 17, y + 26); g.quadraticCurveTo(x - 6, y + 34 + r() * 4, x + 1, y + 37); g.quadraticCurveTo(x + 9, y + 33, x + 17, y + 26); g.lineTo(x + 20, y + 9); g.closePath(); const q = g.createLinearGradient(x - 20, 0, x + 20, 0); q.addColorStop(0, warm ? '#c0583c' : '#8b8a80'); q.addColorStop(0.5, warm ? '#93382a' : '#6a6a66'); q.addColorStop(1, warm ? '#5c1f1c' : '#45464a'); g.fillStyle = q; g.fill(); g.strokeStyle = OL; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke();
    hexP(g, x, y, 0.93); const p = g.createLinearGradient(0, y - 18, 0, y + 18); if (warm) { p.addColorStop(0, '#ffb07a'); p.addColorStop(1, '#e8663a'); } else { p.addColorStop(0, ['#dcdac8', '#d2d2c4', '#e2dcc6', '#cfd4c4'][v]); p.addColorStop(1, ['#aeac9a', '#a2a498', '#b4ac94', '#9ea692'][v]); } g.fillStyle = p; g.fill(); g.stroke(); hexP(g, x, y, 0.72); g.strokeStyle = warm ? 'rgba(120,30,16,.5)' : 'rgba(80,78,66,.4)'; g.lineWidth = 1.2; g.stroke();
    if (warm) { g.strokeStyle = '#5c1712'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x - 13, y - 6); g.lineTo(x - 4, y - 1); g.lineTo(x - 7, y + 8); g.moveTo(x - 4, y - 1); g.lineTo(x + 7, y - 6); g.lineTo(x + 14, y + 2); if (v === 5) { g.moveTo(x + 7, y - 6); g.lineTo(x + 4, y - 13); g.moveTo(x - 7, y + 8); g.lineTo(x + 3, y + 13); } g.stroke(); } else { for (let i = 0; i < 5; i++) { const a = r() * 6.3, d = 8 + r() * 9; g.fillStyle = i % 2 ? '#7db350' : '#98c964'; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75, 2 + r() * 3, 1.4 + r() * 1.6, 0, 0, 7); g.fill(); } }
    hexArt.push(c); } return hexArt; };
  let skyC = null; const abyss = (g, vw, t) => { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#2a6fb0'); s.addColorStop(0.55, '#5fb6dc'); s.addColorStop(1, '#c9eef2'); g.fillStyle = s; g.fillRect(0, 0, vw, H); if (!skyC && artOK()) { skyC = document.createElement('canvas'); skyC.width = 900; skyC.height = 560; const q = skyC.getContext('2d'), r = mkRng(5); for (let i = 0; i < 26; i++) { const x = r() * 900, y = 60 + r() * 500, k = 0.6 + y / 560; [0, 900, -900].forEach((o) => spr(q, 'cloud', x + o, y, k * 1.5, { a: 0.3 + 0.4 * y / 560 })); } } if (skyC) for (let x = -((t * 9) % 900 + 900) % 900; x < vw; x += 900) g.drawImage(skyC, x, 0); };
  /* everything on the floor, back to front. guys: [{x,y,z,...}] */
  const floor = (g, S, f, lf, t, guys) => {
    const A = tiles(), it = []; for (let i = 0; i < NT; i++) { const d = dropAt(S, f, lf, i), e = t - d; if (e > 1) continue; it.push({ y: TY[i] - 14 + (e > 0 ? -6 : 0), i, e }); } guys.forEach((q) => it.push({ y: q.y + (q.fall ? -10 : 6), q })); it.sort((a, b) => a.y - b.y);
    it.forEach((o) => { if (o.q) { const q = o.q; if (q.fall) { const e = q.fall; if (e > 1) return; g.save(); g.translate(q.x, q.y + 560 * e * e); g.rotate(e * 4); g.scale(1 - e * 0.5, 1 - e * 0.5); g.translate(-q.x, -q.y); g.globalAlpha = 1 - e; drawGuy(g, q.av, { x: q.x, y: q.y, face: q.face, pose: 'knocked' }, 44, '', q.col, q.me, 1 - e); g.restore(); return; }
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(q.x, q.y + 1, 12 - (q.z || 0) * 0.08, 4.5, 0, 0, 7); g.fill(); drawGuy(g, q.av, { x: q.x, y: q.y - (q.z || 0), face: q.face, run: q.run, walk: q.walk, air: (q.z || 0) > 2, fin: q.win }, 44, q.name, q.col, q.me, q.al); return; }
      const i = o.i, e = o.e, warn = e > -1.7; let x = TX[i], y = TY[i], a = 1, v = (i * 7 + (i >> 3)) % 4; if (e > 0) { y += 520 * e * e; a = 1 - e; } else if (warn) { const k = 1 + e / 1.7; x += Math.sin(t * 55 + i) * (0.5 + k * 1.8); y += Math.cos(t * 47 + i) * k; }
      g.globalAlpha = a; if (warn || e > 0) v = e > -0.85 ? 5 : 4; g.drawImage(A[v], x - 26, y - 22, 52, 62); g.globalAlpha = 1; });
  };
  SH['falling-apart'] = {
    pubMs: 100,
    host: {
      init(c) { c.cs = { us: c.us, alive: c.us.slice(), out: [], f: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs, t = c.t(); if (cs.done || !(cs.alive || []).includes(u) || t < 0) return;
        if (m.out) { if (t < 3) return; cs.alive = cs.alive.filter((x) => x !== u); cs.out = (cs.out || []).concat(u); if (!cs.alive.length || (cs.us.length > 1 && cs.alive.length <= 1)) cs.done = true; c.pub(); return; }
        const i = Math.round(Number(m.s)); if (i >= 0 && i < NT && !(cs.f && cs.f[i] != null) && t > 2) { cs.f = put(cs.f, i, Math.round((t + 0.8) * 100) / 100); c.pub(); }
      },
      tick(c) { const cs = c.cs; if (!cs.done && c.t() >= c.limit - 0.3) { cs.done = true; c.pub(); } },
      rank(c) { const cs = c.cs, al = cs.alive || [], out = cs.out || [], order = al.concat(out.slice().reverse()), n = order.length; return order.map((u, i) => ({ u, key: al.includes(u) ? n + 1 : n - i, lab: al.includes(u) ? (cs.done && al.length === 1 ? 'Last one standing' : 'Still standing') : 'Fell ' + (out.indexOf(u) + 1) + ' of ' + cs.us.length, p: al.includes(u) ? (cs.done ? 1 : 0.6) : (out.indexOf(u) + 1) / (n + 1) * 0.6, done: !!cs.done && i === 0, fail: !al.includes(u) })); }
    },
    mount(api) {
      const S = sched(String(api.seed), api.limit), us0 = (api.cs().us || [api.me]), sp = us0.map((_, i) => { const a = i / us0.length * 6.283; return tileAt(180 + Math.cos(a) * 105, 300 + Math.sin(a) * 120); }), s0 = sp[Math.max(0, us0.indexOf(api.me))];
      const me = { x: TX[s0], y: TY[s0], z: 0, jt: -1, face: 1, fall: 0, sent: 0, on: -1, dw: 0, walk: 0, run: false, gr: 0 }, lf = {}, oth = {}, keys = stick(api);
      api.ctrl('<div style="display:flex;gap:14px;align-items:center;width:100%">' + PADH('faS') + '<button class="big" id="faJ" style="min-height:104px;flex:1;touch-action:none">JUMP</button></div><p class="note">Left thumb moves, right thumb jumps. Red tiles are about to drop, and standing still drops yours too!</p>'); keys.pad('faS');
      let jp = 0; const jump = () => { jp = 0.12; }; document.getElementById('faJ').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); }); api.key((k) => { keys.k[k] = 1; if (k === ' ' || k === 'Enter') jump(); }); api.keyUp((k) => { keys.k[k] = 0; });
      return { frame(t, dt) {
        const g = api.g, cs = api.cs(), now = performance.now(); if (!cs.us) return; if (cs.done && !api.over()) api.finish(); const al = cs.alive || [], alive = al.includes(api.me);
        if (api.live() && alive && !me.fall) {
          const [dx, dy] = keys.dir(); me.run = !!(dx || dy); if (Math.abs(dx) > 0.15) me.face = dx > 0 ? 1 : -1; me.x = clamp(me.x + dx * 128 * dt, 8, W - 8); me.y = clamp(me.y + dy * 104 * dt, HX.y0 - 26, HX.y0 + HX.h * (HX.m - 1) + 26); if (me.run) me.walk += dt * 9.5;
          jp = Math.max(0, jp - dt); if (me.jt >= 0) { me.jt += dt; me.z = Math.max(0, Math.sin(me.jt / 0.6 * 3.1416) * 40); if (me.jt >= 0.6) { me.jt = -1; me.z = 0; me.on = -1; } } else if (jp > 0) { jp = 0; me.jt = 0; SFX.tap(); }
          if (me.jt < 0) { const i = tileAt(me.x, me.y), gone = i < 0 || t >= dropAt(S, cs.f, lf, i); if (gone) { me.gr += dt; if (me.gr > 0.07 && t > 1) { me.fall = 0.001; SFX.bad(); if (!me.sent) { me.sent = 1; api.send({ out: 1 }); } } } else { me.gr = 0; if (i !== me.on) { me.on = i; me.dw = 0; } me.dw += dt; if (me.dw > 2 && lf[i] == null && t > 2.5) { lf[i] = t + 0.8; api.send({ s: i }); } } }
        } else if (me.fall) { me.fall += dt; if (alive && api.live() && me.fall > 2 * me.sent) { me.sent++; api.send({ out: 1 }); } }
        api.pub({ x: Math.round(me.x), y: Math.round(me.y), z: me.jt >= 0 ? 1 : 0, f: me.fall ? 1 : 0 });
        const guys = [], lv = api.lv(); cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.x == null) return; const o = oth[u] || (oth[u] = { face: 1, z: 0 }); follow(o, q, dt, now); if (q.z && !(o.jt >= 0)) o.jt = 0; if (o.jt >= 0) { o.jt += dt; o.z = Math.max(0, Math.sin(o.jt / 0.6 * 3.1416) * 40); if (o.jt >= 0.6) { o.jt = q.z ? 0.001 : -1; o.z = 0; } } if (!al.includes(u) || q.f) o.fall = (o.fall || 0) + dt; guys.push({ x: o.x, y: o.y, z: o.z, face: o.face, run: o.run, walk: o.walk, fall: o.fall, av: api.av && api.av(u), col: colOf(cs.us, u), name: shortName(api.name(u)), al: 0.92, win: cs.done && al.includes(u) }); });
        if (alive || me.fall) guys.push({ x: me.x, y: me.y, z: me.z, face: me.face, run: me.run && me.jt < 0, walk: me.walk, fall: me.fall, av: api.av && api.av(api.me), col: '#ff8a2a', me: true, name: 'You', al: 1, win: cs.done && alive });
        abyss(g, W, t); floor(g, S, cs.f, lf, Math.max(0, t), guys); keys.draw(g);
        panel(g, 8, 8, W - 16, 38, 10); T(g, t < 0 ? 'Get ready' : al.length + ' still standing', W / 2, 27, '700 17px "Fredoka",sans-serif', '#fff');
        if (alive && me.jt < 0 && me.dw > 1.2 && lf[me.on] == null && t > 2.5) T(g, 'MOVE!', me.x, me.y - 66, '22px ' + L, '#ff7a5a', 'center', 5);
        if (t < 0) { T(g, String(Math.ceil(-t)), W / 2, 230, '96px ' + L, '#ffd77a', 'center', 12); T(g, 'Stay on the tiles!', W / 2, 300, '26px ' + L, '#fff', 'center', 6); }
        if (!alive && me.fall > 0.8 && !cs.done) T(g, 'You fell! Watching\u2026', W / 2, 66, '22px ' + L, '#ffd77a', 'center', 5);
        if (cs.done) T(g, al.length === 1 ? (al[0] === api.me ? 'YOU WIN!' : api.name(al[0]) + ' wins!') : 'Time!', W / 2, 78, '38px ' + L, '#7dffae', 'center', 8);
      } };
    },
    watch() { const oth = {}; return (g, vw, vh, api, t, dt) => { const cs = api.cs(); if (!cs.us) return; const S = sched(String(api.seed), api.limit), s = vh / 530, w = vw / s, al = cs.alive || [], lv = api.lv(), now = performance.now(), guys = []; g.save(); g.scale(s, s); abyss(g, w, t); g.translate(w / 2 - 180, -16);
      cs.us.forEach((u) => { const q = lv[u]; if (!q || q.x == null) return; const o = oth[u] || (oth[u] = { face: 1, z: 0 }); follow(o, q, dt, now); if (q.z && !(o.jt >= 0)) o.jt = 0; if (o.jt >= 0) { o.jt += dt; o.z = Math.max(0, Math.sin(o.jt / 0.6 * 3.1416) * 40); if (o.jt >= 0.6) { o.jt = q.z ? 0.001 : -1; o.z = 0; } } if (!al.includes(u) || q.f) o.fall = (o.fall || 0) + dt; guys.push({ x: o.x, y: o.y, z: o.z, face: o.face, run: o.run, walk: o.walk, fall: o.fall, av: api.av(u), col: colOf(cs.us, u), name: shortName(api.name(u)), al: 1, win: cs.done && al.includes(u) }); }); floor(g, S, cs.f, null, Math.max(0, t), guys); g.restore(); }; },
    bot(b, sx, send, dt, now, pt) {
      const cs = sx.cs, t = sx.t(); if (cs.done || !(cs.alive || []).includes(b.u)) return; const S = sched(String(sx.seed), sx.limit), s = b.fa && b.fa.sd === sx.seed ? b.fa : (b.fa = { sd: sx.seed }); if (s.x == null) { const i = cs.us.indexOf(b.u), a = i / cs.us.length * 6.283, q = tileAt(180 + Math.cos(a) * 105, 300 + Math.sin(a) * 120); s.x = TX[q]; s.y = TY[q]; s.to = q; s.sk = 0.3 + Math.random() * 0.65; s.nx = 0; s.jt = -1; }
      if (t < 0) { pt({ x: Math.round(s.x), y: Math.round(s.y), z: 0, f: 0 }); return; }
      if (now() > s.nx || t > dropAt(S, cs.f, null, s.to) - 0.9) { s.nx = now() + 900 + Math.random() * 900; let best = s.to, bv = -1e9; for (let i = 0; i < NT; i++) { const d = Math.hypot(TX[i] - s.x, TY[i] - s.y); if (d > 88) continue; const v = Math.min(dropAt(S, cs.f, null, i) - t, 3 + s.sk * 14) + Math.random() * (5 - s.sk * 4) - d * 0.012; if (v > bv && i !== s.to) { bv = v; best = i; } } s.to = best; }
      const dx = TX[s.to] - s.x, dy = TY[s.to] - s.y, d = Math.hypot(dx, dy), st = Math.min(d, 122 * dt); if (d > 0.5) { s.x += dx / d * st; s.y += dy / d * st; }
      const i = tileAt(s.x, s.y), gone = i < 0 || t >= dropAt(S, cs.f, null, i); if (s.jt >= 0) { s.jt += dt; if (s.jt > 0.6) s.jt = -1; } else if (gone) { if (d > 4 && d < 88 && Math.random() < 0.62 + s.sk * 0.37) s.jt = 0; else { s.dead = (s.dead || 0) + dt; if (s.dead > 0.3 && t > 3) { send({ out: 1 }); pt({ x: Math.round(s.x), y: Math.round(s.y), z: 0, f: 1 }); return; } } }
      if (!s.pt || now() - s.pt > 110) { s.pt = now(); pt({ x: Math.round(s.x), y: Math.round(s.y), z: s.jt >= 0 ? 1 : 0, f: 0 }); }
    }
  };

  /* ===================================================== CLAIM TO FAME */
  const CF = { C: 18, R: 22, S: 20, Y: 74 }, NC = CF.C * CF.R, CP = ['#ff5a4a', '#3f9bff', '#ffd22e', '#3fcf6a', '#b06bff', '#ff8a1f', '#25d4d4', '#ff74c0', '#9ae02a', '#7a5cff', '#d98a4a', '#ff3d86', '#4fe0a4', '#8fb4ff', '#c9b22a', '#c05a6a'];
  const ccol = (us, u) => CP[Math.max(0, us.indexOf(u)) % CP.length], chr = (i) => i.toString(36);
  const cellsNear = (x, y, r) => { const o = [], c0 = Math.floor((x - r) / CF.S), c1 = Math.floor((x + r) / CF.S), r0 = Math.floor((y - CF.Y - r) / CF.S), r1 = Math.floor((y - CF.Y + r) / CF.S); for (let q = Math.max(0, r0); q <= Math.min(CF.R - 1, r1); q++) for (let c = Math.max(0, c0); c <= Math.min(CF.C - 1, c1); c++) if (Math.hypot((c + 0.5) * CF.S - x, (q + 0.5) * CF.S + CF.Y - y) <= r) o.push(q * CF.C + c); return o; };
  const PUT = ['roller', 'boots', 'bomb'], puC = {};
  const pups = (seed, lim) => { const k = seed + ':' + lim; if (puC[k]) return puC[k]; const r = mkRng(hashStr(k + ':pu')), o = []; for (let t = 6, i = 0; t < lim - 5; t += 4.6 + r() * 2.4, i++) o.push({ i, t, k: PUT[Math.floor(r() * 3)], x: 30 + r() * 300, y: CF.Y + 24 + r() * (CF.R * CF.S - 48) }); return (puC[k] = o); };
  const star = (g, x, y, r, c, a = 0) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, b = i / 10 * 6.2832 - 1.5708 + a; g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } g.closePath(); g.fillStyle = c; g.fill(); };
  let stage = null; const stageC = () => { if (stage) return stage; stage = document.createElement('canvas'); stage.width = 360 * 2; stage.height = CF.R * CF.S * 2; const g = stage.getContext('2d'); g.scale(2, 2); const r = mkRng(9); for (let y = 0; y < CF.R / 2; y++) for (let x = 0; x < CF.C / 2; x++) { const v = (x + y) % 2; g.fillStyle = v ? '#3a3350' : '#322b46'; g.fillRect(x * 40, y * 40, 40, 40); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,235,250' : '150,120,190'},.14)`; g.fillRect(x * 40 + r() * 40, y * 40 + r() * 40, 1.6, 1.6); } star(g, x * 40 + 20, y * 40 + 21, 13, v ? '#4b4168' : '#433a5e'); star(g, x * 40 + 20, y * 40 + 21, 10, v ? '#413859' : '#393150'); g.strokeStyle = 'rgba(214,176,96,.28)'; g.lineWidth = 1; g.strokeRect(x * 40, y * 40, 40, 40); } return stage; };
  const lite = (c, k) => { const n = parseInt(c.slice(1), 16), f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  const board = (g, us, own, t, flash) => {
    g.drawImage(stageC(), 0, CF.Y, 360, CF.R * CF.S);
    for (let i = 0; i < NC; i++) { const o = own(i); if (o < 0) continue; const c = i % CF.C, r = (i / CF.C) | 0, x = c * CF.S, y = CF.Y + r * CF.S, col = CP[o % CP.length]; g.fillStyle = (c + r) % 2 ? col : lite(col, 0.1); g.fillRect(x, y, CF.S + 0.4, CF.S + 0.4); if ((c * 3 + r * 5) % 7 === 0) star(g, x + 10, y + 10.5, 6.5, lite(col, 0.45)); g.fillStyle = lite(col, -0.42); const n = (d, ok) => !ok || own(i + d) !== o; if (n(-1, c > 0)) g.fillRect(x, y, 2, CF.S); if (n(1, c < CF.C - 1)) g.fillRect(x + CF.S - 2, y, 2, CF.S); if (n(-CF.C, r > 0)) g.fillRect(x, y, CF.S, 2); if (n(CF.C, r < CF.R - 1)) g.fillRect(x, y + CF.S - 3, CF.S, 3); if (flash && flash[i] && t - flash[i] < 0.25) { g.fillStyle = `rgba(255,255,255,${0.7 * (1 - (t - flash[i]) / 0.25)})`; g.fillRect(x, y, CF.S, CF.S); } }
    g.strokeStyle = '#d6a83c'; g.lineWidth = 4; g.strokeRect(1, CF.Y - 1, 358, CF.R * CF.S + 2);
  };
  const pup = (g, p, t) => { const b = Math.sin(t * 4 + p.i) * 3, x = p.x, y = p.y - 6 + b; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(p.x, p.y + 11, 12, 4, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = '#fff7df'; g.fill(); g.strokeStyle = '#d6a83c'; g.lineWidth = 3; g.stroke(); g.lineWidth = 2; g.strokeStyle = OL; g.lineJoin = 'round';
    if (p.k === 'bomb') { g.fillStyle = '#ff4f8a'; g.beginPath(); g.arc(x, y + 1.5, 7.5, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + 4, y - 5); g.quadraticCurveTo(x + 8, y - 11, x + 10, y - 7); g.stroke(); star(g, x + 10, y - 8, 4, '#ffd22e'); } else if (p.k === 'boots') { g.fillStyle = '#3f9bff'; g.beginPath(); g.moveTo(x - 6, y - 8); g.lineTo(x + 1, y - 8); g.lineTo(x + 1, y + 0); g.quadraticCurveTo(x + 9, y + 1, x + 9, y + 7); g.lineTo(x - 6, y + 7); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 6, y + 5, 15, 2.6); } else { g.fillStyle = '#3fcf6a'; rrect(g, x - 9, y - 9, 18, 8, 2.5); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x, y + 3); g.stroke(); g.fillStyle = '#b07a3e'; g.fillRect(x - 2, y + 3, 4, 8); g.strokeRect(x - 2, y + 3, 4, 8); } };
  SH['claim-fame'] = {
    pubMs: 140,
    host: {
      init(c) { c.g = null; c.cs = { us: c.us, c: '.'.repeat(NC), pts: {}, pu: {}, done: false }; c.us.forEach((u) => { c.cs.pts[u] = 0; }); },
      input(c, u, m) {
        const cs = c.cs, k = cs.us.indexOf(u), t = c.t(); if (cs.done || k < 0 || t < 0) return; const a = cs.c.split(''), pts = Object.assign({}, cs.pts); let n = 0; const set = (i) => { if (!(i >= 0 && i < NC)) return; const o = a[i]; if (o === chr(k)) return; if (o !== '.') { const v = cs.us[parseInt(o, 36)]; pts[v] = Math.max(0, (pts[v] || 0) - 1); } a[i] = chr(k); pts[u] = (pts[u] || 0) + 1; n++; };
        if (m.c != null) String(m.c).split(',').slice(0, 60).forEach((q) => set(parseInt(q, 10)));
        if (m.pu != null) { const p = pups(String(c.seed), c.limit)[Number(m.pu)]; if (p && !(cs.pu || {})[p.i] && t >= p.t - 0.5 && t < p.t + 13) { cs.pu = put(cs.pu, p.i, u); if (p.k === 'bomb') cellsNear(p.x, p.y, 62).forEach(set); n++; } }
        if (n) { cs.c = a.join(''); cs.pts = pts; (c.at = c.at || {})[u] = c.now(); c.pub(); }
      },
      tick(c) { const cs = c.cs; if (!cs.done && c.t() >= c.limit - 0.2) { cs.done = true; c.pub(); } },
      rank(c) { const cs = c.cs, k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' squares', p: Math.min(1, (cs.pts[u] || 0) / NC * Math.max(1.6, cs.us.length * 0.55)), done: !!cs.done })); }
    },
    mount(api) {
      const us0 = api.cs().us || [api.me], i0 = Math.max(0, us0.indexOf(api.me)), a0 = i0 / us0.length * 6.283, me = { x: 180 + Math.cos(a0) * 130, y: CF.Y + 220 + Math.sin(a0) * 165, face: 1, walk: 0, run: false, rol: 0, bo: 0 }, mine = {}, fl = {}, oth = {}, got = {}, S = stick(api), PU = pups(String(api.seed), api.limit), q = new Set(); let sentAt = 0, last = '', msg = '', mt = 0, stole = 0;
      api.ctrl('<div style="display:flex;gap:14px;align-items:center;width:100%">' + PADH('cfS', 116) + '<p class="note" style="font-size:15px;text-align:left;flex:1">Move with the stick, or drag on the board. Every square you cross becomes yours. <b>Roller</b> paints wider, <b>boots</b> make you fast, <b>bomb</b> claims everything around it.</p></div>'); S.pad('cfS');
      api.key((k) => { S.k[k] = 1; }); api.keyUp((k) => { S.k[k] = 0; });
      return { frame(t, dt) {
        const g = api.g, cs = api.cs(), now = performance.now(); if (!cs.us || !cs.c) return; if (cs.done && !api.over()) api.finish(); const us = cs.us, k = us.indexOf(api.me), kc = chr(Math.max(0, k)), lv = api.lv();
        if (cs.c !== last) { for (let i = 0; i < NC; i++) if (cs.c[i] !== last[i] && last && !(mine[i] && t - mine[i] < 1)) fl[i] = t; last = cs.c; }
        const own = (i) => { if (mine[i] != null) { if (t - mine[i] < 1 && k >= 0) return k; delete mine[i]; } const o = cs.c[i]; return o === '.' ? -1 : parseInt(o, 36); };
        if (api.live() && k >= 0) {
          const [dx, dy] = S.dir(), sp = me.bo > t ? 215 : 138; me.run = !!(dx || dy); if (Math.abs(dx) > 0.15) me.face = dx > 0 ? 1 : -1; me.x = clamp(me.x + dx * sp * dt, 9, W - 9); me.y = clamp(me.y + dy * sp * dt, CF.Y + 8, CF.Y + CF.R * CF.S - 6); if (me.run) me.walk += dt * (me.bo > t ? 14 : 9.5);
          cellsNear(me.x, me.y, me.rol > t ? 33 : 15).forEach((i) => { if (own(i) !== k) { if (cs.c[i] !== '.') stole++; mine[i] = t; fl[i] = t; q.add(i); } });
          PU.forEach((p) => { if (got[p.i] || (cs.pu || {})[p.i] || t < p.t || t > p.t + 12 || Math.hypot(p.x - me.x, p.y - me.y) > 23) return; got[p.i] = 1; api.send({ pu: p.i }); SFX.good(); if (p.k === 'roller') { me.rol = t + 6; msg = 'ROLLER!'; } else if (p.k === 'boots') { me.bo = t + 6; msg = 'FAST BOOTS!'; } else { msg = 'BOOM!'; cellsNear(p.x, p.y, 62).forEach((i) => { mine[i] = t; fl[i] = t; }); } mt = 1; });
          if (q.size && t - sentAt > 0.18) { sentAt = t; api.send({ c: [...q].slice(0, 60).join(',') }); q.clear(); }
        }
        api.pub({ x: Math.round(me.x), y: Math.round(me.y), r: me.rol > t ? 1 : 0 });
        g.fillStyle = '#1b1428'; g.fillRect(0, 0, W, H); { const cr = g.createLinearGradient(0, CF.Y + CF.R * CF.S, 0, H); cr.addColorStop(0, '#a3182c'); cr.addColorStop(1, '#6a0d1c'); g.fillStyle = cr; g.fillRect(0, CF.Y + CF.R * CF.S, W, H); }
        board(g, us, own, t, fl); PU.forEach((p) => { if (t >= p.t && t < p.t + 12 && !(cs.pu || {})[p.i] && !got[p.i]) pup(g, p, t); });
        const top = (cs.rank || [])[0], gs = []; us.forEach((u) => { if (u === api.me) return; const p = lv[u]; if (!p || p.x == null) return; const o = oth[u] || (oth[u] = { face: 1 }); follow(o, p, dt, now); gs.push({ u, x: o.x, y: o.y, face: o.face, run: o.run, walk: o.walk, r: p.r }); }); if (k >= 0) gs.push({ u: api.me, x: me.x, y: me.y, face: me.face, run: me.run, walk: me.walk, me: true, r: me.rol > t }); gs.sort((a, b) => a.y - b.y);
        gs.forEach((o) => guy(g, api, us, o, top && top.u === o.u && t > 4)); S.draw(g);
        strip(g, api, Object.assign({}, cs.pts)); const lf = api.limit - t; T(g, t < 0 ? 'Get ready' : lf < 11 && lf > 0 ? Math.ceil(lf) + '!' : Math.round((cs.pts[api.me] || 0) / NC * 100) + '% of the floor is yours', W / 2, 58, (lf < 11 ? '26px ' : '16px ') + L, lf < 11 ? '#ff8a6a' : '#ffd77a', 'center', 4);
        if (mt > 0) { mt -= dt; T(g, msg, me.x < 90 ? 90 : me.x > 270 ? 270 : me.x, me.y - 74, '26px ' + L, '#fff', 'center', 6); }
        if (t < 0) { T(g, String(Math.ceil(-t)), W / 2, 240, '96px ' + L, '#ffd77a', 'center', 12); T(g, 'Claim the floor!', W / 2, 310, '26px ' + L, '#fff', 'center', 6); }
        if (cs.done && cs.rank && cs.rank[0]) T(g, cs.rank[0].u === api.me ? 'YOU\u2019RE FAMOUS!' : api.name(cs.rank[0].u) + ' wins!', W / 2, 270, '38px ' + L, '#ffd34a', 'center', 9);
      } };
    },
    watch() { const oth = {}, fl = {}; let last = ''; return (g, vw, vh, api, t, dt) => { const cs = api.cs(); if (!cs.us || !cs.c) return; const s = vh / 520, w = vw / s, lv = api.lv(), now = performance.now(), us = cs.us; g.save(); g.scale(s, s); { const b = g.createRadialGradient(w / 2, 240, 60, w / 2, 260, w * 0.6); b.addColorStop(0, '#5b2a6a'); b.addColorStop(1, '#150e22'); g.fillStyle = b; g.fillRect(0, 0, w, 520); [[0.16, 0.5], [0.84, -0.5]].forEach(([x, d], i) => { g.fillStyle = 'rgba(255,240,190,.09)'; g.beginPath(); const a = d + Math.sin(t * 0.7 + i * 2) * 0.25; g.moveTo(w * x, 500); g.lineTo(w * x + Math.sin(a - 0.12) * 700, 500 - Math.cos(a - 0.12) * 700); g.lineTo(w * x + Math.sin(a + 0.12) * 700, 500 - Math.cos(a + 0.12) * 700); g.fill(); }); } g.translate(w / 2 - 180, -4);
      if (cs.c !== last) { for (let i = 0; i < NC; i++) if (last && cs.c[i] !== last[i]) fl[i] = t; last = cs.c; } board(g, us, (i) => (cs.c[i] === '.' ? -1 : parseInt(cs.c[i], 36)), t, fl); pups(String(api.seed), api.limit).forEach((p) => { if (t >= p.t && t < p.t + 12 && !(cs.pu || {})[p.i]) pup(g, p, t); });
      const top = (cs.rank || [])[0], gs = []; us.forEach((u) => { const p = lv[u]; if (!p || p.x == null) return; const o = oth[u] || (oth[u] = { face: 1 }); follow(o, p, dt, now); gs.push({ u, x: o.x, y: o.y, face: o.face, run: o.run, walk: o.walk, r: p.r }); }); gs.sort((a, b) => a.y - b.y).forEach((o) => guy(g, api, us, o, top && top.u === o.u && t > 4)); g.restore(); }; },
    bot(b, sx, send, dt, now, pt) {
      const cs = sx.cs, t = sx.t(), s = b.cf && b.cf.sd === sx.seed ? b.cf : (b.cf = { sd: sx.seed }); if (cs.done) return; const k = cs.us.indexOf(b.u); if (s.x == null) { const a = k / cs.us.length * 6.283; s.x = 180 + Math.cos(a) * 130; s.y = CF.Y + 220 + Math.sin(a) * 165; s.q = new Set(); s.sp = 95 + Math.random() * 40; s.at = 0; } if (t < 0) { pt({ x: Math.round(s.x), y: Math.round(s.y), r: 0 }); return; }
      if (s.tx == null || Math.hypot(s.tx - s.x, s.ty - s.y) < 8) { let bv = -1; for (let n = 0; n < 7; n++) { const x = clamp(s.x + (Math.random() - 0.5) * 230, 12, 348), y = clamp(s.y + (Math.random() - 0.5) * 230, CF.Y + 12, CF.Y + CF.R * CF.S - 12), v = cellsNear(x, y, 34).filter((i) => cs.c[i] !== chr(k)).length + Math.random() * 3; if (v > bv) { bv = v; s.tx = x; s.ty = y; } } }
      const d = Math.hypot(s.tx - s.x, s.ty - s.y) || 1, st = Math.min(d, s.sp * dt); s.x += (s.tx - s.x) / d * st; s.y += (s.ty - s.y) / d * st; cellsNear(s.x, s.y, 15).forEach((i) => { if (cs.c[i] !== chr(k)) s.q.add(i); }); pups(String(sx.seed), sx.limit).forEach((p) => { if (!(cs.pu || {})[p.i] && t > p.t && t < p.t + 12 && Math.hypot(p.x - s.x, p.y - s.y) < 22) send({ pu: p.i }); });
      if (s.q.size && now() - s.at > 220) { s.at = now(); send({ c: [...s.q].join(',') }); s.q.clear(); } if (!s.pt || now() - s.pt > 110) { s.pt = now(); pt({ x: Math.round(s.x), y: Math.round(s.y), r: 0 }); }
    }
  };
  function guy(g, api, us, o, lead) { const c = ccol(us, o.u); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(o.x, o.y + 1, 14, 5, 0, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 3.4; g.beginPath(); g.ellipse(o.x, o.y + 1, 16, 6.4, 0, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(o.x, o.y + 1, 18.4, 7.8, 0, 0, 7); g.stroke();
    drawGuy(g, api.av && api.av(o.u), { x: o.x, y: o.y, face: o.face, run: o.run, walk: o.walk }, 42, o.me ? 'You' : shortName(api.name(o.u)), c, o.me, 1); if (lead) { const x = o.x, y = o.y - 60; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x - 11, y - 10); g.lineTo(x - 5, y - 5); g.lineTo(x, y - 13); g.lineTo(x + 5, y - 5); g.lineTo(x + 11, y - 10); g.lineTo(x + 10, y); g.closePath(); g.fillStyle = '#ffd22e'; g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke(); } }
}
