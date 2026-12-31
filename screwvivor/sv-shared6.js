// SCREWVIVOR shared-board challenges, part 6: the two platform races.
// Great Escape (obstacle course) and Jumping to Conclusions (vanishing, moving and trap platforms).
// The course is built from the challenge seed, and everything that moves is worked out from the race clock,
// so every phone sees the same thing. Your own jumps run on your own phone, with no delay.
import { panel, spr, pic, scene, ball } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, drawAvFor } from './sv-games.js';
import { PROPS } from './sv-map.js';

const L = '"Lilita One",sans-serif', TAU = 6.2832, OL = '#22180f';
export const T = (g, txt, x, y, font, col, al = 'center', ol) => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; if (ol) { g.lineJoin = 'round'; g.lineWidth = ol; g.strokeStyle = 'rgba(12,14,10,.85)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
let PI = null; const propImg = () => { if (!PI) { PI = new Image(); PI.src = 'img/map_props.webp'; } return PI.complete && PI.naturalWidth ? PI : null; };
export const prop = (g, k, x, y, s) => { const p = PROPS[k], im = propImg(); if (!p || !im) return; g.drawImage(im, p[0], p[1], p[2], p[3], x - p[4] * s, y - p[5] * s, p[2] / p[6] * s, p[3] / p[6] * s); };
/* other players: glide toward where they were last seen, leaning ahead a little to hide the delay */
export const follow = (o, q, dt, now) => { if (o.x == null || Math.hypot(q.x - o.x, q.y - o.y) > 420) { o.x = q.x; o.y = q.y; } if (q.x !== o.qx || q.y !== o.qy) { const el = clamp((now - (o.qt || now)) / 1000, 0.05, 0.6); if (o.qt) { o.vx = clamp((q.x - o.qx) / el, -260, 260); o.vy = clamp((q.y - o.qy) / el, -420, 420); } o.qx = q.x; o.qy = q.y; o.qt = now; }
  const age = Math.min(0.22, (now - (o.qt || now)) / 1000), tx = q.x + (o.vx || 0) * age, ty = q.y + (o.vy || 0) * age * 0.6, k = 1 - Math.exp(-13 * dt), px = o.x; o.x += (tx - o.x) * k; o.y += (ty - o.y) * k; const mv = (o.x - px) / Math.max(dt, 0.001); if (Math.abs(mv) > 14) o.face = mv > 0 ? 1 : -1; if (now - (o.qt || 0) > 350) { o.vx = 0; o.vy = 0; } o.run = Math.abs(mv) > 26; o.walk = (o.walk || 0) + dt * 10; };

/* ---------- movement ---------- */
const SPD = 168, JV = 452, GRAV = 1230;
export const platAt = (p, t) => { if (p.mv) { const a = Math.sin(t / p.per * TAU + p.ph); return [p.x + p.ax * a, p.y + p.ay * a]; } return [p.x, p.y]; };
const vanOn = (p, t) => { const c = ((t + p.ph) % p.per + p.per) % p.per; return c < p.on ? (c > p.on - 0.55 ? 2 : 1) : 0; };
const solid = (p, i, P, t) => { if (p.k === 'van') return vanOn(p, t) > 0; const c = P.cr[i]; if (c == null) return true; return !(c.f != null && t - c.f >= 0 && t - c.f < (p.k === 'trap' ? 3.2 : 2.6)); };
export const hazAt = (h, t) => {
  if (h.k === 'log') { const a = Math.sin(t / h.per * TAU + h.ph) * 1.02; return { x: h.x + Math.sin(a) * h.len, y: h.y + Math.cos(a) * h.len, a, r: 19 }; }
  if (h.k === 'barrel') { const c = ((t + h.ph) % h.gap + h.gap) % h.gap, out = []; for (let d = c * h.v; d < h.x1 - h.x0; d += h.gap * h.v) out.push({ x: h.x1 - d, y: h.y - 14, r: 13, a: -d / 14 }); return out; }
  if (h.k === 'fire') { const c = ((t + h.ph) % h.per + h.per) % h.per; return c < h.on ? 2 : c > h.per - 0.5 ? 1 : 0; }
  return null;
};
export const newP = (L_) => ({ x: L_.cps[0], y: L_.y0, vx: 0, vy: 0, on: 0, coy: 0, buf: 0, face: 1, dead: 0, cp: 0, stun: 0, inv: 0, cr: {}, fin: 0, best: 0, falls: 0 });
export const copyP = (P) => { const q = Object.assign({}, P); q.cr = {}; for (const k in P.cr) q.cr[k] = Object.assign({}, P.cr[k]); return q; };
/* one step. I = {d:-1|0|1, j:held, jp:pressed this step}. ev(name) reports sounds */
export function step(L_, P, I, t, dt, ev) {
  if (P.fin) return;
  if (P.dead > 0) { P.dead -= dt; if (P.dead <= 0) { P.dead = 0; P.x = L_.cps[P.cp]; P.y = L_.cpy[P.cp]; P.vx = P.vy = 0; P.inv = 1; P.on = -1; P.coy = 0; P.cr = {}; } return; }
  P.inv = Math.max(0, P.inv - dt); P.stun = Math.max(0, P.stun - dt); P.buf = I.jp ? 0.13 : Math.max(0, P.buf - dt); P.coy = Math.max(0, P.coy - dt);
  const pl = L_.plats; if (P.on >= 0) { const p = pl[P.on]; if (p.mv) { const a = platAt(p, t - dt), b = platAt(p, t); P.x += b[0] - a[0]; P.y += b[1] - a[1]; } }
  const d = P.stun > 0 ? 0 : I.d, acc = P.on >= 0 ? 1500 : 1050; if (d) P.face = d; const tv = d * SPD; if (P.vx < tv) P.vx = Math.min(tv, P.vx + acc * dt); else P.vx = Math.max(tv, P.vx - acc * dt);
  if (P.buf > 0 && (P.on >= 0 || P.coy > 0) && P.stun <= 0) { P.vy = -JV; P.on = -1; P.coy = 0; P.buf = 0; ev && ev('jump'); }
  P.vy = Math.min(620, P.vy + GRAV * dt * (P.vy < -120 && !I.j && !P.spr ? 2.1 : 1)); if (P.vy > 0) P.spr = 0;
  const y0 = P.y; P.x += P.vx * dt; P.x = Math.max(12, P.x);
  if (P.on < 0) P.y += P.vy * dt; else P.vy = 0;
  const lo = Math.max(0, P.x - 420), hi = P.x + 420;
  for (let i = 0; i < pl.length; i++) { const p = pl[i]; if (p.x > hi || p.x + p.w < lo || p.k !== 'gnd') continue; if (P.y > p.y + 9 && P.y - 40 < p.y + 400 && P.x + 10 > p.x && P.x - 10 < p.x + p.w) { if (P.x < p.x + p.w / 2) P.x = p.x - 10; else P.x = p.x + p.w + 10; P.vx = 0; } }
  if (P.on >= 0) { const p = pl[P.on], a = platAt(p, t); if (!solid(p, P.on, P, t) || P.x < a[0] - 8 || P.x > a[0] + p.w + 8) { P.on = -1; P.coy = 0.1; } else P.y = a[1]; }
  if (P.on < 0 && P.vy >= 0) for (let i = 0; i < pl.length; i++) { const p = pl[i]; if (p.x - 200 > hi || p.x + p.w + 200 < lo || !solid(p, i, P, t)) continue; const a = platAt(p, t), b = p.mv ? platAt(p, t - dt) : a; if (y0 <= b[1] + 7 && P.y >= a[1] && P.x > a[0] - 9 && P.x < a[0] + p.w + 9) { P.y = a[1]; P.vy = 0; P.on = i; if (p.k === 'spring') { P.vy = -690; P.on = -1; P.coy = 0; P.spr = 1; P.sq = t; ev && ev('spring'); } else ev && ev('land'); break; } }
  if (P.on >= 0) { const p = pl[P.on]; if (p.k === 'crum' || p.k === 'trap') { const c = P.cr[P.on] || (P.cr[P.on] = {}); if (c.s == null || (c.f != null && t - c.f > 2.5)) { c.s = t; c.f = null; ev && ev(p.k); } if (c.f == null && t - c.s > (p.k === 'trap' ? 0.1 : L_.ct || 0.5)) c.f = t; } }
  if (P.inv <= 0) for (const h of L_.haz) { if (h.x0 > P.x + 60 || h.x1 < P.x - 60) continue; let hit = false; if (h.k === 'spike') hit = P.x > h.x0 + 1 && P.x < h.x1 - 1 && P.y > h.y - 13; else if (h.k === 'fire') hit = hazAt(h, t) === 2 && P.x > h.x0 && P.x < h.x1 && P.y > h.y - 96; else if (h.k === 'log') { const q = hazAt(h, t); hit = Math.hypot(P.x - q.x, P.y - 22 - q.y) < q.r + 15; } else hit = hazAt(h, t).some((q) => Math.abs(P.x - q.x) < q.r + 7 && P.y > q.y - q.r + 5 && P.y < q.y + 30);
    if (hit) { P.stun = 0.5; P.inv = 1.3; P.vx = -190; P.vy = -230; P.on = -1; P.coy = 0; ev && ev('hit'); break; } }
  for (let i = P.cp + 1; i < L_.cps.length; i++) if (P.x >= L_.cps[i] - 14 && P.on >= 0) { P.cp = i; ev && ev('cp'); }
  P.best = Math.max(P.best, P.x);
  if (P.y > 640) { P.dead = 0.85; P.falls++; ev && ev('fall'); }
  if (P.x >= L_.end && P.on >= 0) { P.fin = t; ev && ev('fin'); }
}

/* ---------- courses ---------- */
const lvCache = {};
/* easy, medium or hard. g: how wide the gaps are, w: how long the ground is, s: how slow things move, ct: how long a crumbling tile holds, cp: a flag every so many sections */
const DIFF = { easy: { g: 0.86, w: 1.12, s: 1.28, ct: 0.75, cp: 1 }, medium: { g: 1, w: 1, s: 1, ct: 0.5, cp: 1 }, hard: { g: 1.13, w: 0.8, s: 0.7, ct: 0.3, cp: 2 } };
const tune = (O, D, hard) => { O.ct = D.ct; O.plats.forEach((p) => { if (p.per) p.per *= D.s; if (p.on != null && p.k === 'van') { p.on *= D.s; p.ph *= D.s; } }); O.haz.forEach((h) => { if (h.k === 'barrel') { h.v /= D.s; h.gap *= D.s; if (hard) h.gap *= 1.12; } else if (h.per) { h.per *= D.s; if (h.on) h.on *= D.s; } }); return O; };
export function escapeCourse(seed, N, df) {
  const D = DIFF[df] || DIFF.medium, hard = df === 'hard', key = 'e' + seed + ':' + N + ':' + df; if (lvCache[key]) return lvCache[key];
  const r = mkRng(hash(seed + ':esc')), R = (a, b) => a + r() * (b - a), O = { plats: [], haz: [], cps: [], cpy: [], deco: [], theme: 'jungle' }; let x = 0, y = 400;
  const gnd = (w) => { O.plats.push({ k: 'gnd', x, y, w }); for (let q = x + 26; q < x + w - 20; q += R(38, 90)) O.deco.push({ x: q, y, k: ['bush0', 'bush1', 'tree0', 'tree2', 'tree3', 'rock', 'palm0', 'palm1'][Math.floor(r() * 8)], s: R(1.35, 1.8) }); x += w; };
  const cp = () => { O.cps.push(x + 40); O.cpy.push(y); }, ny = () => { y = clamp(y + R(-34, 34), 350, 430); };
  const C = {
    gaps() { gnd(R(130, 170)); for (let i = 0; i < 3; i++) { x += R(74, 104) * D.g; ny(); gnd(R(90, 140) * D.w); } },
    mover() { gnd(150); const g = R(290, 340); O.plats.push({ k: 'mov', x: x + g / 2 - 38, y: y + 4, w: 76, mv: 1, ax: g / 2 - 38 - 34, ay: 0, per: R(3.4, 4.2), ph: R(0, 6) }); x += g; },
    lifts() { gnd(140); for (let i = 0; i < 3; i++) { x += 66; O.plats.push({ k: 'mov', x, y: y - 12, w: 66, mv: 1, ax: 0, ay: R(38, 58), per: R(2.6, 3.3), ph: R(0, 6) }); x += 66; } x += 66; },
    spikes() { const a = x; gnd(R(440, 480)); for (let q = a + 140, i = 0; i < 3; i++, q += R(104, 124)) { const w = i === 1 ? 44 : 28; O.haz.push({ k: 'spike', x0: q, x1: q + w, y }); } },
    logs() { const a = x; gnd(430); [150, 290].forEach((o) => { const h = { k: 'log', x: a + o, y: y - 190, len: 164, per: R(2.5, 3.1), ph: R(0, 6) }; h.x0 = h.x - 170; h.x1 = h.x + 170; O.haz.push(h); }); },
    barrels() { const a = x; gnd(560); O.haz.push({ k: 'barrel', x0: a + 96, x1: a + 556, y, v: R(104, 128), gap: R(1.55, 1.9), ph: R(0, 2) }); O.barrelX = 1; },
    stairs() { gnd(130); for (let i = 0; i < 3; i++) { y -= 46; gnd(82); } x += 86; y = Math.min(430, y + 100); },
    fire() { const a = x; gnd(470); [150, 262, 374].forEach((o, i) => O.haz.push({ k: 'fire', x0: a + o - 17, x1: a + o + 17, y, per: 2.5, on: 1.05, ph: i * 0.8 + R(0, 0.4) })); },
    bridge() { gnd(130); for (let i = 0; i < 6; i++) { O.plats.push({ k: 'crum', x: x + 6, y: y + 3, w: 42 }); x += 48; } x += 8; },
    spring() { gnd(140); x += 62; O.plats.push({ k: 'spring', x, y: y + 6, w: 54 }); x += 54 + 58; y = Math.max(255, y - 130); gnd(120); x += 80; y = clamp(y + 110, 350, 420); },
    pillars() { gnd(R(120, 150)); for (let i = 0; i < 4; i++) { x += R(58, 82) * D.g; y = clamp(y + R(-28, 28), 340, 430); gnd(48 * D.w); } x += R(60, 80); ny(); },
    hopspike() { gnd(R(120, 150)); for (let i = 0; i < 2; i++) { x += R(72, 92) * D.g; const a = x; gnd(238); O.haz.push({ k: 'spike', x0: a + 112, x1: a + 142, y }); } },
    logbridge() { gnd(130); const a = x; for (let i = 0; i < 5; i++) { O.plats.push({ k: 'crum', x: x + 6, y: y + 3, w: 46 }); x += 52; } x += 8; const h = { k: 'log', x: a + 130, y: y - 190, len: 160, per: R(2.6, 3.2), ph: R(0, 6) }; h.x0 = h.x - 170; h.x1 = h.x + 170; O.haz.push(h); },
    relay() { gnd(140); const g = R(230, 260); O.plats.push({ k: 'mov', x: x + g / 2 - 38, y: y + 4, w: 76, mv: 1, ax: g / 2 - 38 - 30, ay: 0, per: R(3, 3.8), ph: R(0, 6) }); x += g; gnd(74); x += 68; O.plats.push({ k: 'mov', x, y: y - 10, w: 68, mv: 1, ax: 0, ay: R(34, 50), per: R(2.6, 3.2), ph: R(0, 6) }); x += 68 + 66; },
    firesteps() { gnd(110); for (let i = 0; i < 3; i++) { y = Math.max(280, y - 34); const a = x; gnd(140); O.haz.push({ k: 'fire', x0: a + 66, x1: a + 100, y, per: 2.6, on: 1, ph: i * 0.9 + R(0, 0.4) }); } x += 84; y = clamp(y + 96, 350, 420); }
  };
  /* hard leaves out the gentle parts, easy leaves out the nasty ones */
  const names = Object.keys(C).filter((n) => !(hard ? ['spikes', 'stairs', 'gaps'] : df === 'easy' ? ['logbridge', 'relay', 'firesteps'] : []).includes(n)); { for (let q = names.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [names[q], names[w]] = [names[w], names[q]]; } } let bag = [], last = '';
  gnd(120); O.y0 = y; O.cps.push(50); O.cpy.push(y);
  for (let i = 0; i < N; i++) { if (!bag.length) { bag = names.slice(); for (let q = bag.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [bag[q], bag[w]] = [bag[w], bag[q]]; } if (i === 0) { const first = r() < 0.5 && !hard ? 'gaps' : 'pillars'; bag = bag.filter((n) => n !== first); bag.push(first); } if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); } last = bag.pop(); if (i && i % D.cp === 0) cp(); (O.nm = O.nm || []).push(last); C[last](); if (['lifts', 'mover', 'bridge'].includes(last)) { } }
  cp(); gnd(330); O.end = x - 120; O.len = O.end; O.finY = y; O.right = x; O.deco = O.deco.filter((d) => d.x < O.end - 90 && !O.haz.some((h) => h.k !== 'log' && d.x > h.x0 - 24 && d.x < h.x1 + 24 && h.k !== 'barrel'));
  return (lvCache[key] = tune(O, D, hard));
}
export function jumpCourse(seed, N, df) {
  const D = DIFF[df] || DIFF.medium, hard = df === 'hard', key = 'j' + seed + ':' + N + ':' + df; if (lvCache[key]) return lvCache[key];
  const r = mkRng(hash(seed + ':jtc')), R = (a, b) => a + r() * (b - a), O = { plats: [], haz: [], cps: [], cpy: [], deco: [], theme: 'lava' }; let x = 0, y = 370;
  const add = (k, w, o) => { O.plats.push(Object.assign({ k, x, y, w }, o || {})); x += w; }, ny = (a = 34) => { y = clamp(y + R(-a, a), 300, 400); };
  const base = () => { O.cps.push(x + 40); O.cpy.push(y); add('safe', 104); };
  const C = {
    hops() { for (let i = 0; i < 4; i++) { x += R(72, 100) * D.g; ny(); add('stone', R(46, 64) * D.w); } x += 82; ny(); },
    crack() { for (let i = 0; i < 5; i++) { x += R(58, 80) * D.g; ny(28); add('crum', 48); } x += 74; ny(); },
    move() { x += 70; const a = R(48, 62); x += a; add('mov', 66, { mv: 1, ax: a, ay: 0, per: R(3, 3.8), ph: R(0, 6) }); x += a + 66; add('mov', 62, { mv: 1, ax: 0, ay: R(36, 50), per: R(2.6, 3.2), ph: R(0, 6) }); x += 72; ny(18); },
    blink() { for (let i = 0; i < 4; i++) { x += R(64, 80) * D.g; ny(26); add('van', 58, { per: 3, on: 2, ph: (i % 2) * 1.5 + 0.1 }); } x += 72; },
    fork() { for (let i = 0; i < 2; i++) { x += 74; const y0 = y, up = r() < 0.5, x0 = x; y = y0 - 42; add(up ? 'stone' : 'trap', 60); x = x0; y = y0 + 44; add(up ? 'trap' : 'stone', 60); y = y0; x += 70; add('stone', 46); } x += 80; },
    /* three stones, one above the other, and only one is real. All three can be reached from where you stand */
    trio() { const y0 = y, good = Math.floor(r() * 3), x0 = x + 70; [-50, 0, 52].forEach((d, i) => { x = x0; y = y0 + d; add(i === good ? 'stone' : 'trap', 48); }); y = y0; x = x0 + 48 + 66; add('stone', 52); x += 76; },
    mix() { x += 72; ny(20); add('crum', 48); x += 72; ny(20); add('van', 58, { per: 3, on: 2.05, ph: R(0, 3) }); x += 74; add('mov', 62, { mv: 1, ax: 0, ay: 42, per: 2.9, ph: R(0, 6) }); x += 74; ny(16); },
    climb() { for (let i = 0; i < 4; i++) { x += R(54, 72); y = Math.max(262, y - R(16, 26)); add(i === 2 ? 'crum' : 'stone', 50); } x += 80; y = clamp(y + 70, 320, 390); },
    ferry() { for (let i = 0; i < 2; i++) { const a = R(42, 56); x += 60 + a; add('mov', 64, { mv: 1, ax: a, ay: 0, per: R(3, 3.6), ph: R(0, 6) }); x += a + 58; add('stone', 40); } x += 72; ny(18); },
    tiny() { for (let i = 0; i < 5; i++) { x += R(52, 68) * D.g; ny(24); add('stone', 34 * (hard ? 0.88 : D.w)); } x += 70; ny(18); },
    /* the blinking stones follow each other: go when the first one lights up, and the next is lit by the time you get there */
    flash() { const p0 = R(0, 3); for (let i = 0; i < 4; i++) { x += R(60, 72); ny(22); if (i % 2) add('crum', 50); else add('van', 62, { per: 3.3, on: 2.5, ph: p0 - i * 0.45 }); } x += 70; ny(16); }
  };
  const names = Object.keys(C).filter((n) => !(hard ? ['hops'] : df === 'easy' ? ['tiny', 'mix'] : []).includes(n)); { for (let q = names.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [names[q], names[w]] = [names[w], names[q]]; } } let bag = [], last = ''; O.y0 = y; base();
  for (let i = 0; i < N; i++) { if (!bag.length) { bag = names.slice(); for (let q = bag.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [bag[q], bag[w]] = [bag[w], bag[q]]; } if (i === 0) { const first = r() < 0.5 && !hard ? 'hops' : 'crack'; bag = bag.filter((n) => n !== first); bag.push(first); } if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); } last = bag.pop(); (O.nm = O.nm || []).push(last); C[last](); if (i < N - 1) base(); }
  if (D.cp > 1) { const keep = O.cps.map((_, i) => i % D.cp === 0); O.cps = O.cps.filter((_, i) => keep[i]); O.cpy = O.cpy.filter((_, i) => keep[i]); }
  O.cps.push(x + 40); O.cpy.push(y); O.plats.push({ k: 'goal', x, y, w: 260 }); O.end = x + 130; O.len = O.end; O.finY = y; O.right = x + 260;
  return (lvCache[key] = tune(O, D, hard));
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- finding a way across. The practice players use it to play by the same rules as everybody else, and it is how every course was checked ----------
   A move is: stand still for w seconds, run right, jump at m before the edge (or not at all), hold jump for h, and let go of the run button after s in the air. */
