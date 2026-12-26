// SCREWVIVOR: the wall of live games on the stream, one screen for everybody who is playing.
import { cover } from './sv-paint.js';
import { clamp, rrect, replay } from './sv-games.js';
import { T, F7, man } from './sv-shared9.js';

const short = (n, k = 11) => (n.length > k ? n.slice(0, k - 1) + '\u2026' : n);
/* a stream view for games that only have a phone screen: a wall with everybody's own game on it, live. Each phone sends a tape of its touches and the stream plays the same game along with it (see replay in sv-games.js) */
const LAG = 900;
export const wall = (id) => { const V = {}; let fr = 0, lay = '', L_ = null; return (g, vw, vh, api, t, dt) => { const cs = api.cs(); if (!cs.us) return; cover(g, 'night', vw, vh); fr++;
  const k = vw / 1920, tapes = api.tape ? api.tape() : {}, R = cs.rank || [], by = {}; R.forEach((r, i) => { by[r.u] = Object.assign({ i }, r); });
  let us = cs.us.filter((u) => api.av(u)); const has = (u) => { const q = tapes[u]; return q && q.seed === api.seed ? q : null; }; if (us.length > 27) us = us.slice().sort((a, b) => !!has(b) - !!has(a)).slice(0, 27); const n = us.length; if (!n) return;
  const key = n + '|' + vw; if (key !== lay) { lay = key; let best = null; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), gap = 14, hh = Math.min((700 - gap * (r - 1)) / r, ((1868 - gap * (c - 1)) / c) * 560 / 360 + 72), f = clamp(hh * 0.15, 46, 72), ww = Math.min((hh - f) * 360 / 560, (1868 - gap * (c - 1)) / c); if (!best || ww > best.w + 1) best = { c, r, h: ww * 560 / 360 + f, w: ww, f, gap }; } L_ = best; }
  const { c, r, h, w, f, gap } = L_, top = 132 + (700 - (h * r + gap * (r - 1))) / 2, every = n <= 4 ? 1 : n <= 10 ? 2 : 3; g.save(); g.scale(k, k);
  us.forEach((u, i) => { const row = Math.floor(i / c), m = row === r - 1 ? n - c * row : c, x = 960 - (m * w + (m - 1) * gap) / 2 + (i % c) * (w + gap), y = top + row * (h + gap), ph = h - f, rk = by[u] || {}, q = has(u), lead = rk.i === 0 && t > 3 && (rk.p > 0 || rk.done); let v = V[u] = V[u] || { id: null };
    if (q && q.id !== v.id) { v.id = q.id; v.k = ''; v.r = replay({ gameId: id, opts: api.opts, seed: api.seed, avatar: api.av(u), adv: !!q.adv, head: q.head || 0, w: Math.round(w * k), h: Math.round(ph * k) }); v.head = (q.head || 0) * 1000; v.on = 0; }
    if (v.r && q) { Object.keys(q.c || {}).sort().forEach((z) => { if (z > v.k) { v.k = z; v.r.feed(q.c[z]); } }); if (v.r.run(t * 1000 - LAG + v.head, (fr + i) % every === 0)) v.on = 1; }
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 6; rrect(g, x, y, w, h, 14); g.fillStyle = '#150a2e'; g.fill(); g.restore();
    g.save(); rrect(g, x, y, w, h, 14); g.clip();
    if (v.on) { g.drawImage(v.r.canvas, x, y, w, ph); const tx = v.r.text; if (tx && t > 0) { g.fillStyle = 'rgba(12,5,30,.5)'; g.fillRect(x, y, w, ph); T(g, tx, x + w / 2, y + ph * 0.5, Math.min(w * 0.2, w * 1.5 / Math.max(4, tx.length)), '#ffe14a', 'center', 5); } }
    else { const z = g.createLinearGradient(0, y, 0, y + ph); z.addColorStop(0, '#3a1f78'); z.addColorStop(1, '#1a0d3a'); g.fillStyle = z; g.fillRect(x, y, w, ph); man(g, api.av(u), x + w / 2, y + ph * 0.8, ph * 0.52, { shadow: true, pf: false, pose: rk.done && !rk.fail ? 'cheer' : 'neutral' }); const p = clamp(rk.p || 0, 0, 1); rrect(g, x + w * 0.1, y + ph * 0.88, w * 0.8, ph * 0.04, ph * 0.02); g.fillStyle = 'rgba(255,255,255,.15)'; g.fill(); if (p > 0.03) { rrect(g, x + w * 0.1, y + ph * 0.88, w * 0.8 * p, ph * 0.04, Math.min(ph * 0.02, w * 0.4 * p)); g.fillStyle = '#4ff0dc'; g.fill(); } }
    if (rk.fail && t > 0) { g.fillStyle = 'rgba(8,3,20,.45)'; g.fillRect(x, y, w, ph); }
    g.fillStyle = lead ? '#4a3208' : '#1d0f3d'; g.fillRect(x, y + ph, w, f); const fit = (tx, z, room, font) => { g.font = z + font; const q = g.measureText(tx).width; return q > room ? z * room / q : z; }, lab = rk.lab || '', nm = short(api.name(u), 16), bw = f * 0.84, room = w - bw - 12;
    T(g, nm, x + bw + 2, y + ph + f * 0.31, fit(nm, f * 0.42, room, 'px "Lilita One",sans-serif'), '#fff', 'left', 3); if (lab) F7(g, lab, x + bw + 2, y + ph + f * 0.74, fit(lab, f * 0.33, room, 'px "Fredoka",sans-serif'), lead ? '#ffe14a' : '#bff6ee', 'left'); g.restore();
    rrect(g, x, y, w, h, 14); g.lineWidth = lead ? 6 : 3; g.strokeStyle = lead ? '#ffd23f' : '#5bb8ff'; g.stroke();
    if (rk.i != null) { const b = f * 0.33, X = x + b + 7, Y = y + ph + f * 0.5; g.beginPath(); g.arc(X, Y, b, 0, 7); g.fillStyle = lead ? '#ffd23f' : '#3b2470'; g.fill(); g.lineWidth = 2; g.strokeStyle = lead ? '#7a5200' : '#d3b2ff'; g.stroke(); T(g, String(rk.i + 1), X, Y + 1, b * 1.25, lead ? '#4a2c00' : '#fff', 'center', 0.01); } });
  if (t > 3) R.slice(0, 3).forEach((q, i) => { const X = 960 + [-0, -330, 330][i], Y = [1052, 1052, 1052][i], z = [150, 122, 112][i]; if (!api.av(q.u)) return; man(g, api.av(q.u), X - 62, Y - 6, z, { shadow: true, pf: false, pose: i === 0 ? 'cheer' : 'neutral' }); T(g, ['1st', '2nd', '3rd'][i], X, Y - 82, 30, ['#ffd23f', '#dfe7f2', '#ffa766'][i], 'left', 6); T(g, short(api.name(q.u), 12), X, Y - 48, 28, '#fff', 'left', 6); F7(g, q.lab || '', X, Y - 18, 24, '#bff6ee', 'left'); });
  g.restore(); }; };
