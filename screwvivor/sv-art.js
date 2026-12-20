// SCREWVIVOR shared art for the island games: beach backdrop, snack items, baskets, cookies and the plate.
// Everything is drawn with canvas paths so it stays sharp at any size. Static layers are cached once.
const W = 360, H = 560;
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lin = (g, x0, y0, x1, y1, stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
const rad = (g, x, y, r0, r1, stops) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; };

/* ---------------------------------------------------------------- palms */
function trunk(g, x0, y0, x1, y1, w0, w1) {
  const cx = (x0 + x1) / 2 + (x1 - x0) * 0.35, cy = (y0 + y1) / 2, N = 16;
  const pt = (u) => { const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u; return [a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1]; };
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, p = pt(u0), q = pt(u1), w = w0 + (w1 - w0) * u0, w2 = w0 + (w1 - w0) * u1;
    const nx = -(q[1] - p[1]), ny = q[0] - p[0], nl = Math.hypot(nx, ny) || 1, ux = nx / nl, uy = ny / nl;
    g.fillStyle = i % 2 ? '#8a6a45' : '#7a5b39';
    g.beginPath(); g.moveTo(p[0] - ux * w / 2, p[1] - uy * w / 2); g.lineTo(q[0] - ux * w2 / 2, q[1] - uy * w2 / 2); g.lineTo(q[0] + ux * w2 / 2, q[1] + uy * w2 / 2); g.lineTo(p[0] + ux * w / 2, p[1] + uy * w / 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,230,180,.25)'; g.beginPath(); g.moveTo(p[0] - ux * w / 2, p[1] - uy * w / 2); g.lineTo(q[0] - ux * w2 / 2, q[1] - uy * w2 / 2); g.lineTo(q[0] - ux * w2 * 0.2, q[1] - uy * w2 * 0.2); g.lineTo(p[0] - ux * w * 0.2, p[1] - uy * w * 0.2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,24,10,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p[0] - ux * w / 2, p[1] - uy * w / 2); g.lineTo(p[0] + ux * w / 2, p[1] + uy * w / 2); g.stroke();
  }
}
function frond(g, x, y, ang, len, sway, dark) {
  const a = ang + sway, dx = Math.cos(a), dy = Math.sin(a), droop = len * 0.45, ex = x + dx * len, ey = y + dy * len + droop;
  const cx = x + dx * len * 0.55, cy = y + dy * len * 0.55 - len * 0.12;
  g.lineCap = 'round';
  const at = (u) => { const m = 1 - u; return [m * m * x + 2 * m * u * cx + u * u * ex, m * m * y + 2 * m * u * cy + u * u * ey]; };
  g.strokeStyle = dark ? '#2a6a2a' : '#3f9a3c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
  for (let i = 1; i <= 13; i++) {
    const u = i / 13.6, p = at(u), q = at(u + 0.04), tx = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, ll = (len * 0.3) * (1 - u * 0.55);
    for (const sd of [-1, 1]) {
      g.strokeStyle = (i + (sd > 0 ? 1 : 0)) % 2 ? (dark ? '#1f5a22' : '#4fb04a') : (dark ? '#2c7a2c' : '#367d34'); g.lineWidth = 2.6 - u * 1.4;
      g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + nx * sd * ll * 0.6 + tx / tl * 4, p[1] + ny * sd * ll * 0.6 + ty / tl * 4 + 2, p[0] + nx * sd * ll * 0.9 + tx / tl * 8, p[1] + ny * sd * ll * 0.9 + ty / tl * 8 + ll * 0.55); g.stroke();
    }
  }
}
function crown(g, x, y, t, ph, scale = 1, flip = 1) {
  const A = [-2.85, -2.45, -2.05, -1.6, -1.15, -0.7, -0.3, 0.1, -3.2];
  A.forEach((a, i) => frond(g, x, y, flip > 0 ? a : Math.PI - a, (62 + (i % 3) * 8) * scale, Math.sin(t * 1.3 + ph + i) * 0.045, i % 2 === 0));
  g.fillStyle = '#4a2c14'; [[-6, 4], [6, 5], [0, 9]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx * scale, y + dy * scale, 7 * scale, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(255,220,170,.35)'; [[-6, 4], [6, 5], [0, 9]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx * scale - 2, y + dy * scale - 2, 2.4 * scale, 0, 7); g.fill(); });
}

/* ---------------------------------------------------------------- beach backdrop */
let BG = null;
function makeBG() {
  const c = mkc(W, H), g = c.getContext('2d'), r = rng(77);
  const HZ = 336, SH = 408;
  g.fillStyle = lin(g, 0, 0, 0, HZ, [[0, '#4aa9e0'], [0.55, '#8fd0f0'], [1, '#dff4f8']]); g.fillRect(0, 0, W, HZ + 2);
  g.fillStyle = rad(g, 292, 96, 6, 120, [[0, 'rgba(255,250,210,.95)'], [0.25, 'rgba(255,236,160,.55)'], [1, 'rgba(255,236,160,0)']]); g.fillRect(150, 0, 210, 240);
  g.fillStyle = '#fff6c4'; g.beginPath(); g.arc(292, 96, 27, 0, 7); g.fill(); g.fillStyle = '#fffbe2'; g.beginPath(); g.arc(288, 92, 20, 0, 7); g.fill();
  /* distant islands */
  g.fillStyle = '#6aa6b4'; g.beginPath(); g.moveTo(40, HZ); g.quadraticCurveTo(80, HZ - 34, 130, HZ - 10); g.quadraticCurveTo(150, HZ - 4, 170, HZ); g.fill();
  g.fillStyle = '#7cb7bf'; g.beginPath(); g.moveTo(190, HZ); g.quadraticCurveTo(225, HZ - 20, 262, HZ); g.fill();
  /* sea */
  g.fillStyle = lin(g, 0, HZ, 0, SH, [[0, '#7fd2e8'], [0.35, '#3fb3d6'], [1, '#1f8db8']]); g.fillRect(0, HZ, W, SH - HZ);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, HZ, W, 2);
  /* sand with a soft shoreline */
  const sand = lin(g, 0, SH - 8, 0, H, [[0, '#f6e4aa'], [0.5, '#e9cf8c'], [1, '#d2ae68']]);
  g.fillStyle = sand; g.beginPath(); g.moveTo(0, SH + 4); for (let x = 0; x <= W; x += 10) g.lineTo(x, SH + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.11) * 1.5); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.fillStyle = 'rgba(120,80,30,.12)'; for (let i = 0; i < 260; i++) g.fillRect(r() * W, SH + 14 + r() * (H - SH), 1.4, 1.4);
  g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 120; i++) g.fillRect(r() * W, SH + 14 + r() * (H - SH), 1.6, 1.2);
  /* ripples in the sand */
  g.strokeStyle = 'rgba(160,120,60,.16)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { const y = SH + 46 + k * 22; g.beginPath(); for (let x = 0; x <= W; x += 8) { const yy = y + Math.sin(x * 0.04 + k * 2) * 2; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
  /* shells and starfish */
  const shell = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 6 * s, y + 3 * s); g.quadraticCurveTo(x, y - 9 * s, x + 6 * s, y + 3 * s); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,70,40,.5)'; g.lineWidth = 1; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y + 3 * s); g.lineTo(x + i * 2.2 * s, y - 4 * s + Math.abs(i) * s); g.stroke(); } };
  shell(120, 540, 1.1, '#f3c8c0'); shell(262, 528, 0.9, '#f8e4d4');
  g.fillStyle = '#ee8a5a'; g.save(); g.translate(318, 536); for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, -9); g.lineTo(0, -13); g.lineTo(3, -9); g.closePath(); g.fill(); } g.restore();
  /* rocks on the right edge of the shore */
  [[330, 418, 20, 12], [30, 424, 14, 8]].forEach(([x, y, rx, ry]) => { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 3, y + ry * 0.6, rx, ry * 0.5, 0, 0, 7); g.fill(); g.fillStyle = lin(g, x, y - ry, x, y + ry, [[0, '#9aa09a'], [1, '#5c615b']]); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x - rx * 0.3, y - ry * 0.35, rx * 0.4, ry * 0.25, -0.4, 0, 7); g.fill(); });
  /* palm trunks (fronds are animated) */
  g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(26, 470, 40, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(338, 484, 38, 8, 0, 0, 7); g.fill();
  trunk(g, 20, 470, 50, 120, 22, 12); trunk(g, 344, 486, 306, 150, 22, 12);
  /* tufts of grass at the trunk bases */
  g.strokeStyle = '#3f8a3a'; g.lineWidth = 2.2; g.lineCap = 'round';
  [[20, 472], [346, 488]].forEach(([x, y]) => { for (let i = -5; i <= 5; i++) { g.strokeStyle = i % 2 ? '#3f8a3a' : '#5fb04a'; g.beginPath(); g.moveTo(x + i * 3, y); g.quadraticCurveTo(x + i * 5, y - 12, x + i * 8, y - 16 + Math.abs(i)); g.stroke(); } });
  return c;
}
const CLOUDS = [[40, 70, 1.0, 5], [190, 40, 0.8, 8], [300, 150, 0.7, 4], [100, 170, 0.6, 6]];
function cloud(g, x, y, s) {
  g.fillStyle = 'rgba(255,255,255,.88)'; [[0, 0, 22], [22, -8, 28], [52, 0, 24], [30, 6, 26], [-16, 6, 16], [70, 8, 14]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(180,210,235,.35)'; g.beginPath(); g.ellipse(x + 30 * s, y + 20 * s, 50 * s, 7 * s, 0, 0, 7); g.fill();
}
export function beachBG(g, t = 0) {
  if (!BG) BG = makeBG();
  g.drawImage(BG, 0, 0);
  const HZ = 336, SH = 408;
  /* clouds drift, wrapping around */
  CLOUDS.forEach(([x, y, s, sp]) => { const xx = ((x + t * sp) % (W + 200)) - 100; cloud(g, xx, y, s); });
  /* a little sailboat and gulls */
  { const bx = ((t * 3 + 60) % (W + 80)) - 40; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(bx, HZ - 2); g.lineTo(bx, HZ - 17); g.lineTo(bx + 11, HZ - 2); g.fill(); g.fillStyle = '#f2b65a'; g.beginPath(); g.moveTo(bx - 2, HZ - 1); g.lineTo(bx + 12, HZ - 1); g.lineTo(bx + 9, HZ + 3); g.lineTo(bx - 1, HZ + 3); g.fill(); }
  g.strokeStyle = 'rgba(40,60,80,.65)'; g.lineWidth = 1.6; g.lineCap = 'round';
  [[0, 0], [28, 10], [-22, 14]].forEach(([dx, dy], i) => { const gx = ((t * 10 + i * 53 + 100) % (W + 120)) - 60 + dx, gy = 214 + dy + Math.sin(t * 1.5 + i) * 6, f = Math.sin(t * 7 + i) * 3; g.beginPath(); g.moveTo(gx - 8, gy - f); g.quadraticCurveTo(gx - 3, gy - 6, gx, gy); g.quadraticCurveTo(gx + 3, gy - 6, gx + 8, gy - f); g.stroke(); });
  /* sea shimmer and rolling waves */
  g.lineWidth = 2;
  for (let k = 0; k < 5; k++) { const y0 = HZ + 14 + k * 14; g.strokeStyle = `rgba(255,255,255,${0.5 - k * 0.07})`; g.beginPath(); for (let x = 0; x <= W; x += 8) { const yy = y0 + Math.sin(x * 0.045 + t * (1.2 + k * 0.15) + k * 1.7) * (1.4 + k * 0.5); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 18; i++) { const sx = (i * 61 + 13) % W, sy = HZ + 6 + ((i * 37) % 60), a = Math.max(0, Math.sin(t * 2.2 + i * 1.9)); if (a > 0.2) { g.globalAlpha = a * 0.8; g.fillRect(sx, sy, 3, 1.4); } } g.globalAlpha = 1;
  /* foam at the water line, washing up and back */
  { const wash = Math.sin(t * 0.9) * 4; g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(0, SH - 4); for (let x = 0; x <= W; x += 6) g.lineTo(x, SH - 2 + wash + Math.sin(x * 0.07 + t * 1.5) * 2.2); g.lineTo(W, SH - 10); g.lineTo(0, SH - 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(0, SH + 2 + wash); for (let x = 0; x <= W; x += 6) g.lineTo(x, SH + 5 + wash * 1.2 + Math.sin(x * 0.06 + t * 1.2 + 1) * 2); g.lineTo(W, SH + 1); g.lineTo(0, SH + 1); g.fill(); }
  /* palm crowns, gently swaying */
  crown(g, 50, 120, t, 0, 1, 1); crown(g, 306, 150, t, 2, 0.95, -1);
}

/* ---------------------------------------------------------------- baskets */
export function basket(g, x, y, w, col, o = {}) {
  /* x,y is the middle of the rim; w is half width */
  const h = w * 1.05;
  g.save(); g.translate(x, y);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  /* back rim */
  g.fillStyle = '#7a5226'; g.beginPath(); g.ellipse(0, 0, w, w * 0.26, 0, 0, 7); g.fill();
  g.fillStyle = '#4a2f14'; g.beginPath(); g.ellipse(0, 1.5, w * 0.88, w * 0.19, 0, 0, 7); g.fill();
  /* body */
  const bp = () => { g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * 0.96, h * 0.95, -w * 0.5, h); g.lineTo(w * 0.5, h); g.quadraticCurveTo(w * 0.96, h * 0.95, w, 0); g.ellipse(0, 0, w, w * 0.26, 0, 0, Math.PI); g.closePath(); };
  bp(); g.fillStyle = lin(g, -w, 0, w, 0, [[0, '#a8773a'], [0.45, '#d4a25a'], [1, '#8a5e2a']]); g.fill();
  g.save(); bp(); g.clip();
  g.strokeStyle = 'rgba(70,40,12,.5)'; g.lineWidth = 1.4;
  for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(0, k * h * 0.2, w * (1 - k * 0.02), w * 0.22, 0, 0, Math.PI); g.stroke(); }
  for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(k * w * 0.2, w * 0.2); g.lineTo(k * w * 0.13, h); g.stroke(); }
  g.fillStyle = 'rgba(255,235,180,.18)'; for (let k = 0; k < 4; k++) for (let j = -4; j <= 4; j++) if ((j + k) % 2 === 0) g.fillRect(j * w * 0.2 - 3, k * h * 0.2 + w * 0.26, 6, 3);
  g.restore();
  /* coloured band for whose basket it is */
  g.fillStyle = col; g.beginPath(); g.ellipse(0, 3, w, w * 0.26, 0, 0, Math.PI); g.lineTo(w * 0.97, 9); g.ellipse(0, 9, w * 0.97, w * 0.24, 0, Math.PI, 0, true); g.closePath(); g.fill();
  /* front rim */
  g.strokeStyle = '#e6b86a'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, w, w * 0.26, 0, 0, Math.PI); g.stroke();
  g.strokeStyle = 'rgba(70,40,12,.55)'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 2, w, w * 0.26, 0, 0, Math.PI); g.stroke();
  g.restore();
}

