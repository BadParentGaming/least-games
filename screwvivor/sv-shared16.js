// SCREWVIVOR shared-board challenges, part 16: Jumping Through Hoops.
// Everybody is on the same circus map, and it rolls along at the same pace for all of them. Three floors, and the first one
// through a hoop takes it. The map comes from the game seed and everything that moves follows the game clock, so every
// phone sees the same thing. Your own jumps run on your own phone, and the referee settles who was through first.
import { panel } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng } from './sv-games.js';
import { L, OL, T, F7, put, say, pop, confetti, drawConf, holdBtn } from './sv-shared9.js';
import { drawGuy, follow } from './sv-shared6.js';
import { snd, ambience } from './sv-sound.js';

export const FL = [130, 265, 400], ROLL = 112, SPAN = 430, PTS = [1, 2, 3];
const JV = 605, GRAV = 1230, UP = 74, HR = 54, MET = ['#e08a4a', '#dfe6f2', '#ffd52e'], NAME = ['BRONZE', 'SILVER', 'GOLD'], hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const COL = ['#ff8a4a', '#5bc8ff', '#7dffae', '#ff9ad8', '#ffe14a', '#c9a0ff', '#ff6b5b', '#4ff0dc'];
export const camAt = (t) => ROLL * Math.max(0, t);
export const hoopY = (h, t) => h.y + (h.mv ? Math.sin(t * 1.9 + h.ph) * h.mv : 0), bearX = (b, t) => b.x + Math.sin(t / b.per * 6.2832 + b.ph) * b.a;