const DUR = { gnd: 1, stone: 1, safe: 1, goal: 1, mov: 1 };
export const ride = (L_, P0, t0, a, jit = 0) => { const P = copyP(P0), q = 1 / 60, f0 = P.falls, st = { P, t: t0, log: 0 }; let up = 0, air = 0, hit = 0, T_ = 0; const ev = (n) => { if (n === 'hit' || n === 'fall') hit = 1; }; P.inv = 0;
  while (T_ < a.w + 2.6) { const I = move(L_, P, T_, a, st, jit); step(L_, P, I, st.t + q, q, ev); st.t += q; T_ += q; if (hit || P.dead || P.falls > f0) return null; if (P.on < 0) { air += q; up = 1; } if (P.fin) return st; if (a.z && T_ > a.z) return a.k == null || P.on === a.k ? st : null; if (st.jd && P.on >= 0 && up) return st; if (a.m == null && T_ > a.w + 0.3) return P.on >= 0 ? st : null; } return null; };
/* the buttons for one moment of a move. st remembers when the jump started */
const move = (L_, P, T_, a, st, jit) => { const go = T_ >= a.w + jit, p = P.on >= 0 ? L_.plats[P.on] : null; let jp = 0; if (go && a.m != null && !st.jd && p) { const e = platAt(p, st.t)[0] + p.w; if ((a.r != null ? T_ >= a.w + a.r + jit : P.x >= e - a.m || a.m > 900)) { jp = 1; st.jd = T_ + 1e-6; } } const at = st.jd ? T_ - st.jd : -1; return { d: go && !(at > a.s) ? 1 : 0, j: at >= 0 && at < a.h ? 1 : 0, jp }; };
const MOVES = []; [[5, 9], [22, 9], [5, 0.12], [22, 0.12], [999, 9], [999, 0.12], [44, 9]].forEach(([m, h]) => [9, 0.36, 0.2].forEach((s) => MOVES.push({ m, h, s })));
const RUNS = [{ m: null, h: 0, s: 9 }]; [0.1, 0.2, 0.3, 0.42].forEach((q) => [9, 0.12].forEach((h) => RUNS.push({ m: 1, r: q, h, s: 9 })));
/* on open ground: not right up against spikes, and not where something is about to come through */
const calm = (L_, s) => !L_.haz.some((h) => h.k === 'spike' && h.x0 - s.P.x > -8 && h.x0 - s.P.x < 26) && !!ride(L_, s.P, s.t, { w: 9, m: null, h: 0, s: 9, z: 0.35 });
/* fool: traps this one has not noticed. sure: how many seconds too early or too late still has to work */
export const plan = (L_, P, t, o = {}, dep = 0, bud = { n: o.n || 700 }) => { if (P.on < 0) return null; const p = L_.plats[P.on], c = P.cr[P.on], held = p.k === 'crum' || p.k === 'trap' ? Math.max(0, (L_.ct || 0.5) - (c && c.s != null ? t - c.s : 0) - 0.06) : p.k === 'van' ? Math.max(0, (() => { let k = 0; while (k < 3 && vanOn(p, t + k)) k += 0.05; return k - 0.05; })()) : 5, ok = (s) => { if (!s || s.P.x < P.x + 8 && !s.P.fin) return false; const q = L_.plats[s.P.on]; return s.P.fin || !q || q.k !== 'trap' || (o.fool && o.fool(s.P.on)); };
  for (let w = 0; w <= held; w += w < 0.5 ? 0.1 : 0.2) { const L2 = (p.k === 'gnd' || p.k === 'goal' ? RUNS : []).concat(MOVES); for (const b of L2) { if (bud.n-- < 0) return null; const a = { w, m: b.m, r: b.r, h: b.h, s: b.s }, s = ride(L_, P, t, a); if (!ok(s)) continue; if (L_.haz.length && !s.P.fin && !calm(L_, s)) continue; { /* not so close to the edge that you slide off */ const q = L_.plats[s.P.on]; if (q && q.k !== 'trap' && !s.P.fin && !ride(L_, s.P, s.t, { w: 9, m: null, h: 0, s: 9, z: DUR[q.k] ? 0.3 : 0.12, k: s.P.on })) continue; } if (o.sure && a.m != null && ![-o.sure, o.sure].every((j) => { if (w + j < 0) return true; const z = ride(L_, P, t, a, j); return ok(z); })) continue; const q = L_.plats[s.P.on]; if (s.P.fin || !q || (DUR[q.k] && !L_.haz.length) || dep >= 3 || plan(L_, s.P, s.t, o, dep + 1, bud)) return a; } } return null; };