/* ---------------------------------------------------------------- falling snacks */
const grad = (g, x, y, r0, r1, c0, c1) => rad(g, x, y, r0, r1, [[0, c0], [1, c1]]);
export function snack(g, type, x, y, t = 0, ph = 0, sc = 1.35) {
  g.save(); g.translate(x, y); g.scale(sc, sc); g.lineJoin = 'round'; g.lineCap = 'round';
  const alt = Math.floor(ph * 10) % 2 === 1;
  const spin = type === 'rock' ? Math.sin(t * 3 + ph) * 0.5 : type === 'fish' ? Math.sin(t * 7 + ph) * 0.3 : Math.sin(t * 2.2 + ph) * 0.45;
  /* a soft shadow on the sand below would be wrong mid-air; give a faint motion streak instead */
  g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.ellipse(0, -22, 5, 14, 0, 0, 7); g.fill();
  g.rotate(spin);
  if (type === 'rock') {
    const pts = [[-14, 3], [-11, -8], [-3, -14], [7, -12], [14, -3], [12, 8], [3, 14], [-8, 11]];
    g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath();
    g.fillStyle = grad(g, -5, -6, 2, 22, '#a7ada3', '#43483f'); g.fill(); g.strokeStyle = '#272b26'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(25,28,25,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-2, -12); g.lineTo(1, -4); g.lineTo(-4, 2); g.lineTo(2, 9); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-6, -7, 4, 2.2, -0.6, 0, 7); g.fill();
    /* a grumpy face so kids know to dodge it */
    g.fillStyle = '#ff5b4a'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-2, 2); g.lineTo(-2, 3); g.lineTo(-7, 2); g.fill(); g.beginPath(); g.moveTo(7, 0); g.lineTo(2, 2); g.lineTo(2, 3); g.lineTo(7, 2); g.fill();
    g.fillStyle = '#1b1b1b'; g.fillRect(-4, 8, 8, 2);
    g.restore(); return;
  }
  if (type === 'coco' && !alt || type === 'gold') {
    const G = type === 'gold';
    if (G) { g.shadowColor = '#ffd34a'; g.shadowBlur = 18; }
    g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fillStyle = G ? grad(g, -4, -5, 1, 17, '#fff3a8', '#d28f08') : grad(g, -4, -5, 1, 17, '#b07a40', '#4a2c12'); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = G ? '#8d5f06' : '#2a1707'; g.lineWidth = 2; g.stroke();
    if (!G) { g.strokeStyle = 'rgba(40,22,8,.5)'; g.lineWidth = 1; for (let k = 0; k < 9; k++) { const a = k * 0.72 + 0.4; g.beginPath(); g.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); g.stroke(); } }
    g.fillStyle = G ? '#a96d06' : '#1b0f05'; [[-4, 1], [4, 1], [0, 6]].forEach((q) => { g.beginPath(); g.arc(q[0], q[1], 2.2, 0, 7); g.fill(); });
    g.fillStyle = 'rgba(255,255,255,' + (G ? 0.85 : 0.35) + ')'; g.beginPath(); g.ellipse(-5, -7, 4.5, 2.6, -0.7, 0, 7); g.fill();
    if (G) { g.fillStyle = '#fff'; const tw = Math.sin(t * 9 + ph) * 0.5 + 0.5; g.globalAlpha = tw; [[14, -13], [-15, -9], [13, 13]].forEach((q, i) => { const z = 2 + tw * 3.4 + i * 0.3; g.beginPath(); g.moveTo(q[0], q[1] - z); g.lineTo(q[0] + z * 0.35, q[1]); g.lineTo(q[0], q[1] + z); g.lineTo(q[0] - z * 0.35, q[1]); g.closePath(); g.fill(); }); g.globalAlpha = 1; }
    g.restore(); return;
  }
  if (type === 'coco') {
    /* pineapple */
    g.fillStyle = '#2f8a34'; [-0.9, -0.45, 0, 0.45, 0.9].forEach((a) => { g.save(); g.translate(0, -9); g.rotate(a); g.beginPath(); g.moveTo(-2.5, 0); g.quadraticCurveTo(0, -16, 2.5, 0); g.fill(); g.restore(); });
    g.fillStyle = '#4fb04a'; [-0.5, 0.5].forEach((a) => { g.save(); g.translate(0, -9); g.rotate(a); g.beginPath(); g.moveTo(-1.5, 0); g.quadraticCurveTo(0, -12, 1.5, 0); g.fill(); g.restore(); });
    g.beginPath(); g.ellipse(0, 3, 10.5, 13, 0, 0, 7); g.fillStyle = grad(g, -3, -2, 1, 16, '#ffd25a', '#d8861a'); g.fill(); g.strokeStyle = '#8a5210'; g.lineWidth = 1.8; g.stroke();
    g.save(); g.beginPath(); g.ellipse(0, 3, 10.5, 13, 0, 0, 7); g.clip(); g.strokeStyle = 'rgba(130,70,10,.55)'; g.lineWidth = 1.1;
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * 5 - 9, -10); g.lineTo(k * 5 + 9, 16); g.stroke(); g.beginPath(); g.moveTo(k * 5 + 9, -10); g.lineTo(k * 5 - 9, 16); g.stroke(); }
    g.restore(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-4, -3, 2.6, 5, 0.2, 0, 7); g.fill();
    g.restore(); return;
  }
  if (type === 'banana') {
    g.beginPath(); g.moveTo(-15, -7); g.bezierCurveTo(-13, 11, 6, 16, 16, -2); g.bezierCurveTo(8, 6, -4, 5, -10, -9); g.closePath();
    g.fillStyle = lin(g, 0, -8, 0, 15, [[0, '#fff09a'], [0.5, '#ffd92e'], [1, '#d99a0c']]); g.fill(); g.strokeStyle = '#6e4a06'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -3); g.bezierCurveTo(-7, 7, 3, 10, 10, 2); g.stroke();
    g.strokeStyle = 'rgba(110,74,6,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, -2); g.bezierCurveTo(-4, 8, 4, 8, 11, 0); g.stroke();
    g.fillStyle = '#5a3d12'; g.beginPath(); g.arc(-14, -8, 3.4, 0, 7); g.fill(); g.beginPath(); g.arc(16, -3, 2.8, 0, 7); g.fill();
    g.restore(); return;
  }
  /* fish */
  const tail = Math.sin(t * 12 + ph) * 3;
  g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(8, 0); g.lineTo(20, -9 + tail); g.quadraticCurveTo(16, 0, 20, 9 + tail); g.closePath(); g.fill(); g.strokeStyle = '#a85a10'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-3, -8); g.quadraticCurveTo(2, -16, 8, -7); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(-1, 0, 15, 9, 0, 0, 7); g.fillStyle = lin(g, 0, -9, 0, 9, [[0, '#6fd0ff'], [0.55, '#2f93e0'], [1, '#c9ecff']]); g.fill(); g.strokeStyle = '#175c99'; g.lineWidth = 1.8; g.stroke();
  g.save(); g.beginPath(); g.ellipse(-1, 0, 15, 9, 0, 0, 7); g.clip(); g.strokeStyle = 'rgba(20,80,140,.35)'; g.lineWidth = 1; for (let k = -1; k < 4; k++) for (let j = -2; j <= 2; j++) { g.beginPath(); g.arc(k * 5 + (j % 2) * 2.5, j * 4, 3.2, -0.2, Math.PI + 0.2); g.stroke(); } g.restore();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-8, -2, 3.2, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(-8.6, -2, 1.7, 0, 7); g.fill();
  g.strokeStyle = '#175c99'; g.lineWidth = 1.4; g.beginPath(); g.arc(-13, 3, 3, 0.3, 1.5); g.stroke();
  g.restore();
}