/* ---------- the map ---------- */
const LV = {};
export function hoopMap(seed, time, n) {
  const key = seed + ':' + time + ':' + n; if (LV[key]) return LV[key]; const r = mkRng(hash(key + 'hoops')), R = (a, b) => a + r() * (b - a), end = ROLL * time + SPAN, P = [], O = { plats: P, hoops: [], bears: [], tramps: [], end };
  const len = [[230, 420], [280, 520], [520, 900]], gap = [[110, 230], [90, 180], [74, 100]];
  FL.forEach((y, f) => { let x = f === 2 ? -300 : f === 1 ? 330 : 470; while (x < end + 500) { const w = Math.round((f === 2 && x < 0 ? 1050 : R(...len[f])) / 24) * 24; P.push({ x: Math.round(x), y, w, f }); x += w + R(...gap[f]); } });
  const on = (f, x, m = 0) => P.find((p) => p.f === f && x > p.x + m && x < p.x + p.w - m), step = n <= 3 ? 150 : n <= 7 ? 118 : n <= 11 ? 98 : 84, gold0 = end - SPAN - ROLL * 15; let last = [-999, -999, -999], pf = -1;
  for (let x = 620; x < end - 120; x += step * R(0.75, 1.25)) { const rush = x > gold0, q = r(), k = rush ? (q < 0.3 ? 0 : q < 0.65 ? 1 : 2) : q < 0.55 ? 0 : q < 0.86 ? 1 : 2, wt = [[1, 2, 3], [2, 3, 1.6], [4, 2, 1]][k]; let f = 0, z = r() * wt.reduce((a, b) => a + b, 0); while ((z -= wt[f]) > 0 && f < 2) f++; if (f === pf && r() < 0.6) f = (f + 1 + Math.floor(r() * 2)) % 3; if (x - last[f] < 120) f = [0, 1, 2].sort((a, b) => last[a] - last[b])[0]; if (x - last[f] < 100) continue; last[f] = x; pf = f; const mv = k && r() < 0.4 ? 16 + k * 4 : 0; O.hoops.push({ x: Math.round(x), y: FL[f] - UP, k, f, mv, ph: r() * 6.28 }); }
  P.forEach((p) => { if (p.w > 330 && p.x > 700 && r() < 0.5) { const a = Math.min(p.w / 2 - 40, R(70, 130)); O.bears.push({ x: Math.round(p.x + p.w / 2 + R(-1, 1) * (p.w / 2 - 36 - a)), y: p.y, a, per: R(3.4, 5), ph: r() * 6.28 }); } });
  for (let x = 900; x < end; x += R(520, 820)) { const f = r() < 0.6 ? 2 : 1, p = on(f, x, 60); if (p && !O.bears.some((b) => b.y === p.y && Math.abs(b.x - x) < b.a + 60)) O.tramps.push({ x: Math.round(x), y: p.y, f }); }
  return LV[key] = O;
}
export const newP = (i = 0) => ({ x: 90 + (i % 8) * 26, y: FL[2], vx: 0, vy: 0, on: 0, coy: 0, buf: 0, dead: 0, stun: 0, inv: 0, thru: 0, face: 1, floor: 2 });
/* one step. You run along with the map by yourself. I = {d:-1|0|1, j:held, jp:pressed, dn:pressed} */
export function step(M, P, I, t, dt, ev) {
  const c0 = camAt(t); P.inv = Math.max(0, P.inv - dt);
  if (P.dead > 0) { P.dead -= dt; if (P.dead <= 0) { P.dead = 0; P.x = c0 + 120; P.y = -30; P.vx = ROLL; P.vy = 0; P.on = 0; P.inv = 1.4; P.p = null; } return; }
  P.stun = Math.max(0, P.stun - dt); P.thru = Math.max(0, P.thru - dt); P.buf = I.jp ? 0.13 : Math.max(0, P.buf - dt); P.coy = Math.max(0, P.coy - dt); const go = t > 0 ? ROLL : 0, tv = P.stun > 0 ? 0 : t <= 0 ? 0 : go + (I.d > 0 ? 78 : I.d < 0 ? -128 : 0), acc = P.on ? 1300 : 900;
  if (P.vx < tv) P.vx = Math.min(tv, P.vx + acc * dt); else P.vx = Math.max(tv, P.vx - acc * dt); P.face = P.vx < -8 ? -1 : 1;
  if (P.on && I.dn && P.floor < 2 && P.stun <= 0) { P.on = 0; P.thru = 0.24; P.vy = 60; P.coy = 0; P.low = P.y; ev && ev('drop'); }
  if (P.buf > 0 && (P.on || P.coy > 0) && P.stun <= 0 && t > 0) { P.vy = -JV; P.on = 0; P.coy = 0; P.buf = 0; P.spr = 0; ev && ev('jump'); }
  const x0 = P.x, y0 = P.y; P.x += P.vx * dt; const lo = c0 + 16, hi = c0 + SPAN; if (P.x < lo) P.x = lo; if (P.x > hi) P.x = hi;
  if (!P.on) { P.vy = Math.min(640, P.vy + GRAV * dt * (P.vy < -120 && !I.j && !P.spr ? 2.1 : 1)); P.y += P.vy * dt; } else P.vy = 0;
  if (P.on) { const p = P.p; if (!p || P.x < p.x - 9 || P.x > p.x + p.w + 9) { P.on = 0; P.coy = 0.1; P.p = null; } }
  if (!P.on && P.vy >= 0) for (const p of M.plats) { if (P.x < p.x - 9 || P.x > p.x + p.w + 9 || y0 > p.y + 6 || P.y < p.y || (P.thru > 0 && p.y <= P.low + 4)) continue; P.y = p.y; P.vy = 0; P.on = 1; P.p = p; P.floor = p.f; P.spr = 0; ev && ev('land'); break; }
  if (P.on) for (const q of M.tramps) if (q.y === P.y && Math.abs(q.x - P.x) < 24) { P.vy = -795; P.on = 0; P.p = null; P.spr = 1; P.coy = 0; ev && ev('spring', q); break; }
  if (P.inv <= 0 && P.stun <= 0) for (const b of M.bears) { if (Math.abs(b.x - P.x) > b.a + 40) continue; const d = P.x - bearX(b, t), u = b.y - P.y; if (Math.abs(d) < 25 && u < 74 && u > -8) { if (P.vy > 60 && u > 40) { P.vy = -470; P.on = 0; P.spr = 1; ev && ev('boing'); } else { P.stun = 0.65; P.inv = 1.7; P.vx = -170; P.vy = -230; P.on = 0; P.p = null; ev && ev('hit'); } break; } }
  if (!P.on && P.stun <= 0) for (let i = 0; i < M.hoops.length; i++) { const h = M.hoops[i]; /* any part of you inside the ring counts: your middle passes the hoop, or you rise and drop inside it */
    if ((x0 - h.x) * (P.x - h.x) > 0 && Math.abs(P.x - h.x) > 12) continue; const hy = hoopY(h, t); if (Math.abs(P.y - 28 - hy) < HR) ev && ev('hoop', i); }
  if (P.y > 492) { P.dead = 1; P.p = null; ev && ev('fall'); }
}

