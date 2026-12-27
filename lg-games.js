// LEAST GAMES v2 skill games: phone engines, overlay renderers and test-bot simulators.
// Every game reports a score `s` (higher is better); ties go to whoever reached it first (`t`).
import { rng } from './lg-core.js?v=27';
// Community heads load separately; until they arrive (or if the file is missing) Whack-a-Parent falls back to emoji faces.
let HEADS = [], FERB = '', CHICKIE = '';
import('./lg-heads.js?v=18').then((m) => { HEADS = m.HEADS || []; FERB = m.FERB || ''; CHICKIE = m.CHICKIE || ''; }).catch(() => {});
const WK_EMOJI = ['👨', '👩', '🧔', '👵', '🧓', '👴', '👱‍♀️', '🧑'];

const $el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
function fitCanvas(cv) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { ctx, w, h };
}
function hash(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
// Throttled live push: always sends the latest state at most every `ms`.
function pusher(ctx, ms) {
  let last = 0, pending = null, timer = 0, best = -1;
  const send = () => { timer = 0; last = performance.now(); const p = pending; pending = null; const better = p.s > best || p.force; if (p.s > best) best = p.s; delete p.force; ctx.push(p, better); };
  return (obj) => { pending = obj; if (timer) return; const wait = Math.max(0, ms - (performance.now() - last)); timer = setTimeout(send, wait); };
}

/* =========================================================== RED LIGHT, GREEN LIGHT */
// The light schedule is the same for everyone: worked out from the game's seed.
export function lightSchedule(seed) {
  const r = rng(seed + 77);
  const segs = []; let t = 0;
  segs.push({ c: 'green', from: 0, to: 3000 }); t = 3000;
  while (t < 15 * 60 * 1000) {
    const red = 1800 + r() * 1700; segs.push({ c: 'red', from: t, to: t + red }); t += red;
    const green = 1300 + r() * 3200; segs.push({ c: 'green', from: t, to: t + green }); t += green;
  }
  return segs;
}
export function lightAt(segs, ms) {
  if (ms < 0) return 'wait';
  for (const s of segs) if (ms >= s.from && ms < s.to) {
    if (s.c === 'green' && s.to - ms < 650) return 'yellow';
    return s.c;
  }
  return 'green';
}
const RL = { speed: 7.5, grace: 300 };

const redlight = {
  name: 'Red Light, Green Light', secs: 75,
  rules: 'Hold the RUN button to move toward the finish. When the light turns RED you must let go. Get caught moving on red and you go all the way back to the start. Furthest along (or first to finish) survives.',
  play(root, ctx) {
    const g = ctx.game;
    const segs = lightSchedule(g.seed);
    let dist = (ctx.restore && ctx.restore.s) || 0, caught = (ctx.restore && ctx.restore.k) || 0, fin = dist >= 100, holding = false, flashUntil = 0;
    const push = pusher(ctx, 250);
    root.innerHTML = `<div class="rl">
      <div class="rl-light" id="rlLight"><div class="rl-word" id="rlWord">WAIT</div></div>
      <div class="rl-track"><div class="rl-fill" id="rlFill"></div><div class="rl-flag">🏁</div></div>
      <div class="rl-stats"><span id="rlDist">0%</span><span id="rlCaught"></span></div>
      <button class="rl-btn" id="rlBtn">HOLD TO RUN</button></div>`;
    const btn = root.querySelector('#rlBtn');
    const down = (e) => { e.preventDefault(); holding = true; btn.classList.add('on'); };
    const up = (e) => { e && e.preventDefault(); holding = false; btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
    const kd = (e) => { if (e.code === 'Space') { e.preventDefault(); holding = true; btn.classList.add('on'); } };
    const ku = (e) => { if (e.code === 'Space') up(e); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    push({ s: dist, k: caught, dead: false, force: true });
    let lastT = performance.now(), raf = 0;
    const loop = (tt) => {
      const dt = Math.min(0.05, (tt - lastT) / 1000); lastT = tt;
      const now = ctx.now(); const ms = now - g.startedAt;
      const over = now >= g.endsAt;
      const light = over ? 'over' : lightAt(segs, ms);
      const redFor = (() => { for (const s of segs) if (ms >= s.from && ms < s.to) return s.c === 'red' ? ms - s.from : -1; return -1; })();
      if (!fin && !over && ms >= 0 && holding) {
        if (light === 'red' && redFor > RL.grace) {
          dist = 0; caught++; flashUntil = tt + 1500; holding = false; btn.classList.remove('on'); ctx.sfx && ctx.sfx('bad');
          push({ s: dist, k: caught, dead: false });
        } else if (light === 'green' || light === 'yellow' || (light === 'red' && redFor <= RL.grace)) {
          dist = Math.min(100, dist + RL.speed * dt);
          if (dist >= 100) { fin = true; ctx.sfx && ctx.sfx('ok'); push({ s: 100, k: caught, dead: false, fin: true }); }
          else push({ s: Math.round(dist * 10) / 10, k: caught, dead: false });
        }
      }
      const L = root.querySelector('#rlLight'), W = root.querySelector('#rlWord');
      if (L) {
        const caughtNow = tt < flashUntil;
        L.className = 'rl-light ' + (caughtNow ? 'caught' : light);
        W.textContent = caughtNow ? 'CAUGHT! BACK TO START' : fin ? 'FINISHED!' : { wait: 'GET READY', green: 'GREEN · GO', yellow: 'GREEN · GO', red: 'RED · STOP', over: 'TIME!' }[light];
        root.querySelector('#rlFill').style.width = dist + '%';
        root.querySelector('#rlDist').textContent = Math.floor(dist) + '%';
        root.querySelector('#rlCaught').textContent = caught ? `Caught ${caught}×` : '';
        btn.disabled = fin || over;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); } };
  },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key));
    const rate = 1.1 + r() * 1.6, catchAt = r() < 0.4 ? 8 + r() * 30 : 1e9;
    const el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    let s = el > catchAt ? (el - catchAt) * rate : el * rate;
    s = Math.min(100, Math.round(s * 10) / 10);
    return { s, k: el > catchAt ? 1 : 0, dead: false, fin: s >= 100 };
  }
};

