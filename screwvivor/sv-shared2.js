// SCREWVIVOR shared-board challenges, part 2: Quick Draw, Don't Blink,
// Get Off My Island, Bombs Away and Fishy Business. Each has a host half (the referee) and a
// phone half (draws the board, sends this player's moves) and a bot half for testing.
import { W, H, clamp, SFX, tone, mkRng, rrect, sky, local, esc, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 14px "Fredoka",sans-serif';
  const disc = (g, x, y, col, label, a = 1, me = false, r = 13) => {
    g.globalAlpha = a; g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x, y + r * 0.8, r * 0.9, r * 0.35, 0, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.35)'; g.lineWidth = me ? 3 : 2; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.15, r * 0.2, 0, 7); g.arc(x + r * 0.3, y - r * 0.15, r * 0.2, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.1, r * 0.09, 0, 7); g.arc(x + r * 0.3, y - r * 0.1, r * 0.09, 0, 7); g.fill();
    if (label) T(g, label, x, y - r - 8, '700 11px "Fredoka",sans-serif', '#fff'); g.globalAlpha = 1;
  };
  const avOther = (api, g, u, o, y, label, a, size) => { const av = api.av && api.av(u); if (!av) return false; g.globalAlpha = a; const ok = drawAvFor(av, g, o.x, y, size, { flip: !(o.fx > 0), shadow: true }); if (ok && label) T(g, label, o.x, y - size - 6, '700 11px "Fredoka",sans-serif', '#fff'); g.globalAlpha = 1; return ok; };
  const hostPubSoon = (c) => { c.dirty = 1; };
  const flush = (c) => { if (c.dirty && c.now() - (c.lp || 0) > 220) { c.dirty = 0; c.lp = c.now(); c.pub(); } };

  /* ===================================================== QUICK DRAW + DON'T BLINK */
  const reaction = (kind) => {
    const BL = kind === 'dont-blink';
    return {
      host: {
        init(c) {
          const N = clamp(Number(c.o.n) || 8, 3, 20), r = mkRng(hashStr(c.seed + 'qd')); c.waits = []; for (let i = 0; i < N; i++) c.waits.push(2000 + r() * (BL ? 5000 : 4000));
          c.got = {}; c.sum = {}; const g0 = c.startAt + 1800 + c.waits[0]; c.cs = { us: c.us, N, round: 0, phase: 'wait', goAt: g0, endsAt: g0, pts: {}, early: {}, res: null, done: false, got: {} };
        },
        input(c, u, m) {
          const cs = c.cs; if (cs.done || !cs.us.includes(u) || m.r !== cs.round || c.t() < 0 || cs.phase === 'reveal') return;
          if (m.early && !cs.early[u] && c.got[u] == null) { cs.early = Object.assign({}, cs.early, { [u]: 1 }); c.pub(); }
          else if (m.rt != null && !cs.early[u] && c.got[u] == null && c.now() >= cs.goAt - 250) {
            c.got[u] = clamp(Math.round(Number(m.rt)) || 3000, 90, 3000); cs.got = Object.assign({}, cs.got, { [u]: 1 });
            if (cs.us.every((x) => cs.early[x] || c.got[x] != null)) cs.endsAt = Math.min(cs.endsAt, c.now() + 250); c.pub();
          }
        },
        tick(c) {
          const cs = c.cs; if (cs.done || c.now() < cs.endsAt) return;
          if (cs.phase === 'wait') { cs.phase = 'go'; cs.endsAt = Math.min(cs.goAt + 2600, c.now() + 2600); if (cs.us.every((x) => cs.early[x] || c.got[x] != null)) cs.endsAt = c.now() + 250; c.pub(); return; }
          if (cs.phase === 'go') {
            const ord = cs.us.filter((u) => c.got[u] != null).sort((a, b) => c.got[a] - c.got[b]), pts = Object.assign({}, cs.pts), aw = cs.us.length >= 4 ? [3, 2, 1] : [2, 1];
            ord.forEach((u, i) => { if (aw[i]) pts[u] = (pts[u] || 0) + aw[i]; c.sum[u] = (c.sum[u] || 0) + c.got[u]; });
            cs.us.forEach((u) => { if (cs.early[u]) { pts[u] = Math.max(0, (pts[u] || 0) - 1); c.sum[u] = (c.sum[u] || 0) + 3000; } else if (c.got[u] == null) c.sum[u] = (c.sum[u] || 0) + 3000; });
            cs.pts = pts; cs.res = { order: ord.map((u) => ({ u, rt: c.got[u] })), early: Object.keys(cs.early) }; cs.phase = 'reveal'; cs.endsAt = c.now() + 3400; c.pub(); return;
          }
          cs.round++; c.got = {}; cs.got = {}; cs.early = {}; cs.res = null;
          if (cs.round >= cs.N) { cs.done = true; } else { cs.phase = 'wait'; cs.goAt = c.now() + 900 + c.waits[cs.round]; cs.endsAt = cs.goAt; }
          c.pub();
        },
        rank(c) { const cs = c.cs, k = (u) => (cs.pts[u] || 0) + 0.5 * (1 - Math.min(1, ((c.sum || {})[u] || 0) / (cs.N * 3000))); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / (cs.N * 3), done: !!cs.done })); }
      },
      mount(api) {
        const st = { round: -1, lph: '', goSeen: 0, sent: false, early: false, myRt: 0, goAtLocal: 0, shotAt: -9 };
        api.ctrl(`<button class="big" id="qdBtn" style="min-height:96px;width:100%">${BL ? 'GO!' : 'FIRE'}</button>`);
        const phaseNow = (cs) => (cs.phase === 'wait' && api.now() >= (cs.goAt || cs.endsAt) ? 'go' : cs.phase);
        const tap = () => {
          const cs = api.cs(); if (!api.live() || !cs.N || st.sent || cs.done) return;
          const ph = phaseNow(cs);
          if (ph === 'wait') { st.sent = true; st.early = true; api.send({ r: cs.round, early: 1 }); SFX.bad(); }
          else if (ph === 'go') { st.sent = true; st.myRt = Math.max(90, Math.round(api.now() - (cs.goAt || cs.endsAt))); st.shotAt = performance.now(); api.send({ r: cs.round, rt: st.myRt }); SFX.tap(); }
        };
        document.getElementById('qdBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
        api.on('pointerdown', tap); api.key((k) => { if (k === ' ' || k === 'Enter') tap(); });
        /* ---- art, built once ---- */
        const mk = (draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')); return c; };
        const star = (g, x, y, r1, r2, n, rot) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r1 : r2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
        const duelBG = mk((g) => {
          const gr = g.createLinearGradient(0, 0, 0, 340); gr.addColorStop(0, '#4a2a6a'); gr.addColorStop(0.55, '#e0704a'); gr.addColorStop(1, '#ffd27a'); g.fillStyle = gr; g.fillRect(0, 0, W, 340);
          g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(W / 2, 330, 78, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,241,184,.25)'; g.beginPath(); g.arc(W / 2, 330, 110, Math.PI, 0); g.fill();
          g.fillStyle = '#6a3a62'; g.beginPath(); g.moveTo(0, 330); g.lineTo(0, 270); g.lineTo(50, 268); g.lineTo(66, 240); g.lineTo(120, 240); g.lineTo(134, 286); g.lineTo(150, 330); g.fill();
          g.beginPath(); g.moveTo(220, 330); g.lineTo(236, 262); g.lineTo(262, 250); g.lineTo(310, 250); g.lineTo(322, 280); g.lineTo(360, 284); g.lineTo(360, 330); g.fill();
          g.fillStyle = '#8a3f46'; g.beginPath(); g.moveTo(0, 330); g.lineTo(0, 305); g.lineTo(40, 300); g.lineTo(60, 286); g.lineTo(96, 288); g.lineTo(112, 330); g.fill(); g.beginPath(); g.moveTo(250, 330); g.lineTo(270, 300); g.lineTo(300, 296); g.lineTo(330, 306); g.lineTo(360, 306); g.lineTo(360, 330); g.fill();
          const gg = g.createLinearGradient(0, 330, 0, H); gg.addColorStop(0, '#f0c27a'); gg.addColorStop(1, '#b8804a'); g.fillStyle = gg; g.fillRect(0, 330, W, H - 330);
          g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = 350 + i * 22; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 30) g.lineTo(x, y + Math.sin(x / 40 + i) * 3); g.stroke(); }
          const cactus = (x, y, s) => { g.fillStyle = '#2f7a3a'; g.strokeStyle = '#1f5a2a'; g.lineWidth = 2; const r = (a, b, w, h, rad) => { rrect(g, a, b, w, h, rad); g.fill(); g.stroke(); }; r(x - 9 * s, y - 80 * s, 18 * s, 80 * s, 9 * s); r(x - 30 * s, y - 56 * s, 16 * s, 12 * s, 6 * s); r(x - 30 * s, y - 70 * s, 12 * s, 26 * s, 6 * s); r(x + 14 * s, y - 48 * s, 16 * s, 12 * s, 6 * s); r(x + 20 * s, y - 64 * s, 12 * s, 26 * s, 6 * s); };
          cactus(34, 420, 1.1); cactus(330, 398, 0.85);
          g.fillStyle = '#7a5a3a'; for (let i = 0; i < 6; i++) { g.fillRect(14 + i * 66, 368, 6, 34); } g.fillRect(8, 376, W - 16, 5); g.fillRect(8, 390, W - 16, 5);
          g.fillStyle = '#9a8a7a'; [[120, 500, 14], [250, 520, 10], [60, 540, 8]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, 7); g.fill(); });
        });
        let TW = null;
        const outlaw = (g, x, y, h, mode, t) => {
          const u = h / 170; g.save(); g.translate(x, y); g.scale(u, u);
          g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 2, 42, 7, 0, 0, 7); g.fill();
          if (mode === 'fall') g.rotate(Math.min(1, t * 3) * 1.4);
          g.fillStyle = '#2a2230'; g.fillRect(-16, -64, 13, 56); g.fillRect(3, -64, 13, 56); g.fillStyle = '#3a2418'; g.fillRect(-21, -12, 19, 12); g.fillRect(2, -12, 19, 12);
          g.fillStyle = '#7a4426'; g.beginPath(); g.moveTo(-34, -48); g.lineTo(34, -48); g.lineTo(24, -122); g.lineTo(-24, -122); g.closePath(); g.fill();
          g.strokeStyle = '#d99a44'; g.lineWidth = 4; [-90, -74, -58].forEach((yy) => { g.beginPath(); g.moveTo(-28 + (yy + 90) * 0.1, yy); g.lineTo(28 - (yy + 90) * 0.1, yy); g.stroke(); });
          g.fillStyle = '#3a2418'; g.fillRect(-22, -70, 44, 6); g.fillStyle = '#4a2c1c'; rrect(g, -31, -74, 10, 26, 3); g.fill();
          g.fillStyle = '#e0a878'; g.beginPath(); g.arc(0, -136, 17, 0, 7); g.fill();
          g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(-17, -134); g.quadraticCurveTo(0, -112, 17, -134); g.lineTo(17, -128); g.quadraticCurveTo(0, -104, -17, -128); g.closePath(); g.fill();
          g.strokeStyle = '#1a1010'; g.lineWidth = 3; const sq = mode === 'draw' ? 0 : 2; g.beginPath(); g.moveTo(-11, -141 + sq); g.lineTo(-3, -139); g.moveTo(11, -141 + sq); g.lineTo(3, -139); g.stroke();
          g.fillStyle = '#2e1c14'; g.beginPath(); g.ellipse(0, -149, 36, 8, 0, 0, 7); g.fill(); rrect(g, -17, -176, 34, 30, 8); g.fill(); g.fillStyle = '#c8302a'; g.fillRect(-17, -154, 34, 6);
          const tw = mode === 'idle' ? Math.sin(t * 38) * 1.6 : 0;
          g.strokeStyle = '#7a4426'; g.lineCap = 'round';
          if (mode === 'draw') { g.lineWidth = 11; g.beginPath(); g.moveTo(-24, -112); g.lineTo(-66, -112); g.stroke(); g.fillStyle = '#e0a878'; g.beginPath(); g.arc(-68, -112, 6, 0, 7); g.fill(); g.fillStyle = '#4a4a54'; g.fillRect(-92, -120, 28, 9); g.fillRect(-72, -113, 8, 14); g.fillStyle = '#2a2a30'; g.fillRect(-98, -118, 8, 5); }
          else { g.lineWidth = 11; g.beginPath(); g.moveTo(-24, -112); g.lineTo(-30 + tw, -76); g.stroke(); g.fillStyle = '#e0a878'; g.beginPath(); g.arc(-30 + tw, -72, 6, 0, 7); g.fill(); }
          g.lineWidth = 10; g.beginPath(); g.moveTo(24, -112); g.lineTo(30, -72); g.stroke();
          g.restore();
        };
        const flash = (g, x, y, s, a) => { g.save(); g.globalAlpha = a; g.fillStyle = '#fff6b0'; star(g, x, y, 10 * s, 34 * s, 8, 0.2); g.fill(); g.fillStyle = '#ffb030'; star(g, x, y, 6 * s, 20 * s, 8, 0.6); g.fill(); g.restore(); };
        const banner = (g, txt, y, col, sc, rot) => { g.save(); g.translate(W / 2, y); g.rotate(rot || 0); g.scale(sc, sc); g.font = '74px ' + L; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#2a0a0a'; g.strokeText(txt, 0, 0); g.fillStyle = col; g.fillText(txt, 0, 0); g.restore(); };
        /* ---- don't blink: night street + traffic light ---- */
        const streetBG = mk((g) => {
          const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, '#0a1230'); gr.addColorStop(1, '#2a3a6a'); g.fillStyle = gr; g.fillRect(0, 0, W, 420);
          const r = mkRng(77); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; g.fillRect(r() * W, r() * 150, 1.5, 1.5); }
          for (let i = 0; i < 9; i++) { const bx = i * 42 - 6, bh = 90 + r() * 120; g.fillStyle = i % 2 ? '#141c3a' : '#1a2448'; g.fillRect(bx, 420 - bh, 40, bh); for (let wy = 420 - bh + 8; wy < 410; wy += 14) for (let wx = bx + 6; wx < bx + 34; wx += 11) if (r() < 0.45) { g.fillStyle = r() < 0.5 ? '#ffe08a' : '#9ad0ff'; g.fillRect(wx, wy, 6, 8); } }
          g.fillStyle = '#23262e'; g.fillRect(0, 420, W, H - 420); g.fillStyle = '#31353f'; g.fillRect(0, 420, W, 10);
          g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 7; i++) g.fillRect(14 + i * 50, 470, 30, 12);
          g.fillStyle = '#e8e8e8'; g.fillRect(0, 536, W, 6); g.fillStyle = '#ffd34a'; g.fillRect(0, 548, W, 3);
        });
        const LAMPS = [['#ff3b30', '#5a1612'], ['#ffd21f', '#5a4a10'], ['#3a8bff', '#14305a'], ['#2bdc6a', '#0f4a26']];
        const lamp = (g, x, y, i, on, t) => { const [c, d] = LAMPS[i]; if (on) { const gl = g.createRadialGradient(x, y, 4, x, y, 64); gl.addColorStop(0, c + 'cc'); gl.addColorStop(1, c + '00'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 64, 0, 7); g.fill(); } g.fillStyle = '#05060a'; g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill(); g.fillStyle = on ? c : d; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); if (on) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - 7, y - 8, 7, 4, -0.6, 0, 7); g.fill(); } };
        return {
          frame(t, dt) {
            const g = api.g, cs = api.cs(), now = api.now(); if (!cs.N) { sky(g, '#222', '#111'); return; }
            if (cs.round !== st.round) { st.round = cs.round; st.sent = false; st.early = false; st.goSeen = 0; st.myRt = 0; st.lph = ''; st.shotAt = -9; }
            const ph = phaseNow(cs);
            if (ph !== st.lph) { st.lph = ph; if (ph === 'go') { st.goSeen = performance.now(); if (!st.sent) { SFX.good(); tone(1320, 0.18, 'square', 0.05, 1); } } }
            if (cs.done && !api.over()) api.finish();
            const since = st.goSeen ? (performance.now() - st.goSeen) / 1000 : 0, res = cs.phase === 'reveal' ? cs.res : null;
            const rs = res ? { order: res.order || [], early: res.early || [] } : null;
            const first = rs && rs.order.length ? rs.order[0].u : null, tm = performance.now() / 1000;
            if (!BL) {
              g.save(); if (ph === 'go' && since < 0.3 && !st.sent) g.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
              g.drawImage(duelBG, 0, 0);
              {
                const sp = 46, wx = ((tm * sp) % 480) - 60, R = 19, hop = Math.abs(Math.sin(tm * 2.3)) * 9, wy = 512 - hop;
                if (!TW) { TW = []; let q = 7; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a0 = rn() * 6.283, r0 = R * (0.15 + rn() * 0.5), a1 = a0 + (rn() - 0.5) * 3.4, r1 = R * (0.8 + rn() * 0.25), cx = (rn() - 0.5) * R * 1.2, cy = (rn() - 0.5) * R * 1.2; TW.push([a0, r0, a1, r1, cx, cy, rn() < 0.4]); } }
                g.fillStyle = 'rgba(0,0,0,' + (0.22 - hop * 0.012) + ')'; g.beginPath(); g.ellipse(wx, 514, R * (1 - hop * 0.02), 4, 0, 0, 7); g.fill();
                g.save(); g.translate(wx, wy); g.rotate(wx / R); g.lineCap = 'round';
                g.fillStyle = 'rgba(120,88,44,.35)'; g.beginPath(); g.arc(0, 0, R * 0.8, 0, 7); g.fill();
                TW.forEach(([a0, r0, a1, r1, cx, cy, lt]) => { g.strokeStyle = lt ? '#c9a566' : '#8a6a3a'; g.lineWidth = lt ? 1.3 : 1.7; g.beginPath(); g.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); g.quadraticCurveTo(cx, cy, Math.cos(a1) * r1, Math.sin(a1) * r1); g.stroke(); });
                g.strokeStyle = '#6e5230'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R * 0.95, 0.2, 2.4); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.7, 3.4, 5.6); g.stroke();
                g.restore();
              }
              const mode = ph === 'go' ? 'draw' : (rs && first !== api.me && first != null ? 'idle' : 'idle');
              const OX = 270, OY = 440, MX = 92, MY = 440, hh = 176, fell = rs && first === api.me, shotSince = (performance.now() - st.shotAt) / 1000;
              outlaw(g, OX, OY, hh, fell ? 'fall' : (ph === 'go' || (rs && first !== api.me && rs.order.length) ? 'draw' : 'idle'), fell ? Math.min(2, (tm - (st.fallT || (st.fallT = tm)))) : tm);
              if (!fell) st.fallT = 0;
              const pose = st.early ? 'stunned' : (rs && rs.order.length && first !== api.me && rs.order.some((q) => q.u === api.me) === false ? 'lose' : (rs && first !== api.me && rs.order.length ? 'lose' : (st.sent && !st.early ? (shotSince < 0.35 ? 'blaster' : 'recoil') : (ph === 'go' ? 'blaster' : 'neutral'))));
              const ok = drawAv(g, MX, MY, hh, { pose: fell ? 'cheer' : (st.early ? 'stunned' : (rs && first !== api.me && rs.order.length ? 'lose' : (st.sent ? (shotSince < 0.4 ? 'blaster' : 'neutral') : 'neutral'))), flip: true });
              if (!ok) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(MX, MY - 80, 30, 0, 7); g.fill(); }
              if (st.sent && !st.early && shotSince < 0.18) { flash(g, MX + 76, MY - 98, 1 - shotSince * 3, 1 - shotSince * 4); g.strokeStyle = 'rgba(255,240,170,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(MX + 90, MY - 98); g.lineTo(MX + 90 + shotSince * 1100, MY - 98); g.stroke(); T(g, 'BANG!', MX + 120, MY - 150, '34px ' + L, '#fff4a0'); }
              if (ph === 'go' && (!st.sent || shotSince > 0.1) && since < 0.4) flash(g, OX - 108, OY - 118, 1 - since * 2, 1 - since * 2.2);
              if (ph === 'go' && !rs) { const k = Math.min(1, since * 6), bounce = 1 + Math.sin(Math.min(1, since * 5) * 3.14) * 0.35; g.save(); g.translate(OX - 4, OY - 222); g.scale(k * bounce, k * bounce); g.fillStyle = '#2a0a0a'; star(g, 0, 0, 30, 46, 10, tm * 2); g.fill(); g.fillStyle = '#ffd21f'; star(g, 0, 0, 26, 40, 10, tm * 2); g.fill(); T(g, '!', 0, 2, '52px ' + L, '#c0201a'); g.restore();
                g.save(); g.translate(W / 2, 128); g.rotate(tm * 0.8); g.fillStyle = 'rgba(255,225,90,.35)'; star(g, 0, 0, 70, 140, 14, 0); g.fill(); g.restore(); banner(g, 'FIRE!', 128, '#ffe14a', 1 + Math.sin(tm * 16) * 0.05, -0.05); }
              g.restore();
              if (ph === 'wait') { T(g, st.early ? 'Too early!' : 'Steady\u2026', W / 2, 112, '46px ' + L, st.early ? '#ffb0a0' : '#fff'); T(g, st.early ? '-1 point' : 'Wait for the outlaw to draw', W / 2, 152, '700 17px "Fredoka",sans-serif', '#fff'); }
              if (st.sent && !st.early && !rs) T(g, st.myRt + ' ms', W / 2, 208, '38px ' + L, '#fff');
            } else {
              g.drawImage(streetBG, 0, 0);
              const slot = Math.floor(now / 1100), rr = mkRng(hashStr(api.seed + ':s:' + slot + ':' + cs.round)); let decoy = -1; if (ph === 'wait' && rr() < 0.35 && (now % 1100) < 380) decoy = rr() < 0.5 ? 1 : 2;
              g.fillStyle = '#6a6e78'; g.fillRect(W / 2 - 7, 330, 14, 100); g.fillStyle = '#10121a'; rrect(g, W / 2 - 46, 80, 92, 254, 22); g.fill(); g.strokeStyle = '#3a3e4a'; g.lineWidth = 4; g.stroke();
              const goLamp = ph === 'go' || (rs != null); for (let i = 0; i < 4; i++) { const on = i === 0 ? (ph === 'wait' && decoy < 0) || (ph === 'wait' && decoy >= 0 && false) : i === 3 ? ph === 'go' : (ph === 'wait' && decoy === i); lamp(g, W / 2, 118 + i * 62, i, on || (rs && i === 3 && first != null && false), tm); }
              if (ph === 'go') { for (let k = 0; k < 3; k++) { const q = ((since * 1.4 + k / 3) % 1); g.strokeStyle = `rgba(60,255,140,${(1 - q) * 0.7})`; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, 118 + 3 * 62, 26 + q * 120, 0, 7); g.stroke(); }
                const k = Math.min(1, since * 7); g.save(); g.translate(W / 2, 400); g.scale(k, k); g.fillStyle = '#12301e'; rrect(g, -150, -36, 300, 72, 16); g.fill(); g.strokeStyle = '#2bdc6a'; g.lineWidth = 5; g.stroke(); T(g, 'GO! GO! GO!', 0, 2, '40px ' + L, '#7dffae'); g.restore(); }
              if (ph === 'wait') { g.fillStyle = 'rgba(8,12,30,.75)'; rrect(g, 30, 352, W - 60, 66, 14); g.fill(); }
              if (ph === 'wait') T(g, st.early ? 'Too early!' : 'Wait for GREEN', W / 2, 372, '30px ' + L, st.early ? '#ff9a8a' : '#fff');
              if (ph === 'wait') T(g, st.early ? '-1 point' : 'Yellow and blue are fakes', W / 2, 400, '700 15px "Fredoka",sans-serif', 'rgba(255,255,255,.9)');
              if (st.sent && !st.early && !rs) T(g, st.myRt + ' ms', W / 2, 455, '38px ' + L, '#fff');
              const run = st.sent && !st.early && ph === 'go', sx0 = run ? 70 + Math.min(1, (performance.now() - st.shotAt) / 700) * 230 : 70;
              if (run) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(sx0 - 40 - k * 18, 505 - k * 22 + 40); g.lineTo(sx0 - 80 - k * 18, 505 - k * 22 + 40); g.stroke(); } }
              const ok = drawAv(g, sx0, 540, 96, { pose: st.early ? 'stunned' : (run ? 'run1' : (ph === 'go' ? 'crouch' : 'crouch')), flip: true, walk: run ? performance.now() / 70 : null });
              if (!ok) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(sx0, 500, 26, 0, 7); g.fill(); }
            }
            if (rs) {
              g.fillStyle = 'rgba(10,20,30,.72)'; rrect(g, 20, 70, W - 40, 300, 14); g.fill();
              T(g, `Round ${Math.min(cs.round + 1, cs.N)} of ${cs.N}`, W / 2, 92, F, '#f0d48a');
              const rows = rs.order.slice(0, 6); if (!rows.length) T(g, 'Nobody tapped!', W / 2, 200, '24px ' + L, '#fff');
              rows.forEach((r, i) => { const y = 124 + i * 38; T(g, (i + 1) + '. ' + (r.u === api.me ? 'You' : shortName(api.name(r.u))), 40, y, '19px ' + L, r.u === api.me ? '#ffd77a' : '#f6ead0', 'left'); T(g, r.rt + ' ms', W - 40, y, '700 17px "Fredoka",sans-serif', '#fff', 'right'); });
              if (rs.early.length) T(g, 'Jumped the gun: ' + rs.early.slice(0, 3).map((u) => u === api.me ? 'You' : shortName(api.name(u))).join(', '), W / 2, 350, '700 13px "Fredoka",sans-serif', '#ff9a8a');
            }
            T(g, ph === 'wait' && t >= 0 ? `Round ${cs.round + 1} of ${cs.N}` : '', W / 2, 62, F, 'rgba(255,255,255,.75)');
            strip(g, api, cs.pts || {});
          }
        };
      },
      bot(b, sx, send, dt, now) {
        const cs = sx.cs; if (cs.done) return;
        if (cs.phase === 'go' && b.sh.qr !== cs.round) { if (b.sh.qg !== cs.round) { b.sh.qg = cs.round; b.sh.qrt = 230 + Math.random() * 420; b.sh.qat = now() + b.sh.qrt; } else if (now() >= b.sh.qat) { b.sh.qr = cs.round; send({ r: cs.round, rt: Math.round(b.sh.qrt) }); } }
        else if (cs.phase === 'wait' && b.sh.qr !== cs.round && Math.random() < dt * 0.012) { b.sh.qr = cs.round; send({ r: cs.round, early: 1 }); }
      }
    };
  };
  SH['quick-draw'] = reaction('quick-draw');
  SH['dont-blink'] = reaction('dont-blink');

  /* ===================================================== GET OFF MY ISLAND */
  const IS = { CX: 180, CY: 300, R0: 160, RMIN: 44 };
  const isR = (t, limit) => { const t0 = 4, t1 = Math.max(t0 + 5, limit * 0.82); return t < t0 ? IS.R0 : Math.max(IS.RMIN, IS.R0 - (IS.R0 - IS.RMIN) * Math.min(1, (t - t0) / (t1 - t0))); };
  SH['island-push'] = {
    host: {
      init(c) { c.cd = {}; c.out = []; c.cs = { us: c.us, alive: c.us.slice(), out: [], hit: {}, push: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.alive.includes(u) || c.t() < 0) return;
        if (m.out && c.t() > 2) { cs.alive = cs.alive.filter((x) => x !== u); cs.out = cs.out.concat(u); if (cs.us.length > 1 && cs.alive.length <= 1) cs.done = true; c.pub(); return; }
        if (m.push && cs.alive.includes(m.push) && m.push !== u && (c.cd[u] || 0) <= c.now()) {
          c.cd[u] = c.now() + 600; const prev = cs.hit[m.push] || { id: 0 };
          cs.hit = Object.assign({}, cs.hit, { [m.push]: { id: prev.id + 1, dx: clamp(Number(m.dx) || 0, -1, 1), dy: clamp(Number(m.dy) || 0, -1, 1), by: u } });
          cs.push = Object.assign({}, cs.push, { [u]: (cs.push[u] || 0) + 1 }); c.dirty = 1; c.pub();
        }
      },
      tick(c) { const cs = c.cs; if (cs.done) return; if (c.t() >= c.limit - 0.3) { cs.done = true; c.pub(); } },
      rank(c) {
        const cs = c.cs, al = cs.alive.slice().sort((a, b) => (cs.push[b] || 0) - (cs.push[a] || 0)), order = al.concat(cs.out.slice().reverse());
        return order.map((u, i) => ({ u, key: order.length - i, lab: cs.alive.includes(u) ? (cs.done && al.length === 1 ? 'Last one standing' : 'Still on the island') : 'Fell ' + (cs.out.indexOf(u) + 1) + ' of ' + cs.us.length, p: cs.alive.includes(u) ? 0.5 + (cs.done ? 0.5 : 0) : (cs.out.indexOf(u) + 1) / (order.length + 1) * 0.5, done: cs.done && i === 0, fail: !cs.alive.includes(u) }));
      }
    },
    mount(api) {
      const cs0 = api.cs(), us0 = cs0.us || [api.me], idx = Math.max(0, us0.indexOf(api.me)), ang0 = (idx / Math.max(1, us0.length)) * 6.283;
      const me = { x: IS.CX + Math.cos(ang0) * 90, y: IS.CY + Math.sin(ang0) * 90, vx: 0, vy: 0, tx: null, ty: null, fx: 1, fy: 0, cd: 0, lunge: 0, fall: 0, sent: false, hit: 0, stun: 0, shk: 0 };
      const fxs = [], wham = (x, y) => fxs.push({ x, y, l: 0.5 });
      const IR = (() => { const r = mkRng(77), a = { grass: [], flow: [], rock: [] }; for (let i = 0; i < 70; i++) { const an = r() * 6.283, d = Math.sqrt(r()) * (IS.R0 - 18); a.grass.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, s: 0.6 + r() * 0.8, p: r() * 6 }); } for (let i = 0; i < 16; i++) { const an = r() * 6.283, d = 20 + Math.sqrt(r()) * (IS.R0 - 40); a.flow.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, c: ['#ff8fb8', '#fff', '#ffd23a', '#ff6b5b'][i % 4] }); } for (let i = 0; i < 14; i++) { const an = r() * 6.283, d = IS.R0 - 8 + r() * 10; a.rock.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, s: 2 + r() * 3, k: r() < 0.5 }); } return a; })();
      const others = {}; let drag = false; const keys = {}; const ring = [];
      api.ctrl(`<button class="big" id="ipBtn" style="min-height:84px;width:100%">PUSH!</button><p class="note">Drag to move. Push people off before the island shrinks</p>`);
      const alive = () => (api.cs().alive || []).includes(api.me);
      const target = () => { let best = null, bd = 72; Object.keys(others).forEach((u) => { const o = others[u]; if (!o || o.fall || !(api.cs().alive || []).includes(u)) return; const d = Math.hypot(o.x - me.x, o.y - me.y); if (d < bd) { bd = d; best = u; } }); return best; };
      const push = () => {
        if (!api.live() || !alive() || me.cd > 0 || me.fall) return; const best = target();
        if (best) { me.cd = 0.6; me.lunge = 0.28; const o = others[best], d = Math.hypot(o.x - me.x, o.y - me.y) || 1, ux = (o.x - me.x) / d, uy = (o.y - me.y) / d; me.fx = ux; me.fy = uy; me.vx += ux * 200; me.vy += uy * 200; api.send({ push: best, dx: Math.round(ux * 100) / 100, dy: Math.round(uy * 100) / 100 }); SFX.good(); wham(o.x, o.y); o.kvx = ux * 420; o.kvy = uy * 420; o.hid = (o.hid || 0) + 0.5; }
        else { me.cd = 0.3; me.lunge = 0.2; me.vx += me.fx * 120; me.vy += me.fy * 120; SFX.tap(); ring.push({ x: me.x + me.fx * 28, y: me.y + me.fy * 28, l: 0.3 }); }
      };
      document.getElementById('ipBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); push(); });
      api.on('pointerdown', (e) => { drag = true; [me.tx, me.ty] = local(e); }); api.on('pointermove', (e) => { if (drag) [me.tx, me.ty] = local(e); });
      const up = () => { drag = false; me.tx = null; }; api.on('pointerup', up); api.on('pointercancel', up);
      api.key((k) => { keys[k] = 1; if (k === ' ' || k === 'Enter') push(); }); api.keyUp((k) => { keys[k] = 0; });
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) return; const lv = api.lv(), R = isR(Math.max(0, t), api.limit), isAlive = alive();
          if (cs.done && !api.over()) api.finish();
          me.cd = Math.max(0, me.cd - dt); me.lunge = Math.max(0, me.lunge - dt);
          const h = (cs.hit || {})[api.me]; if (h && h.id !== me.hit) { me.hit = h.id; me.vx += h.dx * 640; me.vy += h.dy * 640; me.stun = 0.3; me.shk = 0.3; wham(me.x, me.y); SFX.bad(); }
          me.stun = Math.max(0, me.stun - dt); me.shk = Math.max(0, me.shk - dt); { const b0 = document.getElementById('ipBtn'); if (b0) b0.style.opacity = me.cd > 0 ? 0.5 : 1; }
          if (api.live() && isAlive && !me.fall) {
            let dx = 0, dy = 0; if (keys.ArrowLeft || keys.a) dx -= 1; if (keys.ArrowRight || keys.d) dx += 1; if (keys.ArrowUp || keys.w) dy -= 1; if (keys.ArrowDown || keys.s) dy += 1;
            if (me.tx != null) { const ex = me.tx - me.x, ey = me.ty - me.y, d = Math.hypot(ex, ey); if (d > 6) { dx = ex / d; dy = ey / d; } }
            const m = Math.hypot(dx, dy); if (m) { dx /= m; dy /= m; if (!me.stun) { me.fx = dx; me.fy = dy; } }
            const sp = me.stun ? 0.12 : 1; me.x += dx * 118 * sp * dt + me.vx * dt; me.y += dy * 118 * sp * dt + me.vy * dt; const dec = Math.exp(-3.2 * dt); me.vx *= dec; me.vy *= dec;
            if (Math.hypot(me.x - IS.CX, me.y - IS.CY) > R + 6 && t > 1) { me.fall = 0.0001; if (!me.sent) { me.sent = true; api.send({ out: 1 }); SFX.bad(); } }
          } else if (me.fall) me.fall += dt;
          api.pub({ ix: Math.round(me.x), iy: Math.round(me.y), f: me.fall ? 1 : 0 });
          cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.ix == null) return; const o = others[u] || (others[u] = { x: q.ix, y: q.iy, fall: 0 }); const k = Math.min(1, dt * 10); if (Math.abs(q.ix - o.x) > 1.5) o.fx = q.ix - o.x; o.x += (q.ix - o.x) * k; o.y += (q.iy - o.y) * k; o.fall = (cs.alive || []).includes(u) ? 0 : (o.fall || 0.0001) + dt; });
          /* draw */
          cs.us.forEach((u) => { if (u === api.me) return; const o = others[u]; if (!o) return; const hh = (cs.hit || {})[u]; if (hh) { if (o.hid === undefined) o.hid = hh.id; else if (hh.id > o.hid) { if (!o.kvx) { wham(o.x, o.y); o.kvx = hh.dx * 420; o.kvy = hh.dy * 420; } o.hid = hh.id; } } o.kvx = o.kvx || 0; o.kvy = o.kvy || 0; o.ox = (o.ox || 0) + o.kvx * dt; o.oy = (o.oy || 0) + o.kvy * dt; const dk = Math.exp(-7 * dt), do2 = Math.exp(-2.6 * dt); o.kvx *= dk; o.kvy *= dk; o.ox *= do2; o.oy *= do2; if (Math.abs(o.kvx) < 4) o.kvx = 0; if (Math.abs(o.kvy) < 4) o.kvy = 0; });
          g.save(); if (me.shk > 0) g.translate((Math.random() - 0.5) * 9 * me.shk * 3, (Math.random() - 0.5) * 9 * me.shk * 3);
          /* sea */
          { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#34b3dc'); gr.addColorStop(0.55, '#1b84bd'); gr.addColorStop(1, '#12598f'); g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
            for (let i = 0; i < 12; i++) { const y0 = ((i * 52 + t * 12) % (H + 60)) - 30; g.strokeStyle = `rgba(255,255,255,${0.05 + (i % 3) * 0.02})`; g.lineWidth = 2 + (i % 2); g.beginPath(); for (let x = -10; x <= W + 10; x += 10) { const yy = y0 + Math.sin(x * 0.035 + t * 1.2 + i * 1.7) * 6; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
            const sh = g.createRadialGradient(IS.CX, IS.CY, Math.max(0, R - 10), IS.CX, IS.CY, R + 86); sh.addColorStop(0, 'rgba(150,240,235,.75)'); sh.addColorStop(0.5, 'rgba(90,210,225,.38)'); sh.addColorStop(1, 'rgba(60,180,220,0)'); g.fillStyle = sh; g.beginPath(); g.arc(IS.CX, IS.CY, R + 86, 0, 7); g.fill();
            g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.setLineDash([16, 12]); g.lineDashOffset = -t * 22; g.beginPath(); g.arc(IS.CX, IS.CY, R + 14 + Math.sin(t * 2) * 2.5, 0, 7); g.stroke(); g.lineDashOffset = t * 17; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(IS.CX, IS.CY, R + 26 + Math.sin(t * 1.6 + 1) * 3, 0, 7); g.stroke(); g.setLineDash([]); }
          /* island: wet rim, sand, grass */
          g.fillStyle = 'rgba(0,30,50,.22)'; g.beginPath(); g.arc(IS.CX + 3, IS.CY + 9, R + 9, 0, 7); g.fill();
          { g.fillStyle = '#d9b873'; g.beginPath(); g.arc(IS.CX, IS.CY, R + 8, 0, 7); g.fill(); const sg = g.createRadialGradient(IS.CX, IS.CY, R * 0.5, IS.CX, IS.CY, R + 6); sg.addColorStop(0, '#f4e2a8'); sg.addColorStop(1, '#ecd08c'); g.fillStyle = sg; g.beginPath(); g.arc(IS.CX, IS.CY, R + 4, 0, 7); g.fill();
            const gR = Math.max(4, R - 14), gg = g.createRadialGradient(IS.CX - 20, IS.CY - 24, 10, IS.CX, IS.CY, gR); gg.addColorStop(0, '#86cb5a'); gg.addColorStop(1, '#5c9f3b'); g.fillStyle = gg; g.beginPath(); g.arc(IS.CX, IS.CY, gR, 0, 7); g.fill(); g.strokeStyle = '#4a8a30'; g.lineWidth = 2.5; g.beginPath(); g.arc(IS.CX, IS.CY, gR, 0, 7); g.stroke();
            IR.rock.forEach((k) => { if (k.d > R + 4) return; g.fillStyle = k.k ? '#b8a07a' : '#8c8c94'; g.beginPath(); g.ellipse(IS.CX + k.x, IS.CY + k.y, k.s * 1.3, k.s, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(IS.CX + k.x - 1, IS.CY + k.y - 1, k.s * 0.5, k.s * 0.35, 0, 0, 7); g.fill(); });
            g.lineWidth = 1.6; g.lineCap = 'round'; IR.grass.forEach((k) => { if (k.d > gR - 6) return; g.strokeStyle = '#3f8a2c'; const sw = Math.sin(t * 2 + k.p) * 1.2; g.beginPath(); g.moveTo(IS.CX + k.x - 2, IS.CY + k.y); g.lineTo(IS.CX + k.x - 2 + sw, IS.CY + k.y - 5 * k.s); g.moveTo(IS.CX + k.x + 1, IS.CY + k.y); g.lineTo(IS.CX + k.x + 1 + sw, IS.CY + k.y - 6.5 * k.s); g.stroke(); });
            IR.flow.forEach((k) => { if (k.d > gR - 8) return; g.fillStyle = k.c; g.beginPath(); g.arc(IS.CX + k.x, IS.CY + k.y, 2.4, 0, 7); g.fill(); g.fillStyle = '#ffe36a'; g.beginPath(); g.arc(IS.CX + k.x, IS.CY + k.y, 0.9, 0, 7); g.fill(); }); }
          /* palm tree trunk and shadow (fronds are drawn over the players) */
          { const px = IS.CX, py = IS.CY + 4, sw = Math.sin(t * 1.3) * 3; g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(px + 16, py + 4, 34, 10, 0, 0, 7); g.fill();
            g.lineCap = 'round'; g.strokeStyle = '#6e4a24'; g.lineWidth = 11; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px - 8, py - 34, px + sw * 0.4, py - 70); g.stroke(); g.strokeStyle = '#8b6234'; g.lineWidth = 7; g.beginPath(); g.moveTo(px + 1, py); g.quadraticCurveTo(px - 7, py - 34, px + sw * 0.4 + 1, py - 70); g.stroke();
            g.strokeStyle = 'rgba(60,35,12,.55)'; g.lineWidth = 1.4; for (let i = 1; i < 7; i++) { const f = i / 7, x0 = px - 8 * 2 * f * (1 - f) + sw * 0.4 * f * f, y0 = py - 70 * f + 0; g.beginPath(); g.moveTo(x0 - 5, y0 + 1); g.lineTo(x0 + 5, y0 - 1); g.stroke(); } }
          if (R <= IS.R0 - 1 && cs.alive) { g.strokeStyle = 'rgba(255,90,70,.7)'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(IS.CX, IS.CY, R + 6, 0, 7); g.stroke(); g.setLineDash([]); }
          const draw = (u, o, isMe) => { const fell = o.fall; const sc = fell ? Math.max(0, 1 - fell * 1.6) : 1; if (sc <= 0) return; g.save(); g.translate(o.x, o.y); g.scale(sc, sc); g.rotate(fell ? fell * 6 : 0); g.translate(-o.x, -o.y);
            if (isMe) { const ok = drawAv(g, o.x, o.y + 16, 40, { flip: me.fx > 0 ? false : true, pose: me.lunge ? 'axswing' : undefined, walk: me.vx || me.vy ? 0 : undefined, shadow: true }); if (!ok) disc(g, o.x, o.y, '#ff8a2a', 'You', 1, true, 13); else T(g, 'You', o.x, o.y - 32, '700 11px "Fredoka",sans-serif', '#ffd77a'); }
            else if (!avOther(api, g, u, o, o.y + 16, shortName(api.name(u)), 0.95, 40)) disc(g, o.x, o.y, colOf(cs.us, u), shortName(api.name(u)), 0.95, false, 13); g.restore(); };
          { const tg = target(), list = cs.us.filter((u) => u !== api.me && others[u]).map((u) => ({ u, o: others[u], y: others[u].y + (others[u].oy || 0) })); if (isAlive || me.fall) list.push({ u: api.me, o: me, y: me.y, me: true }); list.sort((a, b) => a.y - b.y);
            list.forEach((e) => { if (e.me) { draw(e.u, me, true); return; } const o = e.o; if (api.live() && isAlive && e.u === tg && !o.fall) { g.strokeStyle = `rgba(255,80,60,${0.55 + 0.35 * Math.sin(t * 9)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(o.x + (o.ox || 0), o.y + (o.oy || 0) + 14, 20, 8, 0, 0, 7); g.stroke(); } draw(e.u, { x: o.x + (o.ox || 0), y: o.y + (o.oy || 0), fall: o.fall, fx: o.fx }, false); }); }
          /* palm fronds */
          { const px = IS.CX, py = IS.CY + 4, sw = Math.sin(t * 1.3) * 3, hx = px + sw * 0.4, hy = py - 70; g.globalAlpha = 0.82; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.3, ln = 46 + (i % 2) * 8, wv = Math.sin(t * 1.8 + i) * 4, ex = hx + Math.cos(a) * ln, ey = hy + Math.sin(a) * ln * 0.55 + 14 + wv; g.fillStyle = i % 2 ? '#2f8f3a' : '#3ea84a'; g.strokeStyle = '#1f6e2c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo((hx + ex) / 2 + Math.sin(a) * 9, (hy + ey) / 2 - 16, ex, ey); g.quadraticCurveTo((hx + ex) / 2 - Math.sin(a) * 9, (hy + ey) / 2 - 4, hx, hy); g.closePath(); g.fill(); g.stroke(); }
            g.globalAlpha = 1; g.fillStyle = '#5a3a1a'; [[-5, 3], [4, 4], [0, 8]].forEach(([dx, dy]) => { g.beginPath(); g.arc(hx + dx, hy + dy, 4.2, 0, 7); g.fill(); }); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(hx - 6, hy + 2, 1.4, 0, 7); g.fill(); }
          fxs.forEach((f) => { f.l -= dt; const a = Math.max(0, f.l * 2), r = 10 + (0.5 - f.l) * 62; g.save(); g.translate(f.x, f.y - 10); g.globalAlpha = Math.min(1, a); g.fillStyle = '#fff3a0'; g.strokeStyle = '#ff7a2a'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 16; i++) { const aa = i / 16 * 6.283, rr = i % 2 ? r * 0.5 : r; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } g.closePath(); g.fill(); g.stroke(); T(g, 'BONK!', 0, 4, '16px "Lilita One",sans-serif', '#c2410c'); g.restore(); }); for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].l <= 0) fxs.splice(i, 1);
          ring.forEach((r) => { r.l -= dt; g.strokeStyle = `rgba(255,255,255,${Math.max(0, r.l * 2)})`; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, 30 * (1 - r.l * 2), 0, 7); g.stroke(); }); for (let i = ring.length - 1; i >= 0; i--) if (ring[i].l <= 0) ring.splice(i, 1);
          g.restore(); const nAl = (cs.alive || []).length; g.fillStyle = 'rgba(10,32,25,.85)'; rrect(g, 8, 8, W - 16, 40, 10); g.fill();
          T(g, t < 0 ? 'Get ready' : `${nAl} left · pushes ${(cs.push || {})[api.me] || 0}`, W / 2, 28, '700 15px "Fredoka",sans-serif', '#f6ead0');
          if (!isAlive && !me.fall && cs.us.includes(api.me)) T(g, 'You fell in! Watching…', W / 2, 520, '22px ' + L, '#ffd77a');
          if (cs.done) T(g, nAl === 1 ? ((cs.alive[0] === api.me ? 'You' : api.name(cs.alive[0])) + ' won!') : 'Time!', W / 2, 520, '26px ' + L, '#ffd77a');
        }
      };
    },
    bot(b, sx, send, dt, now, put) {
      const cs = sx.cs, t = sx.t(); if (cs.done || !(cs.alive || []).includes(b.u) || t < 0) return; const s = b.sh;
      if (!s.i) { const i = cs.us.indexOf(b.u), a = i / cs.us.length * 6.283; s.i = 1; s.x = IS.CX + Math.cos(a) * 90; s.y = IS.CY + Math.sin(a) * 90; s.outAt = sx.limit * (0.25 + Math.random() * 0.7); s.wa = Math.random() * 6; }
      s.wa += (Math.random() - 0.5) * 2 * dt * 3; s.x += Math.cos(s.wa) * 40 * dt; s.y += Math.sin(s.wa) * 40 * dt; const d = Math.hypot(s.x - IS.CX, s.y - IS.CY), R = Math.max(IS.RMIN, isR(t, sx.limit)) - 20; if (d > R) { s.x = IS.CX + (s.x - IS.CX) / d * R; s.y = IS.CY + (s.y - IS.CY) / d * R; }
      if (t > s.outAt && !s.sent) { s.sent = 1; send({ out: 1 }); }
      if (Math.random() < dt * 0.2) { const c2 = cs.alive.filter((u) => u !== b.u); if (c2.length) { const u = c2[Math.floor(Math.random() * c2.length)]; send({ push: u, dx: Math.random() * 2 - 1, dy: Math.random() * 2 - 1 }); } }
      if (!s.pt || now() - s.pt > 150) { s.pt = now(); put({ ix: Math.round(s.x), iy: Math.round(s.y), f: 0 }); }
    }
  };

  /* ===================================================== BOMBS AWAY */
  const BM = { C: 9, R: 11, T: 40, OY: 66, FUSE: 2000, FLAME: 650 };
  function bmLayout(seed, us) {
    const r = mkRng(hashStr(seed + ':bm')), pill = new Set(), block = new Set(), free = [];
    for (let y = 0; y < BM.R; y++) for (let x = 0; x < BM.C; x++) { if (x % 2 === 1 && y % 2 === 1) pill.add(y * BM.C + x); else free.push([x, y]); }
    const sh = free.slice(); for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
    const spawn = {}, taken = []; us.forEach((u) => { let need = 4, pick = null; while (!pick && need >= 0) { pick = sh.find((c) => !taken.includes(c) && taken.every((o) => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) >= need)); need--; } pick = pick || sh[taken.length]; taken.push(pick); spawn[u] = pick; });
    free.forEach(([x, y]) => { if (r() < 0.58) block.add(y * BM.C + x); });
    taken.forEach(([x, y]) => { [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { block.delete((y + dy) * BM.C + x + dx); }); });
    return { pill, block, spawn };
  }
  const bmFlames = (lay, gone, x, y, bombsAt) => {
    const cells = [[x, y]], hit = []; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { for (let k = 1; k <= 2; k++) { const cx = x + dx * k, cy = y + dy * k; if (cx < 0 || cy < 0 || cx >= BM.C || cy >= BM.R) break; const id = cy * BM.C + cx; if (lay.pill.has(id)) break; cells.push([cx, cy]); if (lay.block.has(id) && !gone.has(id)) { hit.push(id); break; } } });
    return { cells, hit };
  };
  SH['bombs-away'] = {
    host: {
      init(c) { c.lay = bmLayout(c.seed, c.us); c.bid = 0; c.deadAt = {}; c.cs = { us: c.us, gone: [], bombs: [], expl: [], alive: c.us.slice(), out: [], kills: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.alive.includes(u) || c.t() < 0) return;
        if (m.bomb) { const x = clamp(Math.floor(Number(m.bomb[0])), 0, BM.C - 1), y = clamp(Math.floor(Number(m.bomb[1])), 0, BM.R - 1), id = y * BM.C + x;
          if (c.lay.pill.has(id) || (c.lay.block.has(id) && !cs.gone.includes(id)) || cs.bombs.some((b) => b.u === u || (b.x === x && b.y === y))) return;
          cs.bombs = cs.bombs.concat({ id: ++c.bid, x, y, u, at: c.now() }); c.pub(); }
        else if (m.dead) { const e = cs.expl.find((q) => q.id === m.dead); if (!e) return; cs.alive = cs.alive.filter((x) => x !== u); cs.out = cs.out.concat(u); if (e.u !== u) cs.kills = Object.assign({}, cs.kills, { [e.u]: (cs.kills[e.u] || 0) + 1 }); if (cs.us.length > 1 && cs.alive.length <= 1) cs.done = true; c.pub(); }
      },
      tick(c) {
        const cs = c.cs; if (cs.done) return; const now = c.now(); let changed = false;
        let due = cs.bombs.filter((b) => now - b.at >= BM.FUSE);
        if (due.length) {
          let bombs = cs.bombs.slice(), gone = new Set(cs.gone), expl = cs.expl.slice(), q = due.slice();
          while (q.length) { const b = q.shift(); if (!bombs.includes(b)) continue; bombs = bombs.filter((x) => x !== b); const f = bmFlames(c.lay, gone, b.x, b.y); f.hit.forEach((id) => gone.add(id)); expl.push({ id: ++c.bid, cells: f.cells, at: now, u: b.u });
            bombs.forEach((o) => { if (f.cells.some(([x, y]) => x === o.x && y === o.y)) q.push(o); }); }
          cs.bombs = bombs; cs.gone = [...gone]; cs.expl = expl; changed = true;
        }
        const keep = cs.expl.filter((e) => now - e.at < 3500); if (keep.length !== cs.expl.length) { cs.expl = keep; changed = true; }
        if (c.t() >= c.limit - 0.3) { cs.done = true; changed = true; }
        if (changed) c.pub();
      },
      rank(c) {
        const cs = c.cs, al = cs.alive.slice().sort((a, b) => (cs.kills[b] || 0) - (cs.kills[a] || 0)), order = al.concat(cs.out.slice().reverse());
        return order.map((u, i) => ({ u, key: order.length - i + (cs.kills[u] || 0) * 0.01, lab: cs.alive.includes(u) ? (cs.done && al.length === 1 ? 'Last one standing' : 'Alive') : 'Blown up ' + (cs.out.indexOf(u) + 1) + ' of ' + cs.us.length, p: cs.alive.includes(u) ? 0.5 + (cs.done ? 0.5 : 0) : (cs.out.indexOf(u) + 1) / (order.length + 1) * 0.5, done: cs.done && i === 0, fail: !cs.alive.includes(u) }));
      }
    },
    mount(api) {
      let lay = null, key = ''; const me = { x: 0, y: 0, dir: null, cd: 0, dead: 0, sent: 0, face: 1 }; const others = {}; const seenE = {}; let inited = false;
      api.ctrl(`<div style="display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(2,50px);gap:6px;justify-content:center"><span></span><button id="bmU">▲</button><span></span><button id="bmL">◀</button><button id="bmD">▼</button><button id="bmR">▶</button></div><button class="big" id="bmB" style="width:100%;margin-top:6px">Drop bomb</button>`);
      [['bmU', [0, -1]], ['bmL', [-1, 0]], ['bmD', [0, 1]], ['bmR', [1, 0]]].forEach(([id, d]) => { const el = document.getElementById(id); const on = (e) => { e.preventDefault(); me.dir = d; }; const off = () => { if (me.dir === d) me.dir = null; }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off); });
      const alive = () => (api.cs().alive || []).includes(api.me);
      const bomb = () => { const cs = api.cs(); if (!api.live() || !alive() || (cs.bombs || []).some((b) => b.u === api.me)) return; api.send({ bomb: [me.x, me.y] }); SFX.drop(); };
      document.getElementById('bmB').addEventListener('pointerdown', (e) => { e.preventDefault(); bomb(); });
      const kmap = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      api.key((k) => { if (kmap[k]) me.dir = kmap[k]; if (k === ' ' || k === 'Enter') bomb(); }); api.keyUp((k) => { if (kmap[k] && me.dir === kmap[k]) me.dir = null; });
      let sx0 = 0, sy0 = 0; api.on('pointerdown', (e) => { [sx0, sy0] = local(e); }); api.on('pointerup', (e) => { const [x, y] = local(e), dx = x - sx0, dy = y - sy0; if (Math.hypot(dx, dy) > 24) { me.dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; me.step = 1; } });
      const blocked = (cs, x, y) => { if (x < 0 || y < 0 || x >= BM.C || y >= BM.R) return true; const id = y * BM.C + x; return lay.pill.has(id) || (lay.block.has(id) && !(cs.gone || []).includes(id)); };
      const cx = (x) => x * BM.T + BM.T / 2, cy = (y) => BM.OY + y * BM.T + BM.T / 2;
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(), now = api.now(); if (!cs.us) return;
          if (!lay) { lay = bmLayout(api.seed, cs.us); const sp = lay.spawn[api.me] || [0, 0]; me.x = sp[0]; me.y = sp[1]; }
          if (cs.done && !api.over()) api.finish();
          const isAlive = alive(); me.cd -= dt;
          if (api.live() && isAlive) {
            if (me.dir && me.cd <= 0) { const nx = me.x + me.dir[0], ny = me.y + me.dir[1]; if (me.dir[0]) me.face = me.dir[0]; if (!blocked(cs, nx, ny)) { me.x = nx; me.y = ny; me.cd = 0.13; } else me.cd = 0.05; if (me.step) { me.step = 0; me.dir = null; } }
            (cs.expl || []).forEach((e) => { if (now - e.at < BM.FLAME && now >= e.at - 200 && e.cells.some(([x, y]) => x === me.x && y === me.y) && me.sent !== e.id) { me.sent = e.id; api.send({ dead: e.id }); SFX.bad(); } });
          }
          api.pub({ gx: me.x, gy: me.y });
          const lv = api.lv(); cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.gx == null) return; const o = others[u] || (others[u] = { x: cx(q.gx), y: cy(q.gy) }); if (Math.abs(cx(q.gx) - o.x) > 1.5) o.fx = cx(q.gx) - o.x; o.x += (cx(q.gx) - o.x) * Math.min(1, dt * 14); o.y += (cy(q.gy) - o.y) * Math.min(1, dt * 14); });
          (cs.expl || []).forEach((e) => { if (!seenE[e.id]) { seenE[e.id] = 1; SFX.bad && tone(120, 0.2, 'sawtooth', 0.08, 0.6); } });
          sky(g, '#2a3a2a', '#1a2a1a');
          for (let y = 0; y < BM.R; y++) for (let x = 0; x < BM.C; x++) { const id = y * BM.C + x, X = x * BM.T, Y = BM.OY + y * BM.T; g.fillStyle = (x + y) % 2 ? '#5a8a4a' : '#528244'; g.fillRect(X, Y, BM.T, BM.T);
            if (lay.pill.has(id)) { g.fillStyle = '#6a6a72'; g.fillRect(X + 2, Y + 2, BM.T - 4, BM.T - 4); g.fillStyle = '#8a8a92'; g.fillRect(X + 2, Y + 2, BM.T - 4, 7); }
            else if (lay.block.has(id) && !(cs.gone || []).includes(id)) { g.fillStyle = '#9a6a3a'; g.fillRect(X + 3, Y + 3, BM.T - 6, BM.T - 6); g.strokeStyle = '#6a4220'; g.lineWidth = 2; g.strokeRect(X + 5, Y + 5, BM.T - 10, BM.T - 10); g.beginPath(); g.moveTo(X + 5, Y + 5); g.lineTo(X + BM.T - 5, Y + BM.T - 5); g.moveTo(X + BM.T - 5, Y + 5); g.lineTo(X + 5, Y + BM.T - 5); g.stroke(); } }
          (cs.bombs || []).forEach((b) => { const left = (BM.FUSE - (now - b.at)) / 1000, pulse = 1 + Math.sin(now / (left < 0.8 ? 40 : 110)) * 0.1; g.fillStyle = '#16161a'; g.beginPath(); g.arc(cx(b.x), cy(b.y) + 2, 13 * pulse, 0, 7); g.fill(); g.fillStyle = '#555'; g.beginPath(); g.arc(cx(b.x) - 4, cy(b.y) - 3, 4, 0, 7); g.fill(); g.strokeStyle = '#ffd34a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx(b.x) + 4, cy(b.y) - 9); g.lineTo(cx(b.x) + 9, cy(b.y) - 16); g.stroke(); g.fillStyle = '#ff6a2a'; g.beginPath(); g.arc(cx(b.x) + 9, cy(b.y) - 16, 3 + Math.sin(now / 50), 0, 7); g.fill(); });
          (cs.expl || []).forEach((e) => { const age = now - e.at; if (age > BM.FLAME || age < -200) return; const a = 1 - age / BM.FLAME; e.cells.forEach(([x, y]) => { g.fillStyle = `rgba(255,${120 + Math.floor(a * 100)},40,${0.55 + a * 0.4})`; g.fillRect(x * BM.T + 3, BM.OY + y * BM.T + 3, BM.T - 6, BM.T - 6); g.fillStyle = `rgba(255,240,160,${a * 0.8})`; g.fillRect(x * BM.T + 11, BM.OY + y * BM.T + 11, BM.T - 22, BM.T - 22); }); });
          cs.us.forEach((u) => { if (u === api.me) return; const o = others[u]; if (!o || !(cs.alive || []).includes(u)) return; if (!avOther(api, g, u, o, o.y + 14, shortName(api.name(u)).slice(0, 7), 0.95, 38)) disc(g, o.x, o.y - 2, colOf(cs.us, u), shortName(api.name(u)).slice(0, 7), 0.95, false, 13); });
          if (isAlive) { const ok = drawAv(g, cx(me.x), cy(me.y) + 16, 38, { flip: me.face > 0 ? false : true, shadow: true }); if (!ok) disc(g, cx(me.x), cy(me.y) - 2, '#ff8a2a', 'You', 1, true, 13); else T(g, 'You', cx(me.x), cy(me.y) - 22, '700 10px "Fredoka",sans-serif', '#ffd77a'); }
          g.fillStyle = 'rgba(10,32,25,.88)'; rrect(g, 8, 8, W - 16, 48, 10); g.fill(); const nAl = (cs.alive || []).length;
          T(g, t < 0 ? 'Get ready' : isAlive ? `${nAl} alive · kills ${(cs.kills || {})[api.me] || 0}` : 'You are out: watching', W / 2, 24, '700 15px "Fredoka",sans-serif', isAlive ? '#7fe08a' : '#ff6b5b'); T(g, 'One bomb at a time. Blocks hide the way.', W / 2, 44, '600 12px "Fredoka",sans-serif', '#bcd4c6');
          if (cs.done) T(g, nAl === 1 ? ((cs.alive[0] === api.me ? 'You' : api.name(cs.alive[0])) + ' won!') : 'Time!', W / 2, 300, '34px ' + L, '#ffd77a');
        }
      };
    },
    bot(b, sx, send, dt, now, put) {
      const cs = sx.cs; if (cs.done || !(cs.alive || []).includes(b.u) || sx.t() < 0) return; const s = b.sh;
      if (!s.lay) { s.lay = bmLayout(sx.seed, cs.us); const sp = s.lay.spawn[b.u] || [0, 0]; s.x = sp[0]; s.y = sp[1]; s.cd = 0.5 + Math.random(); }
      const lay = s.lay, gone = new Set(cs.gone || []), blocked = (x, y) => x < 0 || y < 0 || x >= BM.C || y >= BM.R || lay.pill.has(y * BM.C + x) || (lay.block.has(y * BM.C + x) && !gone.has(y * BM.C + x));
      (cs.expl || []).forEach((e) => { if (now() - e.at < BM.FLAME && e.cells.some(([x, y]) => x === s.x && y === s.y) && s.de !== e.id) { s.de = e.id; send({ dead: e.id }); } });
      s.cd -= dt; if (s.cd <= 0) {
        s.cd = 0.3 + Math.random() * 0.15;
        const danger = new Set(); (cs.bombs || []).forEach((bb) => { bmFlames(lay, gone, bb.x, bb.y).cells.forEach(([x, y]) => danger.add(y * BM.C + x)); }); (cs.expl || []).forEach((e) => { if (now() - e.at < 900) e.cells.forEach(([x, y]) => danger.add(y * BM.C + x)); });
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], here = s.y * BM.C + s.x;
        if (danger.has(here)) { /* run to the nearest safe cell */ const seen = new Map([[here, null]]), q = [[s.x, s.y]]; let goal = null; while (q.length && !goal) { const [x, y] = q.shift(); for (const [dx, dy] of dirs) { const nx = x + dx, ny = y + dy, id = ny * BM.C + nx; if (blocked(nx, ny) || seen.has(id)) continue; seen.set(id, [x, y]); if (!danger.has(id)) { goal = [nx, ny]; break; } q.push([nx, ny]); } } if (goal) { let cur = goal, prev = seen.get(goal[1] * BM.C + goal[0]); while (prev && !(prev[0] === s.x && prev[1] === s.y)) { cur = prev; prev = seen.get(cur[1] * BM.C + cur[0]); } s.x = cur[0]; s.y = cur[1]; } }
        else { const opts = dirs.filter(([dx, dy]) => !blocked(s.x + dx, s.y + dy) && !danger.has((s.y + dy) * BM.C + s.x + dx)); if (opts.length && Math.random() < 0.8) { const [dx, dy] = opts[Math.floor(Math.random() * opts.length)]; s.x += dx; s.y += dy; }
          const near = dirs.some(([dx, dy]) => { const id = (s.y + dy) * BM.C + s.x + dx; return lay.block.has(id) && !gone.has(id); }) || cs.us.some((u) => u !== b.u && (sx.liveOf && 0));
          if ((near || Math.random() < 0.05) && !(cs.bombs || []).some((bb) => bb.u === b.u) && Math.random() < 0.5) send({ bomb: [s.x, s.y] }); }
      }
      if (!s.pt || now() - s.pt > 150) { s.pt = now(); put({ gx: s.x, gy: s.y }); }
    }
  };

  /* ===================================================== FISHY BUSINESS */
  const FY_T = [{ n: 'minnow', pts: 1, k: 1, col: '#9ad0e8', w: 12 }, { n: 'perch', pts: 2, k: 2, col: '#8fcf6a', w: 16 }, { n: 'bass', pts: 4, k: 3, col: '#e0b040', w: 20 }, { n: 'golden', pts: 10, k: 6, col: '#ffd34a', w: 22 }, { n: 'boot', pts: -3, k: 1, col: '#7a5a3a', w: 14 }];
  function fyFish(seed, N, L) {
    const r = mkRng(hashStr(seed + ':fy')), out = []; let tt = 0.6;
    while (tt < L - 2) { const k = r(), ty = k < 0.42 ? 0 : k < 0.7 ? 1 : k < 0.86 ? 2 : k < 0.9 ? 3 : 4, dir = r() < 0.5 ? 1 : -1, v = 34 + r() * 40 - (ty === 3 ? 6 : 0);
      out.push({ i: out.length, t: tt, y: 120 + r() * 320, dir, v, ty, ph: r() * 6 }); tt += (1.0 / (1 + N * 0.35)) * (0.6 + r() * 0.8) + 0.25; }
    return out;
  }
  const fyPos = (f, t) => { const d = t - f.t; return { x: f.dir > 0 ? -30 + f.v * d : W + 30 - f.v * d, y: f.y + Math.sin(d * 2 + f.ph) * 8 }; };
  SH['fishy-business'] = {
    host: {
      init(c) { c.fish = fyFish(c.seed, c.us.length, c.limit); c.cs = { us: c.us, pts: {}, hook: {}, done: {}, caught: {} }; },
      input(c, u, m) {
        const cs = c.cs, f = c.fish[m.c]; if (!f || !cs.us.includes(u) || c.t() < 0 || cs.done[f.i] != null) return;
        const h = cs.hook[f.i], ty = FY_T[f.ty];
        if (h) { if (h.u !== u) return; h.n++; if (h.n >= ty.k) { const hook = Object.assign({}, cs.hook); delete hook[f.i]; cs.hook = hook; cs.done = Object.assign({}, cs.done, { [f.i]: u }); cs.pts = Object.assign({}, cs.pts, { [u]: Math.max(0, (cs.pts[u] || 0) + ty.pts) }); if (ty.pts > 0) (c.at = c.at || {})[u] = c.now(); cs.caught = Object.assign({}, cs.caught, { [u]: (cs.caught[u] || 0) + 1 }); c.pub(); } else { cs.hook = Object.assign({}, cs.hook, { [f.i]: h }); c.dirty = 1; } return; }
        if (Object.values(cs.hook).some((x) => x.u === u)) return;
        const t = c.t(), p = fyPos(f, t); if (t < f.t || p.x < -8 || p.x > W + 8) return;
        if (ty.k === 1) { cs.done = Object.assign({}, cs.done, { [f.i]: u }); cs.pts = Object.assign({}, cs.pts, { [u]: Math.max(0, (cs.pts[u] || 0) + ty.pts) }); if (ty.pts > 0) (c.at = c.at || {})[u] = c.now(); cs.caught = Object.assign({}, cs.caught, { [u]: (cs.caught[u] || 0) + 1 }); }
        else cs.hook = Object.assign({}, cs.hook, { [f.i]: { u, x: Math.round(p.x), y: Math.round(p.y), n: 1, exp: c.now() + 3600 } });
        c.pub();
      },
      tick(c) { const cs = c.cs, now = c.now(); let ch = false; Object.keys(cs.hook).forEach((i) => { if (now > cs.hook[i].exp) { const hook = Object.assign({}, cs.hook); delete hook[i]; cs.hook = hook; cs.done = Object.assign({}, cs.done, { [i]: 0 }); ch = true; } }); if (ch) c.pub(); flush(c); },
      rank(c) { const cs = c.cs, k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / 40, done: false })); }
    },
    mount(api) {
      let fish = null, nF = 0; const pops = [], seen = {}; let lastTap = 0;
      api.ctrl(`<p class="note">Tap a fish to hook it. Big fish take more taps. Don't hook the boots!</p>`);
      api.on('pointerdown', (e) => {
        const cs = api.cs(); if (!fish || !api.live() || api.over()) return; const [x, y] = local(e), t = api.t();
        const mineH = Object.keys(cs.hook || {}).find((i) => cs.hook[i].u === api.me);
        if (mineH != null) { if (Math.hypot(x - cs.hook[mineH].x, y - cs.hook[mineH].y) < 70) { api.send({ c: Number(mineH) }); SFX.tap(); lastTap = performance.now(); } return; }
        let best = null, bd = 34; fish.forEach((f) => { if (t < f.t || (cs.done || {})[f.i] != null || (cs.hook || {})[f.i]) return; const p = fyPos(f, t); if (p.x < -8 || p.x > W + 8) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = f; } });
        if (best) { api.send({ c: best.i }); SFX.tap(); } else SFX.bad && 0;
      });
      const drawFish = (g, f, x, y, dir, col, hooked, shake) => {
        const ty = FY_T[f.ty], w = ty.w; g.save(); g.translate(x + (shake || 0), y); g.scale(dir, 1);
        if (ty.n === 'boot') { g.fillStyle = '#7a5a3a'; g.fillRect(-8, -12, 12, 20); g.fillRect(-8, 4, 22, 8); g.fillStyle = '#4a3220'; g.fillRect(-8, 10, 22, 3); g.restore(); return; }
        g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, w, w * 0.55, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-w + 2, 0); g.lineTo(-w - 10, -9 + Math.sin(performance.now() / 120 + f.ph) * 3); g.lineTo(-w - 10, 9 + Math.sin(performance.now() / 120 + f.ph) * 3); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(2, w * 0.18, w * 0.7, w * 0.2, 0, 0, 7); g.fill();
        if (ty.n === 'bass') { g.fillStyle = 'rgba(0,0,0,.2)'; for (let k = -1; k <= 1; k++) g.fillRect(k * 6 - 1, -w * 0.5, 3, w * 0.9); }
        if (ty.n === 'golden') { g.strokeStyle = '#fff4b0'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, w + 3, w * 0.55 + 3, 0, 0, 7); g.stroke(); }
        g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.55, -w * 0.12, 3.2, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(w * 0.6, -w * 0.12, 1.6, 0, 7); g.fill(); g.restore(); };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(), now = api.now(); if (!cs.us) return; if (!fish || nF !== cs.us.length) { nF = cs.us.length; fish = fyFish(api.seed, nF, api.limit); }
          Object.keys(cs.done || {}).forEach((i) => { if (seen[i]) return; seen[i] = 1; const u = cs.done[i], f = fish[i]; if (!f || !u) return; const p = fyPos(f, Math.min(t, f.t + 40)), ty = FY_T[f.ty]; if (u === api.me) { pops.push({ x: ((cs.hook || {})[i] || {}).x || p.x, y: 200, txt: (ty.pts > 0 ? '+' : '') + ty.pts, c: ty.pts > 0 ? '#ffd77a' : '#ff6b5b', l: 1 }); ty.pts > 0 ? SFX.good() : SFX.bad(); } });
          sky(g, '#2a8ab8', '#0c3a5a'); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = 70 + i * 55 + Math.sin(t + i) * 4; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 30) g.lineTo(x, y + Math.sin(x / 30 + t * 1.5 + i) * 3); g.stroke(); }
          g.fillStyle = 'rgba(58,150,70,.55)'; [[40, 100], [300, 180], [120, 470], [260, 520]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 18, 0.3, 6.0); g.lineTo(x, y); g.fill(); });
          if (t >= 0) fish.forEach((f) => { if (t < f.t || (cs.done || {})[f.i] != null) return; const h = (cs.hook || {})[f.i]; if (h) return; const p = fyPos(f, t); if (p.x < -35 || p.x > W + 35) return; drawFish(g, f, p.x, p.y, f.dir, FY_T[f.ty].col, false, 0); });
          Object.keys(cs.hook || {}).forEach((i) => { const h = cs.hook[i], f = fish[i], ty = FY_T[f.ty], mine = h.u === api.me, left = Math.max(0, (h.exp - now) / 3600);
            g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(h.x, 0); g.lineTo(h.x, h.y - 10); g.stroke();
            drawFish(g, f, h.x, h.y, f.dir, ty.col, true, Math.sin(now / 35) * 3); g.strokeStyle = colOf(cs.us, h.u); g.lineWidth = 4; g.beginPath(); g.arc(h.x, h.y, 34, -1.57, -1.57 + 6.283 * (h.n / ty.k)); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, 38, -1.57, -1.57 + 6.283 * left); g.stroke();
            T(g, mine ? `TAP! ${h.n}/${ty.k}` : shortName(api.name(h.u)), h.x, h.y - 50, '700 14px "Fredoka",sans-serif', mine ? '#ffd77a' : '#fff'); });
          pops.forEach((p) => { p.l -= dt; p.y -= 40 * dt; g.globalAlpha = Math.max(0, p.l); T(g, p.txt, p.x, p.y, '26px ' + L, p.c); g.globalAlpha = 1; }); for (let i = pops.length - 1; i >= 0; i--) if (pops[i].l <= 0) pops.splice(i, 1);
          strip(g, api, cs.pts || {});
          g.fillStyle = 'rgba(10,32,25,.8)'; rrect(g, W / 2 - 150, H - 40, 300, 30, 9); g.fill(); T(g, 'minnow 1 · perch 2 · bass 4 · golden 10 · boot -3', W / 2, H - 25, '600 12px "Fredoka",sans-serif', '#f6ead0');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, t = sx.t(), s = b.sh; if (t < 0) return; if (!sx.fish) return;
      const mine = Object.keys(cs.hook || {}).find((i) => cs.hook[i].u === b.u);
      if (mine != null) { if (now() > (s.tapAt || 0)) { s.tapAt = now() + 180 + Math.random() * 220; send({ c: Number(mine) }); } return; }
      if (now() < (s.next || 0)) return; s.next = now() + 700 + Math.random() * 1400;
      const opts = sx.fish.filter((f) => t >= f.t && cs.done[f.i] == null && !cs.hook[f.i] && f.ty !== 4 && (() => { const p = fyPos(f, t); return p.x > 10 && p.x < W - 10; })());
      if (opts.length) send({ c: opts[Math.floor(Math.random() * opts.length)].i });
    }
  };
}