/* ---------- the referee ---------- */
const timeOf = (o) => clamp(Math.round(Number(o.time)) || 75, 30, 240), mapOf = (seed, o, n) => hoopMap(String(seed), timeOf(o), n || 4);
const host = {
  init(c) { c.wait = {}; c.cs = { us: c.us, n: c.us.length, sc: {}, g: {}, h: {}, ev: [], done: false }; },
  input(c, u, m) { const cs = c.cs, t = c.t(), i = Number(m.h); if (cs.done || t < 0 || !cs.us.includes(u) || !(i >= 0)) return; const M = mapOf(c.seed, c.o, cs.n), h = M.hoops[i]; if (!h || (cs.h || {})['h' + i]) return; const a = clamp(Number(m.t) || t, t - 1.5, t + 0.1), x = camAt(a); if (h.x < x - 40 || h.x > x + SPAN + 40) return; const w = c.wait = c.wait || {}; const q = w[i] || (w[i] = { at: t + 0.12, l: [] }); if (!q.l.some((e) => e.u === u)) q.l.push({ u, a }); },
  tick(c) { const cs = c.cs, t = c.t(), w = c.wait || {}; if (cs.done) return; let ch = 0; const M = mapOf(c.seed, c.o, cs.n); Object.keys(w).forEach((i) => { const q = w[i]; if (t < q.at) return; delete w[i]; const b = q.l.sort((x, y) => x.a - y.a)[0], k = M.hoops[i].k; cs.h = put(cs.h, 'h' + i, b.u); cs.sc = put(cs.sc, b.u, ((cs.sc || {})[b.u] || 0) + PTS[k]); const g = ((cs.g || {})[b.u] || [0, 0, 0]).slice(); g[k]++; cs.g = put(cs.g, b.u, g); cs.ev = (cs.ev || []).concat({ i: Number(i), u: b.u, k }).slice(-8); ch = 1; }); if (t >= timeOf(c.o) - 0.3) { cs.done = true; ch = 1; } if (ch) c.pub(); },
  rank(c) { const cs = c.cs, sc = cs.sc || {}, g = (u) => (cs.g || {})[u] || [0, 0, 0], key = (u) => (sc[u] || 0) * 10000 + g(u)[2] * 100 + g(u)[1], m = Math.max(1, ...cs.us.map((u) => sc[u] || 0)); return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: (sc[u] || 0) + ' pt' + (sc[u] === 1 ? '' : 's'), p: (sc[u] || 0) / m })); },
};