/* =========================================================== SNAKE */
const SN = { N: 18 };
function snakeFood(seed, i, body) {
  const r = rng(seed + 1000 + i * 7919);
  for (let k = 0; k < 400; k++) {
    const x = Math.floor(r() * SN.N), y = Math.floor(r() * SN.N);
    if (!body.some((b) => b[0] === x && b[1] === y)) return [x, y];
  }
  return [0, 0];
}
function drawSnake(ctx, w, h, b, f, dead, pad = 0) {
  // CARROT: the snake is drawn as a carrot. Pointy tip leads, leafy top trails, and it gets longer as it eats.
  const n = SN.N, cell = Math.min((w - pad * 2) / n, (h - pad * 2) / n);
  const ox = (w - cell * n) / 2, oy = (h - cell * n) / 2;
  const X = (i) => ox + (b[i] + 0.5) * cell, Y = (i) => oy + (b[i + 1] + 0.5) * cell;
  ctx.fillStyle = '#3a2414'; ctx.fillRect(ox, oy, cell * n, cell * n);
  ctx.fillStyle = '#4a2f1a';
  for (let y = 0; y < n; y += 2) ctx.fillRect(ox, oy + y * cell + cell * 0.45, cell * n, cell * 0.1);
  ctx.strokeStyle = '#2a170b'; ctx.lineWidth = 2; ctx.strokeRect(ox + 1, oy + 1, cell * n - 2, cell * n - 2);
  if (f) { // a baby carrot to eat
    const fx = ox + (f[0] + 0.5) * cell, fy = oy + (f[1] + 0.5) * cell;
    ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.moveTo(fx - cell * 0.28, fy - cell * 0.16); ctx.lineTo(fx + cell * 0.28, fy - cell * 0.16); ctx.lineTo(fx, fy + cell * 0.46); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4fc23a'; ctx.lineWidth = Math.max(1.5, cell * 0.1); ctx.lineCap = 'round';
    [[-0.16, -0.42], [0, -0.48], [0.16, -0.42]].forEach(([a, c]) => { ctx.beginPath(); ctx.moveTo(fx, fy - cell * 0.18); ctx.lineTo(fx + a * cell, fy + c * cell); ctx.stroke(); });
  }
  const segs = b.length / 2; if (!segs) return;
  const body = dead ? '#8a7a6a' : '#ff8a1f', ridge = dead ? '#6a5a4a' : '#d9650a', leaf = dead ? '#7a8a6a' : '#3fae35', leaf2 = dead ? '#6a7a5a' : '#2c8a28';
  const wAt = (k) => cell * (segs === 1 ? 0.75 : 0.42 + 0.5 * Math.min(1, k / Math.max(1, Math.min(segs - 1, 10))));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // leafy top behind the tail
  const ti = (segs - 1) * 2, tx = X(ti), ty = Y(ti);
  let dx = segs > 1 ? tx - X(ti - 2) : -1, dy = segs > 1 ? ty - Y(ti - 2) : 0; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  [-0.6, 0, 0.6].forEach((a, k) => { const ca = Math.cos(a), sa = Math.sin(a), ex = dx * ca - dy * sa, ey = dx * sa + dy * ca;
    ctx.strokeStyle = k === 1 ? leaf : leaf2; ctx.lineWidth = Math.max(2, cell * 0.22);
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + ex * cell * 0.95, ty + ey * cell * 1.25); ctx.stroke(); });
  // body, thin at the tip and thick at the top
  for (let k = segs - 1; k >= 1; k--) {
    const i = k * 2; ctx.strokeStyle = body; ctx.lineWidth = Math.min(wAt(k), wAt(k - 1)) * 1.02;
    ctx.beginPath(); ctx.moveTo(X(i), Y(i)); ctx.lineTo(X(i - 2), Y(i - 2) ); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(X(i), Y(i), wAt(k) / 2, 0, 7); ctx.fill();
  }
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(X(0), Y(0), wAt(0) / 2, 0, 7); ctx.fill();
  // ridges across the body
  ctx.strokeStyle = ridge; ctx.lineWidth = Math.max(1, cell * 0.07);
  for (let k = 1; k < segs; k++) { const i = k * 2, px = X(i), py = Y(i); let ax = X(i - 2) - px, ay = Y(i - 2) - py; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
    const hw = wAt(k) * 0.32; ctx.beginPath(); ctx.moveTo(px - ay * hw, py + ax * hw); ctx.lineTo(px - ay * hw * 0.2, py + ax * hw * 0.2); ctx.stroke(); }
  // pointy tip leading
  let hx = segs > 1 ? X(0) - X(2) : 1, hy = segs > 1 ? Y(0) - Y(2) : 0; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
  const hw = wAt(0) / 2; ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(X(0) - hy * hw, Y(0) + hx * hw); ctx.lineTo(X(0) + hx * cell * 0.55, Y(0) + hy * cell * 0.55); ctx.lineTo(X(0) + hy * hw, Y(0) - hx * hw); ctx.closePath(); ctx.fill();
  if (!dead) { ctx.fillStyle = '#2a170b'; ctx.beginPath(); ctx.arc(X(0) - hy * hw * 0.45, Y(0) + hx * hw * 0.45, Math.max(1.2, cell * 0.07), 0, 7); ctx.arc(X(0) + hy * hw * 0.45, Y(0) - hx * hw * 0.45, Math.max(1.2, cell * 0.07), 0, 7); ctx.fill(); }
}
const snake = {
  name: 'Carrot', secs: 120,
  rules: 'Steer your carrot. Swipe or tap the arrows to turn. Eat the baby carrots to grow longer. Hit a wall or yourself and your run is over. Everyone gets the same baby carrots. Longest carrot survives.',
  play(root, ctx) {
    const g = ctx.game;
    root.innerHTML = `<div class="sn"><canvas id="snCv"></canvas><div class="sn-msg" id="snMsg"></div>
      <div class="sn-pad"><button data-d="0,-1">▲</button><div><button data-d="-1,0">◀</button><button data-d="1,0">▶</button></div><button data-d="0,1">▼</button></div></div>`;
    const cv = root.querySelector('#snCv');
    const push = pusher(ctx, 300);
    let body, dir = [1, 0], turns = [], food, foodIdx = 0, dead = false, acc = 0;
    const R = ctx.restore;
    if (R && R.b && R.b.length) { body = []; for (let i = 0; i < R.b.length; i += 2) body.push([R.b[i], R.b[i + 1]]); dead = !!R.dead; foodIdx = R.fi || 0; }
    else body = [[8, 9], [7, 9], [6, 9]];
    food = snakeFood(g.seed, foodIdx, body);
    const flat = () => body.flat();
    const send = (force) => push({ s: body.length, dead, b: flat(), f: food, fi: foodIdx, force });
    send(true);
    // Turns queue up (up to 3), so two quick presses both count, and a new turn steps out quickly instead of waiting a full beat.
    const turn = (dx, dy) => { const last = turns.length ? turns[turns.length - 1] : dir; if ((dx === last[0] && dy === last[1]) || (dx === -last[0] && dy === -last[1])) return; if (turns.length < 3) turns.push([dx, dy]); if (turns.length === 1) acc = Math.max(acc, curStep() - 45); };
    root.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); const [x, y] = b.dataset.d.split(',').map(Number); turn(x, y); }));
    let sx = 0, sy = 0;
    cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy)); });
    const kd = (e) => { const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (m) { e.preventDefault(); if (!e.repeat) turn(...m); } };
    window.addEventListener('keydown', kd);
    const curStep = () => Math.max(85, 165 - body.length * 2.5);
    let lastT = performance.now(), raf = 0;
    const loop = (tt) => {
      const dt = tt - lastT; lastT = tt;
      const now = ctx.now(); const live = now >= g.startedAt && now < g.endsAt && !dead;
      const msg = root.querySelector('#snMsg');
      if (live) {
        acc += dt;
        const step = curStep();
        while (acc >= step) {
          acc -= step; if (turns.length) dir = turns.shift();
          const head = [body[0][0] + dir[0], body[0][1] + dir[1]];
          const hit = head[0] < 0 || head[1] < 0 || head[0] >= SN.N || head[1] >= SN.N || body.slice(0, -1).some((b) => b[0] === head[0] && b[1] === head[1]);
          if (hit) { dead = true; ctx.sfx && ctx.sfx('bad'); send(); break; }
          body.unshift(head);
          if (head[0] === food[0] && head[1] === food[1]) { foodIdx++; food = snakeFood(g.seed, foodIdx, body); ctx.sfx && ctx.sfx('ok'); }
          else body.pop();
          send();
        }
      }
      if (msg) msg.innerHTML = now < g.startedAt ? `<span class="title" style="font-size:64px">${Math.ceil((g.startedAt - now) / 1000)}</span>` : dead ? `<span class="title">SNAPPED!<br>Carrot ${body.length}</span>` : now >= g.endsAt ? `<span class="title">TIME!<br>Carrot ${body.length}</span>` : '';
      const { ctx: c, w, h } = fitCanvas(cv); c.clearRect(0, 0, w, h);
      drawSnake(c, w, h, flat(), food, dead, 2);
      c.fillStyle = '#fff'; c.font = '800 16px Inter,Arial'; c.fillText('Carrot ' + body.length, 8, 20);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); } };
  },
  draw(cv, l) { const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h); drawSnake(ctx, w, h, (l && l.b) || [8, 9, 7, 9, 6, 9], l && l.f, l && l.dead, 6); },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key));
    const target = 4 + Math.floor(r() * 18), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const len = Math.min(target, 3 + Math.floor(el / (2 + r() * 2)));
    const cells = []; let x = 1, y = 2 + Math.floor(r() * 12), dx = 1;
    for (let i = 0; i < len; i++) { cells.push([x, y]); x += dx; if (x >= SN.N - 1 || x <= 0) { dx = -dx; y++; } }
    return { s: len, dead: len >= target && el > 20, b: cells.reverse().flat(), f: [Math.floor(r() * SN.N), Math.floor(r() * SN.N)] };
  }
};

