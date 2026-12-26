// SCREWVIVOR shared-board challenges, part 2: Quick Draw, Don't Blink,
// Get Off My Island, Bombs Away and Fishy Business. Each has a host half (the referee) and a
// phone half (draws the board, sends this player's moves) and a bot half for testing.
import { scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe } from './sv-paint.js';
import { W, H, clamp, SFX, tone, mkRng, rrect, sky, local, esc, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; const z = parseFloat((/([\d.]+)px/.exec(font) || [0, 14])[1]); if (z >= 10 && col !== '#102') { g.lineJoin = 'round'; g.lineWidth = Math.max(2.4, z * 0.17); g.strokeStyle = 'rgba(22,12,6,.8)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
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
        const lamp = (g, x, y, i, on, t) => { const [c, d] = LAMPS[i]; if (on) { const gl = g.createRadialGradient(x, y, 4, x, y, 64); gl.addColorStop(0, c + 'cc'); gl.addColorStop(1, c + '00'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 64, 0, 7); g.fill(); } ball(g, x, y, 23, on ? c : d); if (on) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } };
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
              scene(g, 'street', 0, '#12163a');
              const slot = Math.floor(now / 1100), rr = mkRng(hashStr(api.seed + ':s:' + slot + ':' + cs.round)); let decoy = -1; if (ph === 'wait' && rr() < 0.35 && (now % 1100) < 380) decoy = rr() < 0.5 ? 1 : 2;
              spr(g, 'traffic', W / 2, 84); const goLamp = ph === 'go' || (rs != null); for (let i = 0; i < 4; i++) { const on = i === 0 ? (ph === 'wait' && decoy < 0) || (ph === 'wait' && decoy >= 0 && false) : i === 3 ? ph === 'go' : (ph === 'wait' && decoy === i); lamp(g, W / 2, 118 + i * 62, i, on || (rs && i === 3 && first != null && false), tm); }
              if (ph === 'go') { for (let k = 0; k < 3; k++) { const q = ((since * 1.4 + k / 3) % 1); g.strokeStyle = `rgba(60,255,140,${(1 - q) * 0.7})`; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, 118 + 3 * 62, 26 + q * 120, 0, 7); g.stroke(); }
                const k = Math.min(1, since * 7); g.save(); g.translate(W / 2, 400); g.scale(k, k); panel(g, -150, -36, 300, 72, 16); g.strokeStyle = '#2bdc6a'; g.lineWidth = 4; rrect(g, -147, -33, 294, 66, 14); g.stroke(); T(g, 'GO! GO! GO!', 0, 2, '40px ' + L, '#7dffae'); g.restore(); }
              if (ph === 'wait') { panel(g, 30, 352, W - 60, 66, 14); }
              if (ph === 'wait') T(g, st.early ? 'Too early!' : 'Wait for GREEN', W / 2, 372, '30px ' + L, st.early ? '#ff9a8a' : '#fff');
              if (ph === 'wait') T(g, st.early ? '-1 point' : 'Yellow and blue are fakes', W / 2, 400, '700 15px "Fredoka",sans-serif', 'rgba(255,255,255,.9)');
              if (st.sent && !st.early && !rs) T(g, st.myRt + ' ms', W / 2, 455, '38px ' + L, '#fff');
              const run = st.sent && !st.early && ph === 'go', sx0 = run ? 70 + Math.min(1, (performance.now() - st.shotAt) / 700) * 230 : 70;
              if (run) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(sx0 - 40 - k * 18, 505 - k * 22 + 40); g.lineTo(sx0 - 80 - k * 18, 505 - k * 22 + 40); g.stroke(); } }
              const ok = drawAv(g, sx0, 540, 96, { pose: st.early ? 'stunned' : (run ? 'run1' : (ph === 'go' ? 'crouch' : 'crouch')), flip: true, walk: run ? performance.now() / 70 : null });
              if (!ok) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(sx0, 500, 26, 0, 7); g.fill(); }
            }
            if (rs) {
              panel(g, 20, 70, W - 40, 300, 14);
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
  /* The host runs one little physics world for everybody: walking, bumping, shoves and falling in. Every phone runs the same rules for
     its own player so moving feels instant, then eases onto what the host says. A shove is judged by the host, where everybody really is. */
  const IS = { CX: 180, CY: 300, R0: 160, RMIN: 44, BODY: 14, WALK: 122 };
  const isR = (t, limit) => { const t0 = 4, t1 = Math.max(t0 + 5, limit * 0.82); return t < t0 ? IS.R0 : Math.max(IS.RMIN, IS.R0 - (IS.R0 - IS.RMIN) * Math.min(1, (t - t0) / (t1 - t0))); };
  /* p: {x, y, vx, vy (being thrown), wx, wy (own legs), st (stunned for)} */
  const isStep = (p, dx, dy, dt) => { p.st = Math.max(0, (p.st || 0) - dt); const m = Math.hypot(dx, dy) || 1, k = 1 - Math.exp(-13 * dt), sp = IS.WALK * (p.st > 0 ? 0.12 : 1) * Math.min(1, m); p.wx = (p.wx || 0) + (dx / m * sp - (p.wx || 0)) * k; p.wy = (p.wy || 0) + (dy / m * sp - (p.wy || 0)) * k; p.x += (p.wx + p.vx) * dt; p.y += (p.wy + p.vy) * dt; const d = Math.exp(-3.5 * dt); p.vx *= d; p.vy *= d; };
  const isSpot = (us, u) => { const i = Math.max(0, us.indexOf(u)), a = (i / Math.max(1, us.length)) * 6.283; return { x: IS.CX + Math.cos(a) * 96, y: IS.CY + Math.sin(a) * 96, vx: 0, vy: 0, wx: 0, wy: 0, st: 0 }; };
  const CD = 0.6, LUNGE = 0.22, REACH = 43, AIM = 88;
  /* who would a shove go at: the closest one that is not behind you */
  const isAim = (x, y, fx, fy, list) => { let best = null, bs = 1e9; list.forEach((o) => { const X = o.x - x, Y = o.y - y, d = Math.hypot(X, Y) || 1; if (d > AIM) return; const c = (X * fx + Y * fy) / d; if (c < -0.25 && d > 34) return; const s = d * (1.35 - 0.35 * c); if (s < bs) { bs = s; best = o; } }); return best; };
  const isRead = (cs, u) => { const i = (cs.us || []).indexOf(u), q = cs.p; return q && i >= 0 && q[i * 5 + 4] != null ? { x: q[i * 5], y: q[i * 5 + 1], vx: q[i * 5 + 2], vy: q[i * 5 + 3], k: q[i * 5 + 4] } : null; };
  /* the island and the sea, for the phone and the stream */
  const IR = (() => { const r = mkRng(77), a = { grass: [], flow: [], rock: [] }; for (let i = 0; i < 70; i++) { const an = r() * 6.283, d = Math.sqrt(r()) * (IS.R0 - 18); a.grass.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, s: 0.6 + r() * 0.8, p: r() * 6 }); } for (let i = 0; i < 16; i++) { const an = r() * 6.283, d = 20 + Math.sqrt(r()) * (IS.R0 - 40); a.flow.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, c: ['#ff8fb8', '#fff', '#ffd23a', '#ff6b5b'][i % 4] }); } for (let i = 0; i < 14; i++) { const an = r() * 6.283, d = IS.R0 - 8 + r() * 10; a.rock.push({ x: Math.cos(an) * d, y: Math.sin(an) * d, d, s: 2 + r() * 3, k: r() < 0.5 }); } return a; })();
  const isSea = (g, x0, y0, w, h, R, t) => { const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#34b3dc'); gr.addColorStop(0.55, '#1b84bd'); gr.addColorStop(1, '#12598f'); g.fillStyle = gr; g.fillRect(x0 - 20, y0 - 20, w + 40, h + 40);
    for (let i = 0; i < Math.ceil(h / 47); i++) { const yy0 = y0 + ((i * 52 + t * 12) % (h + 60)) - 30; g.strokeStyle = `rgba(255,255,255,${0.05 + (i % 3) * 0.02})`; g.lineWidth = 2 + (i % 2); g.beginPath(); for (let x = x0 - 10; x <= x0 + w + 12; x += 12) { const yy = yy0 + Math.sin(x * 0.035 + t * 1.2 + i * 1.7) * 6; x <= x0 - 10 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
    const sh = g.createRadialGradient(IS.CX, IS.CY, Math.max(0, R - 10), IS.CX, IS.CY, R + 86); sh.addColorStop(0, 'rgba(150,240,235,.75)'); sh.addColorStop(0.5, 'rgba(90,210,225,.38)'); sh.addColorStop(1, 'rgba(60,180,220,0)'); g.fillStyle = sh; g.beginPath(); g.arc(IS.CX, IS.CY, R + 86, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.setLineDash([16, 12]); g.lineDashOffset = -t * 22; g.beginPath(); g.arc(IS.CX, IS.CY, R + 14 + Math.sin(t * 2) * 2.5, 0, 7); g.stroke(); g.lineDashOffset = t * 17; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(IS.CX, IS.CY, R + 26 + Math.sin(t * 1.6 + 1) * 3, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(0,30,50,.22)'; g.beginPath(); g.arc(IS.CX + 3, IS.CY + 9, R + 9, 0, 7); g.fill();
    g.fillStyle = '#d9b873'; g.beginPath(); g.arc(IS.CX, IS.CY, R + 8, 0, 7); g.fill(); const sg = g.createRadialGradient(IS.CX, IS.CY, R * 0.5, IS.CX, IS.CY, R + 6); sg.addColorStop(0, '#f4e2a8'); sg.addColorStop(1, '#ecd08c'); g.fillStyle = sg; g.beginPath(); g.arc(IS.CX, IS.CY, R + 4, 0, 7); g.fill();
    const gR = Math.max(4, R - 14), gg = g.createRadialGradient(IS.CX - 20, IS.CY - 24, 10, IS.CX, IS.CY, gR); gg.addColorStop(0, '#86cb5a'); gg.addColorStop(1, '#5c9f3b'); g.fillStyle = gg; g.beginPath(); g.arc(IS.CX, IS.CY, gR, 0, 7); g.fill(); g.strokeStyle = '#4a8a30'; g.lineWidth = 2.5; g.beginPath(); g.arc(IS.CX, IS.CY, gR, 0, 7); g.stroke();
    IR.rock.forEach((k) => { if (k.d > R + 4) return; g.fillStyle = k.k ? '#b8a07a' : '#8c8c94'; g.beginPath(); g.ellipse(IS.CX + k.x, IS.CY + k.y, k.s * 1.3, k.s, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(IS.CX + k.x - 1, IS.CY + k.y - 1, k.s * 0.5, k.s * 0.35, 0, 0, 7); g.fill(); });
    g.lineWidth = 1.6; g.lineCap = 'round'; IR.grass.forEach((k) => { if (k.d > gR - 6) return; g.strokeStyle = '#3f8a2c'; const sw = Math.sin(t * 2 + k.p) * 1.2; g.beginPath(); g.moveTo(IS.CX + k.x - 2, IS.CY + k.y); g.lineTo(IS.CX + k.x - 2 + sw, IS.CY + k.y - 5 * k.s); g.moveTo(IS.CX + k.x + 1, IS.CY + k.y); g.lineTo(IS.CX + k.x + 1 + sw, IS.CY + k.y - 6.5 * k.s); g.stroke(); });
    IR.flow.forEach((k) => { if (k.d > gR - 8) return; g.fillStyle = k.c; g.beginPath(); g.arc(IS.CX + k.x, IS.CY + k.y, 2.4, 0, 7); g.fill(); g.fillStyle = '#ffe36a'; g.beginPath(); g.arc(IS.CX + k.x, IS.CY + k.y, 0.9, 0, 7); g.fill(); });
    if (R <= IS.R0 - 1) { g.strokeStyle = 'rgba(255,90,70,.7)'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(IS.CX, IS.CY, R + 6, 0, 7); g.stroke(); g.setLineDash([]); } };
  const isBonk = (g, f, dt) => { f.l -= dt; const a = Math.max(0, f.l * 2), r = 8 + (0.5 - f.l) * 40; g.save(); g.translate(f.x, f.y - 10); g.globalAlpha = Math.min(1, a); g.fillStyle = '#fff3a0'; g.strokeStyle = '#ff7a2a'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 16; i++) { const aa = i / 16 * 6.283, rr = i % 2 ? r * 0.5 : r; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } g.closePath(); g.fill(); g.stroke(); T(g, 'BONK!', 0, 2, '11px "Lilita One",sans-serif', '#c2410c'); g.restore(); };
  /* follow the others: a little ahead of the last news, eased so nobody jumps. V: memory */
  const isFollow = (V, cs, u, now, dt) => { const q = isRead(cs, u), o = V[u] || (V[u] = {}), alive = (cs.alive || []).includes(u); if (!q) return null; if (o.x == null) { o.x = q.x; o.y = q.y; } const age = clamp((now - (cs.pt || now)) / 1000, 0, 0.16), k = 1 - Math.exp(-(Math.hypot(q.vx, q.vy) > 90 ? 20 : 13) * dt), tx = q.x + q.vx * age, ty = q.y + q.vy * age; if (!o.fall && Math.hypot(tx - o.x, ty - o.y) > 150) { o.x = tx; o.y = ty; } const px = o.x; if (!o.fall || o.fall < 0.25) { o.x += (tx - o.x) * k; o.y += (ty - o.y) * k; } const vx = (o.x - px) / Math.max(dt, 0.001); if (Math.abs(vx) > 14 && !(o.hurt > 0)) o.fx = vx; o.mv = Math.hypot(q.vx, q.vy) > 12; o.hurt = Math.max(0, (o.hurt || 0) - dt); o.lg = Math.max(0, (o.lg || 0) - dt); o.fall = alive ? 0 : (o.fall || 0.0001) + dt; return o; };
  /* new shoves since the last look. f(target, hit) */
  const isNews = (V, cs, f) => { const H2 = cs.hit || {}; if (!V.hid) { V.hid = {}; Object.keys(H2).forEach((u) => { V.hid[u] = H2[u].id; }); return; } Object.keys(H2).forEach((u) => { if ((V.hid[u] || 0) !== H2[u].id) { V.hid[u] = H2[u].id; f(u, H2[u]); } }); };
  SH['island-push'] = {
    pubMs: 80, tickMs: 45,
    host: {
      init(c) { c.lg = {}; c.kn = {}; c.cs = { us: c.us, alive: c.us.slice(), out: [], hit: {}, push: {}, p: [], pt: 0, done: false }; this.pack(c, Object.fromEntries(c.us.map((u) => [u, isSpot(c.us, u)]))); },
      pack(c, B) { const cs = c.cs; cs.p = [].concat(...cs.us.map((u) => { const b = B[u] || isSpot(cs.us, u), k = (c.kn || {})[u]; return [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.vx + (b.wx || 0)), Math.round(b.vy + (b.wy || 0)), k ? Math.round(k.k + c.now() - k.at) : 0]; })); cs.pt = c.now(); },
      bodies(c) { const cs = c.cs; if (!c.B || c.Bs !== c.seed) { c.Bs = c.seed; c.B = {}; cs.us.forEach((u) => { const q = isRead(cs, u), s = isSpot(cs.us, u); c.B[u] = q ? Object.assign(s, { x: q.x, y: q.y }) : s; }); } return c.B; },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.alive.includes(u) || c.t() < 0 || !m.push) return; c.cd = c.cd || {}; c.lg = c.lg || {}; if ((c.cd[u] || 0) > c.now()) return; const B = this.bodies(c), b = B[u]; if (b.st > 0.12) return; c.cd[u] = c.now() + CD * 1000 - 120;
        let fx = clamp(Number(m.dx) || 0, -1, 1), fy = clamp(Number(m.dy) || 0, -1, 1), d = Math.hypot(fx, fy); if (d < 0.1) { fx = 1; fy = 0; d = 1; } fx /= d; fy /= d; const o = isAim(b.x, b.y, fx, fy, cs.alive.filter((v) => v !== u).map((v) => B[v])); if (o) { const X = o.x - b.x, Y = o.y - b.y, q = Math.hypot(X, Y) || 1; fx = X / q; fy = Y / q; } b.vx += fx * 200; b.vy += fy * 200; c.lg[u] = { fx, fy, l: LUNGE, h: {} };
      },
      tick(c) {
        const cs = c.cs; if (cs.done) return; const n = c.now(), t = c.t(), B = this.bodies(c), lv = c.lv ? c.lv() : {}; c.kn = c.kn || {}; c.lg = c.lg || {}; let el = clamp((n - (c.lt || n)) / 1000, 0, 0.3); c.lt = n;
        cs.us.forEach((u) => { const q = lv[u]; if (q && q.k != null && (!c.kn[u] || c.kn[u].k !== q.k)) c.kn[u] = { k: q.k, at: n }; });
        if (t < 0) { this.pack(c, B); return; } const R = isR(t, c.limit), late = (IS.R0 - R) / (IS.R0 - IS.RMIN);
        while (el > 0.0005) { const h = Math.min(el, 1 / 60); el -= h; const A = cs.alive;
          A.forEach((u) => { const q = lv[u] || {}, fresh = c.kn[u] && n - c.kn[u].at < 1500; isStep(B[u], fresh ? clamp(Number(q.dx) || 0, -100, 100) / 100 : 0, fresh ? clamp(Number(q.dy) || 0, -100, 100) / 100 : 0, h); });
          /* nobody can stand inside somebody else: walking into people leans on them */
          for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = B[A[i]], b = B[A[j]], X = b.x - a.x, Y = b.y - a.y, d = Math.hypot(X, Y) || 0.01, o = IS.BODY * 2 - d; if (o <= 0) continue; const ux = X / d, uy = Y / d; a.x -= ux * o / 2; a.y -= uy * o / 2; b.x += ux * o / 2; b.y += uy * o / 2; const rv = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy; if (rv < 0) { const q = -rv * 0.6; a.vx -= ux * q; a.vy -= uy * q; b.vx += ux * q; b.vy += uy * q; } }
          Object.keys(c.lg).forEach((u) => { const L2 = c.lg[u]; if (!L2) return; L2.l -= h; if (L2.l <= 0 || !A.includes(u)) { delete c.lg[u]; return; } const a = B[u]; A.forEach((v) => { if (v === u || L2.h[v]) return; const b = B[v], X = b.x - a.x, Y = b.y - a.y, d = Math.hypot(X, Y) || 1; if (d > REACH || (X * L2.fx + Y * L2.fy) / d < 0.1) return; L2.h[v] = 1; let px = L2.fx * 0.6 + X / d * 0.4, py = L2.fy * 0.6 + Y / d * 0.4; const pl = Math.hypot(px, py) || 1, pw = 220 * (1 + 0.6 * late); px = px / pl * pw; py = py / pl * pw; b.vx = b.vx * 0.3 + px; b.vy = b.vy * 0.3 + py; b.st = 0.34; b.by = u; b.bt = n; a.vx *= 0.25; a.vy *= 0.25; delete c.lg[v];
            const prev = cs.hit[v] || { id: 0 }; cs.hit = Object.assign({}, cs.hit, { [v]: { id: prev.id + 1, dx: Math.round(px), dy: Math.round(py), by: u } }); cs.push = Object.assign({}, cs.push, { [u]: (cs.push[u] || 0) + 1 }); }); });
          if (t > 1) A.slice().forEach((u) => { const b = B[u]; if (cs.done || Math.hypot(b.x - IS.CX, b.y - IS.CY) < R + 7) return; const by = b.by && n - b.bt < 3500 ? b.by : ''; cs.alive = cs.alive.filter((x) => x !== u); cs.out = cs.out.concat(u); cs.ko = { u, by, n: cs.out.length }; if (by) cs.kos = Object.assign({}, cs.kos, { [by]: ((cs.kos || {})[by] || 0) + 1 }); if (cs.us.length > 1 && cs.alive.length <= 1) cs.done = true; });
          if (cs.done) break; }
        if (t >= c.limit - 0.3) cs.done = true; this.pack(c, B); c.pub();
      },
      rank(c) {
        const cs = c.cs, sc = (u) => ((cs.kos || {})[u] || 0) * 100 + (cs.push[u] || 0), al = cs.alive.slice().sort((a, b) => sc(b) - sc(a)), order = al.concat(cs.out.slice().reverse());
        return order.map((u, i) => ({ u, key: order.length - i, lab: cs.alive.includes(u) ? (cs.done && al.length === 1 ? 'Last one standing' : 'Still on the island') : 'Fell ' + (cs.out.indexOf(u) + 1) + ' of ' + cs.us.length, p: cs.alive.includes(u) ? 0.5 + (cs.done ? 0.5 : 0) : (cs.out.indexOf(u) + 1) / (order.length + 1) * 0.5, done: cs.done && i === 0, fail: !cs.alive.includes(u) }));
      }
    },
    mount(api) {
      const cs0 = api.cs(), us0 = cs0.us || [api.me], me = Object.assign(isSpot(us0, api.me), { fx: 1, fy: 0, cd: 0, lunge: 0, fall: 0, shk: 0, ex: 0, ey: 0, pt: 0, dx: 0, dy: 0 }); { const d = Math.hypot(IS.CX - me.x, IS.CY - me.y) || 1; me.fx = (IS.CX - me.x) / d; me.fy = (IS.CY - me.y) / d; }
      const fxs = [], ring = [], V = {}, hist = [], keys = {}, stamp = () => Math.round(performance.now()) % 10000000; let drag = false, tx = null, ty = 0, acc = 0, koN = null, toast = null;
      api.ctrl(`<button class="big" id="ipBtn" style="min-height:84px;width:100%;touch-action:none">PUSH!</button><p class="note">Drag to move. PUSH goes at whoever is closest in front of you, shown with a red ring.</p>`);
      const alive = () => (api.cs().alive || []).includes(api.me);
      const list = () => (api.cs().alive || []).filter((u) => u !== api.me && V[u] && V[u].x != null && !V[u].fall).map((u) => ({ u, x: V[u].x, y: V[u].y }));
      const push = () => { if (!api.live() || !alive() || me.cd > 0 || me.fall || me.st > 0.12) return; const o = isAim(me.x, me.y, me.fx, me.fy, list()); if (o) { const X = o.x - me.x, Y = o.y - me.y, d = Math.hypot(X, Y) || 1; me.fx = X / d; me.fy = Y / d; } me.cd = CD; me.lunge = 0.28; me.vx += me.fx * 200; me.vy += me.fy * 200; api.send({ push: 1, dx: Math.round(me.fx * 100) / 100, dy: Math.round(me.fy * 100) / 100 }); SFX.tap(); ring.push({ x: me.x + me.fx * 30, y: me.y + me.fy * 30, l: 0.3 }); };
      document.getElementById('ipBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); push(); });
      api.on('pointerdown', (e) => { drag = true; [tx, ty] = local(e); }); api.on('pointermove', (e) => { if (drag) [tx, ty] = local(e); });
      const up = () => { drag = false; tx = null; }; api.on('pointerup', up); api.on('pointercancel', up);
      api.key((k) => { keys[k] = 1; if (k === ' ' || k === 'Enter') push(); }); api.keyUp((k) => { keys[k] = 0; }); if (window.__cgt) window.__isl = { me, V, push, keys };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) return; const R = isR(Math.max(0, t), api.limit), isAlive = alive(), now = api.now(); if (cs.done && !api.over()) api.finish();
          me.cd = Math.max(0, me.cd - dt); me.lunge = Math.max(0, me.lunge - dt); me.shk = Math.max(0, me.shk - dt); { const b0 = document.getElementById('ipBtn'); if (b0) b0.style.opacity = me.cd > 0 ? 0.5 : 1; }
          isNews(V, cs, (u, h) => { if (u === api.me) { me.vx = me.vx * 0.3 + h.dx; me.vy = me.vy * 0.3 + h.dy; me.st = 0.34; me.shk = 0.3; me.lunge = 0; fxs.push({ x: me.x, y: me.y, l: 0.5 }); SFX.bad(); try { navigator.vibrate && navigator.vibrate(90); } catch (e) { } } else { const o = V[u]; if (o && o.x != null) { o.hurt = 0.35; fxs.push({ x: o.x, y: o.y, l: 0.5 }); } if (h.by === api.me) { me.vx *= 0.25; me.vy *= 0.25; SFX.good(); } } if (V[h.by]) V[h.by].lg = 0.28; });
          /* my own player: the same rules as the host, right away */
          let dx = 0, dy = 0; if (keys.ArrowLeft || keys.a) dx -= 1; if (keys.ArrowRight || keys.d) dx += 1; if (keys.ArrowUp || keys.w) dy -= 1; if (keys.ArrowDown || keys.s) dy += 1; if (tx != null) { const X = tx - me.x, Y = ty - me.y, d = Math.hypot(X, Y); if (d > 5) { const q = Math.min(1, d / 16); dx = X / d * q; dy = Y / d * q; } } { const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } if (m > 0.1 && me.st <= 0 && me.lunge <= 0) { me.fx = dx / m; me.fy = dy / m; if (m > 1) { me.fx *= m; me.fy *= m; } const q = Math.hypot(me.fx, me.fy) || 1; me.fx /= q; me.fy /= q; } }
          const go = api.live() && isAlive && !cs.done && t >= 0; if (!go) { dx = dy = 0; } me.dx = Math.round(dx * 100); me.dy = Math.round(dy * 100);
          if (go) { acc = Math.min(acc + dt, 0.2); while (acc >= 1 / 60) { acc -= 1 / 60; isStep(me, me.dx / 100, me.dy / 100, 1 / 60); list().forEach((o) => { const X = me.x - o.x, Y = me.y - o.y, d = Math.hypot(X, Y) || 0.01, q = IS.BODY * 2 - d; if (q > 0) { me.x += X / d * q * 0.5; me.y += Y / d * q * 0.5; } }); } }
          const st = stamp(); hist.push([st, me.x, me.y]); if (hist.length > 90) hist.shift(); api.pub({ dx: me.dx, dy: me.dy, k: st });
          /* ease onto the host: what it says now, against where I was when it heard that */
          if (cs.pt && cs.pt !== me.pt) { me.pt = cs.pt; const q = isRead(cs, api.me); if (q && !me.fall) { let h = hist[hist.length - 1]; if (q.k) for (let i = hist.length - 1; i >= 0; i--) if (Math.abs(hist[i][0] - q.k) < Math.abs(h[0] - q.k)) h = hist[i]; me.ex = q.x - h[1]; me.ey = q.y - h[2]; } }
          { const e = Math.hypot(me.ex, me.ey), f = e > 110 ? 1 : e < 1.5 ? 0 : 1 - Math.exp(-(e > 40 ? 11 : 7) * dt), X = me.ex * f, Y = me.ey * f; me.x += X; me.y += Y; me.ex -= X; me.ey -= Y; hist.forEach((h) => { h[1] += X; h[2] += Y; }); }
          if (isAlive) { const X = me.x - IS.CX, Y = me.y - IS.CY, d = Math.hypot(X, Y), mx = R + 20; if (d > mx) { me.x = IS.CX + X / d * mx; me.y = IS.CY + Y / d * mx; } } else if (cs.us.includes(api.me)) { if (!me.fall) { me.fall = 0.0001; SFX.bad(); } me.fall += dt; }
          cs.us.forEach((u) => { if (u !== api.me) isFollow(V, cs, u, now, dt); });
          if (cs.ko && koN !== cs.ko.n) { if (koN != null || cs.ko.n === 1) toast = { l: 2.2, s: cs.ko.by ? (cs.ko.by === api.me ? 'You' : shortName(api.name(cs.ko.by))) + ' pushed ' + (cs.ko.u === api.me ? 'you' : shortName(api.name(cs.ko.u))) + ' in!' : (cs.ko.u === api.me ? 'You' : shortName(api.name(cs.ko.u))) + ' fell in!', c: cs.ko.by === api.me ? '#7dffae' : cs.ko.u === api.me ? '#ffb0a0' : '#ffd77a' }; koN = cs.ko.n; } else if (!cs.ko) koN = 0;
          g.save(); if (me.shk > 0) g.translate((Math.random() - 0.5) * 9 * me.shk * 3, (Math.random() - 0.5) * 9 * me.shk * 3); isSea(g, 0, 0, W, H, R, t);
          const tg = go ? isAim(me.x, me.y, me.fx, me.fy, list()) : null, D = []; cs.us.forEach((u) => { if (u !== api.me && V[u] && V[u].x != null) D.push({ u, o: V[u], y: V[u].y }); }); if (cs.us.includes(api.me)) D.push({ u: api.me, o: me, y: me.y, me: true }); D.push({ palm: 1, y: IS.CY - 8 }); D.sort((a, b) => a.y - b.y);
          D.forEach((e) => { if (e.palm) { palm(g); return; } const o = e.o, sc = o.fall ? Math.max(0, 1 - o.fall * 1.6) : 1; if (sc <= 0) return; if (tg && e.u === tg.u) { const near = Math.hypot(o.x - me.x, o.y - me.y) < 74; g.strokeStyle = `rgba(255,80,60,${near ? 0.75 + 0.25 * Math.sin(t * 12) : 0.4})`; g.lineWidth = near ? 4 : 2.5; g.beginPath(); g.ellipse(o.x, o.y + 14, 21, 8.5, 0, 0, 7); g.stroke(); } g.save(); g.translate(o.x, o.y); g.scale(sc, sc); g.rotate(o.fall ? o.fall * 6 : 0); g.translate(-o.x, -o.y);
            if (e.me) { g.strokeStyle = '#7dffae'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(o.x, o.y + 15, 17, 7, 0, 0, 7); g.stroke(); const ok = drawAv(g, o.x, o.y + 16, 42, { flip: me.fx <= 0, pose: me.lunge ? 'axswing' : me.st > 0 ? 'stunned' : undefined, walk: me.dx || me.dy ? 0 : undefined, shadow: true }); if (!ok) disc(g, o.x, o.y, '#ff8a2a', 'You', 1, true, 13); else T(g, 'You', o.x, o.y - 34, '700 11px "Fredoka",sans-serif', '#7dffae'); if (go && !me.fall) { g.fillStyle = 'rgba(125,255,174,.85)'; g.save(); g.translate(o.x + me.fx * 27, o.y + 6 + me.fy * 22); g.rotate(Math.atan2(me.fy, me.fx)); g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -6); g.lineTo(-4, 6); g.fill(); g.restore(); } } else other(api, g, e.u, o, cs); g.restore(); });
          fxs.forEach((f) => isBonk(g, f, dt)); for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].l <= 0) fxs.splice(i, 1);
          ring.forEach((r) => { r.l -= dt; g.strokeStyle = `rgba(255,255,255,${Math.max(0, r.l * 2)})`; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, Math.max(0, 30 * (1 - r.l * 2)), 0, 7); g.stroke(); }); for (let i = ring.length - 1; i >= 0; i--) if (ring[i].l <= 0) ring.splice(i, 1);
          g.restore(); const nAl = (cs.alive || []).length; panel(g, 8, 8, W - 16, 40, 10); T(g, t < 0 ? 'Get ready' : `${nAl} left · you pushed in ${(cs.kos || {})[api.me] || 0}`, W / 2, 28, '700 15px "Fredoka",sans-serif', '#f6ead0');
          if (toast && toast.l > 0) { toast.l -= dt; g.globalAlpha = Math.min(1, toast.l * 2); T(g, toast.s, W / 2, 76, '22px ' + L, toast.c); g.globalAlpha = 1; }
          if (!isAlive && me.fall > 1 && !cs.done) T(g, 'You fell in! Watching…', W / 2, 520, '22px ' + L, '#ffd77a'); if (cs.done) T(g, nAl === 1 ? ((cs.alive[0] === api.me ? 'You' : api.name(cs.alive[0])) + ' won!') : 'Time!', W / 2, 520, '26px ' + L, '#ffd77a');
        }
      };
    },
    /* on the stream: the whole island, big */
    watch() { const V = {}, fxs = []; let koN = null, toast = null; return (g, vw, vh, api, t, dt) => {
      const cs = api.cs(); if (!cs.us) return; const R = isR(Math.max(0, t), api.limit), k = vh * 0.68 / 384, X0 = vw * 0.42 / k - IS.CX, Y0 = vh * 0.47 / k - IS.CY; isNews(V, cs, (u, h) => { const o = V[u]; if (o && o.x != null) { o.hurt = 0.35; fxs.push({ x: o.x, y: o.y, l: 0.5 }); } if (V[h.by]) V[h.by].lg = 0.28; });
      g.save(); g.scale(k, k); g.translate(X0, Y0); isSea(g, -X0, -Y0, vw / k, vh / k, R, t); const D = []; cs.us.forEach((u) => { const o = isFollow(V, cs, u, api.now(), dt); if (o) D.push({ u, o, y: o.y }); }); D.push({ palm: 1, y: IS.CY - 8 }); D.sort((a, b) => a.y - b.y).forEach((e) => { if (e.palm) { palm(g); return; } const o = e.o, sc = o.fall ? Math.max(0, 1 - o.fall * 1.6) : 1; if (sc <= 0) return; g.save(); g.translate(o.x, o.y); g.scale(sc, sc); g.rotate(o.fall ? o.fall * 6 : 0); g.translate(-o.x, -o.y); other(api, g, e.u, o, cs); g.restore(); });
      fxs.forEach((f) => isBonk(g, f, dt)); for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].l <= 0) fxs.splice(i, 1); g.restore();
      if (cs.ko && koN !== cs.ko.n) { if (koN != null || cs.ko.n === 1) toast = { l: 2.6, s: cs.ko.by ? api.name(cs.ko.by) + ' pushed ' + api.name(cs.ko.u) + ' in!' : api.name(cs.ko.u) + ' fell in!' }; koN = cs.ko.n; } else if (!cs.ko) koN = 0; const n = (cs.alive || []).length, big = cs.done ? (n === 1 ? api.name(cs.alive[0]) + ' WINS!' : 'TIME!') : t < 0 ? 'GET READY' : toast && toast.l > 0 ? toast.s : n + ' LEFT'; if (toast) toast.l -= dt; panel(g, vw * 0.225, vh * 0.835, vw * 0.55, vh * 0.115, 14); let f = vh * 0.058; g.font = f + 'px ' + L; const w = g.measureText(big).width; if (w > vw * 0.52) f *= vw * 0.52 / w; T(g, big, vw * 0.5, vh * 0.893, Math.round(f) + 'px ' + L, '#ffe14a'); }; },
    /* the computer players walk and shove by the same rules, and can be shoved like anybody else */
    bot(b, sx, send, dt, now, put) {
      const cs = sx.cs, t = sx.t(); if (cs.done || !(cs.alive || []).includes(b.u)) return; const s = b.sh, me = isRead(cs, b.u); if (!me) return; if (!s.i) { s.i = 1; s.sk = 0.35 + Math.random() * 0.6; s.cd = 0.8 + Math.random() * 1.5; s.th = 0; s.wa = Math.random() * 6; } if (t < 0) return; s.cd -= dt; s.th -= dt;
      const R = isR(t + 0.8, sx.limit), X = me.x - IS.CX, Y = me.y - IS.CY, r = Math.hypot(X, Y) || 1, O = cs.alive.filter((u) => u !== b.u).map((u) => Object.assign({ u }, isRead(cs, u))).filter((o) => o.x != null);
      if (s.th <= 0) { s.th = 0.16 + (1 - s.sk) * 0.3; let dx = 0, dy = 0; const edge = r / R; let best = null, bs = 1e9; O.forEach((o) => { const d = Math.hypot(o.x - me.x, o.y - me.y), or = Math.hypot(o.x - IS.CX, o.y - IS.CY), q = d - (or - r) * 0.9 - or / R * 40; if (q < bs) { bs = q; best = o; } }); s.tg = best && best.u;
        if (edge > 0.8 - 0.12 * s.sk) { dx = -X / r; dy = -Y / r; s.wa += Math.random() - 0.5; dx += Math.cos(s.wa) * 0.4; dy += Math.sin(s.wa) * 0.4; } else if (best) { /* get on the inside of them, then go */ const oX = best.x - IS.CX, oY = best.y - IS.CY, or = Math.hypot(oX, oY) || 1, gx = best.x - oX / or * 34, gy = best.y - oY / or * 34, d = Math.hypot(best.x - me.x, best.y - me.y), inside = r < or - 6; const tx = inside && s.cd <= 0.2 ? best.x : gx, ty = inside && s.cd <= 0.2 ? best.y : gy, q = Math.hypot(tx - me.x, ty - me.y) || 1; if (s.cd > 0.35 && d < 60) { dx = (me.x - best.x) / d * 0.5 - X / r * 0.6; dy = (me.y - best.y) / d * 0.5 - Y / r * 0.6; } else { dx = (tx - me.x) / q; dy = (ty - me.y) / q; } } else { s.wa += (Math.random() - 0.5) * 1.5; dx = Math.cos(s.wa) * 0.5; dy = Math.sin(s.wa) * 0.5; } const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } s.dx = Math.round(dx * 100 * (0.75 + 0.25 * s.sk)); s.dy = Math.round(dy * 100 * (0.75 + 0.25 * s.sk)); }
      if (s.cd <= 0 && t > 3) { const o = O.find((q) => q.u === s.tg), c = o && Math.hypot(o.x - me.x, o.y - me.y) < 62 ? o : O.find((q) => Math.hypot(q.x - me.x, q.y - me.y) < 44); if (c) { const cX = c.x - me.x, cY = c.y - me.y, d = Math.hypot(cX, cY) || 1, out = (cX * (c.x - IS.CX) + cY * (c.y - IS.CY)) / d / (Math.hypot(c.x - IS.CX, c.y - IS.CY) || 1); if (out > 0 || Math.random() < 0.12) { s.cd = 1 + (1 - s.sk) * 1.5 + Math.random() * 0.8; send({ push: 1, dx: Math.round(cX / d * 100) / 100, dy: Math.round(cY / d * 100) / 100 }); } else s.cd = 0.15; } }
      if (!s.pt || now() - s.pt > 110) { s.pt = now(); s.k = ((s.k || 0) + 1) % 1000000; put({ dx: s.dx || 0, dy: s.dy || 0, k: s.k }); }
    }
  };
  const palm = (g) => { g.fillStyle = 'rgba(0,30,0,.22)'; g.beginPath(); g.ellipse(IS.CX + 14, IS.CY + 6, 40, 13, 0, 0, 7); g.fill(); mprop(g, 'palm0', IS.CX - 6, IS.CY + 6, 1.5, { a: 0.95 }); };
  const other = (api, g, u, o, cs) => { const av = api.av && api.av(u), nm = shortName(api.name(u)); if (av && drawAvFor(av, g, o.x, o.y + 16, 42, { flip: !((o.fx || 1) > 0), pose: o.hurt > 0 ? 'stunned' : o.lg > 0 ? 'axswing' : undefined, shadow: true })) T(g, nm, o.x, o.y - 34, '700 11px "Fredoka",sans-serif', '#fff'); else disc(g, o.x, o.y, colOf(cs.us, u), nm, 0.95, false, 13); };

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
  /* the closing walls: every square from the edge inwards, in a spiral. The middle stays open. Each one lands at shut.at + WARN + its turn * shut.step */
  const BMW = { WARN: 2600, KEEP: [3, 4, 5, 6] }, BMS = (() => { const o = []; let a = 0, b = 0, c = BM.C - 1, d = BM.R - 1; const add = (x, y) => { if (x % 2 === 1 && y % 2 === 1) return; if (x >= BMW.KEEP[0] && x <= BMW.KEEP[2] && y >= BMW.KEEP[1] && y <= BMW.KEEP[3]) return; o.push(y * BM.C + x); };
    while (a <= c && b <= d) { for (let x = a; x <= c; x++) add(x, b); for (let y = b + 1; y <= d; y++) add(c, y); if (b < d) for (let x = c - 1; x >= a; x--) add(x, d); if (a < c) for (let y = d - 1; y > b; y--) add(a, y); a++; b++; c--; d--; } return o; })();
  const bmFell = (cs, now) => cs.shut ? clamp(Math.floor((now - cs.shut.at - BMW.WARN) / cs.shut.step) + 1, 0, BMS.length) : 0;
  const bmWalls = (cs, now) => { const n = bmFell(cs, now), w = new Set(); for (let i = 0; i < n; i++) w.add(BMS[i]); return w; };
  const bmFlames = (lay, gone, x, y, wall, far = 2) => {
    const cells = [[x, y]], hit = []; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { for (let k = 1; k <= far; k++) { const cx = x + dx * k, cy = y + dy * k; if (cx < 0 || cy < 0 || cx >= BM.C || cy >= BM.R) break; const id = cy * BM.C + cx; if (lay.pill.has(id) || (wall && wall.has(id))) break; cells.push([cx, cy]); if (lay.block.has(id) && !gone.has(id)) { hit.push(id); break; } } });
    return { cells, hit };
  };
  SH['bombs-away'] = {
    host: {
      init(c) { c.lay = bmLayout(c.seed, c.us); c.bid = 0; c.deadAt = {}; c.cs = { us: c.us, gone: [], bombs: [], expl: [], alive: c.us.slice(), out: [], kills: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || !cs.alive.includes(u) || c.t() < 0) return;
        if (m.bomb) { const x = clamp(Math.floor(Number(m.bomb[0])), 0, BM.C - 1), y = clamp(Math.floor(Number(m.bomb[1])), 0, BM.R - 1), id = y * BM.C + x;
          if (c.lay.pill.has(id) || (c.lay.block.has(id) && !cs.gone.includes(id)) || bmWalls(cs, c.now()).has(id) || cs.bombs.filter((b) => b.u === u).length >= (cs.shut ? 2 : 1) || cs.bombs.some((b) => b.x === x && b.y === y)) return;
          cs.bombs = cs.bombs.concat({ id: ++c.bid, x, y, u, at: c.now() }); c.pub(); }
        else if (m.dead) { const e = m.dead === 'wall' ? (bmFell(cs, c.now() + 250) ? { u } : null) : cs.expl.find((q) => q.id === m.dead); if (!e) return; cs.alive = cs.alive.filter((x) => x !== u); cs.out = cs.out.concat(u); if (e.u !== u) cs.kills = Object.assign({}, cs.kills, { [e.u]: (cs.kills[e.u] || 0) + 1 }); if (cs.us.length > 1 && cs.alive.length <= 1) cs.done = true; c.pub(); }
      },
      tick(c) {
        const cs = c.cs; if (cs.done) return; const now = c.now(); let changed = false;
        /* few players left (or half time): start closing the arena, quick enough to be shut well before the clock runs out */
        if (!cs.shut && c.t() > 12 && (c.t() > c.limit * 0.5 || (cs.us.length > 2 && cs.alive.length <= 2) || (cs.us.length > 6 && cs.alive.length <= 3) || (cs.us.length === 2 && c.t() > 22))) { cs.shut = { at: now, step: Math.round(clamp((c.limit - c.t() - 14) / BMS.length, 0.16, 0.42) * 1000) }; changed = true; }
        const wall = bmWalls(cs, now); if (wall.size) { const lv = c.lv ? c.lv() : {}, soft = bmWalls(cs, now - 700); cs.alive.slice().forEach((u) => { const q = lv[u]; if (q && q.gx != null && soft.has(q.gy * BM.C + q.gx) && cs.alive.length > 1) { cs.alive = cs.alive.filter((x) => x !== u); cs.out = cs.out.concat(u); changed = true; } }); if (cs.us.length > 1 && cs.alive.length <= 1) cs.done = true; const nb = cs.bombs.filter((b) => !wall.has(b.y * BM.C + b.x)); if (nb.length !== cs.bombs.length) { cs.bombs = nb; changed = true; } }
        let due = cs.bombs.filter((b) => now - b.at >= BM.FUSE);
        if (due.length) {
          let bombs = cs.bombs.slice(), gone = new Set(cs.gone), expl = cs.expl.slice(), q = due.slice();
          while (q.length) { const b = q.shift(); if (!bombs.includes(b)) continue; bombs = bombs.filter((x) => x !== b); const f = bmFlames(c.lay, gone, b.x, b.y, wall, cs.shut ? 3 : 2); f.hit.forEach((id) => gone.add(id)); expl.push({ id: ++c.bid, cells: f.cells, at: now, u: b.u });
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
      const bomb = () => { const cs = api.cs(); if (!api.live() || !alive() || (cs.bombs || []).filter((b) => b.u === api.me).length >= (cs.shut ? 2 : 1)) return; api.send({ bomb: [me.x, me.y] }); SFX.drop(); };
      document.getElementById('bmB').addEventListener('pointerdown', (e) => { e.preventDefault(); bomb(); });
      const kmap = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      api.key((k) => { if (kmap[k]) me.dir = kmap[k]; if (k === ' ' || k === 'Enter') bomb(); }); api.keyUp((k) => { if (kmap[k] && me.dir === kmap[k]) me.dir = null; });
      let sx0 = 0, sy0 = 0; api.on('pointerdown', (e) => { [sx0, sy0] = local(e); }); api.on('pointerup', (e) => { const [x, y] = local(e), dx = x - sx0, dy = y - sy0; if (Math.hypot(dx, dy) > 24) { me.dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; me.step = 1; } });
      const blocked = (cs, x, y) => { if (x < 0 || y < 0 || x >= BM.C || y >= BM.R) return true; const id = y * BM.C + x; return lay.pill.has(id) || (lay.block.has(id) && !(cs.gone || []).includes(id)) || bmWalls(cs, api.now()).has(id); };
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
          if (api.live() && isAlive && bmWalls(cs, now).has(me.y * BM.C + me.x) && me.sq !== cs.shut.at) { me.sq = cs.shut.at; api.send({ dead: 'wall' }); SFX.bad(); }
          if (cs.shut && !me.sw) { me.sw = 1; me.swT = 2.6; SFX.bad(); } if (me.swT > 0) me.swT -= dt; if (cs.shut) { const nf = bmFell(cs, now); if (nf !== me.nf) { if (me.nf != null && nf < BMS.length) tone(90, 0.09, 'square', 0.05, 0.7); me.nf = nf; } }
          api.pub({ gx: me.x, gy: me.y });
          const lv = api.lv(); cs.us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.gx == null) return; const o = others[u] || (others[u] = { x: cx(q.gx), y: cy(q.gy) }); if (Math.abs(cx(q.gx) - o.x) > 1.5) o.fx = cx(q.gx) - o.x; o.x += (cx(q.gx) - o.x) * Math.min(1, dt * 14); o.y += (cy(q.gy) - o.y) * Math.min(1, dt * 14); });
          (cs.expl || []).forEach((e) => { if (!seenE[e.id]) { seenE[e.id] = 1; SFX.bad && tone(120, 0.2, 'sawtooth', 0.08, 0.6); } });
          scene(g, 'court', 0, '#6aa242');
          for (let y = 0; y < BM.R; y++) for (let x = 0; x < BM.C; x++) { const id = y * BM.C + x, X = x * BM.T, Y = BM.OY + y * BM.T;
            if (lay.pill.has(id)) spr(g, 'pil', X + 20, Y + 19, 0.97); else if (lay.block.has(id) && !(cs.gone || []).includes(id)) spr(g, 'crate2', X + 20, Y + 20.5, 0.66); }
          if (cs.shut) { const nf = bmFell(cs, now); for (let i = 0; i < nf; i++) { const X = (BMS[i] % BM.C) * BM.T, Y = BM.OY + Math.floor(BMS[i] / BM.C) * BM.T; g.fillStyle = '#4c4a58'; g.fillRect(X, Y, BM.T, BM.T); spr(g, 'pil', X + 20, Y + 19, 0.97); }
            for (let i = nf; i < BMS.length; i++) { const land = cs.shut.at + BMW.WARN + i * cs.shut.step, left = (land - now) / 1000; if (left > 1.7) break; const X = (BMS[i] % BM.C) * BM.T, Y = BM.OY + Math.floor(BMS[i] / BM.C) * BM.T, a = 1 - left / 1.7; g.fillStyle = `rgba(255,50,40,${0.18 + 0.4 * a + 0.15 * Math.sin(now / 60)})`; g.fillRect(X + 1, Y + 1, BM.T - 2, BM.T - 2); g.strokeStyle = '#ff6b5b'; g.lineWidth = 2; g.strokeRect(X + 2, Y + 2, BM.T - 4, BM.T - 4); } }
          (cs.bombs || []).forEach((b) => { const left = (BM.FUSE - (now - b.at)) / 1000, pulse = 1 + Math.sin(now / (left < 0.8 ? 40 : 110)) * 0.1; if (left < 0.8) pglow(g, cx(b.x), cy(b.y), 30, '255,80,40', 0.6 + 0.3 * Math.sin(now / 40)); spr(g, 'cocobomb', cx(b.x) - 1, cy(b.y) + 4, 0.78 * pulse); pglow(g, cx(b.x) + 12, cy(b.y) - 16, 8 + 4 * Math.random(), '255,210,90', 0.9); });
          (cs.expl || []).forEach((e) => { const age = now - e.at; if (age > BM.FLAME || age < -200) return; const a = Math.max(0, Math.min(1, 1 - age / BM.FLAME)), k = Math.min(1, (age + 200) / 220); e.cells.forEach(([x, y], n) => { pglow(g, cx(x), cy(y), 34, '255,150,50', a * 0.8); g.globalAlpha = Math.min(1, a * 2.2); if (n === 0) spr(g, 'blast', cx(x), cy(y), 0.42 * k * (1.1 + 0.1 * Math.sin(now / 40)), { rot: now / 260 }); else { flame(g, cx(x), cy(y) + 17, 33 * k * (0.75 + 0.25 * a), 15, now / 1000 * 1.6, x * 3 + y); } g.globalAlpha = 1; }); });
          if (cs.shut) for (let i = bmFell(cs, now); i < BMS.length; i++) { const left = (cs.shut.at + BMW.WARN + i * cs.shut.step - now) / 1000; if (left > 0.3) break; const X = (BMS[i] % BM.C) * BM.T, Y = BM.OY + Math.floor(BMS[i] / BM.C) * BM.T; spr(g, 'pil', X + 20, Y + 19 - left * 520, 1.05); }
          cs.us.forEach((u) => { if (u === api.me) return; const o = others[u]; if (!o || !(cs.alive || []).includes(u)) return; if (!avOther(api, g, u, o, o.y + 14, shortName(api.name(u)).slice(0, 7), 0.95, 38)) disc(g, o.x, o.y - 2, colOf(cs.us, u), shortName(api.name(u)).slice(0, 7), 0.95, false, 13); });
          if (isAlive) { const ok = drawAv(g, cx(me.x), cy(me.y) + 16, 38, { flip: me.face > 0 ? false : true, shadow: true }); if (!ok) disc(g, cx(me.x), cy(me.y) - 2, '#ff8a2a', 'You', 1, true, 13); else T(g, 'You', cx(me.x), cy(me.y) - 22, '700 10px "Fredoka",sans-serif', '#ffd77a'); }
          panel(g, 8, 8, W - 16, 48, 10); const nAl = (cs.alive || []).length;
          T(g, t < 0 ? 'Get ready' : isAlive ? `${nAl} alive · kills ${(cs.kills || {})[api.me] || 0}` : 'You are out: watching', W / 2, 24, '700 15px "Fredoka",sans-serif', isAlive ? '#7fe08a' : '#ff6b5b'); T(g, cs.shut ? 'Two bombs, bigger blasts. Get to the middle!' : 'One bomb at a time. Crates hide the way.', W / 2, 44, '600 12px "Fredoka",sans-serif', '#bcd4c6');
          if (me.swT > 0 && !cs.done) { g.globalAlpha = Math.min(1, me.swT); T(g, 'THE WALLS ARE', W / 2, 262, '40px ' + L, '#ff6b5b'); T(g, 'CLOSING IN!', W / 2, 306, '40px ' + L, '#ffd77a'); g.globalAlpha = 1; }
          if (cs.done) T(g, nAl === 1 ? ((cs.alive[0] === api.me ? 'You' : api.name(cs.alive[0])) + ' won!') : 'Time!', W / 2, 300, '34px ' + L, '#ffd77a');
        }
      };
    },
    bot(b, sx, send, dt, now, put) {
      const cs = sx.cs; if (cs.done || !(cs.alive || []).includes(b.u) || sx.t() < 0) return; const s = b.sh;
      if (!s.lay) { s.lay = bmLayout(sx.seed, cs.us); const sp = s.lay.spawn[b.u] || [0, 0]; s.x = sp[0]; s.y = sp[1]; s.cd = 0.5 + Math.random(); }
      const lay = s.lay, gone = new Set(cs.gone || []), wall = bmWalls(cs, now()), blocked = (x, y) => x < 0 || y < 0 || x >= BM.C || y >= BM.R || lay.pill.has(y * BM.C + x) || (lay.block.has(y * BM.C + x) && !gone.has(y * BM.C + x)) || wall.has(y * BM.C + x);
      (cs.expl || []).forEach((e) => { if (now() - e.at < BM.FLAME && e.cells.some(([x, y]) => x === s.x && y === s.y) && s.de !== e.id) { s.de = e.id; send({ dead: e.id }); } });
      s.cd -= dt; if (s.cd <= 0) {
        s.cd = 0.3 + Math.random() * 0.15;
        const danger = new Set(); (cs.bombs || []).forEach((bb) => { bmFlames(lay, gone, bb.x, bb.y, wall, cs.shut ? 3 : 2).cells.forEach(([x, y]) => danger.add(y * BM.C + x)); }); (cs.expl || []).forEach((e) => { if (now() - e.at < 900) e.cells.forEach(([x, y]) => danger.add(y * BM.C + x)); }); bmWalls(cs, now() + 1500).forEach((id) => danger.add(id));
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], here = s.y * BM.C + s.x;
        if (danger.has(here)) { /* run to the nearest safe cell */ const seen = new Map([[here, null]]), q = [[s.x, s.y]]; let goal = null; while (q.length && !goal) { const [x, y] = q.shift(); for (const [dx, dy] of dirs) { const nx = x + dx, ny = y + dy, id = ny * BM.C + nx; if (blocked(nx, ny) || seen.has(id)) continue; seen.set(id, [x, y]); if (!danger.has(id)) { goal = [nx, ny]; break; } q.push([nx, ny]); } } if (goal) { let cur = goal, prev = seen.get(goal[1] * BM.C + goal[0]); while (prev && !(prev[0] === s.x && prev[1] === s.y)) { cur = prev; prev = seen.get(cur[1] * BM.C + cur[0]); } s.x = cur[0]; s.y = cur[1]; } }
        else { const opts = dirs.filter(([dx, dy]) => !blocked(s.x + dx, s.y + dy) && !danger.has((s.y + dy) * BM.C + s.x + dx)); if (opts.length && Math.random() < 0.8) { const [dx, dy] = opts[Math.floor(Math.random() * opts.length)]; s.x += dx; s.y += dy; }
          const near = dirs.some(([dx, dy]) => { const id = (s.y + dy) * BM.C + s.x + dx; return lay.block.has(id) && !gone.has(id); }) || cs.us.some((u) => u !== b.u && (sx.liveOf && 0));
          if ((near || Math.random() < (cs.shut ? 0.3 : 0.05)) && !(cs.bombs || []).some((bb) => bb.u === b.u) && Math.random() < 0.5) send({ bomb: [s.x, s.y] }); }
      }
      if (wall.has(s.y * BM.C + s.x) && !s.sq) { s.sq = 1; send({ dead: 'wall' }); }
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
        const ty = FY_T[f.ty], w = ty.w; { const q = performance.now() / 1000; g.fillStyle = 'rgba(0,30,50,.25)'; g.beginPath(); g.ellipse(x + 4, y + w * 0.9 + 6, w, w * 0.3, 0, 0, 7); g.fill(); if (ty.n === 'golden') pglow(g, x, y, 46, '255,220,100', 0.45 + 0.2 * Math.sin(q * 5)); if (spr(g, 'fish' + f.ty, x + (shake || 0), y, 1, { flip: dir < 0, rot: ty.n === 'boot' ? Math.sin(q * 1.4 + f.ph) * 0.3 : Math.sin(q * 7 + f.ph) * 0.06, sx: ty.n === 'boot' ? 1 : 1 + Math.sin(q * 9 + f.ph) * 0.045 })) return; }
        g.save(); g.translate(x + (shake || 0), y); g.scale(dir, 1);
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
          scene(g, 'pond', 0, '#1f94b4');
          g.save(); g.globalCompositeOperation = 'screen'; for (let i = 0; i < 5; i++) { const x = 20 + i * 86 + Math.sin(t * 0.35 + i * 2) * 26, a = 0.1 + 0.05 * Math.sin(t * 0.8 + i * 1.7), q = g.createLinearGradient(0, 0, 0, 480); q.addColorStop(0, `rgba(190,255,245,${a})`); q.addColorStop(1, 'rgba(190,255,245,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, 0); g.lineTo(x - 30, 480); g.lineTo(x - 100, 480); g.closePath(); g.fill(); } g.restore();
          for (let i = 0; i < 16; i++) { const q = (t * (0.05 + (i % 4) * 0.014) + i * 0.137) % 1, x = (i * 83) % W + Math.sin(t * 1.6 + i) * 5, y = 540 - q * 480, r = 1.4 + (i % 4) * 0.8; g.strokeStyle = `rgba(230,255,255,${0.55 * (1 - q)})`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
          if (t >= 0) fish.forEach((f) => { if (t < f.t || (cs.done || {})[f.i] != null) return; const h = (cs.hook || {})[f.i]; if (h) return; const p = fyPos(f, t); if (p.x < -35 || p.x > W + 35) return; drawFish(g, f, p.x, p.y, f.dir, FY_T[f.ty].col, false, 0); });
          Object.keys(cs.hook || {}).forEach((i) => { const h = cs.hook[i], f = fish[i], ty = FY_T[f.ty], mine = h.u === api.me, left = Math.max(0, (h.exp - now) / 3600);
            g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(h.x, 0); g.lineTo(h.x, h.y - 10); g.stroke();
            drawFish(g, f, h.x, h.y, f.dir, ty.col, true, Math.sin(now / 35) * 3); g.strokeStyle = colOf(cs.us, h.u); g.lineWidth = 4; g.beginPath(); g.arc(h.x, h.y, 34, -1.57, -1.57 + 6.283 * (h.n / ty.k)); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, 38, -1.57, -1.57 + 6.283 * left); g.stroke();
            T(g, mine ? `TAP! ${h.n}/${ty.k}` : shortName(api.name(h.u)), h.x, h.y - 50, '700 14px "Fredoka",sans-serif', mine ? '#ffd77a' : '#fff'); });
          pops.forEach((p) => { p.l -= dt; p.y -= 40 * dt; g.globalAlpha = Math.max(0, p.l); T(g, p.txt, p.x, p.y, '26px ' + L, p.c); g.globalAlpha = 1; }); for (let i = pops.length - 1; i >= 0; i--) if (pops[i].l <= 0) pops.splice(i, 1);
          strip(g, api, cs.pts || {});
          panel(g, W / 2 - 150, H - 40, 300, 30, 9); T(g, 'minnow 1 · perch 2 · bass 4 · golden 10 · boot -3', W / 2, H - 25, '600 12px "Fredoka",sans-serif', '#f6ead0');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, t = sx.t(), s = b.sh; if (t < 0) return; if (!sx.fish) return;
      const mine = Object.keys(cs.hook || {}).find((i) => cs.hook[i].u === b.u);
      if (mine != null) { if (now() > (s.tapAt || 0)) { s.tapAt = now() + 300 + Math.random() * 300; send({ c: Number(mine) }); } return; }
      /* bots fish like people: they take their time, and they only notice a fish once it has been swimming around for a while */
      if (s.fk !== sx.seed) { s.fk = sx.seed; s.fsk = 0.75 + Math.random() * 0.7; s.next = now() + 2500 + Math.random() * 5000; } if (now() < s.next) return; s.next = now() + (4200 + Math.random() * 4200) * s.fsk * Math.max(1, cs.us.length / 7);
      const opts = sx.fish.filter((f) => t >= f.t && cs.done[f.i] == null && !cs.hook[f.i] && f.ty !== 4 && (() => { const p = fyPos(f, t); return p.x > 10 && p.x < W - 10 && t - f.t > 2.4; })());
      if (opts.length) send({ c: opts[Math.floor(Math.random() * opts.length)].i });
    }
  };
}