/* ---------- drawing ---------- */
const IM = {}; const pic = (n) => { let i = IM[n]; if (!i) { i = IM[n] = new Image(); i.src = n; } return i.complete && i.naturalWidth ? i : null; };
const KIT = 'img/hoop_kit.webp', K = { ring: (k, h) => [k * 364 + h * 182, 0, 182, 264], bear: [600, 268, 242, 330], tramp: [860, 268, 242, 121] };
const cut = (g, r, x, y, w, h) => { const i = pic(KIT); if (i) g.drawImage(i, r[0], r[1], r[2], r[3], x, y, w, h); };
const ringH = (g, h, y, half, sc = 1, a = 1) => { const w = 61 * sc, z = 88 * sc; g.globalAlpha = a; cut(g, K.ring(h.k, half), h.x - w / 2, y - z * 0.5375, w, z); g.globalAlpha = 1; };
const plat = (g, p) => { const S = 0.42, cap = 110 * S, w = p.w + 14, n = Math.max(1, Math.round((w - cap * 2) / (88 * S))), mid = (w - cap * 2) / n, hh = 132 * S, x = p.x - 7, y = p.y - 13, i = pic(KIT), sy = 266 + p.f * 133; if (!i) { g.fillStyle = ['#7a3df0', '#ff4f9f', '#12a89a'][p.f]; g.fillRect(p.x, p.y, p.w, 18); return; } g.drawImage(i, 0, sy, 110, 132, x, y, cap, hh); for (let k = 0; k < n; k++) g.drawImage(i, 110, sy, 88, 132, x + cap + k * mid, y, mid + 0.5, hh); g.drawImage(i, 462, sy, 110, 132, x + w - cap, y, cap, hh); };
const tent = (g, cam, vw, y, h) => { const i = pic('img/hoop_tent.webp'), w = h * 16 / 9, o = ((cam * 0.35) % w + w) % w; if (!i) { g.fillStyle = '#4a1230'; g.fillRect(0, y, vw, h); return; } /* every other copy is mirrored, so the edges always meet */ for (let x = -o, n = Math.floor(cam * 0.35 / w); x < vw; x += w, n++) { if (n % 2) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(i, -0.7, 0, w + 0.7, h); g.restore(); } else g.drawImage(i, x, y, w + 0.7, h); } };
/* fire all the way round a gold hoop: soft tongues that rise and fade, brightest at the metal */
let FB = null; const fblob = () => { if (FB) return FB; FB = document.createElement('canvas'); FB.width = FB.height = 64; const q = FB.getContext('2d'), z = q.createRadialGradient(32, 32, 0, 32, 32, 32); z.addColorStop(0, 'rgba(255,236,150,1)'); z.addColorStop(0.35, 'rgba(255,160,40,.75)'); z.addColorStop(0.7, 'rgba(240,70,20,.28)'); z.addColorStop(1, 'rgba(220,40,10,0)'); q.fillStyle = z; q.fillRect(0, 0, 64, 64); return FB; };
const flameRing = (g, x, y, t) => { const im = fblob(); g.save(); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832, X = x + Math.cos(a) * 23, Y = y + Math.sin(a) * 34; for (let j = 0; j < 2; j++) { const u = (t * 1.7 + k * 0.37 + j * 0.5) % 1, z = 15 * (1 - u * 0.75); g.globalAlpha = (1 - u) * 0.62; g.drawImage(im, X - z / 2 + Math.sin(t * 9 + k * 2) * 2.4 * u, Y - z * 0.75 - u * 19, z, z * 1.5); } } g.restore(); };
/* the whole scene. V remembers bursts. y0 and vh say which part of the map is in view */
function scene(g, M, cs, cam, vw, y0, vh, t, api, V, dt, guys) {
  const bh = vh * 1.0; tent(g, cam, vw, y0 - 2, bh + 4); g.save(); g.translate(-cam, 0); const a = cam - 80, b = cam + vw + 80; const taken = cs.h || {};
  const wave = cam + vw; { const i = pic('img/hoop_pit.webp'), py = 446, ph = 110, w = 400, s0 = Math.floor(a / w) * w; if (i) for (let q = 0; py + q * 62 < y0 + vh; q++) for (let x = s0 - (q % 2) * 170; x < b; x += w) g.drawImage(i, x, py + q * 62, w + 0.6, ph); else { g.fillStyle = '#c07aff'; g.fillRect(a, 460, b - a, vh); } const q = g.createLinearGradient(0, 486, 0, y0 + vh); q.addColorStop(0, 'rgba(20,6,40,0)'); q.addColorStop(1, 'rgba(20,6,40,.72)'); g.fillStyle = q; g.fillRect(a, 486, b - a, y0 + vh - 486); }
  M.plats.forEach((p) => { if (p.x < b && p.x + p.w > a) plat(g, p); });
  M.tramps.forEach((q) => { if (q.x < a || q.x > b) return; const z = V['t' + q.x] ? Math.max(0, 1 - (performance.now() - V['t' + q.x]) / 350) : 0; cut(g, K.tramp, q.x - 30, q.y - 25 + z * 5, 60, 30 - z * 5); });
  const H_ = M.hoops.map((h, i) => ({ h, i })).filter(({ h }) => h.x > a && h.x < b), left = H_.filter(({ i }) => !taken['h' + i] && !V['m' + i]);
  left.forEach(({ h }) => { const y = hoopY(h, t); if (h.k === 2) { const q = g.createRadialGradient(h.x, y, 4, h.x, y, 58); q.addColorStop(0, 'rgba(255,220,90,.42)'); q.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = q; g.fillRect(h.x - 58, y - 58, 116, 116); flameRing(g, h.x, y, t); } ringH(g, h, y, 0); });
  M.bears.forEach((q) => { const x = bearX(q, t); if (x < a || x > b) return; const v = Math.cos(t / q.per * 6.2832 + q.ph), wob = Math.sin(t * 7) * 0.05; g.fillStyle = 'rgba(20,6,40,.35)'; g.beginPath(); g.ellipse(x, q.y + 2, 19, 4, 0, 0, 7); g.fill(); g.save(); g.translate(x, q.y + 3); g.rotate(wob); if (v > 0) g.scale(-1, 1); cut(g, K.bear, -29, -78, 58, 79); g.restore(); });
  guys(); left.forEach(({ h }) => ringH(g, h, hoopY(h, t), 1));
  /* somebody made it through: the hoop flies apart and their points float up */
  (cs.ev || []).forEach((e) => { const k = 'e' + e.i; if (V[k] == null) V[k] = performance.now(); const s = (performance.now() - V[k]) / 1000, h = M.hoops[e.i]; if (s > 1.3 || !h || h.x < a || h.x > b) return; const y = h.y, col = MET[h.k]; g.globalAlpha = Math.max(0, 1 - s / 1.3); for (let j = 0; j < 12; j++) { const q = j / 12 * 6.2832 + e.i, d = 18 + s * 95; g.fillStyle = j % 3 ? col : '#fff'; g.beginPath(); g.arc(h.x + Math.cos(q) * d * 0.8, y + Math.sin(q) * d, 4.2 * (1 - s / 1.4), 0, 7); g.fill(); } T(g, '+' + PTS[h.k], h.x, y - 14 - s * 34, 32, col, 'center', 8); T(g, api.name(e.u).slice(0, 12), h.x, y + 10 - s * 34, 15, '#fff', 'center', 5); g.globalAlpha = 1; });
  /* the moment you go through one, before the referee has even answered */
  (V.f || []).forEach((e) => { const s = (performance.now() - e.at) / 420; if (s > 1) return; g.globalAlpha = 1 - s; g.strokeStyle = '#fff'; g.lineWidth = 7 * (1 - s) + 1; g.beginPath(); g.ellipse(e.x, e.y, 24 + s * 34, 36 + s * 46, 0, 0, 7); g.stroke(); g.strokeStyle = MET[e.k]; g.lineWidth = 4 * (1 - s) + 1; g.beginPath(); g.ellipse(e.x, e.y, 20 + s * 22, 30 + s * 32, 0, 0, 7); g.stroke(); g.globalAlpha = 1; });
  g.restore();
}
const lane = (g, cs, api, M, t, x, y, w, big) => { const k = clamp(t / timeOf(api.opts), 0, 1), h = big ? 12 : 7, r = 1 - 15 / timeOf(api.opts); panel(g, x, y, w, h, h / 2); g.fillStyle = '#ffd52e'; g.globalAlpha = 0.45; g.fillRect(x + 3 + (w - 6) * r, y + 2.5, (w - 6) * (1 - r) - 2, h - 5); g.globalAlpha = 1; g.fillStyle = '#4ff0dc'; g.fillRect(x + 3, y + 2.5, (w - 6) * k, h - 5); };

