// SCREWVIVOR shared-board challenges, part 4: Conveyor Chaos, Tower of Trouble and Defend Your Junk.
// Each has a host half (the referee), a phone half (draws the board, sends this player's moves) and a bot half for testing.
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor } from './sv-games.js';

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 13px "Fredoka",sans-serif';
  const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
  const rankOf = (c, cs, labFn, scale) => { const k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: labFn(u), p: Math.max(0, (cs.pts[u] || 0) / scale), done: !!cs.done })); };
  const pops = [];
  const drawPops = (g, dt) => { for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.l -= dt; if (p.l <= 0) { pops.splice(i, 1); continue; } p.y -= 38 * dt; g.globalAlpha = Math.min(1, p.l * 1.6); T(g, p.txt, p.x, p.y, (p.big ? '30px ' : '22px ') + L, p.c); g.globalAlpha = 1; } };
  const pop = (x, y, txt, c, big) => pops.push({ x, y, txt, c, l: 1, big });

  /* ===================================================== CONVEYOR CHAOS */
  const CVC = ['#e5483f', '#3b82f6', '#37b24d', '#f5c518'], CVN = ['Red', 'Blue', 'Green', 'Yellow'], BELT = [112, 190, 268, 346, 424];
  const cvCol = (us, u) => Math.max(0, us.indexOf(u));
  function cvItems(seed, n, limit) {
    const r = mkRng(hashStr(seed + ':cv')), out = []; let i = 0;
    for (let b = 0; b < 5; b++) {
      let t = 0.8 + r() * 1.6;
      while (t < limit + 1) {
        const q = r(), k = q < 0.08 ? 'gold' : q < 0.2 ? 'bomb' : 'col', v = Math.min(128, 58 + t * 0.9 + r() * 14);
        out.push({ i: i++, b, t0: t, v, k, c: Math.floor(r() * Math.max(1, n)), dur: (W + 70) / v });
        t += Math.max(0.5, (2.0 - Math.min(1.0, t / 70)) * 1.05 / Math.sqrt(Math.max(2, n)) * (0.8 + r() * 0.6));
      }
    }
    return out;
  }
  const cvX = (it, t) => (it.b % 2 ? W + 35 - it.v * (t - it.t0) : -35 + it.v * (t - it.t0));
  const shape = (g, s, x, y, r) => {
    g.beginPath();
    if (s === 0) g.arc(x, y, r, 0, 7);
    else if (s === 1) g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else if (s === 2) { g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath(); }
    else { for (let k = 0; k < 10; k++) { const a = -1.5708 + k * 0.6283, rr = k % 2 ? r * 0.45 : r * 1.05; if (k) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
    g.fill();
  };
  SH['conveyor-chaos'] = {
    host: {
      init(c) { c.items = cvItems(c.seed, c.us.length, c.limit); c.cs = { us: c.us, pts: {}, dn: {}, st: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs, it = c.items[m.c]; if (!it || !cs.us.includes(u) || c.t() < 0 || cs.dn['k' + it.i] != null) return;
        const t = c.t(); if (t < it.t0 - 0.2 || t > it.t0 + it.dur + 0.3) return;
        const mine = cvCol(cs.us, u); let d = 0, st = cs.st[u] || 0;
        if (it.k === 'gold') { d = 3; st++; } else if (it.k === 'bomb') { d = -3; st = 0; } else if (it.c === mine) { st++; d = 2 + (st >= 5 ? 1 : 0); } else { d = -1; st = 0; }
        cs.pts = put(cs.pts, u, Math.max(0, (cs.pts[u] || 0) + d)); cs.st = put(cs.st, u, st); cs.dn = put(cs.dn, 'k' + it.i, u); if (d > 0) (c.at = c.at || {})[u] = c.now(); c.pub();
      },
      tick() { },
      rank(c) { return rankOf(c, c.cs, (u) => (c.cs.pts[u] || 0) + ' pts', 90); }
    },
    mount(api) {
      let items = null, nI = 0; const seen = {}, loc = {}; let shake = 0;
      api.ctrl(`<p class="note">Every crate has a player's face on it. Tap the ones with YOUR face! Gold crates are good for everyone. Don't touch the bombs! Tapping someone else's face wrecks their crate and costs you a point.</p>`);
      const pick = (x, y) => {
        const cs = api.cs(), t = api.t(); let best = null, bd = 34;
        items.forEach((it) => { if (t < it.t0 || t > it.t0 + it.dur || (cs.dn || {})['k' + it.i] != null || loc[it.i]) return; const px = cvX(it, t), d = Math.hypot(px - x, BELT[it.b] - y); if (d < bd) { bd = d; best = it; } });
        return best;
      };
      api.on('pointerdown', (e) => {
        if (!items || !api.live() || api.over()) return; const [x, y] = local(e), it = pick(x, y); if (!it) return;
        const cs = api.cs(), mine = cvCol(cs.us, api.me); loc[it.i] = 1; api.send({ c: it.i });
        const good = it.k === 'gold' || (it.k === 'col' && it.c === mine); if (good) SFX.good && SFX.good(); else { SFX.bad && SFX.bad(); shake = 0.25; }
        pop(cvX(it, api.t()), BELT[it.b] - 20, it.k === 'gold' ? '+3' : it.k === 'bomb' ? '-3' : good ? '+2' : '-1', good ? '#ffd77a' : '#ff6b5b');
      });
      const crate = (g, it, x, y, t, cs) => {
        g.save(); g.translate(x, y);
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(2, 18, 20, 5, 0, 0, 7); g.fill();
        if (it.k === 'bomb') {
          g.fillStyle = '#23272e'; g.beginPath(); g.arc(0, 2, 16, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(-5, -3, 5, 0, 7); g.fill();
          g.strokeStyle = '#a58b5b'; g.lineWidth = 3; g.beginPath(); g.moveTo(5, -12); g.quadraticCurveTo(12, -20, 16, -16); g.stroke();
          g.fillStyle = Math.sin(t * 22) > 0 ? '#ffd24a' : '#ff6b3a'; g.beginPath(); g.arc(16, -16, 4, 0, 7); g.fill(); T(g, '!', 0, 3, '700 16px "Fredoka",sans-serif', '#ff6b5b');
        } else {
          const gold = it.k === 'gold', ow = cs.us[it.c], col = gold ? '#f7c948' : colOf(cs.us, ow);
          g.fillStyle = gold ? '#9a6a10' : 'rgba(0,0,0,.35)'; rrect(g, -19, -16, 38, 34, 6); g.fill();
          g.fillStyle = col; rrect(g, -19, -18, 38, 32, 6); g.fill();
          g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-19, -6); g.lineTo(19, -6); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-17, -16, 34, 4);
          g.fillStyle = 'rgba(255,255,255,.92)'; if (gold) { shape(g, 3, 0, 2, 9); g.fillStyle = '#fff'; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 8 + it.i); g.fillRect(-14, -12, 3, 3); g.fillRect(10, 4, 3, 3); g.globalAlpha = 1; } else { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(0, 0, 12.5, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(0, 0, 12, 0, 7); g.clip(); const av = api.av && api.av(ow); if (!(av && drawAvFor(av, g, 0, 11, 26, { flip: true, pose: 'face_happy', shadow: false }))) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); T(g, shortName(api.name(ow)).slice(0, 1).toUpperCase(), 0, 1, '700 15px "Fredoka",sans-serif', '#fff'); } g.restore(); }
        }
        g.restore();
      };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(), now = api.now(); if (!cs.us) { sky(g, '#223', '#111'); return; }
          if (!items || nI !== cs.us.length) { nI = cs.us.length; items = cvItems(api.seed, nI, api.limit); }
          if (cs.done && !api.over()) api.finish();
          const me = cvCol(cs.us, api.me), dn = cs.dn || {};
          Object.keys(dn).forEach((k) => { if (seen[k]) return; seen[k] = 1; const u = dn[k], it = items[Number(k.slice(1))]; if (!it) return; if (u !== api.me && u && t - it.t0 < it.dur + 1) { const x = cvX(it, t); if (x > -20 && x < W + 20) pop(x, BELT[it.b] - 12, '\u2022', colOf(cs.us, u)); } });
          g.save(); if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6); }
          const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2c3140'); bg.addColorStop(1, '#171a24'); g.fillStyle = bg; g.fillRect(-10, -10, W + 20, H + 20);
          g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 2; for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 500); g.stroke(); }
          for (let b = 0; b < 5; b++) {
            const y = BELT[b], dir = b % 2 ? -1 : 1; g.fillStyle = '#10131b'; rrect(g, 0, y - 27, W, 54, 4); g.fill(); g.fillStyle = '#3a3f4d'; g.fillRect(0, y - 27, W, 5); g.fillRect(0, y + 22, W, 5);
            g.strokeStyle = '#4b5163'; g.lineWidth = 3; const off = ((t * 50 * dir) % 24 + 24) % 24; for (let x = -24 + off; x < W + 24; x += 24) { g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 8 * dir, y); g.lineTo(x, y + 20); g.stroke(); }
            g.fillStyle = '#ffb93b'; for (let x = 8; x < W; x += 36) { g.beginPath(); g.arc(x, y - 24, 2, 0, 7); g.fill(); }
          }
          if (t >= 0) items.forEach((it) => { if (t < it.t0 || t > it.t0 + it.dur || dn['k' + it.i] != null || loc[it.i]) return; const x = cvX(it, t); if (x < -30 || x > W + 30) return; crate(g, it, x, BELT[it.b] - 1 + Math.sin(t * 9 + it.i) * 0.8, t, cs); });
          drawPops(g, dt); g.restore();
          /* your bin */
          const st = (cs.st || {})[api.me] || 0;
          g.fillStyle = 'rgba(8,10,16,.88)'; rrect(g, 10, 486, W - 20, 64, 12); g.fill(); const mc = colOf(cs.us, api.me); g.strokeStyle = mc; g.lineWidth = 3; rrect(g, 10, 486, W - 20, 64, 12); g.stroke();
          g.fillStyle = mc; rrect(g, 20, 494, 48, 48, 8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(44, 518, 19, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(44, 518, 18, 0, 7); g.clip(); { const av = api.av && api.av(api.me); if (!(av && drawAvFor(av, g, 44, 540, 44, { flip: true, pose: 'face_happy', shadow: false }))) drawAv(g, 44, 540, 44, { flip: true, pose: 'face_happy', shadow: false }); } g.restore();
          T(g, 'TAP YOUR FACE!', 78, 508, '19px ' + L, '#fff', 'left'); T(g, st >= 5 ? 'On fire! +3 per crate' : st > 1 ? 'Streak ' + st : 'Your crates + gold only', 78, 531, F, st >= 5 ? '#ffd77a' : '#c9d2e0', 'left');
          drawAv(g, W - 40, 548, 58, { flip: true, pose: st >= 5 ? 'cheer' : 'neutral', shadow: false });
          strip(g, api, cs.pts || {});
          if (t < 0) { g.fillStyle = 'rgba(8,10,16,.7)'; g.fillRect(0, 60, W, 420); T(g, Math.ceil(-t) > 0 ? String(Math.ceil(-t)) : 'GO!', W / 2, 250, '90px ' + L, '#ffd77a'); T(g, 'Find YOUR face on the crates', W / 2, 330, '24px ' + L, colOf(cs.us, api.me)); T(g, 'Grab yours. Wreck theirs.', W / 2, 365, F, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, t = sx.t(), s = b.sh; if (t < 0 || !sx.items || cs.done) return; if (now() < (s.next || 0)) return; s.next = now() + 420 + Math.random() * 520;
      const me = cvCol(cs.us, b.u), r = Math.random();
      const opts = sx.items.filter((it) => t >= it.t0 && t < it.t0 + it.dur && cs.dn['k' + it.i] == null && cvX(it, t) > 12 && cvX(it, t) < W - 12);
      const pickBy = (f) => { const a = opts.filter(f); return a.length ? a[Math.floor(Math.random() * a.length)] : null; };
      const it = r < 0.74 ? pickBy((x) => x.k === 'gold' || (x.k === 'col' && x.c === me)) : r < 0.9 ? pickBy((x) => x.k === 'col' && x.c !== me) : pickBy((x) => x.k === 'bomb');
      if (it) send({ c: it.i });
    }
  };

  /* ===================================================== TOWER OF TROUBLE */
  const TW = { BH: 24, BW: 150, BASE: 478 };
  SH['tower-trouble'] = {
    host: {
      init(c) { c.cs = { us: c.us, pts: {}, h: {}, pf: {}, out: {}, trb: {}, tf: {}, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0 || cs.out[u]) return;
        if (m.x) { cs.out = put(cs.out, u, 1); if (cs.us.every((v) => cs.out[v])) cs.done = true; c.pub(); return; }
        const n = Math.round(Number(m.n)) || 0; if (n !== (cs.h[u] || 0) + 1) return;
        cs.h = put(cs.h, u, n); if (m.p) { cs.pf = put(cs.pf, u, (cs.pf[u] || 0) + 1); }
        cs.pts = put(cs.pts, u, n * 10 + (cs.pf[u] || 0) * 5); (c.at = c.at || {})[u] = c.now();
        if (m.p) { const o = cs.us.filter((v) => v !== u && !cs.out[v]).sort((a, b) => (cs.pts[b] || 0) - (cs.pts[a] || 0)); const tg = o[0]; if (tg) { cs.trb = put(cs.trb, tg, (cs.trb[tg] || 0) + 1); cs.tf = put(cs.tf, tg, u); } }
        c.pub();
      },
      tick() { },
      rank(c) { const cs = c.cs; return rankOf(c, cs, (u) => (cs.h[u] || 0) + ' high' + (cs.out[u] ? ' (fell)' : ''), 150); }
    },
    mount(api) {
      const S = { n: 0, blocks: [{ x: W / 2, w: TW.BW }], sx: 60, dir: 1, w: TW.BW, speed: 130, pcs: [], out: false, perf: 0, drop: 0, cam: 0, trbSeen: 0, tr: 0, trName: '', flash: 0, nextAt: 0, wob: 0, sent: false };
      api.ctrl(`<p class="note">Tap anywhere to drop the block. Line it up: overhang gets chopped off. Land one nearly perfect and the leader gets TROUBLE: their next block comes in way faster!</p>`);
      const newBlock = () => {
        const cs = api.cs(); const trb = (cs.trb || {})[api.me] || 0; S.tr = 0;
        if (trb > S.trbSeen) { S.trbSeen++; S.tr = 1; const f = (cs.tf || {})[api.me]; S.trName = f ? shortName(api.name(f)) : 'someone'; SFX.bad && SFX.bad(); }
        S.speed = (112 + Math.min(S.n, 36) * 3.4) * (S.tr ? 1.5 : 1); S.sx = S.dir > 0 ? S.w / 2 + 4 : W - S.w / 2 - 4;
      };
      const by = (i) => TW.BASE - (i + 1) * TW.BH + S.cam;
      const drop = () => {
        if (S.out || !api.live() || api.over() || api.t() < 0 || performance.now() < S.nextAt) return; S.nextAt = performance.now() + 160;
        const top = S.blocks[S.blocks.length - 1], dx = S.sx - top.x, lo = Math.max(S.sx - S.w / 2, top.x - top.w / 2), hi = Math.min(S.sx + S.w / 2, top.x + top.w / 2), ov = hi - lo;
        if (ov <= 1) { S.out = true; S.pcs.push({ x: S.sx, bi: S.n + 1, y: 0, w: S.w, vx: dx * 0.6, vy: -80, r: 0, vr: dx > 0 ? 2 : -2, hue: S.n }); SFX.bad && SFX.bad(); api.send({ x: 1 }); return; }
        const perfect = Math.abs(dx) <= 8; let nx, nw;
        if (perfect) { nx = top.x; nw = top.w; S.perf++; if (S.perf >= 3) nw = Math.min(TW.BW, nw + 8); SFX.good && SFX.good(); }
        else { S.perf = 0; nw = ov; nx = (lo + hi) / 2; const cutW = S.w - ov, right = dx > 0, edge = right ? S.sx + S.w / 2 : S.sx - S.w / 2; S.pcs.push({ x: right ? (hi + edge) / 2 : (edge + lo) / 2, bi: S.n + 1, y: 0, w: cutW, vx: right ? 70 : -70, vy: 0, r: 0, vr: right ? 1.6 : -1.6, hue: S.n }); SFX.tap && SFX.tap(); }
        S.n++; S.blocks.push({ x: nx, w: nw, perfect }); S.w = nw; S.drop = 0.2; S.dir = -S.dir;
        if (perfect) pop(nx, by(S.n) - 18, S.perf >= 3 ? 'PERFECT x' + S.perf : 'PERFECT!', '#ffd77a', 1);
        api.send({ n: S.n, p: perfect ? 1 : 0, w: Math.round(nw) }); newBlock();
      };
      api.on('pointerdown', (e) => { e.preventDefault && e.preventDefault(); drop(); }); api.key((k) => { if (k === ' ' || k === 'Enter' || k === 'ArrowDown') drop(); });
      const blockArt = (g, x, y, w, h, hue, perfect) => {
        const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `hsl(${hue},72%,66%)`); gr.addColorStop(1, `hsl(${hue},68%,46%)`); g.fillStyle = gr; rrect(g, x - w / 2, y, w, h, 4); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1.5; rrect(g, x - w / 2, y, w, h, 4); g.stroke(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x - w / 2 + 3, y + 2, w - 6, 3);
        g.fillStyle = 'rgba(0,0,0,.25)'; if (w > 30) { g.beginPath(); g.arc(x - w / 2 + 7, y + h / 2 + 1, 2, 0, 7); g.arc(x + w / 2 - 7, y + h / 2 + 1, 2, 0, 7); g.fill(); }
        if (perfect) { g.strokeStyle = 'rgba(255,240,150,.9)'; g.lineWidth = 2; rrect(g, x - w / 2, y, w, h, 4); g.stroke(); }
      };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; }
          if (cs.done && !api.over()) api.finish();
          if (S.n === 0 && !S.sent) { S.sent = true; newBlock(); }
          const hgt = Math.max(0, ...cs.us.map((u) => (cs.h || {})[u] || 0)), tw = S.n;
          /* swing */
          if (!S.out && t >= 0 && api.live() && !api.over()) { S.sx += S.dir * S.speed * dt; const lo = S.w / 2 + 4, hi = W - S.w / 2 - 4; if (S.sx < lo) { S.sx = lo; S.dir = 1; } if (S.sx > hi) { S.sx = hi; S.dir = -1; } }
          const camT = Math.max(0, S.n - 7) * TW.BH; S.cam += (camT - S.cam) * Math.min(1, dt * 5);
          /* sky and scenery that scrolls with height */
          const hh = S.cam / 600, sg = g.createLinearGradient(0, 0, 0, H), top = Math.min(1, hh * 0.6);
          sg.addColorStop(0, `rgb(${Math.round(110 - 80 * top)},${Math.round(190 - 120 * top)},${Math.round(235 - 90 * top)})`); sg.addColorStop(1, '#dff3f5'); g.fillStyle = sg; g.fillRect(0, 0, W, H);
          if (top > 0.25) { g.fillStyle = `rgba(255,255,255,${Math.min(0.8, top)})`; const r2 = mkRng(7); for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(r2() * W, ((r2() * 900 + S.cam * 0.2 + i * 31) % 560), r2() * 1.6 + 0.4, 0, 7); g.fill(); } }
          g.fillStyle = 'rgba(255,255,255,.85)'; [[50, 120, 1], [250, 70, .8], [320, 210, .9], [130, 300, .7]].forEach(([cx, cy, s2], i) => { const yy = (cy + S.cam * (0.35 + i * 0.05)) % 700 - 40; [[0, 0, 22], [20, 6, 16], [-20, 6, 15]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(cx + dx * s2 + Math.sin(t * 0.2 + i) * 6, yy + dy * s2, r * s2, 0, 7); g.fill(); }); });
          /* ground */
          const gy = TW.BASE + S.cam; if (gy < H + 10) { g.fillStyle = '#6b8f3a'; g.fillRect(0, gy, W, H - gy + 10); g.fillStyle = '#58762d'; g.fillRect(0, gy, W, 6); g.fillStyle = '#8a6a44'; g.fillRect(0, gy + 24, W, H); }
          /* tower, swaying a little more the higher it is */
          const sway = Math.sin(t * 1.7) * Math.min(7, S.n * 0.22);
          g.save(); S.blocks.forEach((b, i) => { const y = by(i), k = (i === 0 ? 0 : (i / Math.max(1, S.n))); const dxs = sway * k; if (y > -30 && y < H + 30) blockArt(g, b.x + dxs, y + (i === S.n && i > 0 ? -Math.max(0, S.drop) * 90 : 0), b.w, TW.BH - 1, i * 14 % 360 + 12, b.perfect); }); g.restore();
          if (S.drop > 0) S.drop = Math.max(0, S.drop - dt);
          /* chopped-off pieces */
          S.pcs.forEach((p) => { p.vy += 900 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.r += p.vr * dt; const yy = by(p.bi) + p.y; g.save(); g.translate(p.x, yy + 11); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - p.y / 500); blockArt(g, 0, -11, p.w, TW.BH - 1, ((p.hue || 0) + 1) * 14 % 360 + 12, false); g.restore(); }); S.pcs = S.pcs.filter((p) => p.y < 520);
          /* the swinging block */
          if (!S.out && t >= 0) { const y = by(S.n + 1) - 62, tr = S.tr; if (tr) { g.fillStyle = 'rgba(255,60,40,.18)'; g.fillRect(0, y - 6, W, TW.BH + 12); }
            g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(S.sx, 0); g.lineTo(S.sx, y); g.stroke(); blockArt(g, S.sx, y, S.w, TW.BH - 1, (S.n + 1) * 14 % 360 + 12, false);
            g.setLineDash([5, 6]); g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(S.sx, y + TW.BH); g.lineTo(S.sx, by(S.n)); g.stroke(); g.setLineDash([]); }
          drawAv(g, S.blocks[S.blocks.length - 1].x + sway, by(S.n), 58, { flip: true, pose: S.out ? 'stunned' : S.perf >= 2 ? 'cheer' : 'balance', shadow: false });
          /* climb race ruler */
          { const x0 = W - 16, y0 = 520, y1 = 96, mx = Math.max(12, hgt + 4); g.fillStyle = 'rgba(10,20,30,.45)'; rrect(g, x0 - 6, y1 - 8, 12, y0 - y1 + 16, 6); g.fill();
            cs.us.slice().sort((a, b) => ((cs.h || {})[a] || 0) - ((cs.h || {})[b] || 0)).forEach((u) => { const hv = (cs.h || {})[u] || 0, y = y0 - (hv / mx) * (y0 - y1), me = u === api.me; g.fillStyle = colOf(cs.us, u); g.globalAlpha = (cs.out || {})[u] ? 0.45 : 1; g.beginPath(); g.arc(x0, y, me ? 8 : 5.5, 0, 7); g.fill(); g.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.4)'; g.lineWidth = me ? 2.4 : 1.4; g.stroke(); g.globalAlpha = 1; }); }
          drawPops(g, dt);
          strip(g, api, cs.pts || {});
          T(g, S.out ? 'Your tower fell at ' + S.n + '!' : 'Height ' + S.n, W / 2, 64, '20px ' + L, S.out ? '#c0392b' : '#1f3b4d');
          if (S.tr && !S.out && t >= 0) { T(g, 'TROUBLE from ' + S.trName + '!', W / 2, 92, '22px ' + L, '#ff4b3a'); }
          if (t < 0) { g.fillStyle = 'rgba(10,25,35,.55)'; g.fillRect(0, 60, W, 440); T(g, String(Math.ceil(-t)), W / 2, 240, '90px ' + L, '#ffd77a'); T(g, 'Tap to drop. Line it up!', W / 2, 320, '24px ' + L, '#fff'); }
          if (S.out && !cs.done) T(g, 'Watching the others\u2026', W / 2, 530, '20px ' + L, '#1f3b4d');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, s = b.sh, t = sx.t(); if (t < 0.4 || cs.done || cs.out[b.u]) return; if (s.w == null) { s.w = TW.BW; s.n = 0; s.sg = 7 + Math.random() * 20; s.perf = 0; } if (now() < (s.next || 0)) return; s.next = now() + 900 + Math.random() * 900 - Math.min(400, s.n * 12);
      const off = (Math.random() + Math.random() + Math.random() - 1.5) * s.sg * 2;
      if (s.w - Math.abs(off) <= 1) { send({ x: 1 }); return; }
      const perfect = Math.abs(off) <= 5; if (perfect) { s.perf++; if (s.perf >= 3) s.w = Math.min(TW.BW, s.w + 8); } else { s.perf = 0; s.w = s.w - Math.abs(off); }
      s.n++; send({ n: s.n, p: perfect ? 1 : 0, w: Math.round(s.w) });
    }
  };

  /* ===================================================== DEFEND YOUR JUNK */
  const DY = { CX: 180, CY: 318, R0: 345, HIT: 44 };
  const DYK = { rat: { s: 74, hp: 1, pts: 1, dmg: 1, r: 17 }, coon: { s: 46, hp: 2, pts: 3, dmg: 1, r: 23 }, gull: { s: 90, hp: 1, pts: 2, dmg: 1, r: 19 }, cat: { s: 40, hp: 1, pts: -2, dmg: 0, r: 21 }, gold: { s: 85, hp: 1, pts: 5, dmg: 0, r: 23 }, boss: { s: 27, hp: 7, pts: 12, dmg: 5, r: 42 } };
  function dyEnemies(seed, n, limit) {
    const r = mkRng(hashStr(seed + ':dy')), out = []; let t = 1.4, i = 0, nextBoss = 15;
    while (t < limit - 1) {
      let kind; const q = r();
      if (t >= nextBoss) { kind = 'boss'; nextBoss += 17; } else kind = q < 0.43 ? 'rat' : q < 0.68 ? 'coon' : q < 0.86 ? 'gull' : q < 0.92 ? 'cat' : 'gold';
      const a = r() * 6.2832, sx = DY.CX + Math.cos(a) * DY.R0, sy = DY.CY + Math.sin(a) * DY.R0, K = DYK[kind]; let tx = DY.CX + Math.cos(a) * DY.HIT, ty = DY.CY + Math.sin(a) * DY.HIT;
      if (kind === 'cat' || kind === 'gold') { const a2 = a + Math.PI + (r() - 0.5) * 1.1; tx = DY.CX + Math.cos(a2) * DY.R0; ty = DY.CY + Math.sin(a2) * DY.R0; }
      const dist = Math.hypot(tx - sx, ty - sy);
      out.push({ i: i++, k: kind, t0: t, sx, sy, tx, ty, dur: dist / K.s, ph: r() * 6, ar: kind === 'cat' || kind === 'gold' ? 99999 : t + dist / K.s });
      t += Math.max(0.3, (1.5 - Math.min(0.95, t / 70)) * 1.55 / Math.sqrt(Math.max(2, n)) * (0.75 + r() * 0.5)) * (kind === 'boss' ? 1.8 : 1);
    }
    return out;
  }
  const dyPos = (e, t) => {
    const u = Math.max(0, (t - e.t0) / e.dur);
    let x = e.sx + (e.tx - e.sx) * u, y = e.sy + (e.ty - e.sy) * u;
    if (e.k === 'gull' || e.k === 'gold') { const dx = e.ty - e.sy, dy = e.sx - e.tx, ln = Math.hypot(dx, dy) || 1, w = Math.sin(t * 5 + e.ph) * 16; x += dx / ln * w; y += dy / ln * w; }
    else { const dx = e.ty - e.sy, dy = e.sx - e.tx, ln = Math.hypot(dx, dy) || 1, w = Math.sin(t * 7 + e.ph) * 3; x += dx / ln * w; y += dy / ln * w; }
    return [x, y];
  };
  SH['defend-junk'] = {
    tickMs: 80,
    host: {
      init(c) {
        c.en = dyEnemies(c.seed, c.us.length, c.limit); const HP = clamp(Number(c.o.hp) || 12, 4, 40); c.hs = {};
        c.pend = c.en.filter((e) => e.ar < 99999).sort((a, b) => a.ar - b.ar); c.cs = { us: c.us, pts: {}, dn: {}, hit: {}, hp: HP, mx: HP, done: false };
      },
      input(c, u, m) {
        const cs = c.cs, e = c.en[m.e]; if (!e || cs.done || !cs.us.includes(u) || c.t() < 0 || cs.dn['k' + e.i] != null) return;
        const t = c.t(); if (t < e.t0 - 0.15 || t > e.t0 + e.dur + 0.3) return; const K = DYK[e.k], k = 'k' + e.i, pp = dyPos(e, t); if (pp[0] < -45 || pp[0] > W + 45 || pp[1] < -45 || pp[1] > H + 45) return;
        if (e.k === 'cat') { cs.dn = put(cs.dn, k, u); cs.pts = put(cs.pts, u, Math.max(0, (cs.pts[u] || 0) - 2)); c.pub(); return; }
        const hits = (cs.hit[k] || 0) + 1; (c.hs[e.i] = c.hs[e.i] || {})[u] = 1;
        if (hits < K.hp) { cs.hit = put(cs.hit, k, hits); c.pub(); return; }
        cs.dn = put(cs.dn, k, u); const pts = Object.assign({}, cs.pts); pts[u] = (pts[u] || 0) + K.pts; Object.keys(c.hs[e.i]).forEach((v) => { if (v !== u) pts[v] = (pts[v] || 0) + 1; }); cs.pts = pts;
        if (e.k === 'gold') cs.hp = Math.min(cs.mx, cs.hp + 2); (c.at = c.at || {})[u] = c.now(); c.pub();
      },
      tick(c) {
        const cs = c.cs; if (cs.done) return; const t = c.t(); let ch = false;
        while (c.pend.length && c.pend[0].ar <= t) { const e = c.pend.shift(); if (cs.dn['k' + e.i] != null) continue; cs.dn = put(cs.dn, 'k' + e.i, 0); cs.hp = Math.max(0, cs.hp - DYK[e.k].dmg); ch = true; if (cs.hp <= 0) { cs.done = true; break; } }
        if (ch) c.pub();
      },
      rank(c) { const cs = c.cs; return rankOf(c, cs, (u) => (cs.pts[u] || 0) + ' pts', 60); }
    },
    mount(api) {
      let en = null, nE = 0; const seen = {}, loc = {}, lh = {}; let shake = 0, lastHp = -1, flash = 0;
      api.ctrl(`<p class="note">Bonk the critters before they reach the junk pile! Raccoons need 2 bonks, the Trash Goblin needs a whole crowd. Golden raccoons heal the pile. Don't bonk the stray cats!</p>`);
      api.on('pointerdown', (e) => {
        if (!en || !api.live() || api.over()) return; const cs = api.cs(); if (cs.done) return; const [x, y] = local(e), t = api.t(); let best = null, bd = 1e9;
        en.forEach((q) => { if (t < q.t0 || t > q.t0 + q.dur || (cs.dn || {})['k' + q.i] != null || loc[q.i]) return; const [px, py] = dyPos(q, t), d = Math.hypot(px - x, py - y), rr = DYK[q.k].r + 14; if (d < rr && d < bd) { bd = d; best = q; } });
        if (!best) return; const K = DYK[best.k], hits = ((cs.hit || {})['k' + best.i] || 0) + 1, [px, py] = dyPos(best, t);
        api.send({ e: best.i }); if (K.hp === 1) loc[best.i] = 1; else { best.sh = 0.18; lh[best.i] = Math.max(lh[best.i] || 0, ((cs.hit || {})['k' + best.i] || 0)) + 1; }
        SFX.tap && SFX.tap(); pop(px, py - 16, best.k === 'cat' ? 'Meow!' : hits >= K.hp ? '+' + K.pts : 'bonk', best.k === 'cat' ? '#ff6b5b' : '#ffd77a');
      });
      const critter = (g, e, x, y, t, hits) => {
        const K = DYK[e.k], ang = Math.atan2(e.ty - e.sy, e.tx - e.sx), flip = Math.cos(ang) < 0 ? -1 : 1, sh = e.sh > 0 ? Math.sin(t * 60) * 3 : 0;
        g.save(); g.translate(x + sh, y); g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(0, K.r * 0.6, K.r * 0.9, K.r * 0.28, 0, 0, 7); g.fill(); if (e.k === 'gull') g.translate(0, -10 + Math.sin(t * 9 + e.ph) * 2);
        g.scale(flip, 1); const wag = Math.sin(t * 10 + e.ph);
        if (e.k === 'rat') { g.strokeStyle = '#d99aa6'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-12, 3); g.quadraticCurveTo(-24, 4 + wag * 5, -26, -4); g.stroke(); g.fillStyle = '#8b8f98'; g.beginPath(); g.ellipse(0, 2, 15, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(13, 0, 8, 6.5, 0, 0, 7); g.fill(); g.fillStyle = '#d99aa6'; g.beginPath(); g.arc(11, -7, 4, 0, 7); g.arc(16, -6, 3.5, 0, 7); g.fill(); g.fillStyle = '#ff4b4b'; g.beginPath(); g.arc(16, -1, 1.6, 0, 7); g.fill(); g.fillStyle = '#f2c4cc'; g.beginPath(); g.arc(21, 1, 1.8, 0, 7); g.fill(); g.fillStyle = '#6f737c'; g.fillRect(-6 + wag * 2, 8, 3, 4); g.fillRect(4 - wag * 2, 8, 3, 4); }
        else if (e.k === 'coon' || e.k === 'gold') { const gd = e.k === 'gold'; g.strokeStyle = gd ? '#f7c948' : '#7b7f88'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, 2); g.quadraticCurveTo(-30, wag * 6, -32, -10); g.stroke(); g.strokeStyle = gd ? '#a87a10' : '#2d3036'; g.lineWidth = 9; g.setLineDash([4, 5]); g.stroke(); g.setLineDash([]);
          g.fillStyle = gd ? '#ffd966' : '#8d919b'; g.beginPath(); g.ellipse(0, 3, 18, 12, 0, 0, 7); g.fill(); g.fillStyle = gd ? '#fff0b0' : '#b8bcc5'; g.beginPath(); g.ellipse(2, 8, 11, 6, 0, 0, 7); g.fill();
          g.fillStyle = gd ? '#ffd966' : '#8d919b'; g.beginPath(); g.arc(15, -3, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(8, -10); g.lineTo(9, -20); g.lineTo(15, -12); g.fill(); g.beginPath(); g.moveTo(17, -13); g.lineTo(22, -20); g.lineTo(23, -9); g.fill();
          g.fillStyle = '#2d3036'; rrect(g, 7, -8, 17, 8, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(12, -4, 2.4, 0, 7); g.arc(19, -4, 2.4, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(12.6, -4, 1.1, 0, 7); g.arc(19.6, -4, 1.1, 0, 7); g.arc(24, 0, 2, 0, 7); g.fill();
          g.fillStyle = gd ? '#a87a10' : '#2d3036'; g.fillRect(-8 + wag * 3, 12, 4, 5); g.fillRect(6 - wag * 3, 12, 4, 5);
          if (gd) { g.fillStyle = '#fff'; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 9); g.fillRect(-10, -16, 3, 3); g.fillRect(20, 8, 3, 3); g.globalAlpha = 1; } }
        else if (e.k === 'gull') { const fl = Math.sin(t * 12 + e.ph) * 12; g.fillStyle = '#e9edf2'; g.beginPath(); g.ellipse(0, 4, 13, 8, 0, 0, 7); g.fill(); g.beginPath(); g.arc(12, -1, 6, 0, 7); g.fill(); g.fillStyle = '#c9ced6'; g.beginPath(); g.moveTo(-2, 0); g.lineTo(-14, -14 - fl); g.lineTo(6, -2); g.fill(); g.beginPath(); g.moveTo(-2, 6); g.lineTo(-12, 20 + fl); g.lineTo(6, 8); g.fill(); g.fillStyle = '#ffa42b'; g.beginPath(); g.moveTo(17, -2); g.lineTo(26, 0); g.lineTo(17, 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(13, -2, 1.4, 0, 7); g.fill(); }
        else if (e.k === 'cat') { g.strokeStyle = '#f09a3e'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, 3); g.quadraticCurveTo(-24, -4 + wag * 5, -22, -16); g.stroke(); g.fillStyle = '#f09a3e'; g.beginPath(); g.ellipse(0, 3, 15, 10, 0, 0, 7); g.fill(); g.beginPath(); g.arc(13, -3, 9, 0, 7); g.fill(); g.beginPath(); g.moveTo(7, -9); g.lineTo(8, -18); g.lineTo(13, -11); g.fill(); g.beginPath(); g.moveTo(15, -11); g.lineTo(19, -18); g.lineTo(21, -7); g.fill(); g.strokeStyle = '#c4701f'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-6 + k * 5, -4); g.lineTo(-4 + k * 5, 8); g.stroke(); } g.fillStyle = '#5ac36b'; g.beginPath(); g.arc(11, -4, 2, 0, 7); g.arc(17, -4, 2, 0, 7); g.fill(); g.fillStyle = '#ff6b8a'; g.font = '16px sans-serif'; g.textAlign = 'center'; g.fillText('\u2665', 2, -22); }
        else { const sq = Math.sin(t * 5) * 2; g.fillStyle = '#4d8a3a'; g.beginPath(); g.ellipse(0, 4, 36 + sq, 30 - sq, 0, 0, 7); g.fill(); g.fillStyle = '#6aad4e'; g.beginPath(); g.ellipse(-4, -2, 26, 20, 0, 0, 7); g.fill(); g.fillStyle = '#9aa0a8'; g.beginPath(); g.ellipse(2, -30, 22, 6, 0, 0, 7); g.fill(); g.fillStyle = '#7b8088'; g.fillRect(-8, -36, 20, 6); g.fillStyle = '#fff'; g.beginPath(); g.arc(-4, -6, 7, 0, 7); g.arc(14, -6, 7, 0, 7); g.fill(); g.fillStyle = '#c1121f'; g.beginPath(); g.arc(-2, -5, 3, 0, 7); g.arc(16, -5, 3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-6, 10); g.lineTo(-2, 20); g.lineTo(2, 10); g.moveTo(8, 10); g.lineTo(12, 20); g.lineTo(16, 10); g.fill(); g.fillStyle = '#2b2b2b'; g.beginPath(); g.moveTo(-10, 8); g.quadraticCurveTo(4, 14, 20, 8); g.quadraticCurveTo(4, 2, -10, 8); g.fill(); }
        g.restore();
        if (K.hp > 1) { const w = K.r * 1.6, f = 1 - hits / K.hp; g.fillStyle = 'rgba(0,0,0,.5)'; rrect(g, x - w / 2, y - K.r - 14, w, 6, 3); g.fill(); g.fillStyle = f > 0.5 ? '#6adb6a' : '#ffb03b'; rrect(g, x - w / 2 + 1, y - K.r - 13, Math.max(2, (w - 2) * f), 4, 2); g.fill(); }
      };
      const pile = (g, hpf, t, sh) => {
        g.save(); g.translate(DY.CX + sh, DY.CY); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 34, 58, 14, 0, 0, 7); g.fill();
        const has = (a) => hpf > a;
        if (has(0.0)) { g.fillStyle = '#3f6b3a'; g.beginPath(); g.ellipse(-26, 16, 20, 17, 0, 0, 7); g.fill(); g.fillStyle = '#2f5230'; g.fillRect(-30, -2, 8, 5); }
        if (has(0.12)) { g.fillStyle = '#d9dde3'; rrect(g, 6, -34, 34, 60, 4); g.fill(); g.fillStyle = '#aab0b9'; g.fillRect(6, -6, 34, 3); g.fillStyle = '#88909b'; g.fillRect(12, -24, 3, 12); g.fillRect(12, 6, 3, 10); }
        if (has(0.28)) { g.fillStyle = '#23252b'; g.beginPath(); g.arc(-4, 20, 17, 0, 7); g.fill(); g.fillStyle = '#6b6f78'; g.beginPath(); g.arc(-4, 20, 7, 0, 7); g.fill(); }
        if (has(0.45)) { g.fillStyle = '#5a4a3a'; rrect(g, -42, -14, 30, 24, 3); g.fill(); g.fillStyle = '#7ec8e8'; g.fillRect(-39, -11, 20, 15); g.fillStyle = '#d33'; g.fillRect(-14, -8, 3, 3); }
        if (has(0.6)) { g.fillStyle = '#4a7a3f'; g.beginPath(); g.ellipse(26, 22, 17, 14, 0, 0, 7); g.fill(); }
        if (has(0.75)) { g.strokeStyle = '#a5acb7'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, -16); g.quadraticCurveTo(-4, -44, 8, -30); g.stroke(); g.fillStyle = '#e7d7a6'; g.beginPath(); g.ellipse(-16, -22, 12, 5, 0.4, 0, 7); g.fill(); }
        if (has(0.9)) { g.fillStyle = '#e8cf62'; g.beginPath(); g.moveTo(12, -34); g.lineTo(18, -48); g.lineTo(24, -34); g.fill(); g.fillStyle = '#c0392b'; g.fillRect(-6, -20, 10, 10); }
        g.restore();
      };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; }
          if (!en || nE !== cs.us.length) { nE = cs.us.length; en = dyEnemies(api.seed, nE, api.limit); }
          if (cs.done && !api.over()) api.finish();
          const dn = cs.dn || {}, hp = cs.hp == null ? 1 : cs.hp, mx = cs.mx || 12, hpf = hp / mx;
          if (lastHp >= 0 && hp < lastHp) { shake = 0.3; flash = 0.35; SFX.bad && SFX.bad(); } lastHp = hp;
          Object.keys(dn).forEach((k) => { if (seen[k]) return; seen[k] = 1; const u = dn[k], e = en[Number(k.slice(1))]; if (!e || !u) return; const [px, py] = dyPos(e, Math.min(t, e.t0 + e.dur)); if (u !== api.me) pop(px, py - 12, e.k === 'cat' ? 'Meow!' : '+' + DYK[e.k].pts, colOf(cs.us, u)); });
          g.save(); if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8); }
          const sg = g.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, '#46345e'); sg.addColorStop(0.5, '#8a5a62'); sg.addColorStop(1, '#5a4636'); g.fillStyle = sg; g.fillRect(-10, -10, W + 20, H + 20);
          g.fillStyle = '#6e5a42'; g.fillRect(-10, 150, W + 20, H); const r2 = mkRng(11); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r2() > 0.5 ? '40,30,20' : '130,105,80'},.25)`; g.beginPath(); g.ellipse(r2() * W, 160 + r2() * 420, 10 + r2() * 16, 3 + r2() * 5, 0, 0, 7); g.fill(); }
          g.strokeStyle = 'rgba(255,230,160,.12)'; g.lineWidth = 3; g.setLineDash([8, 10]); g.beginPath(); g.arc(DY.CX, DY.CY, 118, 0, 7); g.stroke(); g.setLineDash([]);
          pile(g, hpf, t, shake > 0 ? Math.sin(t * 70) * 3 : 0);
          if (t >= 0) en.forEach((e) => { if (t < e.t0 || t > e.t0 + e.dur || dn['k' + e.i] != null || loc[e.i]) return; if (e.sh > 0) e.sh -= dt; const [x, y] = dyPos(e, t); if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return; critter(g, e, x, y, t, Math.max(lh[e.i] || 0, (cs.hit || {})['k' + e.i] || 0)); });
          drawPops(g, dt); g.restore();
          if (flash > 0) { flash -= dt; g.fillStyle = `rgba(255,40,30,${flash * 0.6})`; g.fillRect(0, 0, W, H); }
          /* pile health */
          g.fillStyle = 'rgba(10,8,18,.82)'; rrect(g, 10, 56, W - 20, 26, 9); g.fill(); g.fillStyle = hpf > 0.5 ? '#6adb6a' : hpf > 0.25 ? '#ffb03b' : '#ff5a4a'; rrect(g, 14, 60, Math.max(4, (W - 28) * hpf), 18, 6); g.fill(); T(g, 'JUNK PILE ' + hp + ' / ' + mx, W / 2, 69.5, '700 13px "Fredoka",sans-serif', '#fff');
          strip(g, api, cs.pts || {});
          if (t < 0) { g.fillStyle = 'rgba(10,8,18,.6)'; g.fillRect(0, 90, W, 440); T(g, String(Math.ceil(-t)), W / 2, 250, '90px ' + L, '#ffd77a'); T(g, 'Protect the junk!', W / 2, 330, '28px ' + L, '#fff'); T(g, 'Tap the critters', W / 2, 364, F, '#e6d9c0'); }
          if (cs.done && hp <= 0) T(g, 'The pile is gone!', W / 2, 300, '38px ' + L, '#ff9a8a');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, t = sx.t(), s = b.sh; if (t < 0 || cs.done || !sx.en) return; if (now() < (s.next || 0)) return; s.next = now() + 900 + Math.random() * 1300;
      const opts = sx.en.filter((e) => { if (t < e.t0 + 0.2 || t >= e.t0 + e.dur || cs.dn['k' + e.i] != null || (e.k === 'cat' && Math.random() > 0.05)) return false; const p = dyPos(e, t); return Math.hypot(p[0] - DY.CX, p[1] - DY.CY) < 200 && Math.random() < 0.45; }); if (!opts.length) return;
      opts.sort((a, c) => (c.k === 'boss') - (a.k === 'boss') || a.ar - c.ar); send({ e: opts[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * opts.length)].i });
    }
  };
}