/* =========================================================== DALGONA */
const DG = { M: 120, tol: 15, near: 13 };
// Host difficulty. easy = the old feel. normal/hard tighten the line, add a needle tremor and crack the cookie if you rush.
const DG_DIFF = { easy: { tol: 7, near: 6.5, fast: 125, wob: 2.2, lift: 4 }, normal: { tol: 5.5, near: 5.4, fast: 92, wob: 2.8, lift: 7 }, hard: { tol: 3.8, near: 4.2, fast: 62, wob: 3.2, lift: 11 } };
function shapePoints(kind) {
  const pts = []; const M = DG.M, cx = 150, cy = 150;
  const poly = (verts) => { // evenly sample a closed polygon
    const segs = verts.map((v, i) => [v, verts[(i + 1) % verts.length]]);
    const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])); const tot = lens.reduce((a, b) => a + b, 0);
    for (let k = 0; k < M; k++) { let d = (k / M) * tot, i = 0; while (d > lens[i]) { d -= lens[i]; i++; } const [a, b] = segs[i]; const u = d / lens[i]; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  };
  if (kind === 'circle') for (let k = 0; k < M; k++) { const a = (k / M) * Math.PI * 2; pts.push([cx + Math.cos(a) * 95, cy + Math.sin(a) * 95]); }
  else if (kind === 'triangle') poly([[150, 45], [255, 235], [45, 235]]);
  else if (kind === 'star') { const v = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 48 : 112; v.push([cx + Math.cos(a) * rr, cy + 8 + Math.sin(a) * rr]); } poly(v); }
  else { // umbrella: dome + handle with a hook
    const v = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; v.push([150 + Math.cos(a) * 110, 150 + Math.sin(a) * 95]); }
    v.push([160, 150], [160, 230], [140, 250], [118, 236], [126, 228], [140, 238], [148, 228], [148, 150]);
    poly(v);
  }
  return pts;
}
const SHAPES = ['circle', 'triangle', 'star', 'umbrella'];
function drawCookie(ctx, w, h, pts, cov, meter, cracked, trail) {
  const s = Math.min(w, h) / 300, ox = (w - 300 * s) / 2, oy = (h - 300 * s) / 2;
  ctx.fillStyle = cracked ? '#6b4a1f' : '#d9a441'; ctx.beginPath(); ctx.arc(ox + 150 * s, oy + 150 * s, 146 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9902e'; ctx.beginPath(); ctx.arc(ox + 150 * s, oy + 150 * s, 132 * s, 0, 7); ctx.fill();
  ctx.lineWidth = Math.max(2, 5 * s); ctx.lineCap = 'round';
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    ctx.strokeStyle = cov && cov[i] === '1' ? '#2fd6ff' : '#7a5410';
    ctx.beginPath(); ctx.moveTo(ox + a[0] * s, oy + a[1] * s); ctx.lineTo(ox + b[0] * s, oy + b[1] * s); ctx.stroke();
  }
  if (trail && trail.length) { ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.beginPath(); trail.forEach((p, i) => (i ? ctx.lineTo(ox + p[0] * s, oy + p[1] * s) : ctx.moveTo(ox + p[0] * s, oy + p[1] * s))); ctx.stroke(); }
  if (meter > 33 || cracked) { // cracks
    ctx.strokeStyle = cracked ? '#ff4b5c' : '#3b2508'; ctx.lineWidth = Math.max(1.5, 3 * s);
    const n = cracked ? 6 : meter > 66 ? 3 : 1;
    for (let k = 0; k < n; k++) { const a = k * 2.1 + 0.4; ctx.beginPath(); ctx.moveTo(ox + (150 + Math.cos(a) * 146) * s, oy + (150 + Math.sin(a) * 146) * s); ctx.lineTo(ox + (150 + Math.cos(a + 0.3) * 90) * s, oy + (150 + Math.sin(a + 0.3) * 90) * s); ctx.lineTo(ox + (150 + Math.cos(a - 0.2) * 40) * s, oy + (150 + Math.sin(a - 0.2) * 40) * s); ctx.stroke(); }
  }
}
const dalgona = {
  name: 'Dalgona', secs: 120,
  rules: 'Press and drag to trace the shape pressed into your cookie. Keep your finger down the whole way, stay right on the line and take your time: lift your finger, wander off, or rush, and the cookie starts to crack. If it breaks you are done. Whoever traces the most of their shape survives; ties go to the fastest.',
  shapeFor: (seed) => SHAPES[seed % SHAPES.length],
  play(root, ctx) {
    const g = ctx.game;
    const pts = shapePoints(this.shapeFor(g.seed));
    root.innerHTML = `<div class="dg"><canvas id="dgCv"></canvas><div class="dg-msg" id="dgMsg"></div><div class="dg-hud"><span id="dgPct">0%</span><span id="dgCrack"></span></div></div>`;
    const cv = root.querySelector('#dgCv');
    const push = pusher(ctx, 350);
    const cov = new Array(DG.M).fill('0');
    let meter = 0, cracked = false, trail = [], donePlayed = false;
    const R = ctx.restore;
    if (R && R.c) { R.c.split('').forEach((ch, i) => cov[i] = ch); meter = R.m || 0; cracked = !!R.dead; }
    const pct = () => { const n = cov.filter((c) => c === '1').length; const p = (n / DG.M) * 100; return p >= 98 ? 100 : Math.round(p * 10) / 10; };
    const send = (force) => push({ s: pct(), dead: cracked, c: cov.join(''), m: Math.round(meter), force });
    send(true);
    const D = DG_DIFF[g.diff] || DG_DIFF.normal;
    const toWorld = (e) => { const r = cv.getBoundingClientRect(); const s = Math.min(r.width, r.height) / 300; const ox = (r.width - 300 * s) / 2, oy = (r.height - 300 * s) / 2; return [(e.clientX - r.left - ox) / s, (e.clientY - r.top - oy) / s]; };
    let drawing = false, last = null, lraw = null, lastT = 0, tooFastUntil = 0, spd = 0, any = cov.includes('1'); const got = (i) => cov[(i % DG.M + DG.M) % DG.M] === '1';
    const active = () => { const n = ctx.now(); return n >= g.startedAt && n < g.endsAt && !cracked && pct() < 100; };
    const wobble = (tt) => [Math.sin(tt / 137) * D.wob + Math.sin(tt / 53) * D.wob * 0.4, Math.cos(tt / 151) * D.wob + Math.sin(tt / 61) * D.wob * 0.4];
    // One point of the needle: credit the line only right under it; off the line chips the cookie.
    const visit = (p, len, rushing) => {
      let best = 1e9;
      for (let i = 0; i < pts.length; i++) { const q = pts[i]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) best = d; if (!rushing && d < D.near && cov[i] !== '1' && (!any || got(i - 1) || got(i + 1) || got(i - 2) || got(i + 2))) { cov[i] = '1'; any = true; } }
      if (best > D.tol) meter += len * (0.45 + Math.min(1.5, (best - D.tol) * 0.04));
      if (rushing) meter += len * 0.34;
    };
    const stroke = (e) => {
      if (!drawing || !active()) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { endStroke(); return; }
      const tt = e.timeStamp || performance.now(), wb = wobble(tt), raw = toWorld(e), p = [raw[0] + wb[0], raw[1] + wb[1]];
      trail.push(p); if (trail.length > 40) trail.shift();
      if (!last) { visit(p, 1, false); last = p; lraw = raw; lastT = tt; spd = 0; send(); return; }
      const dist = Math.hypot(p[0] - last[0], p[1] - last[1]);
      const rd = Math.hypot(raw[0] - lraw[0], raw[1] - lraw[1]); lraw = raw;
      if (dist > 45) { meter += 8; last = p; lastT = tt; return; } // a jump is not tracing: no credit for the gap
      const dt = (tt - lastT) / 1000; if (dt > 0) { const a = Math.min(1, dt / 0.09); spd = spd * (1 - a) + (rd / Math.max(dt, 0.002)) * a; } const rushing = spd > D.fast;
      if (rushing) tooFastUntil = tt + 700;
      const steps = Math.max(1, Math.ceil(dist / 2));
      for (let k = 1; k <= steps; k++) visit([last[0] + (p[0] - last[0]) * k / steps, last[1] + (p[1] - last[1]) * k / steps], dist / steps, rushing);
      last = p; lastT = tt;
      if (meter >= 100) { meter = 100; cracked = true; endStroke(); ctx.sfx && ctx.sfx('bad'); }
      if (!cracked && !donePlayed && pct() >= 100) { donePlayed = true; ctx.sfx && ctx.sfx('ok'); }
      send();
    };
    const endStroke = () => { drawing = false; last = null; trail = []; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!active()) return; drawing = true; last = null; trail = []; if (any) meter += D.lift; try { cv.setPointerCapture(e.pointerId); } catch (_) {} stroke(e); });
    cv.addEventListener('pointermove', (e) => { if (!drawing) return; e.preventDefault(); const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (list.length) list.forEach(stroke); else stroke(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => cv.addEventListener(t, endStroke));
    cv.addEventListener('dragstart', (e) => e.preventDefault());
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    let raf = 0;
    const loop = () => {
      const { ctx: c, w, h } = fitCanvas(cv); c.clearRect(0, 0, w, h);
      drawCookie(c, w, h, pts, cov.join(''), meter, cracked, trail);
      const n = ctx.now(), msg = root.querySelector('#dgMsg');
      if (msg) msg.innerHTML = n < g.startedAt ? `<span class="title" style="font-size:64px">${Math.ceil((g.startedAt - n) / 1000)}</span>` : cracked ? '<span class="title">IT CRACKED!</span>' : pct() >= 100 ? '<span class="title">PERFECT!</span>' : n >= g.endsAt ? '<span class="title">TIME!</span>' : '';
      const P = root.querySelector('#dgPct'); if (P) P.textContent = pct() + '% traced';
      const C = root.querySelector('#dgCrack'); if (C) C.textContent = cracked ? 'BROKEN' : performance.now() < tooFastUntil ? 'Too fast!' : meter > 66 ? '⚠⚠ cracking!' : meter > 33 ? '⚠ careful' : '';
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); } };
  },
  draw(cv, l, g) { const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h); drawCookie(ctx, w, h - 36, shapePoints(this.shapeFor(g.seed)), l && l.c, (l && l.m) || 0, l && l.dead); },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key)), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const crackAt = r() < 0.35 ? 10 + r() * 40 : 1e9, rate = 0.8 + r() * 2;
    const done = Math.min(DG.M, Math.floor(Math.min(el, crackAt) * rate));
    const s = done >= DG.M * 0.98 ? 100 : Math.round((done / DG.M) * 1000) / 10;
    return { s, dead: el > crackAt, c: '1'.repeat(done) + '0'.repeat(DG.M - done), m: el > crackAt ? 100 : 10 };
  }
};