/* ---------- phone ---------- */
const mount = (api) => {
  const me = api.me; let P = null, simT = null, cam = 0, walk = 0, shake = 0; const Kb = { l: 0, r: 0, j: 0, jp: 0, dn: 0 }, oth = {}, V = {}, C = [], pp = { y: 205 }; let seen = {}, mineN = 0, rushed = 0, ended = 0;
  const bt = 'flex:1;min-height:58px;font-size:24px;touch-action:none;padding:4px'; api.ctrl(`<div style="display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:8px;width:100%;touch-action:none;user-select:none;-webkit-user-select:none"><button class="big" id="hpL" style="${bt};grid-row:span 2">\u25C0</button><button class="big" id="hpR" style="${bt};grid-row:span 2">\u25B6</button><button class="big" id="hpJ" style="${bt};min-height:66px">JUMP</button><button class="big" id="hpD" style="${bt};min-height:46px;font-size:18px;background:#5a2cb8;color:#fff">DOWN</button></div><p class="note">You run on your own. Tap JUMP to hop, hold it to go up a floor.</p>`);
  const jump = (v) => { if (v && !Kb.j) Kb.jp = 1; Kb.j = v; }; holdBtn('hpL', (v) => { Kb.l = v; }); holdBtn('hpR', (v) => { Kb.r = v; }); holdBtn('hpJ', jump); holdBtn('hpD', (v) => { if (v) Kb.dn = 1; }); api.on('pointerdown', () => jump(1)); api.on('pointerup', () => jump(0)); api.on('pointercancel', () => jump(0));
  const kk = (k, v) => { k = k.length === 1 ? k.toLowerCase() : k; if (k === 'ArrowLeft' || k === 'a') Kb.l = v; else if (k === 'ArrowRight' || k === 'd') Kb.r = v; else if (k === ' ' || k === 'ArrowUp' || k === 'w') jump(v); else if ((k === 'ArrowDown' || k === 's') && v) Kb.dn = 1; }; api.key((k) => kk(k, 1)); api.keyUp((k) => kk(k, 0));
  return { frame(t, dt) {
    const g = api.g, cs = api.cs(), now = performance.now(); if (!cs.us) return; const M = mapOf(api.seed, api.opts, cs.n), T_ = timeOf(api.opts); if (!P) { P = newP(Math.max(0, cs.us.indexOf(me))); if (window.sx || window.__cgt) window.__hoop = { M, P, Kb }; } if (cs.done && !api.over()) api.finish();
    const ev = (n, i) => { if (n === 'jump') SFX.tap(); else if (n === 'spring') { V['t' + i.x] = now; snd('bounce', 0.7); SFX.good(); } else if (n === 'boing') SFX.good(); else if (n === 'hit') { SFX.bad(); shake = 0.3; say(pp, 'BEAR!', '#ffb27a', '', 0.8); try { navigator.vibrate && navigator.vibrate(90); } catch (e) { } } else if (n === 'fall') { SFX.bad(); say(pp, 'BALL PIT!', '#c9a0ff', '', 0.9); } else if (n === 'hoop' && !(cs.h || {})['h' + i] && !V['m' + i]) { V['m' + i] = now; const q = M.hoops[i]; V.f = (V.f || []).filter((e) => now - e.at < 600).concat({ x: q.x, y: hoopY(q, simT), k: q.k, at: now }); snd('swish', 0.7); api.send({ h: i, t: Math.round(simT * 1000) / 1000 }); SFX.good(); } };
    if (t >= 0 && api.live() && !cs.done) { if (simT == null) simT = t; if (t - simT > 0.3) simT = t - 0.3; while (t - simT >= 1 / 120) { simT += 1 / 120; step(M, P, { d: Kb.r - Kb.l, j: Kb.j, jp: Kb.jp, dn: Kb.dn }, simT, 1 / 120, ev); Kb.jp = 0; Kb.dn = 0; } }
    if (P.on && Math.abs(P.vx) > 20) walk += dt * (6 + P.vx * 0.03); api.pub({ x: Math.round(P.x), y: Math.round(P.y), f: P.dead ? 4 : P.stun > 0 ? 2 : P.on ? 0 : 1 });
    /* what the referee decided about hoops I went through */
    (cs.ev || []).forEach((e) => { if (seen[e.i]) return; seen[e.i] = 1; if (e.u === me) { say(pp, '+' + PTS[e.k], MET[e.k], NAME[e.k], 1); SFX.win(); confetti(C, 180, 230, e.k * 14 + 8); } else if (V['m' + e.i]) say(pp, 'TOO LATE!', '#ff9a8a', api.name(e.u).slice(0, 14) + ' got it', 1); }); Object.keys(V).forEach((k) => { if (k[0] === 'm' && now - V[k] > 2600) delete V[k]; });
    const VW = api.vw || W, HX = (VW - W) / 2, vt = simT == null ? Math.min(0, t) : simT; let want = clamp(P.x - (HX > 30 ? VW * 0.4 : 108) + (P.vx - ROLL) * 0.12, camAt(vt) - 40, camAt(vt) + SPAN - 100); if (HX > 30) want -= VW * 0.12; cam += (want - cam) * (1 - Math.exp(-9 * dt)); cam += ROLL * dt * (t > 0 && !cs.done ? Math.exp(-9 * dt) * 0.98 : 0); if (Math.abs(want - cam) > 500 || t <= 0) cam = want;
    g.save(); if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8); } const oy = 28; g.translate(0, oy); const lv = api.lv();
    scene(g, M, cs, cam, VW, -oy, H, vt, api, V, dt, () => { cs.us.forEach((u, j) => { if (u === me) return; const q = lv[u], o = oth[u] || (oth[u] = { face: 1 }); if (!q || q.x == null) return; follow(o, q, dt, now); if (q.f === 4 || o.x < cam - 40 || o.x > cam + VW + 40) return; drawGuy(g, api.av && api.av(u), { x: o.x, y: o.y, face: o.face || 1, run: q.f === 0, walk: o.walk, air: q.f === 1, stun: q.f === 2 }, 54, api.name(u).slice(0, 10), COL[j % 8], false, 0.8); });
      if (P.dead <= 0) { const bl = P.inv > 0 && P.stun <= 0 && Math.floor(now / 90) % 2; if (!cs.done) { g.strokeStyle = '#7dffae'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(P.x, P.y + 1, 17, 5, 0, 0, 7); g.stroke(); } drawGuy(g, api.av && api.av(me), { x: P.x, y: P.y, face: P.face, run: P.on && Math.abs(P.vx) > 20, walk, air: !P.on, stun: P.stun > 0, fin: cs.done }, 58, 'You', '#ff8a2a', true, bl ? 0.45 : 1); } });
    g.restore(); g.save(); g.translate(HX, 0);
    const sc = (cs.sc || {})[me] || 0, G = (cs.g || {})[me] || [0, 0, 0], rk = (cs.rank || []).findIndex((r) => r.u === me); panel(g, 6, 6, W - 12, 38, 9); T(g, sc + (sc === 1 ? ' POINT' : ' POINTS'), 16, 26, 21, '#ffe14a', 'left', 3); [2, 1, 0].forEach((k, i) => { const x = 338 - i * 42; g.strokeStyle = MET[k]; g.lineWidth = 4; g.beginPath(); g.ellipse(x - 14, 25, 6, 10, 0, 0, 7); g.stroke(); T(g, String(G[k]), x, 26, 17, '#fff', 'center', 2); }); if (rk >= 0 && t > 0) T(g, ['1st', '2nd', '3rd'][rk] || rk + 1 + 'th', 176, 26, 19, rk ? '#fff' : '#ffd34a', 'center', 3); lane(g, cs, api, M, Math.max(0, t), 12, 49, W - 24);
    if (t > T_ - 15 && t < T_ && !rushed) { rushed = 1; say(pp, 'GOLD RUSH!', '#ffd52e', 'Last 15 seconds', 1.6); snd('cheer', 0.5); }
    if (cs.done && !ended) { ended = 1; pp.y = 100; say(pp, rk === 0 ? 'YOU WIN!' : 'TIME!', '#7dffae', sc + (sc === 1 ? ' point' : ' points'), 4); if (rk === 0) confetti(C, 180, 200, 70); }
    drawConf(g, C, dt); pop(g, pp, dt); if (t < 0) { T(g, 'First one through', W / 2, 130, 30, '#ffe14a', 'center', 7); T(g, 'the hoop gets it!', W / 2, 164, 30, '#ffe14a', 'center', 7); } g.restore();
  } };
};

