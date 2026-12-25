// SCREWVIVOR shared-board challenges, part 3: Carrot Patch Showdown.
// Each has a host half (the referee), a phone half (draws the board, sends this player's moves) and a bot half for testing.
import { scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe, clouds } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; const z = parseFloat((/([\d.]+)px/.exec(font) || [0, 14])[1]); if (z >= 10 && col !== '#102') { g.lineJoin = 'round'; g.lineWidth = Math.max(2.4, z * 0.17); g.strokeStyle = 'rgba(22,12,6,.8)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 14px "Fredoka",sans-serif';
  const dpad = (id) => `<div id="${id}" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:260px;margin:0 auto"><span></span><button class="big" data-d="0" style="min-height:56px">\u25B2</button><span></span><button class="big" data-d="3" style="min-height:56px">\u25C0</button><button class="big" data-d="2" style="min-height:56px">\u25BC</button><button class="big" data-d="1" style="min-height:56px">\u25B6</button></div>`;
  const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const disc = (g, x, y, col, r, me) => {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 1, y + r * 0.75, r * 0.9, r * 0.4, 0, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.4)'; g.lineWidth = me ? 2.6 : 1.6; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.32, y - r * 0.15, r * 0.24, 0, 7); g.arc(x + r * 0.32, y - r * 0.15, r * 0.24, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.1, r * 0.11, 0, 7); g.arc(x + r * 0.34, y - r * 0.1, r * 0.11, 0, 7); g.fill();
  };
  /* wire a d-pad, arrow keys, WASD and swiping to one callback that receives a direction 0..3 (or -1 when released) */
  const steer = (api, id, on) => {
    const pad = document.getElementById(id); let held = -1;
    if (pad) pad.querySelectorAll('button').forEach((b) => { const d = Number(b.dataset.d); b.addEventListener('pointerdown', (e) => { e.preventDefault(); held = d; on(d, true); }); const up = () => { if (held === d) { held = -1; on(-1, false); } }; b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up); });
    const KM = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };
    api.key((k) => { if (KM[k] != null) on(KM[k], true); });
    if (api.keyUp) api.keyUp((k) => { if (KM[k] != null) on(-1, false); });
    let sx0 = null, sy0 = null;
    api.on('pointerdown', (e) => { [sx0, sy0] = local(e); });
    api.on('pointermove', (e) => { if (sx0 == null) return; const [x, y] = local(e), dx = x - sx0, dy = y - sy0; if (Math.hypot(dx, dy) > 16) { on(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), true); sx0 = x; sy0 = y; } });
    const rel = () => { sx0 = null; on(-1, false); }; api.on('pointerup', rel); api.on('pointercancel', rel);
  };

  /* ===================================================== CARROT PATCH SHOWDOWN
     Every phone moves its OWN carrot, on a clock everybody shares, so steering is instant and nothing waits for the internet.
     Phones share where their carrot is; the referee (host) hands out food, records who crashed and picks the winner. */
  const SN = { C: 24, R: 32, T: 15, OY: 56 }, SN_START = 4, OPP = (d) => (d + 2) % 4;
  const stepMs = (k) => Math.max(86, 120 - Math.floor(k / 40) * 3), TM = [0]; const timeOf = (k) => { while (TM.length <= k + 1) TM.push(TM[TM.length - 1] + stepMs(TM.length - 1) / 1000); return TM[k]; };
  const stepOf = (t) => { if (t <= 0) return 0; let a = 0, b = 1; while (timeOf(b) <= t) { a = b; b *= 2; } while (b - a > 1) { const m = (a + b) >> 1; if (timeOf(m) <= t) a = m; else b = m; } return a; };
  const progOf = (t) => { const k = stepOf(t); return k + clamp((t - timeOf(k)) / (timeOf(k + 1) - timeOf(k)), 0, 1); };
  const pack = (c) => c.map(([x, y]) => x.toString(36) + y.toString(36)).join(''), unpack = (s) => { const o = []; for (let i = 0; i + 1 < (s || '').length; i += 2) o.push([parseInt(s[i], 36), parseInt(s[i + 1], 36)]); return o; };
  function snSpawns(seed, us) {
    const r = mkRng(hashStr(seed + ':sn')), pts = [], out = {};
    us.forEach((u) => {
      let tries = 0, best = null, gap = 8; do { const x = 5 + Math.floor(r() * (SN.C - 10)), y = 5 + Math.floor(r() * (SN.R - 10)); if (pts.every((p) => Math.abs(p[0] - x) + Math.abs(p[1] - y) >= gap)) best = [x, y]; if (++tries % 40 === 0) gap--; } while (!best);
      pts.push(best); const dx = SN.C / 2 - best[0], dy = SN.R / 2 - best[1], d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), c = [];
      for (let k = 0; k < SN_START; k++) c.push([best[0] - DIR[d][0] * k, best[1] - DIR[d][1] * k]); out[u] = { c, d };
    });
    return out;
  }
  /* one carrot: c = cells, head first. It is always on its way from c[0] to the next cell. */
  const mkSn = (sp) => ({ c: sp.c.map((p) => p.slice()), d: sp.d, q: [], k: 0, pend: 0, tr: [], turned: false });
  const nextCell = (s, d, wrap) => { let x = s.c[0][0] + DIR[d][0], y = s.c[0][1] + DIR[d][1]; if (wrap) { x = (x + SN.C) % SN.C; y = (y + SN.R) % SN.R; } return [x, y]; };
  const lastDir = (s) => { let dx = s.c[0][0] - s.c[1][0], dy = s.c[0][1] - s.c[1][1]; if (Math.abs(dx) > 1) dx = -Math.sign(dx); if (Math.abs(dy) > 1) dy = -Math.sign(dy); return dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; };
  /* everyone else's body right now: we all step together, so a body we heard about a moment ago has already pulled its tail in by that many squares */
  const wallsOf = (us, lv, me, k) => { const m = new Set(); us.forEach((u) => { const q = lv[u]; if (u === me || !q || q.x || !q.b) return; const c = unpack(q.b), n = c.length - (q.e || 0) - clamp(k - (q.k || 0) - (q.g || 0), 0, 6); for (let i = 0; i < Math.max(1, n); i++) m.add(c[i][0] + ',' + c[i][1]); }); return m; };
  const stepSn = (s, wrap, walls, foods, eat) => {
    const n = nextCell(s, s.d, wrap), [x, y] = n, grow = s.pend > 0; if (x < 0 || y < 0 || x >= SN.C || y >= SN.R || walls.has(x + ',' + y)) return false;
    for (let i = 0; i < s.c.length - (grow ? 0 : 1); i++) if (s.c[i][0] === x && s.c[i][1] === y) return false;
    s.c.unshift(n); if (grow) s.pend--; else { s.tr.unshift(s.c.pop()); if (s.tr.length > 5) s.tr.pop(); } s.k++; s.turned = false; if (s.k % 30 === 0) s.pend++;
    for (const id in foods) { const f = foods[id]; if (f && f[0] === x && f[1] === y) { const g = eat(id, f); s.pend += g; } }
    if (s.q.length) s.d = s.q.shift(); return true;
  };
  const liveOf = (s) => ({ b: pack(s.c.concat(s.tr)), e: s.tr.length, k: s.k, d: s.d, g: s.pend });

  const baby = (g, x, y, gold, t) => {
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 1, y + 6, 5, 2, 0, 0, 7); g.fill();
    g.strokeStyle = '#4fc23a'; g.lineWidth = 1.7; g.lineCap = 'round'; [[-3, -9], [0, -11], [3, -9]].forEach(([a, c]) => { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + a, y + c); g.stroke(); });
    g.fillStyle = gold ? '#ffd23a' : '#ff9a2a'; g.beginPath(); g.moveTo(x - 4.6, y - 3.5); g.lineTo(x + 4.6, y - 3.5); g.lineTo(x, y + 8.5); g.closePath(); g.fill();
    g.strokeStyle = gold ? '#b8860b' : '#d9650a'; g.lineWidth = 0.9; [0, 3].forEach((o) => { g.beginPath(); g.moveTo(x - 2.4 + o * 0.2, y + o - 1); g.lineTo(x + 0.8 + o * 0.2, y + o - 1); g.stroke(); });
    if (gold) { const a = 0.5 + 0.5 * Math.sin(t * 7); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x - 2, y - 1, 1.6, 0, 7); g.arc(x + 3, y + 3, 1.1, 0, 7); g.fill(); }
  };
  const carrot = (g, P, col, me) => {
    const segs = P.length, cell = SN.T, wAt = (k) => cell * (segs === 1 ? 0.8 : 0.5 + 0.6 * Math.min(1, k / Math.max(1, Math.min(segs - 1, 9))));
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ti = segs - 1; let dx = segs > 1 ? P[ti][0] - P[ti - 1][0] : -1, dy = segs > 1 ? P[ti][1] - P[ti - 1][1] : 0; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    [-0.6, 0, 0.6].forEach((a, k) => { const ca = Math.cos(a), sa = Math.sin(a), ex = dx * ca - dy * sa, ey = dx * sa + dy * ca; g.strokeStyle = k === 1 ? '#3fae35' : '#2c8a28'; g.lineWidth = Math.max(2, cell * 0.2); g.beginPath(); g.moveTo(P[ti][0], P[ti][1]); g.lineTo(P[ti][0] + ex * cell * 1.0, P[ti][1] + ey * cell * 1.2); g.stroke(); });
    if (me) for (let k = segs - 1; k >= 1; k--) { g.strokeStyle = '#fff'; g.lineWidth = Math.min(wAt(k), wAt(k - 1)) + 3.2; g.beginPath(); g.moveTo(P[k][0], P[k][1]); g.lineTo(P[k - 1][0], P[k - 1][1]); g.stroke(); }
    for (let k = segs - 1; k >= 1; k--) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = Math.min(wAt(k), wAt(k - 1)) + 1.6; g.beginPath(); g.moveTo(P[k][0] + 1, P[k][1] + 2); g.lineTo(P[k - 1][0] + 1, P[k - 1][1] + 2); g.stroke(); }
    for (let k = segs - 1; k >= 1; k--) { g.strokeStyle = col; g.lineWidth = Math.min(wAt(k), wAt(k - 1)) * 1.02; g.beginPath(); g.moveTo(P[k][0], P[k][1]); g.lineTo(P[k - 1][0], P[k - 1][1]); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(P[k][0], P[k][1], wAt(k) / 2, 0, 7); g.fill(); }
    g.fillStyle = col; g.beginPath(); g.arc(P[0][0], P[0][1], wAt(0) / 2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; for (let k = 1; k < segs; k++) { const px = P[k][0], py = P[k][1]; let ax = P[k - 1][0] - px, ay = P[k - 1][1] - py; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al; const hw = wAt(k) * 0.34; g.beginPath(); g.moveTo(px - ay * hw, py + ax * hw); g.lineTo(px - ay * hw * 0.2, py + ax * hw * 0.2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.22)'; for (let k = 1; k < segs; k += 2) { g.beginPath(); g.arc(P[k][0] - 1.5, P[k][1] - 1.5, wAt(k) * 0.14, 0, 7); g.fill(); }
    let hx = segs > 1 ? P[0][0] - P[1][0] : 1, hy = segs > 1 ? P[0][1] - P[1][1] : 0; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl; const hw = wAt(0) / 2;
    g.fillStyle = col; g.beginPath(); g.moveTo(P[0][0] - hy * hw, P[0][1] + hx * hw); g.lineTo(P[0][0] + hx * cell * 0.62, P[0][1] + hy * cell * 0.62); g.lineTo(P[0][0] + hy * hw, P[0][1] - hx * hw); g.closePath(); g.fill();
    g.fillStyle = '#2a170b'; g.beginPath(); g.arc(P[0][0] - hy * hw * 0.5 + hx * 1.2, P[0][1] + hx * hw * 0.5 + hy * 1.2, 1.5, 0, 7); g.arc(P[0][0] + hy * hw * 0.5 + hx * 1.2, P[0][1] - hx * hw * 0.5 + hy * 1.2, 1.5, 0, 7); g.fill();
  };
  /* draw one carrot with its head at progress p (p counts squares; the head reaches square k+1 at p = k+1) */
  const drawSn = (g, c, len, d, k, p, wrap, col, me, off) => {
    const nx = [c[0][0] + DIR[d][0], c[0][1] + DIR[d][1]], path = [nx, c[0].slice()]; for (let i = 1; i < c.length; i++) { const q = path[path.length - 1]; let dx = c[i][0] - c[i - 1][0], dy = c[i][1] - c[i - 1][1]; if (Math.abs(dx) > 1) dx = -Math.sign(dx); if (Math.abs(dy) > 1) dy = -Math.sign(dy); path.push([q[0] + dx, q[1] + dy]); }
    const at = (i) => { i = clamp(i, 0, path.length - 1); const a = Math.floor(i), f = i - a, A = path[a], B = path[Math.min(path.length - 1, a + 1)]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; };
    const i0 = clamp(k + 1 - p, 0, 5), P = []; for (let i = 0; i < len; i++) { const q = at(i0 + i), o = off ? Math.exp(-i * 0.9) : 0; P.push([(q[0] + 0.5 + (off ? off[0] * o : 0)) * SN.T, SN.OY + (q[1] + 0.5 + (off ? off[1] * o : 0)) * SN.T]); }
    const go = (ox, oy) => { if (!ox && !oy) carrot(g, P, col, me); else carrot(g, P.map(([x, y]) => [x + ox, y + oy]), col, me); }; go(0, 0);
    if (wrap) { const xs = P.map((q) => q[0]), ys = P.map((q) => q[1] - SN.OY), WW = SN.C * SN.T, HH = SN.R * SN.T; const ox = Math.min(...xs) < 8 ? WW : Math.max(...xs) > WW - 8 ? -WW : 0, oy = Math.min(...ys) < 8 ? HH : Math.max(...ys) > HH - 8 ? -HH : 0; if (ox) go(ox, 0); if (oy) go(0, oy); if (ox && oy) go(ox, oy); return [((P[0][0] % WW) + WW) % WW, SN.OY + (((P[0][1] - SN.OY) % HH) + HH) % HH]; }
    return P[0];
  };
  /* other carrots: glide a steady little bit behind the newest news, so late or bunched updates never show */
  const lagOf = (o, q, p, dt) => { const need = clamp(p - (q.k + 1), 0, 5); o.lag = o.lag == null ? need : need > o.lag ? o.lag + (need - o.lag) * Math.min(1, dt * 9) : o.lag + (need - o.lag) * Math.min(1, dt * 0.08); return Math.min(p - o.lag, q.k + 1); };
  const bed = (g, vw, vh) => { g.fillStyle = 'rgba(40,22,8,.35)'; g.fillRect(0, 0, vw, vh); };

  SH['snake-grass'] = {
    pubMs: 60, tickMs: 100,
    host: {
      init(c) { c.rnd = mkRng(hashStr(c.seed + ':snf')); c.wrap = c.o.walls === 'wrap'; c.seen = {}; c.fi = 0; c.cs = { us: c.us, al: c.us.slice(), out: [], die: {}, len: Object.fromEntries(c.us.map((u) => [u, SN_START])), fd: {}, fn: 0, wrap: c.wrap ? 1 : 0, done: false }; for (let i = 0; i < c.us.length + 5; i++) this.feed(c); },
      feed(c, x, y) {
        const cs = c.cs, occ = new Set(), lv = c.lv ? c.lv() : {}; cs.us.forEach((u) => { const q = lv[u]; if (q && q.b && !q.x) unpack(q.b).forEach((p) => occ.add(p + '')); }); Object.values(cs.fd).forEach((f) => f && occ.add(f[0] + ',' + f[1]));
        if (x == null) for (let i = 0; i < 60; i++) { x = 1 + Math.floor(c.rnd() * (SN.C - 2)); y = 1 + Math.floor(c.rnd() * (SN.R - 2)); if (!occ.has(x + ',' + y)) break; } else if (occ.has(x + ',' + y)) return; cs.fd = put(cs.fd, 'f' + (cs.fn = (cs.fn || 0) + 1), [x, y, c.rnd() < 0.12 ? 1 : 0]);
      },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.al.includes(u) || c.t() < 0) return;
        if (m.eat != null && cs.fd[m.eat]) { const fd = Object.assign({}, cs.fd); delete fd[m.eat]; cs.fd = fd; if (Object.keys(fd).length < cs.al.length + 5) this.feed(c); c.pub(); return; }
        if (m.out) { this.kill(c, u, unpack(m.b)); c.pub(); }
      },
      kill(c, u, cells) { const cs = c.cs; cs.al = cs.al.filter((x) => x !== u); cs.out = cs.out.concat(u); cs.die = put(cs.die, u, Math.round(c.t() * 10) / 10); cs.len = put(cs.len, u, Math.max(cs.len[u] || 0, cells.length)); if (cs.al.length > (cs.us.length > 1 ? 1 : 0)) cells.forEach(([x, y], i) => { if (i % 2 === 0 && i < 70 && x >= 0 && y >= 0 && x < SN.C && y < SN.R) this.feed(c, x, y); }); else cs.done = true; },
      tick(c) {
        const cs = c.cs, t = c.t(), n = c.now(); if (cs.done || t < 0) return; if (t >= c.limit - 0.2) { cs.done = true; c.pub(); return; } if (n - (c.lt || 0) < 900) return; c.lt = n; const lv = c.lv ? c.lv() : {}; let ch = false;
        cs.al.slice().forEach((u) => { const q = lv[u]; if (q && q.b) { const l = q.b.length / 2 - (q.e || 0); if (l !== cs.len[u]) { cs.len = put(cs.len, u, l); ch = true; } } const s = c.seen[u] || (c.seen[u] = { k: -1, t }); if (q && q.k !== s.k) { s.k = q.k; s.t = t; } else if (c.lv && t - s.t > 10) { this.kill(c, u, q && q.b ? unpack(q.b).slice(0, cs.len[u]) : []); ch = true; } }); if (ch) c.pub();
      },
      rank(c) { const cs = c.cs, k = (u) => (cs.al.includes(u) ? 1e5 + (cs.len[u] || 0) : (cs.die[u] || 0) * 10 + (cs.len[u] || 0) * 0.01), top = Math.max(10, ...cs.us.map((u) => cs.len[u] || 0)); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.al.includes(u) ? '' : 'Out, ') + 'length ' + (cs.len[u] || 0), p: (cs.len[u] || 0) / top, done: !!cs.done && cs.al.includes(u), fail: !cs.al.includes(u) })); }
    },
    mount(api) {
      let me = null, dead = 0, sent = 0, off = [0, 0]; const oth = {}, ate = {}, fx = [];
      api.ctrl(dpad('snPad') + `<p class="note">Swipe or use the arrows to steer. Eat baby carrots to grow. Do not hit walls or other carrots!</p>`);
      const turn = (d) => {
        if (d < 0 || !me || dead || !api.live() || api.over()) return; const cs = api.cs(), f = progOf(Math.max(0, api.t())) - me.k, ld = lastDir(me), prev = me.q.length ? me.q[me.q.length - 1] : me.d;
        /* just started this square? turn right now instead of at the next one */
        if (!me.q.length && !me.turned && f < 0.5 && d !== me.d && d !== OPP(ld)) { const a = DIR[me.d], b = DIR[d], q = clamp(f, 0, 1); off = [off[0] + (a[0] - b[0]) * q, off[1] + (a[1] - b[1]) * q]; me.d = d; me.turned = true; SFX.tap(); return; }
        if (d === prev || d === OPP(prev) || me.q.length >= 2) return; me.q.push(d); SFX.tap();
      };
      steer(api, 'snPad', turn);
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us || !cs.al) { sky(g, '#223', '#111'); return; } if (!me) { const sp = snSpawns(api.seed, cs.us)[api.me]; me = mkSn(sp || { c: [[2, 2], [2, 3], [2, 4], [2, 5]], d: 0 }); if (!sp || !cs.al.includes(api.me)) dead = 9; const q = api.lv()[api.me]; if (sp && t > 2 && q && q.b) { const c = unpack(q.b), n = c.length - (q.e || 0); me.c = c.slice(0, n); me.tr = c.slice(n); me.k = q.k; me.d = q.d; me.pend = q.g || 0; } }
          if (cs.done && !api.over()) api.finish(); const wrap = !!cs.wrap, tt = Math.max(0, t), p = progOf(tt), lv = api.lv();
          if (api.live() && !dead) {
            if (p - me.k > 14) me.k = Math.floor(p) - 1; let n = 0;
            while (Math.floor(p) > me.k && n++ < 16 && !dead) if (!stepSn(me, wrap, wallsOf(cs.al, lv, api.me, me.k), cs.fd || {}, (id, f) => { if (ate[id]) return 0; ate[id] = 1; api.send({ eat: id }); SFX.good(); fx.push({ x: f[0], y: f[1], l: 0.6, s: f[2] ? '+3' : '+1' }); return f[2] ? 3 : 1; })) { dead = 0.001; SFX.bad(); fx.push({ x: me.c[0][0], y: me.c[0][1], l: 1.4, boom: 1 }); }
            if (!dead) api.pub(liveOf(me));
          }
          if (dead && dead < 9) { dead += dt; if (cs.al.includes(api.me) && api.live() && dead > sent * 1.5) { sent++; api.send({ out: 1, b: pack(me.c) }); api.pub({ x: 1 }); } }
          const dk = Math.exp(-dt * 17); off[0] *= dk; off[1] *= dk;
          scene(g, 'garden', 0, '#70482a'); g.save(); g.beginPath(); g.rect(0, SN.OY - 14, W, SN.R * SN.T + 28); g.clip();
          for (const id in cs.fd || {}) { const f = cs.fd[id]; if (f && !ate[id]) baby(g, (f[0] + 0.5) * SN.T, SN.OY + (f[1] + 0.5) * SN.T, !!f[2], tt + f[0]); }
          const tags = []; cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u], o = oth[u] || (oth[u] = {}); if (!cs.al.includes(u) || (q && q.x)) { if (o.h && !o.gone) { o.gone = 1; fx.push({ x: o.h[0] / SN.T - 0.5, y: (o.h[1] - SN.OY) / SN.T - 0.5, l: 1.4, boom: 1, c: colOf(cs.us, u) }); } return; } let c, len, d, k, pr; if (q && q.b) { c = unpack(q.b); len = c.length - (q.e || 0); d = q.d; k = q.k; pr = lagOf(o, q, p, dt); } else { const s = snSpawns(api.seed, cs.us)[u]; c = s.c; len = c.length; d = s.d; k = 0; pr = 0; } o.h = drawSn(g, c, len, d, k, pr, wrap, colOf(cs.us, u), false); tags.push([o.h, shortName(api.name(u)).slice(0, 8)]); });
          if (!dead) tags.push([drawSn(g, me.c.concat(me.tr), me.c.length, me.d, me.k, p, wrap, colOf(cs.us, api.me), true, off), 'You']);
          tags.forEach(([h, s]) => T(g, s, h[0], h[1] - 16, '700 10.5px "Fredoka",sans-serif', s === 'You' ? '#ffd77a' : '#fff'));
          for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.l -= dt; if (f.l <= 0) { fx.splice(i, 1); continue; } const x = (f.x + 0.5) * SN.T, y = SN.OY + (f.y + 0.5) * SN.T; g.globalAlpha = Math.min(1, f.l * 2); if (f.boom) { g.fillStyle = f.c || '#ffb02a'; for (let q = 0; q < 9; q++) { const a = q * 0.7, r = (1.4 - f.l) * 30; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4, 0, 7); g.fill(); } } else T(g, f.s, x, y - (0.6 - f.l) * 34, '17px ' + L, '#ffe14a'); g.globalAlpha = 1; }
          g.restore(); panel(g, 8, 8, W - 16, 38, 10);
          T(g, t < 0 ? 'Get ready' : `${cs.al.length} carrot${cs.al.length === 1 ? '' : 's'} left \u00b7 ${!dead ? 'length ' + me.c.length : 'you are out'}`, W / 2, 27, '700 16px "Fredoka",sans-serif', '#f6ead0');
          if (t < 0) { T(g, String(Math.ceil(-t)), W / 2, 240, '92px ' + L, '#ffd77a'); T(g, 'You are the ' + 'white-edged carrot', W / 2, 310, '22px ' + L, '#fff'); }
          if (dead > 0.9 && !cs.done) T(g, 'You crashed! Watching\u2026', W / 2, 66, '20px ' + L, '#ffd77a'); if (cs.done) T(g, cs.al.length === 1 && cs.us.length > 1 ? (cs.al[0] === api.me ? 'YOU WIN!' : shortName(api.name(cs.al[0])) + ' wins!') : 'Time!', W / 2, 280, '42px ' + L, '#7dffae');
        }
      };
    },
    watch() {
      const oth = {}; return (g, vw, vh, api, t, dt) => {
        const cs = api.cs(); if (!cs.us || !cs.al) return; const lv = api.lv(), p = progOf(Math.max(0, t)), wrap = !!cs.wrap, k = vh * 0.845 / (SN.R * SN.T + 10), sp = snSpawns(api.seed, cs.us); g.fillStyle = '#3f6b2c'; g.fillRect(0, 0, vw, vh); for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#46762f' : '#3b6529'; g.fillRect(i * vw / 26, 0, vw / 26 + 1, vh); } clouds(g, vw, vh);
        g.save(); g.translate(vw * 0.395 - W * k / 2, vh * 0.125 - (SN.OY - 5) * k); g.scale(k, k); g.fillStyle = '#5a371b'; rrect(g, -9, SN.OY - 9, W + 18, SN.R * SN.T + 18, 9); g.fill(); g.strokeStyle = '#22180f'; g.lineWidth = 3; g.stroke(); g.save(); g.beginPath(); g.rect(0, SN.OY, W, SN.R * SN.T); g.clip(); scene(g, 'garden', 0, '#70482a');
        for (const id in cs.fd || {}) { const f = cs.fd[id]; if (f) baby(g, (f[0] + 0.5) * SN.T, SN.OY + (f[1] + 0.5) * SN.T, !!f[2], t + f[0]); }
        const tags = []; cs.al.forEach((u) => { const q = lv[u], o = oth[u] || (oth[u] = {}); if (q && q.x) return; let h; if (q && q.b) { const c = unpack(q.b); h = drawSn(g, c, c.length - (q.e || 0), q.d, q.k, lagOf(o, q, p, dt), wrap, colOf(cs.us, u), false); } else h = drawSn(g, sp[u].c, sp[u].c.length, sp[u].d, 0, 0, wrap, colOf(cs.us, u), false); tags.push([h, u]); });
        tags.forEach(([h, u]) => T(g, shortName(api.name(u)), h[0], h[1] - 15, '700 11px "Fredoka",sans-serif', '#fff')); g.restore(); g.restore();
      };
    },
    bot(b, sx, send, dt, now, pt) {
      const cs = sx.cs, t = sx.t(); if (cs.done || !cs.al || !cs.al.includes(b.u)) return; const s = b.sg && b.sg.sd === sx.seed ? b.sg : (b.sg = { sd: sx.seed, s: mkSn(snSpawns(sx.seed, cs.us)[b.u]), ate: {}, sk: 0.55 + Math.random() * 0.43 }), m = s.s, wrap = !!cs.wrap; if (t < 0) { pt(liveOf(m)); return; }
      const lv = sx.lv ? sx.lv() : {}, p = Math.floor(progOf(t)); let n = 0; while (p > m.k && n++ < 6) {
        const wl = wallsOf(cs.al, lv, b.u, m.k), self = new Set(m.c.slice(0, -1).map((q) => q + '')), bad = (x, y) => { if (wrap) { x = (x + SN.C) % SN.C; y = (y + SN.R) % SN.R; } return x < 0 || y < 0 || x >= SN.C || y >= SN.R || wl.has(x + ',' + y) || self.has(x + ',' + y); };
        if (Math.random() < s.sk) { const [hx, hy] = m.c[0], ld = lastDir(m); let f = null, fd = 1e9; for (const id in cs.fd) { const q = cs.fd[id]; if (!q || s.ate[id]) continue; const d = Math.abs(q[0] - hx) + Math.abs(q[1] - hy); if (d < fd) { fd = d; f = q; } }
          let best = m.d, bv = -1e9; for (let d = 0; d < 4; d++) { if (d === OPP(ld)) continue; const x = hx + DIR[d][0], y = hy + DIR[d][1]; let v = bad(x, y) ? -1000 : 0; for (let q = 2; q < 6 && v > -900; q++) if (bad(hx + DIR[d][0] * q, hy + DIR[d][1] * q)) { v -= 12 - q * 2; break; } let op = 0; for (let e = 0; e < 4; e++) if (!bad(x + DIR[e][0], y + DIR[e][1])) op++; v += op * 2; if (f) v -= (Math.abs(f[0] - x) + Math.abs(f[1] - y)) * 1.2; v += d === m.d ? 0.6 : 0; if (v > bv) { bv = v; best = d; } } m.d = best; }
        if (!stepSn(m, wrap, wl, cs.fd || {}, (id, q) => { if (s.ate[id]) return 0; s.ate[id] = 1; send({ eat: id }); return q[2] ? 3 : 1; })) { send({ out: 1, b: pack(m.c) }); pt({ x: 1 }); return; }
      } pt(liveOf(m));
    }
  };
}