/* =========================================================== MEMORY TILES */
// Each tile has its own note (a pentatonic scale), played when it lights up and when you tap it.
const TILE_NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784];
let mtAC = null;
function tileTone(i, ms = 220) { try { mtAC = mtAC || new (window.AudioContext || window.webkitAudioContext)(); if (mtAC.state === 'suspended') mtAC.resume(); const t = mtAC.currentTime, o = mtAC.createOscillator(), gn = mtAC.createGain(); o.type = 'triangle'; o.frequency.value = TILE_NOTES[i % 9]; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.12, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); o.connect(gn).connect(mtAC.destination); o.start(t); o.stop(t + ms / 1000 + 0.05); } catch (e) {} }
const TILE_COLORS = ['#ff4b5c', '#2fd6ff', '#38e08c', '#ffd23f', '#ff5fd2', '#8b3dff', '#ff9a3c', '#4fb3ff', '#c6ff4f'];
const memory = {
  name: 'Memory Tiles', secs: 180,
  rules: 'Watch the tiles light up, then tap them back in the same order. Every level adds one more tile. One wrong tap and you are done. Highest level survives; ties go to whoever got there first.',
  play(root, ctx) {
    const g = ctx.game;
    const seq = Array.from({ length: 60 }, ((r) => () => Math.floor(r() * 9))(rng(g.seed + 5)));
    let level = (ctx.restore && ctx.restore.s) || 0, dead = !!(ctx.restore && ctx.restore.dead), phase = 'wait', pos = 0, timers = [];
    root.innerHTML = `<div class="mt"><div class="mt-hud"><span id="mtLvl">Level 0</span><span id="mtPhase"></span></div>
      <div class="mt-grid">${TILE_COLORS.map((c, i) => `<button class="mt-t" data-i="${i}" style="--c:${c}"></button>`).join('')}</div><div class="mt-msg" id="mtMsg"></div></div>`;
    const push = pusher(ctx, 200);
    push({ s: level, dead, force: true });
    const tiles = [...root.querySelectorAll('.mt-t')];
    const lit = (i, on) => tiles[i].classList.toggle('lit', on);
    const setPhase = (p, txt) => { phase = p; const e = root.querySelector('#mtPhase'); if (e) e.textContent = txt; };
    const show = () => {
      const n = level + 3; const on = Math.max(260, 560 - level * 28), gap = 170;
      setPhase('show', 'WATCH…');
      timers.forEach(clearTimeout); timers = [];
      for (let k = 0; k < n; k++) {
        timers.push(setTimeout(() => { lit(seq[k], true); tileTone(seq[k], on); }, 500 + k * (on + gap)));
        timers.push(setTimeout(() => lit(seq[k], false), 500 + k * (on + gap) + on));
      }
      timers.push(setTimeout(() => { pos = 0; setPhase('input', 'YOUR TURN'); }, 500 + n * (on + gap)));
    };
    tiles.forEach((t) => t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (phase !== 'input' || dead || ctx.now() >= g.endsAt) return;
      const i = +t.dataset.i; lit(i, true); setTimeout(() => lit(i, false), 160); tileTone(i, 200);
      if (i !== seq[pos]) { dead = true; ctx.sfx && ctx.sfx('bad'); setPhase('dead', 'WRONG!'); push({ s: level, dead: true }); return; }
      pos++;
      if (pos >= level + 3) { level++; ctx.sfx && ctx.sfx('ok'); push({ s: level, dead: false }); setPhase('ok', 'NICE!'); timers.push(setTimeout(show, 700)); }
    }));
    let raf = 0, started = false;
    const loop = () => {
      const n = ctx.now(), msg = root.querySelector('#mtMsg');
      if (!started && n >= g.startedAt && !dead) { started = true; show(); }
      if (n >= g.endsAt && phase !== 'over') { timers.forEach(clearTimeout); setPhase('over', 'TIME!'); }
      if (msg) msg.innerHTML = n < g.startedAt ? `<span class="title" style="font-size:64px">${Math.ceil((g.startedAt - n) / 1000)}</span>` : dead ? `<span class="title">OUT AT LEVEL ${level}</span>` : n >= g.endsAt ? `<span class="title">TIME!<br>Level ${level}</span>` : '';
      const L = root.querySelector('#mtLvl'); if (L) L.textContent = 'Level ' + level;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); } };
  },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key)), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const target = 2 + Math.floor(r() * 9);
    const lvl = Math.min(target, Math.floor(el / (5 + r() * 3)));
    return { s: lvl, dead: lvl >= target };
  }
};

/* =========================================================== CLOCK OUT */
// Each round is HOLD (a countdown shows for 3 seconds, then hides; let go at zero, going over scores nothing)
// or COUNT (tap START, then STOP when you think the target time has passed). Points: 1000 minus 1 per 10 ms off.
export function clockRounds(g) {
  const cfg = g.clock || {};
  const n = cfg.rounds || 3;
  const r = rng((g.seed || 1) + 31);
  return Array.from({ length: n }, (_, i) => ({ mode: cfg.mode || (i % 2 ? 'count' : 'hold'), T: (7 + Math.floor(r() * 9)) * 1000 }));
}
const clockPts = (mode, el, T) => (mode === 'hold' && el > T ? 0 : Math.max(0, Math.round(1000 - Math.abs(el - T) / 10)));
const clockout = {
  name: 'Clock Out', secs: 120,
  play(root, ctx) {
    const g = ctx.game;
    const rounds = clockRounds(g);
    const res = (ctx.restore && ctx.restore.r) ? ctx.restore.r.slice() : [];
    let i = res.length, phase = 'ready', t0 = 0, last = null;
    const push = pusher(ctx, 100);
    const total = () => res.reduce((a, b) => a + (b || 0), 0);
    push({ s: total(), r: res, dead: false, force: true });
    root.innerHTML = `<div class="co"><div class="co-hud"><span id="coRound"></span><span id="coTotal"></span></div>
      <div class="co-card"><div class="co-mode" id="coMode"></div><div class="co-clock" id="coClock"></div><div class="co-sub" id="coSub"></div></div>
      <button class="co-btn" id="coBtn"></button><div class="co-msg" id="coMsg"></div></div>`;
    const btn = root.querySelector('#coBtn');
    const finish = (el) => {
      const R = rounds[i]; const p = clockPts(R.mode, el, R.T);
      last = { el, T: R.T, p, mode: R.mode };
      res.push(p); i++; phase = 'result';
      push({ s: total(), r: res.slice(), dead: false });
      setTimeout(() => { if (phase === 'result') phase = i >= rounds.length ? 'done' : 'ready'; }, 2600);
    };
    const down = (e) => {
      e.preventDefault();
      const n = ctx.now(); if (n < g.startedAt || n >= g.endsAt || i >= rounds.length) return;
      const R = rounds[i];
      if (R.mode === 'hold' && phase === 'ready') { phase = 'holding'; t0 = performance.now(); btn.classList.add('on'); }
      else if (R.mode === 'count' && phase === 'ready') { phase = 'counting'; t0 = performance.now(); }
      else if (R.mode === 'count' && phase === 'counting') finish(performance.now() - t0);
    };
    const up = (e) => { if (phase === 'holding') { btn.classList.remove('on'); finish(performance.now() - t0); } };
    btn.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
    let raf = 0;
    const fmt = (ms) => (ms / 1000).toFixed(2);
    const loop = () => {
      const n = ctx.now(), R = rounds[Math.min(i, rounds.length - 1)];
      const $ = (id) => root.querySelector(id);
      if (!$('#coBtn')) return;
      $('#coRound').textContent = `Round ${Math.min(i + 1, rounds.length)} of ${rounds.length}`;
      $('#coTotal').textContent = total() + ' pts';
      const msg = $('#coMsg'); msg.innerHTML = n < g.startedAt ? `<span class="title" style="font-size:64px">${Math.ceil((g.startedAt - n) / 1000)}</span>` : '';
      if (n >= g.endsAt && phase !== 'done') phase = 'over';
      if (phase === 'result' && last) {
        $('#coMode').textContent = last.mode === 'hold' ? 'HOLD' : 'COUNT';
        $('#coClock').textContent = `${fmt(last.el)}s`;
        $('#coSub').innerHTML = `Target ${fmt(last.T)}s · ${last.mode === 'hold' && last.el > last.T ? '<b style="color:var(--red)">WENT OVER: 0 pts</b>' : `<b style="color:var(--cyan)">+${last.p} pts</b>`}`;
        btn.textContent = '…'; btn.disabled = true;
      } else if (phase === 'done' || phase === 'over' || i >= rounds.length) {
        $('#coMode').textContent = phase === 'over' && i < rounds.length ? "TIME'S UP" : 'ALL DONE';
        $('#coClock').textContent = total() + ' pts'; $('#coSub').textContent = res.map((p, k) => `R${k + 1}: ${p}`).join(' · ');
        btn.textContent = 'Finished'; btn.disabled = true;
      } else if (R.mode === 'hold') {
        $('#coMode').textContent = `HOLD · target ${fmt(R.T)}s`;
        const el = phase === 'holding' ? performance.now() - t0 : 0;
        $('#coClock').textContent = phase === 'holding' ? (el < 3000 ? fmt(Math.max(0, R.T - el)) : '? ? ?') : fmt(R.T);
        $('#coSub').textContent = phase === 'holding' ? (el < 3000 ? 'Watch it now… it disappears in a second' : 'Let go when you think it hits zero. Going over = 0 pts.') : 'Press and HOLD. The clock counts down, then vanishes.';
        btn.textContent = phase === 'holding' ? 'HOLDING…' : 'PRESS & HOLD'; btn.disabled = n < g.startedAt;
      } else {
        $('#coMode').textContent = `COUNT · ${fmt(R.T)}s`;
        $('#coClock').textContent = phase === 'counting' ? '…counting…' : fmt(R.T);
        $('#coSub').textContent = phase === 'counting' ? 'Tap STOP when you think the time is up.' : 'Tap START, count in your head, tap STOP at the target.';
        btn.textContent = phase === 'counting' ? 'STOP' : 'START'; btn.disabled = n < g.startedAt;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); } };
  },
  draw(cv, l, g) {
    const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h);
    const rounds = clockRounds(g), r = (l && l.r) || [], H = h - 48;
    const bw = Math.min(60, (w - 30) / rounds.length - 10);
    rounds.forEach((R, k) => {
      const x = (w - rounds.length * (bw + 10)) / 2 + k * (bw + 10), p = r[k];
      ctx.fillStyle = '#ffffff12'; ctx.fillRect(x, 14, bw, H - 14);
      if (p != null) { const hh = (H - 14) * (p / 1000); ctx.fillStyle = p === 0 ? '#ff4b5c' : '#2fd6ff'; ctx.fillRect(x, H - hh, bw, Math.max(3, hh)); }
      ctx.fillStyle = '#fff9'; ctx.font = '700 12px Inter,Arial'; ctx.textAlign = 'center'; ctx.fillText(R.mode === 'hold' ? 'HOLD' : 'COUNT', x + bw / 2, H + 12);
    });
  },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key)), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const rounds = clockRounds(g), done = Math.min(rounds.length, Math.floor(el / (10 + r() * 6)));
    const res = []; for (let k = 0; k < done; k++) res.push(r() < 0.2 && rounds[k].mode === 'hold' ? 0 : 400 + Math.floor(r() * 590));
    return { s: res.reduce((a, b) => a + b, 0), r: res, dead: false };
  }
};