/* ---------- stream ---------- */
const watch = () => { const oth = {}, V = {}, C = []; let cam = -30, cheer = 0, lastN = 0, rush = 0, end = 0; return (g, vw, vh, api, t, dt) => {
  const cs = api.cs(); if (!cs.us) return; const M = mapOf(api.seed, api.opts, cs.n), T_ = timeOf(api.opts), s = vh * 0.00165, w = vw / s, y0 = -68, lv = api.lv(), now = performance.now(), tt = Math.min(Math.max(0, t), T_); cam = camAt(tt) - 26;
  g.save(); g.scale(s, s); g.translate(0, -y0); scene(g, M, cs, cam, w, y0, vh / s, tt, api, V, dt, () => { cs.us.map((u, j) => ({ u, j })).forEach(({ u, j }) => { const q = lv[u], o = oth[u] || (oth[u] = { face: 1 }); if (!q || q.x == null) return; follow(o, q, dt, now); if (q.f === 4) return; drawGuy(g, api.av(u), { x: o.x, y: o.y, face: o.face || 1, run: q.f === 0 && t > 0 && !cs.done, walk: o.walk, air: q.f === 1, stun: q.f === 2, fin: cs.done && (cs.rank || [])[0] && cs.rank[0].u === u }, 58, null, COL[j % 8], false, 1); });
    /* names, moved up when people are bunched together */
    const N = cs.us.map((u, j) => ({ o: oth[u], q: lv[u], n: api.name(u).slice(0, 10), j })).filter((e) => e.o && e.o.x != null && e.q && e.q.f !== 4).sort((a, b) => a.o.x - b.o.x), put_ = []; N.forEach((e) => { let y = e.o.y - 68, k = 0; while (k++ < 6 && put_.some((p) => Math.abs(p.x - e.o.x) < 50 && Math.abs(p.y - y) < 13)) y -= 13; put_.push({ x: e.o.x, y }); T(g, e.n, e.o.x, y, 13, COL[e.j % 8], 'center', 4); }); }); g.restore();
  const n = Object.keys(cs.h || {}).length; if (n > lastN) { const e = (cs.ev || [])[(cs.ev || []).length - 1]; if (e && e.k === 2 && now - cheer > 2500) { cheer = now; snd('cheer', 0.4); } else snd('swish', 0.45); lastN = n; }
  ambience(0.3); lane(g, cs, api, M, tt, vw * 0.345, vh * 0.119, vw * 0.31, true); if (t > T_ - 15 && t < T_) { if (!rush) rush = now; const a = (now - rush) / 1000; if (a < 2.4) { T(g, 'GOLD RUSH!', vw * 0.45, vh * 0.3, vh * 0.12 * (1 + Math.max(0, 0.25 - a)), '#ffd52e', 'center', vh * 0.02); } }
  if (t < 0) { T(g, String(Math.ceil(-t)), vw * 0.45, vh * 0.36, vh * 0.2, '#ffe14a', 'center', vh * 0.022); T(g, 'First one through the hoop gets the points!', vw * 0.45, vh * 0.5, vh * 0.04, '#fff', 'center', vh * 0.009); }
  if (cs.done && (cs.rank || []).length) { const r = cs.rank[0]; if (!end) { end = 1; snd('cheer', 0.7); } T(g, api.name(r.u) + ' WINS!', vw * 0.45, vh * 0.3, vh * 0.1, '#ffe14a', 'center', vh * 0.018); T(g, r.lab, vw * 0.45, vh * 0.38, vh * 0.05, '#fff', 'center', vh * 0.01); }
}; };