/* ---------------------------------------------------------------- cookies */
export const COOKIE_KINDS = [
  { pts: 1, base: '#e3a95a', edge: '#a8692a', kind: 'chip' },
  { pts: 2, base: '#f6e2b2', edge: '#caa062', kind: 'sprinkle' },
  { pts: 3, base: '#f7b6c8', edge: '#d9709a', kind: 'straw' },
  { pts: 5, base: '#ffd84a', edge: '#c4900c', kind: 'gold' }
];
const bumpy = (g, x, y, R, rot, seed, amp) => {
  const n = 22; g.beginPath();
  for (let i = 0; i <= n; i++) { const a = rot + i / n * Math.PI * 2, b = 1 + amp * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 + seed * 2.3) * 0.5); const px = x + Math.cos(a) * R * b, py = y + Math.sin(a) * R * b; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath();
};
export function cookie(g, c, x, y, s = 1, free = true) {
  const K = COOKIE_KINDS[c.kind], R = c.rad * s, seed = (c.rot || 0) * 3.1 + c.kind;
  /* contact shadow */
  g.fillStyle = 'rgba(40,20,5,.28)'; g.beginPath(); g.ellipse(x + 2.5 * s, y + 5 * s, R * 1.02, R * 0.92, 0, 0, 7); g.fill();
  /* body */
  bumpy(g, x, y, R, c.rot || 0, seed, 0.045); g.fillStyle = rad(g, x - R * 0.3, y - R * 0.35, R * 0.1, R * 1.15, [[0, K.base], [0.7, K.base], [1, K.edge]]); g.fill();
  bumpy(g, x, y, R, c.rot || 0, seed, 0.045); g.strokeStyle = 'rgba(70,35,8,.55)'; g.lineWidth = 1.5 * s; g.stroke();
  g.save(); bumpy(g, x, y, R, c.rot || 0, seed, 0.045); g.clip();
  /* baked rim and tiny cracks */
  g.strokeStyle = 'rgba(110,60,15,.3)'; g.lineWidth = 3 * s; g.beginPath(); g.arc(x, y, R * 0.93, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(90,50,12,.35)'; g.lineWidth = 1 * s; for (let i = 0; i < 3; i++) { const a = (c.rot || 0) + i * 2.1, r0 = R * 0.55, r1 = R * 0.88; g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a + 0.12) * (r0 + r1) / 2, y + Math.sin(a + 0.12) * (r0 + r1) / 2); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); }
  if (K.kind === 'chip') {
    c.dots.forEach(([dx, dy, h], i) => { const px = x + dx * s * 1.05, py = y + dy * s * 1.05, q = (3.2 + h * 1.8) * s; g.fillStyle = '#3a1d0c'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + h * 6, rr = q * (0.8 + ((i + k) % 3) * 0.15); k ? g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr) : g.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } g.closePath(); g.fill(); g.fillStyle = 'rgba(255,225,190,.5)'; g.beginPath(); g.arc(px - q * 0.3, py - q * 0.35, q * 0.28, 0, 7); g.fill(); });
  } else if (K.kind === 'sprinkle') {
    g.fillStyle = '#fff6e6'; bumpy(g, x, y, R * 0.86, (c.rot || 0) + 1, seed + 2, 0.07); g.fill();
    c.dots.forEach(([dx, dy, h], i) => { g.fillStyle = ['#ff5b6b', '#4fb3ff', '#7fe08a', '#ffd34a', '#ff5fd2'][Math.floor(h * 5)]; g.save(); g.translate(x + dx * s * 1.1, y + dy * s * 1.1); g.rotate(h * 8 + i); g.beginPath(); g.moveTo(-3.4 * s, 0); g.lineTo(3.4 * s, 0); g.lineWidth = 2.4 * s; g.strokeStyle = g.fillStyle; g.stroke(); g.restore(); });
  } else if (K.kind === 'straw') {
    g.fillStyle = '#ff7fa8'; bumpy(g, x, y, R * 0.84, (c.rot || 0) + 2, seed + 4, 0.1); g.fill();
    g.fillStyle = '#ff9bbd'; g.beginPath(); g.ellipse(x - R * 0.2, y - R * 0.28, R * 0.45, R * 0.28, -0.5, 0, 7); g.fill();
    c.dots.forEach(([dx, dy, h]) => { g.fillStyle = h > 0.5 ? '#ffffff' : '#ffe6ef'; g.beginPath(); g.ellipse(x + dx * s, y + dy * s, 2.1 * s, 1 * s, h * 6, 0, 7); g.fill(); });
  } else {
    g.fillStyle = rad(g, x - R * 0.25, y - R * 0.3, 1, R, [[0, '#fff7b8'], [1, '#e4a812']]); bumpy(g, x, y, R * 0.88, (c.rot || 0) + 1, seed + 1, 0.05); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.2 * s; g.beginPath(); g.arc(x, y, R * 0.62, 3.5, 4.9); g.stroke();
    g.fillStyle = '#fff'; const z = R * 0.2; g.beginPath(); g.moveTo(x + R * 0.28, y - R * 0.34 - z); g.lineTo(x + R * 0.28 + z * 0.3, y - R * 0.34); g.lineTo(x + R * 0.28, y - R * 0.34 + z); g.lineTo(x + R * 0.28 - z * 0.3, y - R * 0.34); g.closePath(); g.fill();
  }
  /* soft top-left light */
  g.fillStyle = rad(g, x - R * 0.45, y - R * 0.5, 1, R * 0.9, [[0, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(x - R, y - R, R * 2, R * 2);
  if (!free) { g.fillStyle = 'rgba(40,20,6,.42)'; g.fillRect(x - R, y - R, R * 2, R * 2); }
  g.restore();
}

let TBL = null;
export function cookieTable(g, CX, CY, PR) {
  if (!TBL || TBL.k !== CX + ':' + CY + ':' + PR) {
    const c = mkc(W, H), q = c.getContext('2d'), r = rng(11);
    const cols = ['#6a4630', '#5f3f2b', '#6f4a33', '#64422d'];
    for (let y = 0, i = 0; y < H; y += 46, i++) { q.fillStyle = lin(q, 0, y, 0, y + 46, [[0, cols[i % 4]], [1, cols[(i + 1) % 4]]]); q.fillRect(0, y, W, 46); q.fillStyle = 'rgba(30,14,6,.5)'; q.fillRect(0, y + 43, W, 3); q.fillStyle = 'rgba(255,220,170,.09)'; q.fillRect(0, y, W, 2);
      q.strokeStyle = 'rgba(30,14,6,.22)'; q.lineWidth = 1; for (let k = 0; k < 6; k++) { const yy = y + 6 + r() * 32, x0 = r() * W; q.beginPath(); q.moveTo(x0, yy); q.bezierCurveTo(x0 + 60, yy + 3, x0 + 120, yy - 3, x0 + 40 + r() * 160, yy + 1); q.stroke(); }
      const kx = r() * W; q.fillStyle = 'rgba(30,14,6,.35)'; q.beginPath(); q.ellipse(kx, y + 22, 5, 3, 0, 0, 7); q.fill(); }
    q.fillStyle = 'rgba(0,0,0,.34)'; q.beginPath(); q.ellipse(CX + 6, CY + 10, PR + 16, PR + 14, 0, 0, 7); q.fill();
    q.fillStyle = lin(q, CX - PR, CY - PR, CX + PR, CY + PR, [[0, '#ffffff'], [1, '#d9dad2']]); q.beginPath(); q.arc(CX, CY, PR + 14, 0, 7); q.fill();
    q.strokeStyle = '#4f7fb8'; q.lineWidth = 3; q.beginPath(); q.arc(CX, CY, PR + 7, 0, 7); q.stroke(); q.strokeStyle = '#8fb3dc'; q.lineWidth = 1.4; q.beginPath(); q.arc(CX, CY, PR + 2, 0, 7); q.stroke();
    q.fillStyle = rad(q, CX - PR * 0.25, CY - PR * 0.3, 8, PR, [[0, '#fbfbf7'], [1, '#e4e4da']]); q.beginPath(); q.arc(CX, CY, PR - 4, 0, 7); q.fill();
    q.strokeStyle = 'rgba(0,0,0,.08)'; q.lineWidth = 3; q.beginPath(); q.arc(CX, CY, PR - 5, 0.3, 2.4); q.stroke();
    TBL = { k: CX + ':' + CY + ':' + PR, c };
  }
  g.drawImage(TBL.c, 0, 0);
}