/* =========================================================== GLASS BRIDGE */
// One safe panel per step, the same for everyone (worked out from the game's seed).
const BR = { steps: 16, wait: 3000 };
export function bridgeLayout(seed) { const r = rng(seed + 4242); return Array.from({ length: BR.steps }, () => (r() < 0.5 ? 0 : 1)); }
const countdownHtml = (g, n) => `<span class="title" style="font-size:64px">${Math.ceil((g.startedAt - n) / 1000)}</span>`;
function drawBridgeRows(c, w, h, from, rows, pos, know, broke, side, mode) {
  // rows bottom-to-top; mode 'phone' shows what this player has learned, 'tv' shows progress only
  const big = mode === 'phone' && document.body.classList.contains('pc'), pw = Math.min(w * 0.34, big ? h * 0.5 : 150), gap = Math.min(w * 0.08, big ? h * 0.12 : 40), rh = h / (rows + 1);
  const lx = w / 2 - gap / 2 - pw, rx = w / 2 + gap / 2;
  c.fillStyle = '#05070d'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#0c3550'; c.fillRect(w / 2 - gap / 2 - pw - 8, 0, 4, h); c.fillRect(w / 2 + gap / 2 + pw + 4, 0, 4, h);
  for (let k = 0; k < rows; k++) {
    const i = from + k; if (i < -1 || i > BR.steps) continue;
    const y = h - (k + 1.5) * rh, ph = rh * 0.72;
    if (i === -1 || i === BR.steps) { c.fillStyle = '#3a3f52'; c.fillRect(lx, y, rx + pw - lx, ph); c.fillStyle = '#fff9'; c.font = `800 ${Math.round(ph * 0.4)}px Inter,Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i === -1 ? 'START' : 'FINISH', w / 2, y + ph / 2); continue; }
    for (const sd of [0, 1]) {
      const x = sd ? rx : lx;
      let col = 'rgba(160,220,255,.28)';
      if (mode === 'tv') col = i < pos ? 'rgba(47,214,255,.55)' : 'rgba(160,220,255,.18)';
      else if (know[i] === 'LR'[sd]) col = 'rgba(47,214,255,.75)';
      else if (know[i] && know[i] !== 'LR'[sd]) col = broke && broke[i] === sd ? 'rgba(255,75,92,.25)' : 'rgba(255,255,255,.06)';
      c.fillStyle = col; c.fillRect(x, y, pw, ph);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
      if (mode !== 'tv' && know[i] && know[i] !== 'LR'[sd]) { c.strokeStyle = '#ff4b5c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + pw - 6, y + ph - 6); c.moveTo(x + pw - 6, y + 6); c.lineTo(x + 6, y + ph - 6); c.stroke(); }
    }
  }
  // the player: standing on the last safe step (or the start)
  const k = pos - 1 - from;
  if (k >= 0 && k < rows) {
    const y = h - (k + 1.5) * rh + rh * 0.36;
    const x = pos === 0 || mode === 'tv' ? w / 2 : (side ? rx : lx) + pw / 2;
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y, Math.min(rh * 0.28, big ? 40 : 18), 0, 7); c.fill();
    c.strokeStyle = '#000'; c.lineWidth = 3; c.stroke();
  }
}
const bridge = {
  name: 'Glass Bridge', secs: 90,
  play(root, ctx) {
    const g = ctx.game, lay = bridgeLayout(g.seed);
    const memKey = 'lg-bridge-' + g.key;
    let mem = {}; try { mem = JSON.parse(localStorage.getItem(memKey) || '{}'); } catch (e) {}
    const know = (mem.k || '').padEnd(BR.steps, ' ').split('').map((x) => (x === ' ' ? '' : x));
    const broke = mem.b || {};
    const R = ctx.restore || {};
    // 'memory' mode: after a fall the bridge forgets what you learned, so the next run is from memory
    const fromMemory = g.diff === 'memory'; let wipe = false;
    let best = R.s || 0, falls = R.f || 0, pos = 0, side = 0, waitUntil = 0, fin = best >= BR.steps, flash = '', flashUntil = 0;
    if (fin) pos = BR.steps;
    const save = () => { try { localStorage.setItem(memKey, JSON.stringify({ k: know.map((x) => x || ' ').join(''), b: broke })); } catch (e) {} };
    const push = pusher(ctx, 150);
    const send = (force) => push({ s: best, p: pos, f: falls, dead: false, fin, force });
    send(true);
    root.innerHTML = `<div class="br"><div class="br-hud"><span id="brStep"></span><span id="brFall"></span></div><canvas id="brCv"></canvas><div class="br-msg" id="brMsg"></div>
      <div class="br-btns"><button class="br-btn" data-s="0">◀ LEFT</button><button class="br-btn" data-s="1">RIGHT ▶</button></div></div>`;
    const cv = root.querySelector('#brCv');
    const step = (sd) => {
      const n = ctx.now();
      if (n < g.startedAt || n >= g.endsAt || fin || performance.now() < waitUntil) return;
      if (lay[pos] === sd) {
        know[pos] = 'LR'[sd]; side = sd; pos++; ctx.sfx && ctx.sfx('ok');
        if (pos > best) best = pos;
        if (pos >= BR.steps) { fin = true; flash = 'YOU MADE IT ACROSS!'; flashUntil = performance.now() + 99999; }
        save(); send();
      } else {
        know[pos] = 'LR'[1 - sd]; broke[pos] = sd; falls++; save(); ctx.sfx && ctx.sfx('bad');
        flash = 'CRASH! YOU FELL'; flashUntil = performance.now() + BR.wait; waitUntil = performance.now() + BR.wait;
        pos = 0; side = 0; send(); if (fromMemory) wipe = true;
      }
    };
    root.querySelectorAll('.br-btn').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); step(+b.dataset.s); }));
    const kd = (e) => { if (e.code === 'ArrowLeft') { e.preventDefault(); step(0); } if (e.code === 'ArrowRight') { e.preventDefault(); step(1); } };
    window.addEventListener('keydown', kd);
    let raf = 0;
    const loop = () => {
      const n = ctx.now(), msg = root.querySelector('#brMsg'); if (!msg) return;
      const waiting = performance.now() < waitUntil;
      if (wipe && !waiting) { wipe = false; know.fill(''); for (const k in broke) delete broke[k]; save(); }
      msg.innerHTML = n < g.startedAt ? countdownHtml(g, n) : fin ? '<span class="title">MADE IT ACROSS!</span>' : n >= g.endsAt ? `<span class="title">TIME!<br>Best: step ${best}</span>` : waiting && fromMemory ? '' : waiting ? `<span class="title" style="color:#ff4b5c">YOU FELL!<br><small style="font-size:26px">Back to the start in ${Math.ceil((waitUntil - performance.now()) / 1000)}…${fromMemory ? '<br>Memorize it: the glass goes blank' : ''}</small></span>` : '';
      root.querySelector('#brStep').textContent = waiting && fromMemory ? `💥 Memorize it! Blank in ${Math.ceil((waitUntil - performance.now()) / 1000)}…` : `Step ${pos}/${BR.steps} · best ${best}`;
      root.querySelector('#brFall').textContent = (fromMemory ? '🧠 from memory · ' : '') + (falls ? `💥 fell ${falls}×` : '');
      root.querySelectorAll('.br-btn').forEach((b) => b.disabled = waiting || fin || n < g.startedAt || n >= g.endsAt);
      const { ctx: c, w, h } = fitCanvas(cv);
      const rows = 8, from = Math.max(-1, Math.min(pos - 2, BR.steps - rows + 1));
      drawBridgeRows(c, w, h, from, rows, pos, know, broke, side, 'phone');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); } };
  },
  draw(cv, l) {
    const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h);
    const H = h - 38, p = (l && l.p) || 0, best = (l && l.s) || 0;
    const rows = BR.steps + 2;
    drawBridgeRows(ctx, w, H, -1, rows, p, [], null, 0, 'tv');
    ctx.fillStyle = '#ffd23f'; ctx.font = '800 14px Inter,Arial'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`best ${best}${l && l.f ? ` · 💥${l.f}` : ''}`, w - 6, 4);
  },
  bot(uid, g, now) {
    // Test bots really walk the bridge: think on a new step, guess, fall back to the start when wrong.
    const el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const r = rng(hash(uid + g.key)), lay = bridgeLayout(g.seed);
    const think = 1.4 + r() * 2.4, walk = 0.35 + r() * 0.35;
    const know = new Array(BR.steps).fill(false);
    let t = 0, pos = 0, best = 0, falls = 0;
    while (pos < BR.steps) {
      const dt = know[pos] ? walk : think;
      if (t + dt > el) break;
      t += dt;
      if (know[pos]) pos++;
      else {
        know[pos] = true;
        if ((r() < 0.5 ? 0 : 1) === lay[pos]) pos++;
        else { falls++; pos = 0; t += BR.wait / 1000; }
      }
      if (pos > best) best = pos;
    }
    return { s: best, p: pos, f: falls, dead: false, fin: best >= BR.steps };
  }
};

/* =========================================================== WHACK-A-PARENT */
// The pop-ups are the same for everyone: a schedule worked out from the seed.
// Community heads pop up; the golden pops are Ferb or Chickie (worth more).
const WK_FACES = Array.from({ length: 24 }, (_, i) => i);
export function whackSchedule(seed) {
  const r = rng(seed + 919), pops = []; let t = 600;
  while (t < 10 * 60 * 1000) {
    const life = Math.max(620, 1150 - (t / 1000) * 8);
    const busy = new Set(pops.filter((p) => p.at + p.life > t).map((p) => p.cell));
    const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => !busy.has(c));
    const cell = free.length ? free[Math.floor(r() * free.length)] : Math.floor(r() * 9);
    const x = r();
    pops.push({ at: Math.round(t), life: Math.round(life), cell, kind: x < 0.16 ? 'bomb' : x < 0.23 ? 'gold' : 'face', face: WK_FACES[Math.floor(r() * WK_FACES.length)], star: r() < 0.5 ? 'ferb' : 'chickie' });
    t += Math.max(300, 720 - (t / 1000) * 7) * (0.7 + r() * 0.6);
  }
  return pops;
}
const WK_PTS = { face: 10, gold: 30, bomb: -20 };
const whack = {
  name: 'Whack-a-Parent', secs: 60,
  play(root, ctx) {
    const g = ctx.game, pops = whackSchedule(g.seed);
    const R = ctx.restore || {};
    let s = R.s || 0, hits = R.h || 0, bombs = R.b || 0;
    const hit = new Set();
    const push = pusher(ctx, 200);
    const send = (force) => push({ s, h: hits, b: bombs, dead: false, force });
    send(true);
    root.innerHTML = `<div class="wk"><div class="wk-hud"><span id="wkS">0 pts</span><span id="wkI"></span></div>
      <div class="wk-grid">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<button class="wk-h" data-c="${i}"><span class="wk-f"></span><span class="wk-p"></span></button>`).join('')}</div><div class="wk-msg" id="wkMsg"></div></div>`;
    const holes = [...root.querySelectorAll('.wk-h')];
    const activeAt = (cell, ms) => { for (let i = 0; i < pops.length; i++) { const p = pops[i]; if (p.at > ms) break; if (p.cell === cell && ms < p.at + p.life && !hit.has(i)) return i; } return -1; };
    holes.forEach((el) => el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const n = ctx.now(); if (n < g.startedAt || n >= g.endsAt) return;
      const i = activeAt(+el.dataset.c, n - g.startedAt); if (i < 0) return;
      hit.add(i); const p = pops[i], pts = WK_PTS[p.kind];
      s = Math.max(0, s + pts); if (p.kind === 'bomb') bombs++; else hits++; ctx.sfx && ctx.sfx(pts > 0 ? 'ok' : 'bad');
      const tag = el.querySelector('.wk-p'); tag.textContent = (pts > 0 ? '+' : '') + pts; tag.className = 'wk-p show ' + (pts > 0 ? 'good' : 'bad');
      clearTimeout(el._t); el._t = setTimeout(() => { tag.className = 'wk-p'; }, 450);
      send();
    }));
    let raf = 0;
    const loop = () => {
      const n = ctx.now(), ms = n - g.startedAt, msg = root.querySelector('#wkMsg'); if (!msg) return;
      const live = n >= g.startedAt && n < g.endsAt;
      holes.forEach((el, c) => {
        const i = live ? activeAt(c, ms) : -1, f = el.querySelector('.wk-f');
        const p = i >= 0 ? pops[i] : null;
        const key = p ? (p.kind === 'bomb' ? 'bomb' : p.kind === 'gold' ? p.star : 'h' + p.face) : '';
        if (f.dataset.k !== key) { f.dataset.k = key; const src = !p || p.kind === 'bomb' ? '' : p.kind === 'gold' ? (p.star === 'ferb' ? FERB : CHICKIE) : (HEADS.length ? HEADS[p.face % HEADS.length] : '');
          f.innerHTML = !p ? '' : p.kind === 'bomb' ? '<span class="wk-bomb">💣</span>' : src ? `<img alt="" draggable="false" src="${src}">` : `<span class="wk-bomb">${p.kind === 'gold' ? '🤑' : WK_EMOJI[p.face % WK_EMOJI.length]}</span>`; }
        el.classList.toggle('up', !!p); el.classList.toggle('gold', !!p && p.kind === 'gold'); el.classList.toggle('bomb', !!p && p.kind === 'bomb');
      });
      msg.innerHTML = n < g.startedAt ? countdownHtml(g, n) : n >= g.endsAt ? `<span class="title">TIME!<br>${s} pts</span>` : '';
      root.querySelector('#wkS').textContent = s + ' pts';
      root.querySelector('#wkI').textContent = `🎯 ${hits}${bombs ? ` · 💣 ${bombs}` : ''}`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); } };
  },
  draw(cv, l) {
    const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h);
    const H = h - 38, s = (l && l.s) || 0;
    const sz = Math.min((w - 24) / 3, (H - 24) / 3), ox = (w - sz * 3) / 2, oy = (H - sz * 3) / 2;
    ctx.fillStyle = '#3b2a12';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(ox + (i % 3 + 0.5) * sz, oy + (Math.floor(i / 3) + 0.62) * sz, sz * 0.38, sz * 0.18, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
    ctx.font = `400 ${Math.round(Math.min(sz * 1.1, H * 0.42))}px 'Luckiest Guy',Impact`; ctx.fillText(String(s), w / 2, H / 2 - 6);
    ctx.font = `800 ${Math.round(Math.max(12, sz * 0.2))}px Inter,Arial`; ctx.fillText(`🎯${(l && l.h) || 0}${l && l.b ? '  💣' + l.b : ''}`, w / 2, H / 2 + sz * 0.62); ctx.shadowBlur = 0;
  },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key)), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const rate = 0.9 + r() * 1.3, bombRate = 0.05 + r() * 0.15;
    const hits = Math.floor(el * rate), bombs = Math.floor(el * bombRate);
    return { s: Math.max(0, hits * 10 + Math.floor(hits / 9) * 20 - bombs * 20), h: hits, b: bombs, dead: false };
  }
};