/* ---------- practice players: they really run, jump and fall like everybody else ---------- */
function bot(b, sx, send, dt, now, live) {
  const cs = sx.cs, t = sx.t(); if (cs.done) return; let s = b.hp; if (!s || s.sd !== sx.seed) { s = b.hp = { sd: sx.seed, P: newP(Math.max(0, cs.us.indexOf(b.u))), t: 0, sk: 0.45 + Math.random() * 0.45, j: 0, th: 0, tgt: -1, sent: {}, lean: Math.random() }; } const M = mapOf(sx.seed, sx.o, cs.n), P = s.P; if (t - s.t > 3) s.t = t - 3;
  while (t - s.t > 1 / 60) { s.t += 1 / 60; const T1 = s.t, I = { d: 0, j: 0, jp: 0, dn: 0 }; s.th -= 1 / 60; s.j -= 1 / 60;
    const h = M.hoops[s.tgt]; if (!h || h.x < P.x - 8 || (cs.h || {})['h' + s.tgt] || s.th < -4) { if (s.th <= 0) { s.th = 0.12 + (1 - s.sk) * 0.5; let best = -1, bv = -1; M.hoops.forEach((q, i) => { if (q.x < P.x + 45 || q.x > P.x + 420 || (cs.h || {})['h' + i] || s.sent[i]) return; const v = PTS[q.k] * (0.6 + Math.random() * 0.8) / (1 + Math.abs(q.f - P.floor) * 0.7) / (1 + (q.x - P.x) / 260); if (v > bv) { bv = v; best = i; } }); s.tgt = best; s.off = (Math.random() - 0.5) * (1 - s.sk) * 60; } }
    const q = M.hoops[s.tgt], X = q ? q.x - P.x : 999, v = Math.max(60, P.vx); I.d = q ? (X > 170 ? 1 : X < 60 && P.floor !== q.f ? -1 : s.lean > 0.35 ? 1 : 0) : P.x < camAt(T1) + 200 ? 1 : 0;
    if (P.on && P.stun <= 0) { const p = P.p, edge = p ? p.x + p.w - P.x : 99, bear = M.bears.some((e) => e.y === P.y && bearX(e, T1) - P.x > 0 && bearX(e, T1) - P.x < 62), gapN = edge < 16 && P.floor === 2;
      if (q && q.f < P.floor && X > 40 && M.plats.some((e) => e.f === P.floor - 1 && P.x + v * 0.75 > e.x + 6 && P.x + v * 0.75 < e.x + e.w - 6)) { if (Math.random() < 0.09) { I.jp = 1; s.j = 0.6; } }
      else if (q && q.f > P.floor && X > 30) { if (Math.random() < 0.08) I.dn = 1; } else if (q && q.f === P.floor && X < v * 0.21 + s.off + 6 && X > 4) { I.jp = 1; s.j = 0.02; } else if (gapN || (edge < 14 && q && q.f === P.floor)) { I.jp = 1; s.j = 0.45; } else if (bear && Math.random() < s.sk * 0.35) { I.jp = 1; s.j = 0.3; } }
    if (s.j > 0) I.j = 1; step(M, P, I, T1, 1 / 60, (n, i) => { if (n === 'hoop' && !s.sent[i] && !(cs.h || {})['h' + i]) { s.sent[i] = 1; send({ h: i, t: T1 }); } }); }
  if (!s.pt || now() - s.pt > 130) { s.pt = now(); live({ x: Math.round(P.x), y: Math.round(P.y), f: P.dead ? 4 : P.stun > 0 ? 2 : P.on ? 0 : 1 }); }
}
export function install(SH) { SH['jump-hoops'] = { pubMs: 110, tickMs: 60, host, mount, watch, bot }; }
