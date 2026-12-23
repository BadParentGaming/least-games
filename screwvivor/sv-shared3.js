// SCREWVIVOR shared-board challenges, part 3: Maze Craze and Snake in the Grass.
// Each has a host half (the referee), a phone half (draws the board, sends this player's moves) and a bot half for testing.
import { scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; const z = parseFloat((/([\d.]+)px/.exec(font) || [0, 14])[1]); if (z >= 10 && col !== '#102') { g.lineJoin = 'round'; g.lineWidth = Math.max(2.4, z * 0.17); g.strokeStyle = 'rgba(22,12,6,.8)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 14px "Fredoka",sans-serif';
  const dpad = (id) => `<div id="${id}" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:260px;margin:0 auto"><span></span><button class="big" data-d="0" style="min-height:56px">\u25B2</button><span></span><button class="big" data-d="3" style="min-height:56px">\u25C0</button><button class="big" data-d="2" style="min-height:56px">\u25BC</button><button class="big" data-d="1" style="min-height:56px">\u25B6</button></div>`;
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

  /* ===================================================== MAZE CRAZE */
  const mzDims = (r) => [Math.min(9 + 2 * r, 15), Math.min(13 + 2 * r, 21)];
  function mzBuild(seed, round, secs) {
    const [C, R] = mzDims(round), rnd = mkRng(hashStr(seed + ':mz:' + round)), open = new Uint8Array(C * R), seen = new Uint8Array(C * R), st = [0]; seen[0] = 1;
    while (st.length) {
      const i = st[st.length - 1], x = i % C, y = (i / C) | 0, opts = [];
      DIR.forEach(([dx, dy], d) => { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < C && ny < R && !seen[ny * C + nx]) opts.push(d); });
      if (!opts.length) { st.pop(); continue; }
      const d = opts[Math.floor(rnd() * opts.length)], nx = x + DIR[d][0], ny = y + DIR[d][1], j = ny * C + nx;
      open[i] |= 1 << d; open[j] |= 1 << ((d + 2) % 4); seen[j] = 1; st.push(j);
    }
    /* the maze is a bit too perfect: knock a few extra doors so there is more than one route */
    for (let k = 0; k < Math.floor(C * R / 22); k++) { const x = Math.floor(rnd() * (C - 1)), y = Math.floor(rnd() * (R - 1)), d = rnd() < 0.5 ? 1 : 2, i = y * C + x, j = (y + DIR[d][1]) * C + x + DIR[d][0]; open[i] |= 1 << d; open[j] |= 1 << ((d + 2) % 4); }
    /* every few seconds the walls crumble in two places, so nobody's route is safe */
    const cuts = [], every = 9, n = Math.floor(secs / every), tmp = open.slice();
    for (let k = 1; k <= n; k++) for (let q = 0; q < 2; q++) { for (let tries = 0; tries < 30; tries++) { const x = Math.floor(rnd() * (C - 1)), y = Math.floor(rnd() * (R - 1)), d = rnd() < 0.5 ? 1 : 2, i = y * C + x; if (tmp[i] & (1 << d)) continue; const j = (y + DIR[d][1]) * C + x + DIR[d][0]; tmp[i] |= 1 << d; tmp[j] |= 1 << ((d + 2) % 4); cuts.push({ at: k * every, i, d }); break; } }
    return { C, R, open, cuts, start: (R - 1) * C, exit: C - 1 };
  }
  const mzApply = (mz, open, t, from) => { let k = from; while (k < mz.cuts.length && mz.cuts[k].at <= t) { const c = mz.cuts[k], j = c.i + DIR[c.d][1] * mz.C + DIR[c.d][0]; open[c.i] |= 1 << c.d; open[j] |= 1 << ((c.d + 2) % 4); k++; } return k; };
  const mzBfs = (mz, open) => { const dist = new Int16Array(mz.C * mz.R).fill(-1), q = [mz.start]; dist[mz.start] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % mz.C, y = (i / mz.C) | 0; DIR.forEach(([dx, dy], d) => { if (!(open[i] & (1 << d))) return; const j = (y + dy) * mz.C + x + dx; if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); } }); } return dist; };
  const mzSecs = (c) => clamp(Number(c.o.secs) || 50, 20, 180);
  const mzAward = (place, n) => (place === 1 ? 5 : place === 2 ? 3 : place === 3 ? 2 : (n > 3 ? 1 : 0));

  SH['maze-craze'] = {
    host: {
      init(c) {
        const N = clamp(Number(c.o.rounds) || 3, 1, 7); c.tt = {}; c.secs = mzSecs(c);
        const start = (r, rs) => { c.mz = mzBuild(c.seed, r, c.secs + 6 * r); c.full = c.mz.open.slice(); mzApply(c.mz, c.full, 1e9, 0); const d = mzBfs(c.mz, c.full); c.minSteps = d[c.mz.exit]; c.limitMs = (c.secs + 6 * r) * 1000; return { rs, endsAt: rs + c.limitMs }; };
        c.startRound = start; const s = start(0, c.startAt + 2200);
        c.cs = { us: c.us, N, round: 0, phase: 'run', rs: s.rs, endsAt: s.endsAt, secs: c.secs, pts: {}, fin: {}, order: [], done: false, res: null };
      },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || cs.phase !== 'run' || !cs.us.includes(u) || m.r !== cs.round || !m.fin || cs.fin[u]) return;
        const el = c.now() - cs.rs; if (el < c.minSteps * 55) return; /* nobody runs that fast */
        const place = Object.keys(cs.fin).length + 1; c.tt[u] = (c.tt[u] || 0) + el; (c.at = c.at || {})[u] = c.now();
        cs.fin = Object.assign({}, cs.fin, { [u]: place }); cs.order = cs.order.concat({ u, ms: Math.round(el) }); cs.pts = Object.assign({}, cs.pts, { [u]: (cs.pts[u] || 0) + mzAward(place, cs.us.length) });
        const left = cs.us.length - place; cs.endsAt = left === 0 ? Math.min(cs.endsAt, c.now() + 900) : place >= Math.min(3, cs.us.length) ? Math.min(cs.endsAt, c.now() + 8000) : cs.endsAt; c.pub();
      },
      tick(c) {
        const cs = c.cs; if (cs.done || c.now() < cs.endsAt) return;
        if (cs.phase === 'run') { cs.us.forEach((u) => { if (!cs.fin[u]) c.tt[u] = (c.tt[u] || 0) + c.limitMs; }); cs.res = { order: cs.order.slice(), miss: cs.us.filter((u) => !cs.fin[u]) }; cs.phase = 'reveal'; cs.endsAt = c.now() + 3600; c.pub(); return; }
        cs.round++; if (cs.round >= cs.N) { cs.done = true; c.pub(); return; }
        const s = c.startRound(cs.round, c.now() + 2400); cs.phase = 'run'; cs.rs = s.rs; cs.endsAt = s.endsAt; cs.fin = {}; cs.order = []; cs.res = null; c.pub();
      },
      rank(c) { const cs = c.cs, k = (u) => (cs.pts[u] || 0) + 0.9 * (1 - Math.min(1, ((c.tt || {})[u] || 0) / (cs.N * (c.limitMs || 50000)))); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / (cs.N * 5), done: !!cs.done })); }
    },
    mount(api) {
      const S = { round: -1, mz: null, open: null, cutK: 0, px: 0, py: 0, cell: 0, dir: -1, nextStep: 0, sent: false, fx: [], cache: null, cacheK: -1, trail: [], shown: -1, lx: 0, fxm: 1 };
      api.ctrl(dpad('mzPad') + `<p class="note">Drag on the maze or use the arrows. Hold a direction to keep going. Walls crumble every few seconds!</p>`);
      steer(api, 'mzPad', (d) => { S.dir = d; if (d >= 0) S.nextStep = 0; });
      const setup = (cs) => { S.round = cs.round; S.mz = mzBuild(api.seed, cs.round, (cs.secs || 50) + 6 * cs.round); S.open = S.mz.open.slice(); S.cutK = 0; S.cell = S.mz.start; S.px = S.mz.start % S.mz.C; S.py = (S.mz.start / S.mz.C) | 0; S.sent = false; S.fx = []; S.cache = null; S.trail = []; S.dir = -1; };
      const geom = () => { const m = S.mz, cz = Math.floor(Math.min(344 / m.C, 480 / m.R)); return { cz, ox: Math.round((W - m.C * cz) / 2), oy: 54 }; };
      const build = (gm) => {
        const m = S.mz, c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'), { cz, ox, oy } = gm; g.scale(2, 2);
        for (let y = 0; y < m.R; y++) for (let x = 0; x < m.C; x++) { g.fillStyle = (x + y) % 2 ? '#d8c08a' : '#cdb27a'; g.fillRect(ox + x * cz, oy + y * cz, cz, cz); } { const r = mkRng(S.round + 17); for (let i = 0; i < 900; i++) { const px = ox + r() * m.C * cz, py = oy + r() * m.R * cz; g.fillStyle = r() < 0.5 ? 'rgba(255,244,205,.4)' : 'rgba(110,76,34,.28)'; g.beginPath(); g.ellipse(px, py, 0.6 + r() * 1.7, 0.5 + r(), 0, 0, 7); g.fill(); } }
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(ox + 0, oy + (m.R - 1) * cz, cz, cz);
        const seg = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(ox + x0 * cz, oy + y0 * cz); g.lineTo(ox + x1 * cz, oy + y1 * cz); g.stroke(); };
        const walls = []; for (let y = 0; y < m.R; y++) for (let x = 0; x < m.C; x++) { const o = S.open[y * m.C + x]; if (y === 0 || !(o & 1)) walls.push([x, y, x + 1, y]); if (!(o & 8) || x === 0) walls.push([x, y, x, y + 1]); if (y === m.R - 1) walls.push([x, y + 1, x + 1, y + 1]); if (x === m.C - 1) walls.push([x + 1, y, x + 1, y + 1]); }
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(50,28,6,.34)'; g.lineWidth = cz * 0.32; g.save(); g.translate(2.4, 4.4); walls.forEach((w) => seg(...w)); g.restore();
        /* clipped hedges: dark skirt, then three passes of leaves, light from above */
        g.strokeStyle = '#12301a'; g.lineWidth = cz * 0.36; g.save(); g.translate(0, 1.6); walls.forEach((w) => seg(...w)); g.restore(); g.strokeStyle = '#1f5a2a'; g.lineWidth = cz * 0.32; walls.forEach((w) => seg(...w));
        const r = mkRng(S.round * 7 + 3), PASS = [['#256b30', '#1c5627', 0.16, 0.6, 0.075, 1], ['#3a9040', '#2f7c38', 0.125, -0.4, 0.062, 1.15], ['#6cc04e', '#8ed65c', 0.075, -1.5, 0.042, 0.8]];
        PASS.forEach(([a, b, sp, up, rad, den]) => { walls.forEach(([x0, y0, x1, y1]) => { const n = Math.round(11 * den); for (let i = 0; i <= n; i++) { const u = i / n, px = ox + (x0 + (x1 - x0) * u) * cz + (r() - 0.5) * 2 * sp * cz, py = oy + (y0 + (y1 - y0) * u) * cz + (r() - 0.5) * 2 * sp * cz + up; g.fillStyle = r() < 0.5 ? a : b; g.beginPath(); g.ellipse(px, py, cz * rad * (0.8 + r() * 0.6), cz * rad * 0.62, r() * 3.14, 0, 7); g.fill(); } }); });
        walls.forEach(([x0, y0, x1, y1]) => { if (r() > 0.16) return; const u = r(), px = ox + (x0 + (x1 - x0) * u) * cz, py = oy + (y0 + (y1 - y0) * u) * cz, col = ['#ff8fb8', '#ffffff', '#ffd84a'][Math.floor(r() * 3)]; for (let k = 0; k < 5; k++) { g.fillStyle = col; g.beginPath(); g.arc(px + Math.cos(k * 1.257) * 1.7, py + Math.sin(k * 1.257) * 1.7 - 1, 1.35, 0, 7); g.fill(); } g.fillStyle = '#e08a1a'; g.beginPath(); g.arc(px, py - 1, 1, 0, 7); g.fill(); });
        return c;
      };
      const stepTry = (d) => { const m = S.mz, x = S.cell % m.C, y = (S.cell / m.C) | 0; if (!(S.open[S.cell] & (1 << d))) return false; S.cell = (y + DIR[d][1]) * m.C + x + DIR[d][0]; return true; };
      return {
        frame(t, dt) {
          const g = api.g, cs0 = api.cs(), now = api.now(); if (!cs0.N) { sky(g, '#223', '#111'); return; }
          const cs = Object.assign({}, cs0, { pts: cs0.pts || {}, fin: cs0.fin || {}, order: cs0.order || [], res: cs0.res ? { order: cs0.res.order || [], miss: cs0.res.miss || [] } : null });
          if (cs.round !== S.round) setup(cs);
          const m = S.mz, gm = geom(), { cz, ox, oy } = gm, el = now - cs.rs, running = cs.phase === 'run' && el >= 0 && !cs.fin[api.me] && api.live();
          if (cs.done && !api.over()) api.finish();
          const nk = mzApply(m, S.open, Math.max(0, el / 1000), S.cutK); if (nk !== S.cutK) { for (let k = S.cutK; k < nk; k++) { const c = m.cuts[k]; S.fx.push({ x: c.i % m.C + (c.d === 1 ? 1 : 0.5), y: ((c.i / m.C) | 0) + (c.d === 2 ? 1 : 0.5), l: 0.9 }); } S.cutK = nk; S.cache = null; SFX.tap && SFX.tap(); }
          if (!S.cache) S.cache = build(gm);
          if (running && S.dir >= 0 && performance.now() >= S.nextStep) { if (stepTry(S.dir)) { S.nextStep = performance.now() + 68; S.trail.push([S.cell % m.C, (S.cell / m.C) | 0]); if (S.trail.length > 9) S.trail.shift(); } else S.nextStep = performance.now() + 22; }
          const tx = S.cell % m.C, ty = (S.cell / m.C) | 0; S.px += (tx - S.px) * Math.min(1, dt * 34); S.py += (ty - S.py) * Math.min(1, dt * 34);
          if (running && S.cell === m.exit && !S.sent) { S.sent = true; api.send({ r: cs.round, fin: 1 }); SFX.good(); }
          scene(g, 'jungle', 0, '#16301c'); g.drawImage(S.cache, 0, 0, W, H);
          /* exit gate and start flag */
          const ex = ox + (m.C - 1) * cz, ey = oy, pu = 0.6 + 0.4 * Math.sin(performance.now() / 260);
          pglow(g, ex + cz / 2, ey + cz / 2, cz * 1.5, '255,220,90', 0.5 + pu * 0.35); g.lineWidth = 1.6; g.strokeStyle = '#22180f'; { const q = g.createLinearGradient(0, ey, 0, ey + cz); q.addColorStop(0, '#fff3a8'); q.addColorStop(0.5, '#ffc93a'); q.addColorStop(1, '#b8740e'); g.fillStyle = q; } g.beginPath(); g.moveTo(ex + cz * 0.18, ey + cz * 0.9); g.lineTo(ex + cz * 0.18, ey + cz * 0.42); g.arc(ex + cz * 0.5, ey + cz * 0.42, cz * 0.32, Math.PI, 0); g.lineTo(ex + cz * 0.82, ey + cz * 0.9); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#6e3c12'; g.beginPath(); g.moveTo(ex + cz * 0.3, ey + cz * 0.9); g.lineTo(ex + cz * 0.3, ey + cz * 0.44); g.arc(ex + cz * 0.5, ey + cz * 0.44, cz * 0.2, Math.PI, 0); g.lineTo(ex + cz * 0.7, ey + cz * 0.9); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(ex + cz * 0.62, ey + cz * 0.64, cz * 0.045 + 0.5, 0, 7); g.fill();
          const fx = ox + cz * 0.5, fy = oy + (m.R - 1) * cz + cz * 0.5; g.strokeStyle = '#5a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - cz * 0.2, fy + cz * 0.3); g.lineTo(fx - cz * 0.2, fy - cz * 0.35); g.stroke(); g.fillStyle = '#e8453c'; g.beginPath(); g.moveTo(fx - cz * 0.2, fy - cz * 0.35); g.lineTo(fx + cz * 0.25, fy - cz * 0.2); g.lineTo(fx - cz * 0.2, fy - cz * 0.05); g.fill();
          S.fx.forEach((f) => { f.l -= dt; const a = Math.max(0, f.l); g.fillStyle = `rgba(230,210,160,${a * 0.7})`; for (let k = 0; k < 5; k++) { const an = k * 1.26 + f.l * 3, r = (0.9 - f.l) * cz * 0.8; g.beginPath(); g.arc(ox + f.x * cz + Math.cos(an) * r, oy + f.y * cz + Math.sin(an) * r, cz * 0.14 * a + 1, 0, 7); g.fill(); } }); S.fx = S.fx.filter((f) => f.l > 0);
          /* everyone else */
          const lv = api.lv(); cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.mx == null) return; const o = S.o || (S.o = {}), p = o[u] || (o[u] = { x: q.mx, y: q.my }); p.x += (q.mx - p.x) * Math.min(1, dt * 14); p.y += (q.my - p.y) * Math.min(1, dt * 14); const col = colOf(cs.us, u); if (Math.abs(q.mx - p.x) > 0.05) p.fx = q.mx - p.x; const avo = api.av && api.av(u); if (!(avo && drawAvFor(avo, g, ox + (p.x + 0.5) * cz, oy + (p.y + 1) * cz - 1, cz * 1.7, { flip: !(p.fx > 0), shadow: true }))) disc(g, ox + (p.x + 0.5) * cz, oy + (p.y + 0.5) * cz, col, cz * 0.3, false); if (cz > 18) T(g, shortName(api.name(u)).slice(0, 6), ox + (p.x + 0.5) * cz, oy + (p.y + 0.5) * cz - cz * 1.32, '700 10px "Fredoka",sans-serif', '#fff'); });
          /* me, with a short glowing trail */
          S.trail.forEach((p, i) => { g.fillStyle = `rgba(255,170,60,${(i + 1) / S.trail.length * 0.4})`; g.beginPath(); g.arc(ox + (p[0] + 0.5) * cz, oy + (p[1] + 0.5) * cz, cz * 0.18, 0, 7); g.fill(); });
          if (!cs.fin[api.me]) { if (S.px - S.lx > 0.02) S.fxm = 1; else if (S.px - S.lx < -0.02) S.fxm = -1; S.lx = S.px; if (!drawAv(g, ox + (S.px + 0.5) * cz, oy + (S.py + 1) * cz - 1, cz * 1.7, { flip: !(S.fxm > 0), shadow: true, walk: running && S.dir >= 0 ? performance.now() / 70 : undefined })) disc(g, ox + (S.px + 0.5) * cz, oy + (S.py + 0.5) * cz, '#ff8a2a', cz * 0.34, true); }
          if (running || cs.phase === 'run') api.pub({ mx: Math.round(S.px * 10) / 10, my: Math.round(S.py * 10) / 10 });
          /* header and banners */
          strip(g, api, cs.pts || {});
          const nxt = m.cuts.find((c) => c.at > el / 1000), left = Math.max(0, Math.ceil((cs.endsAt - now) / 1000));
          T(g, el < 0 ? `Round ${cs.round + 1} of ${cs.N}` : `Round ${cs.round + 1}/${cs.N} \u00b7 ${left}s${nxt ? ` \u00b7 walls crumble in ${Math.max(0, Math.ceil(nxt.at - el / 1000))}` : ''}`, W / 2, 49, '700 12px "Fredoka",sans-serif', '#f6ead0');
          if (el < 0) { g.fillStyle = 'rgba(10,30,15,.6)'; g.fillRect(0, 0, W, H); T(g, el > -1000 ? 'GO!' : String(Math.ceil((-el - 1000) / 1000) + 0), W / 2, 280, '90px ' + L, '#ffd77a'); T(g, 'Reach the golden door first', W / 2, 350, '700 18px "Fredoka",sans-serif', '#fff'); }
          if (cs.fin[api.me] && cs.phase === 'run') { const pl = cs.fin[api.me]; T(g, `You finished #${pl}!  +${mzAward(pl, cs.us.length)}`, W / 2, 520, '30px ' + L, '#ffd77a'); }
          if (cs.phase === 'reveal' && cs.res) {
            panel(g, 20, 100, W - 40, 340, 14); T(g, `Round ${cs.round + 1} results`, W / 2, 128, '26px ' + L, '#ffd77a');
            cs.res.order.slice(0, 7).forEach((r, i) => { const y = 168 + i * 36; T(g, (i + 1) + '. ' + (r.u === api.me ? 'You' : shortName(api.name(r.u))), 40, y, '19px ' + L, r.u === api.me ? '#ffd77a' : '#f6ead0', 'left'); T(g, (r.ms / 1000).toFixed(1) + 's', W - 40, y, '700 17px "Fredoka",sans-serif', '#fff', 'right'); });
            if (!cs.res.order.length) T(g, 'Nobody made it out!', W / 2, 260, '24px ' + L, '#fff');
            if (cs.res.miss.length && cs.res.order.length) T(g, 'Lost in the maze: ' + cs.res.miss.slice(0, 3).map((u) => u === api.me ? 'You' : shortName(api.name(u))).join(', '), W / 2, 420, '700 13px "Fredoka",sans-serif', '#ff9a8a');
          }
        }
      };
    },
    bot(b, sx, send, dt, now, put) {
      const cs = sx.cs, s = b.sh; if (cs.done || cs.phase !== 'run' || !sx.mz) return;
      if (s.mzr !== cs.round) { s.mzr = cs.round; s.cell = sx.mz.start; s.sp = 0.8 + Math.random() * 1.1; s.at = 0; s.sent = false; s.pt = 0; }
      const el = now() - cs.rs; if (el < 0 || s.sent) return; const m = sx.mz;
      if (el > (s.at || 0)) {
        /* walls as they are right now, then step toward the door through open walls only */
        const o = m.open.slice(); mzApply(m, o, el / 1000, 0);
        const d = new Int16Array(m.C * m.R).fill(-1), q = [m.exit]; d[m.exit] = 0;
        for (let h = 0; h < q.length; h++) { const i = q[h], x = i % m.C, y = (i / m.C) | 0; DIR.forEach(([dx, dy], k) => { if (!(o[i] & (1 << k))) return; const j = (y + dy) * m.C + x + dx; if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); } }); }
        const x = s.cell % m.C, y = (s.cell / m.C) | 0, opts = [], good = [];
        DIR.forEach(([dx, dy], k) => { if (!(o[s.cell] & (1 << k))) return; const j = (y + dy) * m.C + x + dx; opts.push(j); if (d[j] >= 0 && d[j] < d[s.cell]) good.push(j); });
        const pick = (Math.random() < 0.07 && opts.length) ? opts[Math.floor(Math.random() * opts.length)] : (good[0] != null ? good[0] : opts[0]);
        if (pick != null) s.cell = pick;
        s.at = el + (100 + Math.random() * 90) * s.sp * (Math.random() < 0.06 ? 3 : 1);
        if (s.cell === m.exit) { s.sent = true; send({ r: cs.round, fin: 1 }); }
      }
      const c = s.cell; if (!s.pt || now() - s.pt > 100) { s.pt = now(); put({ mx: c % m.C, my: (c / m.C) | 0 }); }
    }
  };

  /* ===================================================== SNAKE IN THE GRASS */
  const SN = { C: 24, R: 32, T: 15, OY: 56 };
  const SN_START = 3;
  function snSpawns(seed, us) {
    const r = mkRng(hashStr(seed + ':sn')), pts = [], out = {};
    us.forEach((u) => {
      let tries = 0, best = null; do { const x = 4 + Math.floor(r() * (SN.C - 8)), y = 4 + Math.floor(r() * (SN.R - 8)); if (pts.every((p) => Math.abs(p[0] - x) + Math.abs(p[1] - y) >= 7) || tries > 60) best = [x, y]; tries++; } while (!best);
      pts.push(best); const dx = SN.C / 2 - best[0], dy = SN.R / 2 - best[1], d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), body = [];
      for (let k = 0; k < SN_START; k++) body.push(best[0] - DIR[d][0] * k, best[1] - DIR[d][1] * k);
      out[u] = { b: body, d, a: 1 };
    });
    return out;
  }
  function snStep(c) {
          const cs = c.cs; if (cs.done) return; const t = c.t(); if (t < 0) return;
          if (t >= c.limit - 0.2) { cs.done = true; c.pub(); return; }
          const us = cs.us.filter((u) => cs.sn[u].a), nh = {}, grow = {}, foods = cs.foods.slice(), C = SN.C, R = SN.R;
          us.forEach((u) => { const s = cs.sn[u], q = c.q[u]; if (q && q.length) { const d = q.shift(); if (d !== (s.d + 2) % 4) s.d = d; } let x = s.b[0] + DIR[s.d][0], y = s.b[1] + DIR[s.d][1]; if (c.wrap) { x = (x + C) % C; y = (y + R) % R; } nh[u] = [x, y]; const fi = foods.findIndex((f) => f[0] === x && f[1] === y); grow[u] = 0; });
          const taken = new Map(); /* cell -> owner after this step */
          us.forEach((u) => { const s = cs.sn[u]; const last = s.b.length - 2; for (let k = 0; k < s.b.length; k += 2) { if (k === last && !snWillGrow(c, u, nh, foods, cs)) continue; taken.set(s.b[k] + ',' + s.b[k + 1], u); } });
          const dead = [];
          us.forEach((u) => { const [x, y] = nh[u], key = x + ',' + y; if (x < 0 || y < 0 || x >= C || y >= R || taken.has(key) || us.some((v) => v !== u && nh[v][0] === x && nh[v][1] === y)) dead.push(u); });
          dead.forEach((u) => { const s = cs.sn[u]; s.a = 0; s.len = s.b.length / 2; c.dieAt[u] = c.now(); cs.out = cs.out.concat(u); for (let k = 2; k < s.b.length; k += 4) if (!foods.some((f) => f[0] === s.b[k] && f[1] === s.b[k + 1])) foods.push([s.b[k], s.b[k + 1], 0]); s.x = s.b[0]; s.y = s.b[1]; s.b = []; });
          us.forEach((u) => { if (dead.includes(u)) return; const s = cs.sn[u], [x, y] = nh[u], fi = foods.findIndex((f) => f[0] === x && f[1] === y); let gr = 0; if (fi >= 0) { gr = foods[fi][2] ? 3 : 1; foods.splice(fi, 1); (c.at = c.at || {})[u] = c.now(); } if (c.tk % 28 === 27) gr += 1; s.pend = (s.pend || 0) + gr; s.b.unshift(x, y); if (s.pend > 0) s.pend--; else { s.b.pop(); s.b.pop(); } });
          const alive = cs.us.filter((u) => cs.sn[u].a).length; const want = Math.max(4, alive + 3); let tries = 0; while (foods.length < want && tries++ < 50) snFood(c, foods);
          cs.foods = foods; cs.tk = ++c.tk; if (cs.us.length > 1 && alive <= 1) cs.done = true; if (cs.us.length === 1 && alive === 0) cs.done = true; c.pub();
        }
  
  SH['snake-grass'] = {
    tickMs: 40, pubMs: 20,
    host: {
      init(c) {
        c.rnd = mkRng(hashStr(c.seed + ':snf')); c.stepMs = 112; c.nextStep = 0; c.q = {}; c.dieAt = {}; c.tk = 0; c.wrap = c.o.walls === 'wrap'; c.lastTick = 0;
        const sn = snSpawns(c.seed, c.us); c.cs = { us: c.us, tk: 0, sm: 112, sn, foods: [], out: [], done: false, wrap: c.wrap };
        const foods = []; for (let k = 0; k < Math.max(4, c.us.length + 2); k++) snFood(c, foods); c.cs.foods = foods;
      },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.sn[u] || !cs.sn[u].a || c.t() < 0 || m.d == null) return;
        const d = clamp(Math.round(Number(m.d)) || 0, 0, 3), q = c.q[u] || (c.q[u] = []), last = q.length ? q[q.length - 1] : cs.sn[u].d;
        if (d === last || d === (last + 2) % 4 || q.length >= 2) return; q.push(d);
      },
      tick(c) {
        const cs = c.cs; if (cs.done) return; const n = c.now(); if (c.t() < 0) return; if (!c.nextStep) c.nextStep = n;
        let k = 0; while (n >= c.nextStep && k++ < 3 && !cs.done) { snStep(c); c.stepMs = Math.max(80, 112 - Math.floor(c.tk / 45) * 3); cs.sm = c.stepMs; c.nextStep += c.stepMs; }
        if (n - c.nextStep > 400) c.nextStep = n;
      },
      rank(c) {
        const cs = c.cs, k = (u) => { const s = cs.sn[u]; return s.a ? 1000 + s.b.length / 2 : ((c.dieAt[u] || c.startAt) - c.startAt) / 1000 + (s.len || 0) * 0.001; };
        return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: cs.sn[u].a ? 'Length ' + cs.sn[u].b.length / 2 : 'Out', p: cs.sn[u].a ? 0.6 + cs.sn[u].b.length / 100 : 0.3, done: !!cs.done, fail: !cs.sn[u].a }));
      }
    },
    mount(api) {
      const S = { tk: -1, t0: 0, prev: {}, cur: {}, deaths: [], seenOut: 0, dir: -1, off: {}, vh: {}, ch: false };
      api.ctrl(dpad('snPad') + `<p class="note">Swipe or use the arrows to steer. Eat baby carrots to grow. Do not hit walls or other carrots!</p>`);
      steer(api, 'snPad', (d) => { if (d >= 0 && api.live() && !api.over()) { S.pd = d; S.pdTk = S.tk; api.send({ d }); } });
      const cxy = (x, y) => [x * SN.T + SN.T / 2, SN.OY + y * SN.T + SN.T / 2];
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; { const g = bg.getContext('2d'), r = mkRng(5);
        g.fillStyle = '#4a2f1a'; g.fillRect(0, 0, W, H);
        for (let y = 0; y < SN.R; y++) for (let x = 0; x < SN.C; x++) { g.fillStyle = (x + y) % 2 ? '#5e3d24' : '#593921'; g.fillRect(x * SN.T, SN.OY + y * SN.T, SN.T, SN.T); }
        g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 0; y < SN.R; y += 2) g.fillRect(0, SN.OY + y * SN.T + SN.T * 0.45, W, SN.T * 0.1);
        for (let i = 0; i < 220; i++) { const x = r() * W, y = SN.OY + r() * SN.R * SN.T; g.fillStyle = r() < 0.5 ? 'rgba(255,220,170,.10)' : 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(x, y, 0.8 + r() * 1.6, 0, 7); g.fill(); }
        for (let i = 0; i < 26; i++) { const x = r() * W, y = SN.OY + r() * SN.R * SN.T; g.fillStyle = 'rgba(150,130,110,.55)'; g.beginPath(); g.ellipse(x, y, 2.5 + r() * 2.5, 1.8 + r() * 1.5, r() * 3, 0, 7); g.fill(); }
        g.fillStyle = '#16301c'; g.fillRect(0, 0, W, SN.OY - 6); g.strokeStyle = '#7a4a1e'; g.lineWidth = 5; g.strokeRect(1.5, SN.OY - 1.5, W - 3, SN.R * SN.T + 3); g.strokeStyle = '#a8702e'; g.lineWidth = 1.5; g.strokeRect(4.5, SN.OY + 1.5, W - 9, SN.R * SN.T - 3); }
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
      const lerpPt = (a, b, k) => (a && Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.6 ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] : b);
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us || !cs.sn) { sky(g, '#223', '#111'); return; }
          if (cs.tk !== S.tk) { { const np0 = performance.now(), sm0 = cs.sm || 112; if (S.tk < 0) S.t0 = np0; else { S.t0 += Math.max(1, cs.tk - S.tk) * sm0; const e0 = (np0 - S.t0) / sm0; if (e0 < -0.5 || e0 > 1.6) S.t0 = np0 - 0.6 * sm0; } S.ch = true; } S.tk = cs.tk; S.prev = S.cur; S.cur = {}; cs.us.forEach((u) => { const s = cs.sn[u]; S.cur[u] = s.a ? s.b.slice() : []; }); (cs.out || []).slice(S.seenOut).forEach((u) => { const s = cs.sn[u], p = S.prev[u]; if (p && p.length) S.deaths.push({ x: p[0], y: p[1], l: 1.4, col: colOf(cs.us, u) }); if (u === api.me) { SFX.bad(); } }); S.seenOut = (cs.out || []).length; }
          const k = Math.min(1, (performance.now() - S.t0) / (cs.sm || 125)); if (cs.done && !api.over()) api.finish();
          scene(g, 'garden', 0, '#70482a');
          (cs.foods || []).forEach(([x, y, ty]) => { const [px, py] = cxy(x, y); baby(g, px, py, !!ty, performance.now() / 1000 + x); });
          const order = cs.us.slice().sort((a, b) => (a === api.me) - (b === api.me));
          order.forEach((u) => {
            const s = cs.sn[u]; if (!s.a || !s.b.length) return; const cur = S.cur[u], pv = S.prev[u] || cur, pts = []; for (let i = 0; i < cur.length; i += 2) pts.push([cur[i], cur[i + 1]]);
            /* no render lag: the head runs ahead along its heading (my own heading is predicted the instant I steer), the body follows */
            { let dd = s.d; if (u === api.me && S.pd != null) { if (S.pd !== (s.d + 2) % 4) dd = S.pd; if (cs.tk >= S.pdTk + 2) S.pd = null; }
              const hd = pts[0];
              if (!cs.wrap) {
                /* smooth motion: a phase-locked step clock carries the snake along its own path, so late or bunched state updates never make it pause and jump */
                let ee = Math.max(0, Math.min(1.9, (performance.now() - S.t0) / (cs.sm || 112) + 0.4)); const nx = hd[0] + DIR[dd][0], ny = hd[1] + DIR[dd][1]; if (nx < 0 || ny < 0 || nx >= SN.C || ny >= SN.R) ee = Math.min(ee, 0.3);
                const path = [[hd[0] + DIR[dd][0] * ee, hd[1] + DIR[dd][1] * ee]].concat(pts), cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
                const at = (d) => { if (d >= cum[cum.length - 1]) return path[path.length - 1].slice(); let j = 1; while (cum[j] < d) j++; const f = (d - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1); return [path[j - 1][0] + (path[j][0] - path[j - 1][0]) * f, path[j - 1][1] + (path[j][1] - path[j - 1][1]) * f]; };
                const out = pts.map((_, i) => at(i));
                if (S.ch && S.vh[u]) { let ox = S.vh[u][0] - out[0][0], oy = S.vh[u][1] - out[0][1]; const l = Math.hypot(ox, oy); if (l > 1.4) { ox *= 1.4 / l; oy *= 1.4 / l; } S.off[u] = [ox, oy]; }
                const o = S.off[u] || [0, 0], dk = Math.exp(-Math.min(0.1, dt) * 12); o[0] *= dk; o[1] *= dk; S.off[u] = o;
                out.forEach((p) => { p[0] += o[0]; p[1] += o[1]; }); S.vh[u] = [out[0][0], out[0][1]];
                pts.length = 0; out.forEach((p) => pts.push(p));
              } else {
                const nh = [hd[0] + DIR[dd][0], hd[1] + DIR[dd][1]], kk = Math.min(1, k * 1.15), np = pts.map((p, i) => i === 0 ? lerpPt(hd, nh, kk) : lerpPt(p, pts[i - 1], kk));
                np.forEach((p) => { p[0] = (p[0] + SN.C) % SN.C; p[1] = (p[1] + SN.R) % SN.R; });
                pts.length = 0; np.forEach((p) => pts.push(p));
              } }
            const col = colOf(cs.us, u), me = u === api.me, P = pts.map(([x, y]) => cxy(x, y)); carrot(g, P, col, me);
            if (cs.us.length > 1) { const h = P[0]; T(g, me ? 'You' : shortName(api.name(u)).slice(0, 7), h[0], h[1] - 16, '700 10px "Fredoka",sans-serif', '#fff'); }
          });
          S.ch = false; S.deaths.forEach((d) => { d.l -= dt; const [px, py] = cxy(d.x, d.y); g.globalAlpha = Math.max(0, Math.min(1, d.l)); g.fillStyle = d.col; for (let q = 0; q < 8; q++) { const a = q * 0.785 + d.l * 2, r = (1.4 - d.l) * 24; g.beginPath(); g.arc(px + Math.cos(a) * r, py + Math.sin(a) * r, 3, 0, 7); g.fill(); } T(g, '\u2620', px, py - (1.4 - d.l) * 14, '22px sans-serif', '#fff'); g.globalAlpha = 1; }); S.deaths = S.deaths.filter((d) => d.l > 0);
          const alive = cs.us.filter((u) => cs.sn[u].a), mine = cs.sn[api.me];
          panel(g, 8, 8, W - 16, 38, 10);
          T(g, t < 0 ? 'Get ready' : `${alive.length} carrot${alive.length === 1 ? '' : 's'} left \u00b7 ${mine && mine.a ? 'length ' + mine.b.length / 2 : 'you are out'}`, W / 2, 27, '700 15px "Fredoka",sans-serif', '#f6ead0');
          if (t < 0) { T(g, 'Swipe to steer', W / 2, 520, '24px ' + L, '#ffd77a'); }
          else if (mine && !mine.a && cs.us.includes(api.me) && !cs.done) T(g, 'You got caught! Watching\u2026', W / 2, 536, '22px ' + L, '#ffd77a');
          if (cs.done) T(g, alive.length === 1 ? ((alive[0] === api.me ? 'You' : api.name(alive[0])) + ' won!') : 'Time!', W / 2, 536, '28px ' + L, '#ffd77a');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, s = b.sh; if (cs.done || sx.t() < 0) return; const me = cs.sn[b.u]; if (!me || !me.a || !me.b.length) return;
      if (now() < (s.next || 0)) return; s.next = now() + 30 + Math.random() * 60;
      const C = SN.C, R = SN.R, occ = new Set(); cs.us.forEach((u) => { const q = cs.sn[u]; if (!q.a) return; for (let k = 0; k < q.b.length - 2; k += 2) occ.add(q.b[k] + ',' + q.b[k + 1]); });
      const hx = me.b[0], hy = me.b[1], foods = cs.foods; let best = -1, bs = -1e9;
      for (let d = 0; d < 4; d++) { if (d === (me.d + 2) % 4) continue; let x = hx + DIR[d][0], y = hy + DIR[d][1]; if (sx.wrap) { x = (x + C) % C; y = (y + R) % R; } if (x < 0 || y < 0 || x >= C || y >= R || occ.has(x + ',' + y)) continue;
        let free = 0; DIR.forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < C && ny < R && !occ.has(nx + ',' + ny)) free++; });
        let fd = 99; foods.forEach((f) => { fd = Math.min(fd, Math.abs(f[0] - x) + Math.abs(f[1] - y) - (f[2] ? 2 : 0)); });
        const sc = -fd * 1.0 + free * 2.2 + Math.random() * 1.5 + (d === me.d ? 0.6 : 0); if (sc > bs) { bs = sc; best = d; } }
      if (best >= 0 && best !== me.d) send({ d: best });
    }
  };
  function snFood(c, foods) {
    const occ = new Set(); c.cs.us.forEach((u) => { const q = c.cs.sn[u]; for (let k = 0; k < q.b.length; k += 2) occ.add(q.b[k] + ',' + q.b[k + 1]); }); foods.forEach((f) => occ.add(f[0] + ',' + f[1]));
    for (let i = 0; i < 40; i++) { const x = Math.floor(c.rnd() * SN.C), y = Math.floor(c.rnd() * SN.R); if (!occ.has(x + ',' + y)) { foods.push([x, y, c.rnd() < 0.12 ? 1 : 0]); return; } }
  }
  function snWillGrow(c, u, nh, foods, cs) { const [x, y] = nh[u]; return foods.some((f) => f[0] === x && f[1] === y) || (cs.sn[u].pend || 0) > 0 || c.tk % 28 === 27; }
}