/* =========================================================== STEADY HAND */
// A winding tunnel 300 units wide that never ends; the same for everyone.
export function tunnel(seed) {
  const r = rng(seed + 333);
  const f1 = 150 + r() * 80, f2 = 60 + r() * 35, p1 = r() * 6.28, p2 = r() * 6.28;
  const amp = (y) => Math.min(92, 18 + y / 45);
  return {
    cx: (y) => 150 + amp(y) * (0.62 * Math.sin(y / f1 + p1) + 0.38 * Math.sin(y / f2 + p2)) * Math.min(1, y / 300),
    hw: (y) => Math.max(15, 50 - y / 420)
  };
}
const ST = { r: 7, v0: 80, acc: 4 };
const stDist = (el) => (el <= 0 ? 0 : ST.v0 * el + (ST.acc / 2) * el * el);
// on a computer the river sits in the middle of a jungle that fills the whole window. How big one river unit is, and where the river starts
const wideRiver = (w, h) => { const on = document.body.classList.contains('pc') && w > h * 1.1, s = on ? h / 400 : w / 300; return [s, on ? (w - 300 * s) / 2 : 0]; };
function drawTunnel(c, w, h, T, d, x, dead, label) {
  // A canoe paddling up a jungle river. The river is the safe path; the banks are the walls.
  const [s, X0] = wideRiver(w, h), n0 = Math.ceil(X0 / s / 50), dotY = h * 0.74, top = d + dotY / s, bot = d - (h - dotY) / s, stp = 6;
  const sy = (y) => dotY - (y - d) * s;
  c.fillStyle = '#2f6a2a'; c.fillRect(0, 0, w, h); c.save(); c.translate(X0, 0);
  // bank texture: grass tufts that scroll with the river
  c.fillStyle = '#3d8234';
  for (let y = Math.floor(bot / 18) * 18; y <= top + 18; y += 18) for (let k = -n0; k < 6 + n0; k++) { const hx = k < 0 || k > 5 ? k * 50 + hash(String(Math.round(y)) + k) % 50 : (hash(String(Math.round(y)) + k) % 300); c.fillRect(hx * s, sy(y) + (k % 3) * 5 * s, 6 * s, 2 * s); }
  // river
  c.fillStyle = '#1f6f8c'; c.beginPath();
  for (let y = bot; y <= top + stp; y += stp) c.lineTo((T.cx(Math.max(0, y)) - T.hw(Math.max(0, y))) * s, sy(y));
  for (let y = top + stp; y >= bot; y -= stp) c.lineTo((T.cx(Math.max(0, y)) + T.hw(Math.max(0, y))) * s, sy(y));
  c.closePath(); c.fill();
  c.save(); c.clip();
  // current lines flowing toward the canoe
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2 * s;
  for (let y = Math.floor(bot / 22) * 22; y <= top + 22; y += 22) { const yy = y - ((d * 0.6) % 22), cx = T.cx(Math.max(0, yy)), off = ((hash('w' + Math.round(y)) % 60) - 30); c.beginPath(); c.moveTo((cx + off - 8) * s, sy(yy)); c.lineTo((cx + off + 8) * s, sy(yy)); c.stroke(); }
  c.restore();
  // sandy edge, then rocks and trees along the banks
  c.strokeStyle = '#d9b866'; c.lineWidth = 4 * s; c.beginPath();
  for (let y = bot; y <= top + stp; y += stp) c.lineTo((T.cx(Math.max(0, y)) - T.hw(Math.max(0, y))) * s, sy(y));
  c.stroke(); c.beginPath();
  for (let y = bot; y <= top + stp; y += stp) c.lineTo((T.cx(Math.max(0, y)) + T.hw(Math.max(0, y))) * s, sy(y));
  c.stroke();
  for (let y = Math.floor(bot / 40) * 40; y <= top + 40; y += 40) {
    const yy = Math.max(0, y), cx = T.cx(yy), hw = T.hw(yy), hv = hash('t' + y);
    [[-1, 0], [1, 1]].forEach(([side, k]) => { const tx = cx + side * (hw + 14 + ((hv >> (k * 5)) % 40)); if (!X0 && (tx < -20 || tx > 320)) return;
      c.fillStyle = '#1f4f1c'; c.beginPath(); c.arc(tx * s, sy(y) + 3 * s, 15 * s, 0, 7); c.fill();
      c.fillStyle = '#3f9a3c'; c.beginPath(); c.arc(tx * s, sy(y), 13 * s, 0, 7); c.fill();
      c.fillStyle = '#6cc04a'; c.beginPath(); c.arc((tx - 4) * s, sy(y) - 4 * s, 5 * s, 0, 7); c.fill(); });
    for (let k = 1; X0 && k < n0 * 2; k++) { const q = hash('j' + y + '.' + k * 7), sd = k % 2 ? 1 : -1, tx = 150 + sd * (165 + (k >> 1) * 48 + q % 40), ty = sy(y + (q >> 6) % 34), r = 10 + (q >> 3) % 8; if (q % 3 === 0 || Math.abs(tx - cx) < hw + 24) continue;
      c.fillStyle = '#1f4f1c'; c.beginPath(); c.arc(tx * s, ty + 3 * s, (r + 2) * s, 0, 7); c.fill(); c.fillStyle = '#3f9a3c'; c.beginPath(); c.arc(tx * s, ty, r * s, 0, 7); c.fill(); c.fillStyle = '#6cc04a'; c.beginPath(); c.arc((tx - r * 0.3) * s, ty - r * 0.3 * s, r * 0.38 * s, 0, 7); c.fill(); }
    if (hv % 3 === 0) { const rx = cx + (hv % 2 ? -1 : 1) * (hw + 4); c.fillStyle = '#7d847c'; c.beginPath(); c.arc(rx * s, sy(y + 20), 5 * s, 0, 7); c.fill(); }
  }
  // the canoe, pointing along the river
  const dy = 6, ang = Math.atan2(T.cx(d + dy) - T.cx(Math.max(0, d - dy)), 2 * dy);
  c.save(); c.translate(x * s, dotY); c.rotate(ang + (dead ? 0.9 : 0));
  const L = ST.r * 3.1 * s, Wd = ST.r * 1.2 * s;
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(0, L * 0.7, Wd * 1.3, L * 0.35, 0, 0, 7); c.fill();
  c.fillStyle = dead ? '#8a3a2a' : '#a0522d'; c.beginPath(); c.moveTo(0, -L); c.quadraticCurveTo(Wd * 1.6, 0, 0, L); c.quadraticCurveTo(-Wd * 1.6, 0, 0, -L); c.fill();
  c.fillStyle = '#5a2e14'; c.beginPath(); c.moveTo(0, -L * 0.8); c.quadraticCurveTo(Wd * 1.05, 0, 0, L * 0.8); c.quadraticCurveTo(-Wd * 1.05, 0, 0, -L * 0.8); c.fill();
  c.fillStyle = '#ff8a2a'; c.beginPath(); c.arc(0, 0, Wd * 0.55, 0, 7); c.fill();
  c.fillStyle = '#e8b088'; c.beginPath(); c.arc(0, -Wd * 0.25, Wd * 0.35, 0, 7); c.fill();
  c.strokeStyle = '#3b2410'; c.lineWidth = 2 * s; const pa = Math.sin(performance.now() / 180) * 0.5;
  if (!dead) { c.beginPath(); c.moveTo(-Wd * 1.4 * Math.cos(pa), -Wd * 1.4 * Math.sin(pa)); c.lineTo(Wd * 1.4 * Math.cos(pa), Wd * 1.4 * Math.sin(pa)); c.stroke(); }
  c.restore();
  if (dead) { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(x * s, dotY, k * 7 * s, 0, 7); c.stroke(); } }
  c.restore();
  if (label) { c.fillStyle = '#fff'; c.font = '800 ' + (X0 ? 30 : 16) + 'px Inter,Arial'; c.textAlign = 'left'; c.textBaseline = 'top'; c.shadowColor = '#000'; c.shadowBlur = 4; c.fillText(label, 8, 8); c.shadowBlur = 0; }
}
const steady = {
  name: 'Steady Hand', secs: 90,
  play(root, ctx) {
    const g = ctx.game, T = tunnel(g.seed);
    const R = ctx.restore || {};
    let dead = !!R.dead, d = R.d || 0, x = R.d ? T.cx(R.d) : 150, keyDir = 0, frozenAt = dead ? d : null;
    const push = pusher(ctx, 250);
    const meters = () => Math.floor(d / 10);
    const send = (force) => push({ s: meters(), d: Math.round(d), x: Math.round(x), dead, force });
    send(true);
    root.innerHTML = `<div class="st"><canvas id="stCv"></canvas><div class="st-msg" id="stMsg"></div><div class="dim center" style="font-size:14px">Drag anywhere on the river to steer your canoe.</div></div>`;
    const cv = root.querySelector('#stCv');
    let lastX = null;
    cv.addEventListener('pointerdown', (e) => { lastX = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      if (lastX === null) return; e.preventDefault();
      const q = cv.getBoundingClientRect(), k = 1 / wideRiver(q.width, q.height)[0]; x = Math.max(0, Math.min(300, x + (e.clientX - lastX) * k)); lastX = e.clientX;
    });
    const upP = () => { lastX = null; };
    cv.addEventListener('pointerup', upP); cv.addEventListener('pointercancel', upP);
    const kd = (e) => { if (e.code === 'ArrowLeft') keyDir = -1; if (e.code === 'ArrowRight') keyDir = 1; };
    const ku = (e) => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') keyDir = 0; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    let raf = 0, lastT = performance.now();
    const loop = (tt) => {
      const dt = Math.min(0.05, (tt - lastT) / 1000); lastT = tt;
      const n = ctx.now(), msg = root.querySelector('#stMsg'); if (!msg) return;
      const playing = n >= g.startedAt && n < g.endsAt && !dead;
      if (playing) {
        x = Math.max(0, Math.min(300, x + keyDir * 220 * dt));
        const nd = Math.max(d, stDist((n - g.startedAt) / 1000));
        // check the walls along the way so a fast frame can't skip through one
        for (let y = d; y <= nd; y += 4) { if (Math.abs(x - T.cx(y)) + ST.r > T.hw(y)) { dead = true; d = y; ctx.sfx && ctx.sfx('bad'); break; } }
        if (!dead) d = nd;
        send();
      }
      msg.innerHTML = n < g.startedAt ? countdownHtml(g, n) : dead ? `<span class="title" style="color:#ff4b5c">CAPSIZED!<br>${meters()} m</span>` : n >= g.endsAt ? `<span class="title">TIME!<br>${meters()} m</span>` : '';
      const { ctx: c, w, h } = fitCanvas(cv);
      drawTunnel(c, w, h, T, d, x, dead, meters() + ' m');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); } };
  },
  draw(cv, l, g) {
    const { ctx, w, h } = fitCanvas(cv); ctx.clearRect(0, 0, w, h);
    const T = tunnel(g.seed || 1), d = (l && l.d) || 0;
    drawTunnel(ctx, w, h - 38, T, d, l && l.x != null ? l.x : T.cx(d), l && l.dead, '');
  },
  bot(uid, g, now) {
    const r = rng(hash(uid + g.key)), el = (now - g.startedAt) / 1000;
    if (el < 0) return null;
    const crashAt = 8 + r() * 70, t = Math.min(el, crashAt), d = stDist(t), T = tunnel(g.seed || 1);
    return { s: Math.floor(d / 10), d: Math.round(d), x: Math.round(T.cx(d)), dead: el > crashAt };
  }
};