/* ---------- pictures ---------- */
const bgs = {};
const layer = (k, w, h, f) => { if (!bgs[k]) { const c = document.createElement('canvas'); c.width = w * 1.5; c.height = h * 1.5; const g = c.getContext('2d'); g.scale(1.5, 1.5); f(g, w, h); bgs[k] = c; } return bgs[k]; };
const ridge = (g, w, h, base, amp, seed, col, col2) => { const r = mkRng(seed), a = [r() * 6, r() * 6, r() * 6]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const u = x / w * TAU; g.lineTo(x, base - amp * (0.55 * Math.sin(u * 2 + a[0]) + 0.3 * Math.sin(u * 5 + a[1]) + 0.18 * Math.sin(u * 11 + a[2]))); } g.lineTo(w, h); g.closePath(); const q = g.createLinearGradient(0, base - amp, 0, h); q.addColorStop(0, col); q.addColorStop(1, col2); g.fillStyle = q; g.fill(); };
const canopy = (g, w, h, base, seed, col, hi, n) => { const r = mkRng(seed); g.fillStyle = col; g.fillRect(0, base, w, h - base); for (let i = 0; i < n; i++) { const x = r() * w, y = base + (r() - 0.6) * 34, s = 20 + r() * 30; [0, w, -w].forEach((o) => { g.fillStyle = col; g.beginPath(); g.arc(x + o, y, s, 0, 7); g.fill(); }); } for (let i = 0; i < n; i++) { const x = r() * w, y = base - 6 + (r() - 0.5) * 40, s = 7 + r() * 12; g.fillStyle = hi; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x, y, s, s * 0.55, -0.4, 0, 7); g.fill(); g.globalAlpha = 1; } };
const rep = (g, c, w, h, off, vw, y = 0) => { let x = -(((off % w) + w) % w); for (; x < vw; x += w) g.drawImage(c, x, y, w + 0.6, h); };
function backdrop(g, th, cam, vw, t) {
  if (th === 'jungle') {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#4db4e6'); s.addColorStop(0.6, '#bfeaf2'); s.addColorStop(1, '#e8f6d8'); g.fillStyle = s; g.fillRect(0, 0, vw, H);
    { const q = g.createRadialGradient(vw * 0.78, 96, 0, vw * 0.78, 96, 150); q.addColorStop(0, 'rgba(255,250,215,.95)'); q.addColorStop(0.3, 'rgba(255,240,180,.4)'); q.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = q; g.fillRect(vw * 0.78 - 150, 0, 300, 250); g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(vw * 0.78, 96, 27, 0, 7); g.fill(); }
    for (let i = 0; i < 9; i++) { const P = Math.max(1100, vw + 260), x = (((i * 137 + 60 - cam * (0.05 + (i % 3) * 0.02) + t * (4 + i % 3)) % P) + P) % P - 120; if (x < vw + 120) spr(g, 'cloud', x, 60 + (i * 67) % 150, [1.1, 0.75, 0.9][i % 3]); }
    [['ra_m', 0.15, 196], ['ra_j', 0.36, 268], ['ra_k', 0.6, 330]].forEach(([k, sp, y]) => { const im = pic(k); if (im) rep(g, im, 900, 300, cam * sp, vw, y); });
  } else {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#1d1238'); s.addColorStop(0.45, '#5b1f4e'); s.addColorStop(0.75, '#c2453a'); s.addColorStop(1, '#ff9a3c'); g.fillStyle = s; g.fillRect(0, 0, vw, H);
    const st = mkRng(8); for (let i = 0; i < 40; i++) { const x = st() * vw, y = st() * 210; g.fillStyle = `rgba(255,240,210,${0.25 + 0.4 * Math.abs(Math.sin(t * 1.3 + i))})`; g.fillRect(x, y, 1.6, 1.6); }
    [['rv_1', 0.12, 110, 420], ['rv_2', 0.34, 270, 300]].forEach(([k, sp, y, hh]) => { const im = pic(k); if (im) rep(g, im, 900, hh, cam * sp, vw, y); });
  }
}
function floorOf(g, th, cam, vw, t) {
  const y0 = 505;
  if (th === 'jungle') { const s = g.createLinearGradient(0, y0, 0, H); s.addColorStop(0, '#3fc0d8'); s.addColorStop(1, '#176a9c'); g.fillStyle = s; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= vw + 8; x += 8) g.lineTo(x, y0 + Math.sin((x + cam) * 0.045 + t * 2.4) * 3.4); g.lineTo(vw, H); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= vw + 8; x += 8) { const yy = y0 + Math.sin((x + cam) * 0.045 + t * 2.4) * 3.4; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
  else { const s = g.createLinearGradient(0, y0 - 6, 0, H); s.addColorStop(0, '#ffd34a'); s.addColorStop(0.25, '#ff8a1f'); s.addColorStop(1, '#c4290f'); const gl = g.createLinearGradient(0, y0 - 130, 0, y0); gl.addColorStop(0, 'rgba(255,120,30,0)'); gl.addColorStop(1, 'rgba(255,140,40,.45)'); g.fillStyle = gl; g.fillRect(0, y0 - 130, vw, 130); g.fillStyle = s; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= vw + 8; x += 8) g.lineTo(x, y0 + Math.sin((x + cam) * 0.03 + t * 1.3) * 5); g.lineTo(vw, H); g.fill();
    for (let i = Math.floor(cam / 70) - 1; i < (cam + vw) / 70 + 1; i++) { const a = ((t * 0.5 + i * 0.37) % 1 + 1) % 1, x = i * 70 + 20 - cam; g.fillStyle = `rgba(255,240,150,${0.7 * (1 - a)})`; g.beginPath(); g.arc(x, y0 + 10 - a * 6, 3 + a * 9, 0, 7); g.fill(); g.fillStyle = `rgba(255,190,80,${1 - a})`; g.beginPath(); g.arc(x + Math.sin(t + i) * 12, y0 - a * 150, 2, 0, 7); g.fill(); } }
}
const stoneTop = (g, x, y, w, h, top, body, dk, seed) => { const r = mkRng(seed); g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + w - 5, y); g.quadraticCurveTo(x + w + 1, y + 1, x + w - 1, y + 8); g.lineTo(x + w - 7, y + h * 0.7); g.quadraticCurveTo(x + w * 0.62, y + h * (0.98 + r() * 0.1), x + w * 0.45, y + h); g.quadraticCurveTo(x + w * 0.2, y + h * 0.95, x + 7, y + h * 0.66); g.lineTo(x + 1, y + 8); g.quadraticCurveTo(x - 1, y + 1, x + 5, y); g.closePath(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, body); q.addColorStop(1, dk); g.fillStyle = q; g.fill(); g.strokeStyle = OL; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = top; rrect(g, x + 1.5, y + 1, w - 3, 7, 3.5); g.fill(); g.strokeStyle = 'rgba(20,12,14,.35)'; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const a = x + w * (0.2 + r() * 0.6), b = y + 13 + r() * h * 0.35; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 7, b + 3); g.stroke(); } };
function drawPlat(g, L_, p, i, t, P) {
  const [x, y] = platAt(p, t); let a = 1, dy = 0, sx = 0; const c = P && P.cr[i];
  if (c && c.f != null && t >= c.f) { const e = t - c.f; if (e < (p.k === 'trap' ? 3.2 : 2.6)) { if (e > 0.75) return; dy = 520 * e * e; a = 1 - e / 0.75; } }
  else if (c && c.s != null && c.f == null) sx = Math.sin(t * 70) * 2.2;
  g.save(); g.globalAlpha = a; g.translate(sx, dy);
  if (p.k === 'gnd') {
    const b = 640; g.fillStyle = OL; rrect(g, x - 2, y - 2, p.w + 4, b - y, 9); g.fill(); const q = g.createLinearGradient(0, y, 0, 560); q.addColorStop(0, '#b5794a'); q.addColorStop(1, '#6e4326'); g.fillStyle = q; rrect(g, x + 1, y + 1, p.w - 2, b - y, 7); g.fill();
    const r = mkRng(Math.round(x) + 7); for (let k = 0; k < p.w / 26; k++) { const px = x + 12 + r() * (p.w - 24), py = y + 34 + r() * 120; g.fillStyle = r() < 0.5 ? 'rgba(70,38,16,.32)' : 'rgba(228,176,120,.4)'; g.beginPath(); g.ellipse(px, py, 4 + r() * 6, 2.4 + r() * 3, r(), 0, 7); g.fill(); }
    g.fillStyle = '#5da33a'; g.strokeStyle = '#28521d'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 2, y + 9); g.quadraticCurveTo(x - 3, y - 2, x + 7, y - 2); g.lineTo(x + p.w - 7, y - 2); g.quadraticCurveTo(x + p.w + 3, y - 2, x + p.w + 2, y + 9); for (let q2 = x + p.w; q2 > x - 2; q2 -= 13) { g.quadraticCurveTo(q2 - 3, y + 19 + (Math.round(q2) % 3) * 2, q2 - 6.5, y + 9); g.quadraticCurveTo(q2 - 9, y + 13, Math.max(x - 2, q2 - 13), y + 9); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#9ad65c'; rrect(g, x + 4, y, p.w - 8, 4, 2); g.fill();
  } else if (p.k === 'mov' && L_.theme === 'jungle') {
    g.strokeStyle = 'rgba(40,26,12,.35)'; g.lineWidth = 3; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(p.x + p.w / 2 - p.ax, p.y + 8 - p.ay); g.lineTo(p.x + p.w / 2 + p.ax, p.y + 8 + p.ay); g.stroke(); g.setLineDash([]);
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + 10 + k * (p.w - 20) / 3, y + 9, 12, 9, 0, 0, 7); g.fillStyle = k % 2 ? '#a86e3a' : '#bd8148'; g.fill(); g.strokeStyle = OL; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.ellipse(x + 10 + k * (p.w - 20) / 3, y + 9, 5, 3.6, 0, 0, 7); g.strokeStyle = '#7a4a22'; g.lineWidth = 1.4; g.stroke(); } g.fillStyle = '#d9a566'; rrect(g, x - 2, y - 1, p.w + 4, 7, 3); g.fill(); g.strokeStyle = OL; g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#efe0b0'; [0.16, 0.8].forEach((k) => { g.fillRect(x + p.w * k, y - 2, 4, 18); });
  } else if (p.k === 'crum' && L_.theme === 'jungle') { g.fillStyle = c && c.s != null ? '#d98a4a' : '#c08a4e'; rrect(g, x, y, p.w, 11, 3); g.fill(); g.strokeStyle = OL; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = 'rgba(60,32,12,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 12, y + 2); g.lineTo(x + 18, y + 6); g.lineTo(x + 15, y + 10); g.moveTo(x + 29, y + 2); g.lineTo(x + 25, y + 9); g.stroke();
  } else if (p.k === 'spring') { const sq = P && P.sq != null && t - P.sq < 0.35 ? Math.sin((t - P.sq) / 0.35 * 3.14) : 0, m = x + p.w / 2; g.fillStyle = '#f3e6c8'; g.strokeStyle = OL; g.lineWidth = 2.6; rrect(g, m - 11, y + 8, 22, 640 - y, 8); g.fill(); g.stroke(); g.beginPath(); g.ellipse(m, y + 14 + sq * 6, p.w / 2 + 6 + sq * 5, 20 - sq * 8, 0, Math.PI, 0); g.quadraticCurveTo(m, y + 26 + sq * 5, m - p.w / 2 - 6 - sq * 5, y + 14 + sq * 6); g.fillStyle = '#e8503a'; g.fill(); g.stroke(); g.fillStyle = '#fff2dc'; [[-17, 5, 5], [2, 0, 6], [19, 6, 4.5]].forEach(([a2, b2, s]) => { g.beginPath(); g.ellipse(m + a2, y + b2 + sq * 6, s, s * 0.7, 0, 0, 7); g.fill(); });
  } else if (p.k === 'van') { const v = vanOn(p, t); g.globalAlpha = a * (v === 0 ? 0.14 : v === 2 ? 0.45 + 0.4 * Math.abs(Math.sin(t * 16)) : 1); g.fillStyle = 'rgba(120,230,255,.35)'; g.beginPath(); g.ellipse(x + p.w / 2, y + 12, p.w * 0.62, 20, 0, 0, 7); g.fill(); stoneTop(g, x, y, p.w, 24, '#d9fbff', '#5fc8e8', '#2a6ab0', Math.round(p.x));
  } else {
    if (p.k === 'mov') { g.strokeStyle = 'rgba(255,220,150,.3)'; g.lineWidth = 3; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(p.x + p.w / 2 - p.ax, p.y + 8 - p.ay); g.lineTo(p.x + p.w / 2 + p.ax, p.y + 8 + p.ay); g.stroke(); g.setLineDash([]); }
    /* the tell: every so often a trap gives a little shiver and drops some dust */
    if (p.k === 'trap' && !(c && c.f != null && t - c.f < 3.2)) { const q = (t + (p.x % 97) / 60) % 1.9; if (q < 0.34) { g.translate(Math.sin(t * 62) * 1.5, 0); g.fillStyle = 'rgba(230,190,160,.75)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + 12 + k * 15, y + 26 + q * 40, 1.8, 0, 7); g.fill(); } } }
    const S = { stone: ['#d8b8a0', '#96727a', '#4a3148'], trap: ['#d8b8a0', '#96727a', '#4a3148'], crum: ['#e8b070', '#a86a4a', '#5c2f34'], mov: ['#ffe08a', '#c89440', '#6e4426'], safe: ['#b6e07a', '#7e8a74', '#3c4448'], goal: ['#ffe9a0', '#e0a838', '#8a5420'] }[p.k];
    stoneTop(g, x, y, p.w, p.k === 'safe' || p.k === 'goal' ? 40 : 28, S[0], S[1], S[2], Math.round(p.x * 3 + p.w));
    if (p.k === 'crum') { g.strokeStyle = '#4a2020'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + p.w * 0.35, y + 2); g.lineTo(x + p.w * 0.45, y + 9); g.lineTo(x + p.w * 0.38, y + 18); g.moveTo(x + p.w * 0.45, y + 9); g.lineTo(x + p.w * 0.62, y + 14); g.stroke(); }
    if (p.k === 'mov') { g.fillStyle = '#fff3c8'; const m = x + p.w / 2; [-1, 1].forEach((q) => { g.beginPath(); if (p.ax) { g.moveTo(m + q * 18, y + 15); g.lineTo(m + q * 9, y + 10); g.lineTo(m + q * 9, y + 20); } else { g.moveTo(m, y + 15 + q * 8); g.lineTo(m - 5, y + 15 + q * 2); g.lineTo(m + 5, y + 15 + q * 2); } g.fill(); }); }
  }
  g.restore();
}
const flame = (g, x, y, h, w, t) => { [['#e8431a', 1], ['#ff8f1f', 0.72], ['#ffd84a', 0.44]].forEach(([c, k], i) => { const hh = h * k * (1 + Math.sin(t * 21 + i) * 0.06), ww = w * k, q = Math.sin(t * 13 + i) * 4; g.fillStyle = c; g.beginPath(); g.moveTo(x - ww, y); g.bezierCurveTo(x - ww * 1.2, y - hh * 0.5, x - ww * 0.3 + q, y - hh * 0.6, x + q, y - hh); g.bezierCurveTo(x + ww * 0.4 + q, y - hh * 0.6, x + ww * 1.2, y - hh * 0.45, x + ww, y); g.fill(); }); };
function drawHaz(g, h, t) {
  if (h.k === 'spike') { const n = Math.round((h.x1 - h.x0) / 14); for (let i = 0; i < n; i++) { const x = h.x0 + i * (h.x1 - h.x0) / n, w = (h.x1 - h.x0) / n; g.beginPath(); g.moveTo(x, h.y + 1); g.lineTo(x + w / 2, h.y - 24); g.lineTo(x + w, h.y + 1); g.closePath(); const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#f6ead0'); q.addColorStop(1, '#a98a5c'); g.fillStyle = q; g.fill(); g.strokeStyle = OL; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); } g.fillStyle = '#7a4c26'; rrect(g, h.x0 - 4, h.y - 5, h.x1 - h.x0 + 8, 9, 3); g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke(); return; }
  if (h.k === 'log') { const q = hazAt(h, t); g.fillStyle = '#7a4c26'; g.strokeStyle = OL; g.lineWidth = 2.4; rrect(g, h.x - 34, h.y - 12, 68, 12, 4); g.fill(); g.stroke(); g.lineWidth = 5; g.strokeStyle = OL; g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(q.x, q.y); g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#d9bd84'; g.stroke(); g.save(); g.translate(q.x, q.y); g.rotate(-q.a); g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fillStyle = '#8a5a30'; g.fill(); g.strokeStyle = OL; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(0, 0, 14.5, 0, 7); g.fillStyle = '#e6bd82'; g.fill(); g.strokeStyle = '#b17f45'; g.lineWidth = 2; [10, 5.5].forEach((r) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a - 0.14) * 19, Math.sin(a - 0.14) * 19); g.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); g.lineTo(Math.cos(a + 0.14) * 19, Math.sin(a + 0.14) * 19); g.fillStyle = '#dfe4e6'; g.fill(); g.strokeStyle = OL; g.lineWidth = 1.6; g.stroke(); } g.restore(); return; }
  if (h.k === 'barrel') { hazAt(h, t).forEach((q) => { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(q.x, h.y, 13, 3.5, 0, 0, 7); g.fill(); g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fillStyle = '#b5743c'; g.fill(); g.strokeStyle = OL; g.lineWidth = 2.8; g.stroke(); g.beginPath(); g.arc(0, 0, 9.5, 0, 7); g.strokeStyle = '#6d747a'; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = 'rgba(60,32,12,.7)'; g.lineWidth = 1.8; [-4, 0, 4].forEach((o) => { g.beginPath(); g.moveTo(o, -8); g.lineTo(o, 8); g.stroke(); }); g.restore(); }); g.save(); g.translate(h.x1 - 8, h.y); g.fillStyle = '#5a3a20'; g.strokeStyle = OL; g.lineWidth = 2.6; g.beginPath(); g.arc(0, -18, 22, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1b100a'; g.beginPath(); g.arc(-2, -18, 15, 0, 7); g.fill(); g.restore(); return; }
  const m = (h.x0 + h.x1) / 2, s = hazAt(h, t); g.fillStyle = '#6f6a66'; g.strokeStyle = OL; g.lineWidth = 2.4; g.beginPath(); g.moveTo(h.x0 - 8, h.y + 2); g.lineTo(h.x0 + 2, h.y - 11); g.lineTo(h.x1 - 2, h.y - 11); g.lineTo(h.x1 + 8, h.y + 2); g.closePath(); g.fill(); g.stroke(); g.fillStyle = s ? '#ff8a2a' : '#2a1a14'; g.beginPath(); g.ellipse(m, h.y - 11, 13, 4, 0, 0, 7); g.fill(); g.stroke(); if (s === 2) flame(g, m, h.y - 10, 100, 15, t); else if (s === 1) { flame(g, m, h.y - 10, 22, 8, t); } }
/* a player: o = {x,y,face,air,run,walk,stun,dead,fin}. */
export function drawGuy(g, av, o, h, name, col, me, al = 1) {
  const pose = o.pose || (o.fin ? 'cheer' : o.stun ? 'stunned' : o.air ? 'jump' : o.run ? null : 'neutral'); g.globalAlpha = al; const bob = 0;
  if (!(av && drawAvFor(av, g, o.x, o.y - bob, h, { pose, walk: o.run && !pose ? o.walk || 0 : null, pf: o.face < 0, shadow: false }))) { g.fillStyle = col; g.strokeStyle = OL; g.lineWidth = 2.4; g.beginPath(); g.arc(o.x, o.y - h * 0.45, h * 0.3, 0, 7); g.fill(); g.stroke(); }
  if (name) T(g, name, o.x, o.y - h - 8, '700 12px "Fredoka",sans-serif', me ? '#ffd77a' : '#fff', 'center', 3); g.globalAlpha = 1;
}
function world(g, L_, cam, vw, t, P, guys) {
  backdrop(g, L_.theme, cam, vw, t); g.save(); g.translate(-cam, 0); const x0 = cam - 90, x1 = cam + vw + 90;
  if (L_.theme === 'jungle') { L_.deco.forEach((d) => { if (d.x > x0 - 40 && d.x < x1 + 40) prop(g, d.k, d.x, d.y + 2, d.s); }); prop(g, 'shelter', 44, L_.y0 + 2, 1.5); }
  g.restore(); floorOf(g, L_.theme, cam, vw, t); g.save(); g.translate(-cam, 0);
  L_.plats.forEach((p, i) => { if (p.x - 80 < x1 && p.x + p.w + 80 > x0) drawPlat(g, L_, p, i, t, P); });
  L_.cps.forEach((c, i) => { if (!i || c < x0 || c > x1) return; const on = P && P.cp >= i, y = L_.cpy[i]; g.strokeStyle = OL; g.lineWidth = 5; g.beginPath(); g.moveTo(c - 26, y); g.lineTo(c - 26, y - 56); g.stroke(); g.strokeStyle = '#c99660'; g.lineWidth = 2.4; g.stroke(); const w = Math.sin(t * 5 + i) * 3; g.beginPath(); g.moveTo(c - 25, y - 55); g.quadraticCurveTo(c - 14, y - 58 + w, c - 2, y - 47 + w); g.quadraticCurveTo(c - 14, y - 42 + w, c - 25, y - 37); g.closePath(); g.fillStyle = on ? '#5fdc7a' : '#e8eef0'; g.fill(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke(); });
  L_.haz.forEach((h) => { if (h.x0 < x1 + 60 && h.x1 > x0 - 60) drawHaz(g, h, t); });
  if (L_.end < x1 + 120) { const e = L_.end, y = L_.finY; [[-34, 1], [58, 1]].forEach(([o]) => { g.fillStyle = '#a87444'; g.strokeStyle = OL; g.lineWidth = 2.8; rrect(g, e + o, y - 124, 11, 124, 3); g.fill(); g.stroke(); }); g.fillStyle = '#f7f0dc'; rrect(g, e - 52, y - 150, 140, 34, 6); g.fill(); g.stroke(); for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { g.fillStyle = '#22180f'; g.fillRect(e - 50 + i * 9.7, y - 149 + j * 5, 9.7, 5); } T(g, L_.theme === 'jungle' ? 'FREEDOM!' : 'CONCLUSION', e + 18, y - 128, (L_.theme === 'jungle' ? 21 : 18) + 'px ' + L, '#c2410c'); if (L_.theme === 'jungle') prop(g, 'canoe', e + 150, y + 3, 1.9); else prop(g, 'tiki', e + 104, y + 2, 1.5); }
  guys(); g.restore();
}
export const fmtT = (s) => { const m = Math.floor(s / 60), q = s - m * 60; return m ? m + ':' + (q < 10 ? '0' : '') + q.toFixed(1) : q.toFixed(1) + 's'; };

/* the referee for any race. lv(seed, opts) gives the course: end = its length, spd = top speed */
export const raceHost = (lv) => {
  return {
      init(c) { const L_ = lv(c.seed, c.o); c.L = L_; c.cs = { us: c.us, p: {}, fin: {}, endAt: 0, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.us.includes(u) || c.t() < 0 || (cs.fin || {})[u]) return; const L_ = c.L || (c.L = lv(c.seed, c.o)), t = c.t();
        if (m.fin != null) { const ft = clamp(Number(m.fin) || t, Math.max(5, t - 2.5), t + 0.3); if (ft < L_.end / (L_.spd || SPD) * 0.8) return; cs.fin = Object.assign({}, cs.fin, { [u]: Math.round(ft * 100) / 100 }); cs.p = Object.assign({}, cs.p, { [u]: 1000 }); if (!cs.endAt) cs.endAt = Math.min(c.limit, t + clamp(Number(c.o.after) || 45, 5, 300)); if (cs.us.every((x) => cs.fin[x])) cs.done = true; c.pub(); return; }
        const p = clamp(Math.round(Number(m.p) || 0), 0, Math.min(999, Math.round((t * (L_.spd || SPD) * 1.5 + 200) / L_.end * 1000))); if (p > ((cs.p || {})[u] || 0)) { cs.p = Object.assign({}, cs.p, { [u]: p }); c.pub(); }
      },
      tick(c) { const cs = c.cs; if (cs.done) return; if (c.t() >= c.limit - 0.3 || (cs.endAt && c.t() >= cs.endAt)) { cs.done = true; c.pub(); } },
      rank(c) { const cs = c.cs, fin = cs.fin || {}, pr = cs.p || {}, key = (u) => (fin[u] ? 100000 - fin[u] : (pr[u] || 0)); return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: fin[u] ? fmtT(fin[u]) : Math.floor((pr[u] || 0) / 10) + '%', p: fin[u] ? 1 : (pr[u] || 0) / 1000, done: !!fin[u] })); }
    };
};

/* ---------- a race: host, phone, bot and stream view ---------- */
export function race(U, course) {
  const { colOf, shortName } = U, N = (o) => clamp(Number(o.len) || 12, 4, 30);
  const lv = (seed, o) => course(String(seed), N(o), o.diff || 'medium');
  const bar = (g, L_, cs, me, px, x, y, w, api, big) => { const h = big ? 14 : 9; panel(g, x, y, w, h, h / 2); g.fillStyle = 'rgba(255,255,255,.22)'; rrect(g, x + 3, y + h / 2 - 1.5, w - 6, 3, 1.5); g.fill(); T(g, '\u2691', x + w - 4, y - (big ? 8 : 4), (big ? 20 : 13) + 'px sans-serif', '#ffd77a'); cs.us.filter((u) => u !== me).concat(cs.us.includes(me) ? [me] : []).forEach((u) => { const p = cs.fin && cs.fin[u] ? 1 : clamp((px[u] || 0) / L_.end, 0, 1), r = big ? 13 : u === me ? 8 : 6.5, cx = x + 8 + p * (w - 16), cy = y + h / 2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = u === me ? '#ffd77a' : colOf(cs.us, u); g.fill(); g.strokeStyle = OL; g.lineWidth = 1.6; g.stroke(); const av = api.av && api.av(u); if (av) drawAvFor(av, g, cx, cy + r * 0.86, r * 1.75, { pose: 'face_happy', shadow: false, pf: false }); }); };
  return {
    pubMs: 150,
    host: raceHost(lv),
    mount(api) {
      const L_ = lv(api.seed, api.opts), P = newP(L_), K = { l: 0, r: 0, j: 0, jp: 0 }, oth = {}, fx = []; let cam = 0, acc = 0, sentAt = 0, sentP = 0, walk = 0, shake = 0, simT = null, msg = '', msgT = 0, finSent = 0;
      api.ctrl('<div style="display:flex;gap:8px;touch-action:none;user-select:none;-webkit-user-select:none"><button class="big" id="rcL" style="flex:1;min-height:92px;font-size:30px;touch-action:none">\u25C0</button><button class="big" id="rcR" style="flex:1;min-height:92px;font-size:30px;touch-action:none">\u25B6</button><button class="big" id="rcJ" style="flex:1.5;min-height:92px;touch-action:none">JUMP</button></div><p class="note">Hold to run. Hold JUMP longer to jump higher. On a computer: arrow keys and space.</p>');
      const hold = (id, f) => { const b = document.getElementById(id), on = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } f(1); }, off = () => f(0); b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault()); };
      const jump = (v) => { if (v && !K.j) K.jp = 1; K.j = v; };
      hold('rcL', (v) => { K.l = v; }); hold('rcR', (v) => { K.r = v; }); hold('rcJ', jump); api.on('pointerdown', () => jump(1)); api.on('pointerup', () => jump(0)); api.on('pointercancel', () => jump(0));
      const kk = (k, v) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') K.l = v; else if (k === 'ArrowRight' || k === 'd' || k === 'D') K.r = v; else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') jump(v); }; api.key((k) => kk(k, 1)); api.keyUp((k) => kk(k, 0));
      const ev = (n) => { if (n === 'jump') SFX.tap(); else if (n === 'spring' || n === 'cp') SFX.good(); else if (n === 'hit' || n === 'fall' || n === 'trap') { SFX.bad(); shake = 0.25; if (n === 'trap') { msg = 'IT\u2019S A TRAP!'; msgT = 1.1; } } else if (n === 'fin') SFX.good(); };
      if (window.sx) window.__race = { L: L_, P, K };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(), now = performance.now(); if (cs.done && !api.over()) api.finish();
          if (t >= 0 && api.live()) { if (simT == null) simT = t; if (t - simT > 0.25) simT = t - 0.25; acc = t - simT; while (acc >= 1 / 120) { simT += 1 / 120; acc -= 1 / 120; step(L_, P, { d: K.r - K.l, j: K.j, jp: K.jp }, simT, 1 / 120, ev); K.jp = 0; }
            if (P.fin && !finSent) { finSent = 1; api.send({ fin: Math.round(P.fin * 100) / 100 }); }
            const pm = Math.floor(P.best / L_.end * 1000); if (!P.fin && t - sentAt > 0.7 && pm > sentP + 4) { sentAt = t; sentP = pm; api.send({ p: pm }); } }
          if (P.fin && finSent && !(cs.fin || {})[api.me] && t - (finSent > 1 ? finSent : P.fin) > 2) { finSent = t; api.send({ fin: Math.round(P.fin * 100) / 100 }); }
          if (P.on >= 0 && Math.abs(P.vx) > 30) walk += dt * 9.5;
          api.pub({ x: Math.round(P.x), y: Math.round(P.y), f: P.fin ? 3 : P.dead ? 4 : P.stun > 0 ? 2 : P.on < 0 ? 1 : 0, b: Math.round(P.best) });
          const RW = api.vw || W, big = RW > W + 60, Z = 1.13, VW = RW / Z, want = clamp(P.x - (big ? VW * 0.36 : 106) + P.face * 12 + P.vx * 0.1, 0, L_.right - VW); cam += (want - cam) * (1 - Math.exp(-7 * dt)); if (Math.abs(want - cam) > 700) cam = want;
          const vt = t < 0 ? t : simT || 0, lv2 = api.lv(), px = {};
          g.save(); if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7); }
          g.save(); g.translate(0, H * (1 - Z)); g.scale(Z, Z); world(g, L_, cam, VW, vt, P, () => {
            (cs.us || []).forEach((u) => { if (u === api.me) return; const q = lv2[u]; if (!q || q.x == null) return; const o = oth[u] || (oth[u] = { face: 1 }); follow(o, q, dt, now); px[u] = q.b || q.x; if (q.f === 4 || o.x < cam - 40 || o.x > cam + VW + 40) return; drawGuy(g, api.av && api.av(u), { x: o.x, y: o.y, face: o.face, run: o.run, walk: o.walk, air: q.f === 1, stun: q.f === 2, fin: q.f === 3 }, 50, shortName(api.name(u)), colOf(cs.us, u), false, 0.62); });
            if (P.dead <= 0) { const bl = P.inv > 0 && P.stun <= 0 && Math.floor(now / 90) % 2; drawGuy(g, api.av && api.av(api.me), { x: P.x, y: P.y, face: P.face, run: P.on >= 0 && Math.abs(P.vx) > 30, walk, air: P.on < 0, stun: P.stun > 0, fin: P.fin }, 54, 'You', '#ff8a2a', true, bl ? 0.45 : 1); }
          }); g.restore(); g.restore();
          px[api.me] = P.best; if (cs.us) bar(g, L_, cs, api.me, px, big ? RW * 0.16 : 12, 22, big ? RW * 0.52 : W - 24, api, big);
          const rk = (cs.rank || []).findIndex((r) => r.u === api.me); if (rk >= 0 && t > 0) T(g, ['1st', '2nd', '3rd'][rk] || (rk + 1) + 'th', 14, 60, '30px ' + L, rk === 0 ? '#ffd34a' : '#fff', 'left', 5);
          if (cs.endAt && !P.fin && t < cs.endAt) T(g, 'Race ends in ' + Math.ceil(cs.endAt - t), RW / 2, 92, '22px ' + L, '#ffb0a0', 'center', 5);
          if (msgT > 0) { msgT -= dt; T(g, msg, RW / 2, 170, '34px ' + L, '#ff8a6a', 'center', 7); }
          if (P.fin) { const pl = Object.values(cs.fin || {}).filter((v) => v < P.fin).length; T(g, pl === 0 ? 'YOU WIN!' : 'Finished ' + (['', '2nd', '3rd'][pl] || pl + 1 + 'th') + '!', RW / 2, 150, '44px ' + L, '#7dffae', 'center', 8); T(g, fmtT(P.fin), RW / 2, 190, '24px ' + L, '#fff', 'center', 5); }
          if (t < 0) { T(g, String(Math.ceil(-t)), RW / 2, 180, '96px ' + L, '#ffd77a', 'center', 12); T(g, L_.theme === 'jungle' ? 'Run for it!' : 'Look before you leap!', RW / 2, 250, '26px ' + L, '#fff', 'center', 6); }
        }
      };
    },
    /* stream: the leaders, wide view */
    watch() {
      const oth = {}; let cam = 0; return (g, vw, vh, api, t, dt) => {
        const cs = api.cs(); if (!cs.us) return; const L_ = lv(api.seed, api.opts), s = vh / H, w = vw / s, lv2 = api.lv(), now = performance.now(), px = {}; g.save(); g.scale(s, s);
        cs.us.forEach((u) => { const q = lv2[u]; if (!q || q.x == null) return; const o = oth[u] || (oth[u] = { face: 1 }); follow(o, q, dt, now); px[u] = q.b || q.x; });
        const act = cs.us.filter((u) => px[u] != null && !(cs.fin || {})[u]).sort((a, b) => px[b] - px[a]), lead = act.length ? act.slice(0, 3).map((u) => oth[u].x).sort((a, b) => b - a) : [L_.end]; const want = clamp((lead[0] + lead[lead.length - 1]) / 2 - w * 0.5, 0, Math.max(0, L_.right - w)); cam += (want - cam) * (1 - Math.exp(-2.2 * dt)); if (t < 0) cam = 0;
        world(g, L_, cam, w, Math.max(0, t), null, () => { cs.us.forEach((u) => { const o = oth[u], q = lv2[u]; if (!o || !q || q.f === 4) return; drawGuy(g, api.av(u), { x: o.x, y: o.y, face: o.face, run: o.run, walk: o.walk, air: q.f === 1, stun: q.f === 2, fin: q.f === 3 }, 52, shortName(api.name(u)), colOf(cs.us, u), false, 1); }); });
        bar(g, L_, cs, null, px, w * 0.2, 88, w * 0.52, api, true); g.restore();
      };
    },
    bot(b, sx, send, dt, now, put) {
      /* a practice player runs and jumps by exactly the same rules as a person: it falls, gets fooled by traps, and has to wait for the blinking stones */
      const cs = sx.cs, t = sx.t(); if (cs.done || t < 0) return; const L_ = lv(sx.seed, sx.o), s = b.rc && b.rc.sd === sx.seed ? b.rc : (b.rc = { sd: sx.seed, P: newP(L_), t, idle: 0.2 + Math.random() * 0.6, slow: 0.3 + Math.random() * 0.8, slip: 0.12 + Math.random() * 0.2, fool: {}, bad: 0, a: null, T: 0 }), P = s.P, q = 1 / 60; if (t - s.t > 1.5) s.t = t - 1.5;
      const thinks = (i) => (s.fool[i] == null ? (s.fool[i] = Math.random() < 0.3 ? 1 : 0) : s.fool[i]);
      while (s.t < t && !P.fin) { s.t += q; const was = P.falls;
        if (s.a && !P.dead) { const I = move(L_, P, s.T, s.a, s.m, s.j); s.m.t = s.t; s.T += q; if (P.on < 0) s.up = 1; step(L_, P, I, s.t, q); const up = s.up; if ((up && P.on >= 0 && s.m.jd) || (s.a.m == null && s.T > s.a.w + 0.3 && P.on >= 0) || s.T > s.a.w + 3 || P.stun > 0) { if (P.on >= 0 && L_.plats[P.on].k === 'trap') s.fool[P.on] = 0; s.a = null; const k = P.on >= 0 ? L_.plats[P.on].k : ''; s.idle = k === 'trap' ? 0.4 : k === 'crum' ? 0.03 + Math.random() * 0.1 : k === 'van' ? 0.06 : Math.random() * s.slow; s.bad = 0; } }
        else { step(L_, P, { d: 0, j: 0, jp: 0 }, s.t, q); s.a = null; if (P.on >= 0 && !P.dead && P.stun <= 0 && (s.idle -= q) <= 0) { const a = plan(L_, P, s.t, { fool: thinks, n: 1200 }); if (a) s.a = a; else if (++s.bad > 3) s.a = { w: 0, m: 5, h: 9, s: 9 }; else s.idle = 0.25; if (s.a) { s.T = 0; s.up = 0; s.m = { P, t: s.t }; s.j = Math.random() < s.slip ? (Math.random() - 0.5) * 0.5 : 0; if (s.a.w + s.j < 0) s.j = 0; if (s.j && s.a.m != null && s.a.m < 900 && s.a.r == null && Math.random() < 0.5) s.a = Object.assign({}, s.a, { m: s.a.m - Math.random() * 26 }); } } }
        if (P.falls > was) { s.a = null; s.idle = 0.3 + Math.random() * 0.6; } }
      if (P.fin && !s.rf) { s.rf = 1; send({ fin: Math.round(P.fin * 100) / 100 }); }
      if (!s.pt || now() - s.pt > 110) { s.pt = now(); put({ x: Math.round(P.x), y: Math.round(P.y), f: s.rf ? 3 : P.dead ? 4 : P.stun > 0 ? 2 : P.on < 0 ? 1 : 0, b: Math.round(P.best) }); }
      if (!s.rf && (!s.st || now() - s.st > 700)) { s.st = now(); send({ p: Math.floor(P.best / L_.end * 1000) }); }
    }
  };
}
export function install(SH, U) { SH['great-escape'] = race(U, escapeCourse); SH['jump-conclusions'] = race(U, jumpCourse); }