export const SKILL = { redlight, snake, dalgona, memory, clockout, bridge, whack, steady };

/* ======================= HEARTBREAKERS (turn-based shooting) ======================= */
// Shared by the host (decides every shot), the phones (aiming) and the overlay (drawing).
export const HEARTS = {
  W: 680, H: 1080, HR: 30, BR: 6, MAXB: 3,
  // the aim line sways a little by itself, and the power meter runs up and down
  // the sway is about one heart-width either side at the top, however many hearts there are
  wobble: (ms, lay) => Math.min(0.08, Math.max(0.03, lay && lay.sp ? 0.9 * lay.sp / 1030 : 0.06)) * Math.sin((ms / 1000) * Math.PI * 2 * 0.75),
  power: (ms) => { const x = (ms / 650) % 2; return x < 1 ? x : 2 - x; },
  range: (p) => 400 + p * 2600,
  // A tall arena. Everyone shoots from the same spot at the bottom centre; the hearts sit in one row
  // along the top, so every shot is a long one. Misses bounce off the sides and top.
  S: { x: 340, y: 1048 },
  layout(seed, seats) {
    const { W, S } = HEARTS, r = rng(seed + 9091), n = Math.max(1, seats.length);
    const order = seats.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    // an empty gap at each end of the row, so the end hearts don't get extra hits off the side walls
    const sp = W / (n + 2), HR = Math.max(12, Math.min(34, sp * 0.4)), y = HR + 18;
    const hearts = {};
    order.forEach((u, i) => { hearts[u] = { x: sp * (i + 1.5), y }; });
    return { hearts, walls: [], S, HR, sp };
  },
  // Fly a bullet. Returns the path (corner points), who it hit (or null) and how many bounces.
  shoot(lay, alive, from, angle, power) {
    const { W, H, MAXB } = HEARTS, HR = lay.HR || HEARTS.HR;
    const edges = [{ x1: 0, y1: 0, x2: W, y2: 0 }, { x1: W, y1: 0, x2: W, y2: H }, { x1: W, y1: H, x2: 0, y2: H }, { x1: 0, y1: H, x2: 0, y2: 0 }];
    const walls = lay.walls.concat(edges);
    const me = lay.S || HEARTS.S;
    let x = me.x, y = me.y, dx = Math.cos(angle), dy = Math.sin(angle), left = HEARTS.range(power), b = 0, out = false, lastW = -1;
    const pts = [[x, y]];
    const hit = (px, py) => { for (const u of alive) { const h = lay.hearts[u]; if (h && Math.hypot(px - h.x, py - h.y) < HR) return u; } return null; };
    const STEP = 3;
    while (left > 0) {
      const s = Math.min(STEP, left), nx = x + dx * s, ny = y + dy * s;
      // wall crossing on this step?
      let best = null;
      walls.forEach((w, i) => {
        if (i === lastW) return;
        const ex = w.x2 - w.x1, ey = w.y2 - w.y1, den = dx * s * ey - dy * s * ex; if (Math.abs(den) < 1e-9) return;
        const t = ((w.x1 - x) * ey - (w.y1 - y) * ex) / den, u = ((w.x1 - x) * dy * s - (w.y1 - y) * dx * s) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, i, w };
      });
      if (best) {
        x += dx * s * best.t; y += dy * s * best.t; left -= s * best.t; pts.push([x, y]);
        b++; if (b > MAXB) return { pts, hit: null, bounces: b - 1, len: pathLen(pts) };
        const ex = best.w.x2 - best.w.x1, ey = best.w.y2 - best.w.y1, L = Math.hypot(ex, ey), nxn = -ey / L, nyn = ex / L, dot = dx * nxn + dy * nyn;
        dx -= 2 * dot * nxn; dy -= 2 * dot * nyn; lastW = best.i; continue;
      }
      x = nx; y = ny; left -= s;
      const h = hit(x, y); if (h) { pts.push([x, y]); return { pts, hit: h, bounces: b, len: pathLen(pts) }; }
      if (lastW >= 0) lastW = -1;
    }
    pts.push([x, y]);
    return { pts, hit: null, bounces: b, len: pathLen(pts) };
  },
  // where the bullet is `d` units along the path
  along(pts, d) {
    for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay); if (d <= L) return [ax + (bx - ax) * d / L, ay + (by - ay) * d / L, i]; d -= L; }
    const l = pts[pts.length - 1]; return [l[0], l[1], pts.length - 1];
  },
  flyMs: (len) => Math.max(700, Math.min(2600, len / 1.3)),
  // draw walls, an optional bullet trail and aim line (hearts are drawn by the caller)
  draw(ctx, lay, k, o = {}) {
    const { W, H } = HEARTS;
    ctx.save(); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(10,8,30,.72)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ff3d8b'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.strokeStyle = 'rgba(56,225,255,.13)'; ctx.lineWidth = 2; ctx.setLineDash([10, 14]);
    for (let yy = H - 220; yy > 140; yy -= 200) { ctx.beginPath(); ctx.moveTo(20, yy); ctx.lineTo(W - 20, yy); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#38e1ff'; ctx.lineWidth = 10; ctx.shadowColor = '#38e1ff'; ctx.shadowBlur = 14;
    (lay.walls || []).forEach((w) => { ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); });
    ctx.shadowBlur = 0;
    const T = lay.S || HEARTS.S; ctx.fillStyle = '#ffd23f'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(T.x, T.y, 22, Math.PI, 0); ctx.fill(); ctx.fillRect(T.x - 30, T.y, 60, 14); ctx.shadowBlur = 0;
    if (o.aim) { const { x, y, a, len } = o.aim; ctx.setLineDash([14, 12]); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke(); ctx.setLineDash([]); }
    if (o.shot) {
      const { pts, d } = o.shot, [bx, by, seg] = HEARTS.along(pts, d);
      ctx.strokeStyle = 'rgba(255,210,63,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < seg; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(bx, by, HEARTS.BR + 3, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
};
function pathLen(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }

// Styles for the phone engines (injected once).
export const PHONE_CSS = `
.br{position:relative;display:flex;flex-direction:column;gap:10px;flex:1}
.br-hud,.wk-hud{display:flex;justify-content:space-between;font-weight:800;font-size:18px}
.br canvas{width:100%;height:46vh;border-radius:14px}
.br-btns{display:flex;gap:10px}
.br-btn{flex:1;min-height:110px;border-radius:20px;border:0;font:400 30px 'Luckiest Guy',Impact;background:#06364a;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none}
.br-btn:active{background:#01b8e4;color:#001a24}.br-btn:disabled{opacity:.4}
.br-msg,.wk-msg,.st-msg{position:absolute;left:0;right:0;top:22%;text-align:center;font-size:30px;pointer-events:none;text-shadow:0 3px 8px #000}
.br-msg .title,.wk-msg .title,.st-msg .title{display:inline-block;background:#000c;padding:10px 18px;border-radius:16px}
.wk{position:relative;display:flex;flex-direction:column;gap:10px}
.wk-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.wk-h{position:relative;aspect-ratio:1;border-radius:50%;border:0;container-type:inline-size;padding:0;background:radial-gradient(ellipse at 50% 70%,#1a1206 0 45%,#3b2a12 46% 70%,#221707 71%);overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.wk-f{position:absolute;left:0;right:0;bottom:-80%;line-height:1;text-align:center;transition:bottom .08s;pointer-events:none}
.wk-f img{width:74%;height:auto;display:inline-block;image-rendering:auto;-webkit-user-drag:none}
.wk-bomb{font-size:15vw;font-size:58cqw;line-height:1}
.wk-h.up .wk-f{bottom:12%}
.wk-h.gold{box-shadow:0 0 24px #ffd23f}.wk-h.bomb{box-shadow:0 0 24px #ff4b5c}
.wk-p{position:absolute;left:0;right:0;top:4px;font:400 26px 'Luckiest Guy',Impact;opacity:0;pointer-events:none}
.wk-p.show{opacity:1}.wk-p.good{color:#38e08c}.wk-p.bad{color:#ff4b5c}
.st{position:relative;display:flex;flex-direction:column;gap:6px;flex:1}
.st canvas{width:100%;height:62vh;border-radius:14px;touch-action:none}
.co{position:relative;display:flex;flex-direction:column;gap:12px;flex:1}
.co-hud{display:flex;justify-content:space-between;font-weight:800;font-size:18px}
.co-card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px;text-align:center}
.co-mode{font:800 16px Inter;letter-spacing:.1em;color:var(--cyan)}
.co-clock{font:400 72px 'Luckiest Guy',Impact;line-height:1.1;margin:8px 0}
.co-sub{color:var(--dim);font-size:15px;min-height:40px}
.co-btn{flex:1;min-height:170px;border-radius:22px;border:0;font:400 40px 'Luckiest Guy',Impact;background:#06364a;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none}
.co-btn.on{background:#01b8e4;color:#001a24}.co-btn:disabled{opacity:.5}
.co-msg{position:absolute;left:0;right:0;top:30%;text-align:center;pointer-events:none;text-shadow:0 3px 8px #000}
.rl{display:flex;flex-direction:column;gap:12px;flex:1}
.rl-light{border-radius:18px;height:34vh;display:flex;align-items:center;justify-content:center;background:#333;transition:background .15s}
.rl-light.green{background:#1fbf6a}.rl-light.yellow{background:#e0b220}.rl-light.red{background:#e0303f}.rl-light.caught{background:#5a0010}.rl-light.over{background:#222}
.rl-word{font:400 34px 'Luckiest Guy',Impact;color:#fff;text-shadow:0 3px 0 #0006;text-align:center;padding:0 10px}
.rl-track{position:relative;height:26px;border-radius:99px;background:#0b0a14;border:1px solid var(--line);overflow:hidden}
.rl-fill{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#01b8e4,#2fd6ff)}
.rl-flag{position:absolute;right:6px;top:1px}
.rl-stats{display:flex;justify-content:space-between;font-weight:800}
.rl-btn{flex:1;min-height:150px;border-radius:22px;border:0;font:400 40px 'Luckiest Guy',Impact;background:#06364a;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none}
.rl-btn.on{background:#01b8e4;color:#001a24}.rl-btn:disabled{opacity:.4}
.sn{position:relative;display:flex;flex-direction:column;gap:10px;flex:1}
.sn canvas{width:100%;aspect-ratio:1;border-radius:12px;touch-action:none}
.sn-msg,.dg-msg,.mt-msg{position:absolute;left:0;right:0;top:20%;text-align:center;font-size:30px;pointer-events:none;text-shadow:0 3px 8px #000}
.sn-pad{display:flex;flex-direction:column;align-items:center;gap:6px}
.sn-pad div{display:flex;gap:70px}
.sn-pad button{width:72px;height:56px;border-radius:14px;border:1px solid var(--line);background:var(--panel2);color:#fff;font-size:24px;touch-action:none}
.dg{position:relative;flex:1;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.dg canvas{width:100%;aspect-ratio:1;touch-action:none;cursor:crosshair}
.dg-hud,.mt-hud{display:flex;justify-content:space-between;font-weight:800;font-size:18px;padding:6px 2px}
.mt{position:relative;display:flex;flex-direction:column;gap:10px}
.mt-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.mt-t{aspect-ratio:1;border-radius:16px;border:0;background:color-mix(in srgb,var(--c) 22%,#111);touch-action:none}
.mt-t.lit{background:var(--c);box-shadow:0 0 30px var(--c)}
`;
