// SCREWVIVOR shared-board challenges, part 4: Conveyor Chaos, Tower of Trouble and Defend Your Junk.
// Each has a host half (the referee), a phone half (draws the board, sends this player's moves) and a bot half for testing.
import { scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor, $, pnow, rnd, running } from './sv-games.js';
import { ALL_ITEMS, item } from './sv-items.js';

export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; const z = parseFloat((/([\d.]+)px/.exec(font) || [0, 14])[1]); if (z >= 10 && col !== '#102') { g.lineJoin = 'round'; g.lineWidth = Math.max(2.4, z * 0.17); g.strokeStyle = 'rgba(22,12,6,.8)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 13px "Fredoka",sans-serif';
  const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
  const rankOf = (c, cs, labFn, scale) => { const k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: labFn(u), p: Math.max(0, (cs.pts[u] || 0) / scale), done: !!cs.done })); };
  const mine_ = [], POP = () => { const v = running(); return v ? v.pops || (v.pops = []) : mine_; };
  const drawPops = (g, dt) => { const pops = POP(); for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.l -= dt; if (p.l <= 0) { pops.splice(i, 1); continue; } p.y -= 38 * dt; g.globalAlpha = Math.min(1, p.l * 1.6); g.font = (p.big ? '32px ' : '24px ') + L; { const hw = g.measureText(p.txt).width / 2 + 8; T(g, p.txt, clamp(p.x, hw, W - hw), p.y, (p.big ? '32px ' : '24px ') + L, p.c); } g.globalAlpha = 1; } };
  const pop = (x, y, txt, c, big) => POP().push({ x, y, txt, c, l: 1, big });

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
          g.save(); if (shake > 0) { shake -= dt; g.translate((rnd() - 0.5) * 6, (rnd() - 0.5) * 6); }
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
          panel(g, 10, 486, W - 20, 64, 12); const mc = colOf(cs.us, api.me); g.strokeStyle = mc; g.lineWidth = 3; rrect(g, 10, 486, W - 20, 64, 12); g.stroke();
          g.fillStyle = mc; rrect(g, 20, 494, 48, 48, 8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(44, 518, 19, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(44, 518, 18, 0, 7); g.clip(); { const av = api.av && api.av(api.me); if (!(av && drawAvFor(av, g, 44, 540, 44, { flip: true, pose: 'face_happy', shadow: false }))) drawAv(g, 44, 540, 44, { flip: true, pose: 'face_happy', shadow: false }); } g.restore();
          T(g, 'TAP YOUR FACE!', 78, 508, '19px ' + L, '#fff', 'left'); T(g, st >= 5 ? 'On fire! +3 per crate' : st > 1 ? 'Streak ' + st : 'Your crates + gold only', 78, 531, F, st >= 5 ? '#ffd77a' : '#c9d2e0', 'left');
          drawAv(g, W - 40, 548, 58, { flip: true, pose: st >= 5 ? 'cheer' : 'neutral', shadow: false });
          strip(g, api, cs.pts || {});
          if (t < 0) { g.fillStyle = 'rgba(8,10,16,.7)'; g.fillRect(0, 60, W, 420); T(g, Math.ceil(-t) > 0 ? String(Math.ceil(-t)) : 'GO!', W / 2, 250, '90px ' + L, '#ffd77a'); T(g, 'Find YOUR face on the crates', W / 2, 330, '24px ' + L, colOf(cs.us, api.me)); T(g, 'Grab yours. Wreck theirs.', W / 2, 365, F, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, t = sx.t(), s = b.sh; if (t < 0 || !sx.items || cs.done) return; if (now() < (s.next || 0)) return; s.next = now() + 420 + rnd() * 520;
      const me = cvCol(cs.us, b.u), r = rnd();
      const opts = sx.items.filter((it) => t >= it.t0 && t < it.t0 + it.dur && cs.dn['k' + it.i] == null && cvX(it, t) > 12 && cvX(it, t) < W - 12);
      const pickBy = (f) => { const a = opts.filter(f); return a.length ? a[Math.floor(rnd() * a.length)] : null; };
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
        if (S.out || !api.live() || api.over() || api.t() < 0 || pnow() < S.nextAt) return; S.nextAt = pnow() + 160;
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
        pblock(g, x - w / 2, y, w, h, '', ['red', 'gold', 'green', 'teal', 'blue', 'purple', 'pink', 'wood'][Math.round((hue - 12) / 14) % 8 & 7], 4);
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
          scene(g, 'beach', Math.min(0, -300 + S.cam * 0.34), '#7ec8e8');
          { const up = Math.max(0, Math.min(1, (S.cam - 420) / 900)); if (up > 0) { sg.addColorStop(0, `rgba(12,14,60,${up * 0.95})`); sg.addColorStop(1, `rgba(60,40,120,${up * 0.6})`); g.fillStyle = sg; g.fillRect(-(globalThis.__EX||0), 0, 360 + 2 * (globalThis.__EX||0), 560); const r2 = mkRng(7); for (let i = 0; i < 40; i++) { const sx = r2() * W, sy = (r2() * 900 + S.cam * 0.2 + i * 31) % 560, sr = r2() * 1.5 + 0.4; g.fillStyle = `rgba(255,250,225,${up * (0.6 + 0.4 * Math.sin(t * 2 + i))})`; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill(); } } }
          /* ground */
          const gy = TW.BASE + S.cam; if (gy < H + 10) { g.fillStyle = 'rgba(90,56,20,.32)'; g.beginPath(); g.ellipse(188, gy + 26, 118, 12, 0, 0, 7); g.fill(); pblock(g, 180 - 100, gy, 200, 24, '', 'stone', 5); }
          /* tower, swaying a little more the higher it is */
          const sway = Math.sin(t * 1.7) * Math.min(7, S.n * 0.22);
          g.save(); S.blocks.forEach((b, i) => { const y = by(i), k = (i === 0 ? 0 : (i / Math.max(1, S.n))); const dxs = sway * k; if (y > -30 && y < H + 30) blockArt(g, b.x + dxs, y + (i === S.n && i > 0 ? -Math.max(0, S.drop) * 90 : 0), b.w, TW.BH - 1, i * 14 % 360 + 12, b.perfect); }); g.restore();
          if (S.drop > 0) S.drop = Math.max(0, S.drop - dt);
          /* chopped-off pieces */
          S.pcs.forEach((p) => { p.vy += 900 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.r += p.vr * dt; const yy = by(p.bi) + p.y; g.save(); g.translate(p.x, yy + 11); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - p.y / 500); blockArt(g, 0, -11, p.w, TW.BH - 1, ((p.hue || 0) + 1) * 14 % 360 + 12, false); g.restore(); }); S.pcs = S.pcs.filter((p) => p.y < 520);
          /* the swinging block */
          if (!S.out && t >= 0) { const y = by(S.n + 1) - 62, tr = S.tr; if (tr) { g.fillStyle = 'rgba(255,60,40,.18)'; g.fillRect(0, y - 6, W, TW.BH + 12); }
            rope(g, [[S.sx, -10], [S.sx, y + 2]], 4); blockArt(g, S.sx, y, S.w, TW.BH - 1, (S.n + 1) * 14 % 360 + 12, false);
            g.setLineDash([5, 6]); g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(S.sx, y + TW.BH); g.lineTo(S.sx, by(S.n)); g.stroke(); g.setLineDash([]); }
          drawAv(g, S.blocks[S.blocks.length - 1].x + sway, by(S.n), 58, { flip: true, pose: S.out ? 'stunned' : S.perf >= 2 ? 'cheer' : 'balance', shadow: false });
          /* climb race ruler */
          { const x0 = W - 16, y0 = 520, y1 = 96, mx = Math.max(12, hgt + 4); g.fillStyle = 'rgba(10,20,30,.45)'; rrect(g, x0 - 6, y1 - 8, 12, y0 - y1 + 16, 6); g.fill();
            cs.us.slice().sort((a, b) => ((cs.h || {})[a] || 0) - ((cs.h || {})[b] || 0)).forEach((u) => { const hv = (cs.h || {})[u] || 0, y = y0 - (hv / mx) * (y0 - y1), me = u === api.me; g.fillStyle = colOf(cs.us, u); g.globalAlpha = (cs.out || {})[u] ? 0.45 : 1; g.beginPath(); g.arc(x0, y, me ? 8 : 5.5, 0, 7); g.fill(); g.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.4)'; g.lineWidth = me ? 2.4 : 1.4; g.stroke(); g.globalAlpha = 1; }); }
          drawPops(g, dt);
          strip(g, api, cs.pts || {});
          txt(g, S.out ? 'Your tower fell at ' + S.n + '!' : 'Height ' + S.n, W / 2, 66, 23, S.out ? '#ff9a8a' : '#fff');
          if (S.tr && !S.out && t >= 0) { T(g, 'TROUBLE from ' + S.trName + '!', W / 2, 92, '22px ' + L, '#ff4b3a'); }
          if (t < 0) { g.fillStyle = 'rgba(10,25,35,.55)'; g.fillRect(0, 60, W, 440); T(g, String(Math.ceil(-t)), W / 2, 240, '90px ' + L, '#ffd77a'); T(g, 'Tap to drop. Line it up!', W / 2, 320, '24px ' + L, '#fff'); }
          if (S.out && !cs.done) txt(g, 'Watching the others\u2026', W / 2, 530, 20, '#fff');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs, s = b.sh, t = sx.t(); if (t < 0.4 || cs.done || cs.out[b.u]) return; if (s.w == null) { s.w = TW.BW; s.n = 0; s.sg = 7 + rnd() * 20; s.perf = 0; } if (now() < (s.next || 0)) return; s.next = now() + 900 + rnd() * 900 - Math.min(400, s.n * 12);
      const off = (rnd() + rnd() + rnd() - 1.5) * s.sg * 2;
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
  /* ===================================================== DEFEND YOUR JUNK: everybody builds defenses around their OWN pile */
  const DJ = { C: 9, R: 9, S: 38, GX: 9, GY: 147, BUILD: 9, WAVE: 16, PICK: 8, TOP: 5, TALL: 3 };   // TALL = walls this high stop birds
  DJ.P = DJ.BUILD + DJ.WAVE;
  const DJK = { rat: { hp: 1, spd: 2.1, dmg: 4, bite: 2, r: 14 }, coon: { hp: 3, spd: 1.35, dmg: 8, bite: 4, r: 19 }, gull: { hp: 1, spd: 2.3, dmg: 5, bite: 0, r: 16 }, boss: { hp: 20, spd: 0.8, dmg: 30, bite: 9, r: 30 } };
  /* critters toughen up as the waves go on, and the hammer needs a moment between swings, so walls and spikes have to do some of the work */
  const djHp = (k, w) => DJK[k].hp + (k === 'boss' ? 0 : Math.floor(w / 2)), SWING = 0.26;
  const djPer = (k) => { k = ((k % 32) + 32) % 32; if (k < 9) return [k, 0]; if (k < 17) return [8, k - 8]; if (k < 25) return [24 - k, 8]; return [0, 32 - k]; };
  function djSched(seed, W) {
    const r = mkRng(hashStr(seed + ':dj2')), out = []; let i = 0;
    for (let w = 0; w < W; w++) {
      const n = 7 + w * 3;
      for (let j = 0; j < n; j++) {
        const q = r(), last = w === W - 1 && j === n - 1; let k = last ? 'boss' : q < 0.5 ? 'rat' : q < 0.8 ? 'coon' : 'gull'; if (w === 0 && k === 'coon') k = 'rat';
        const [c, rw] = djPer(Math.floor(r() * 32)), at = last ? 10.5 : (Math.floor(j / 3) * 3 + r() * 1.6) * (9.6 / n);
        out.push({ i: i++, k, c, r: rw, w, T: w * DJ.P + DJ.BUILD + at, ph: r() * 6 });
      }
    }
    return out;
  }
  SH['defend-junk'] = {
    tickMs: 200, pubMs: 120,
    host: {
      init(c) { c.W = clamp(Number(c.o.waves) || 4, 2, 8); const tr = {}, kl = {}; c.us.forEach((u) => { tr[u] = 100; kl[u] = 0; }); c.cs = { us: c.us, pts: tr, k: kl, fin: {}, W: c.W, done: false }; },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0) return; const t = c.t();
        const s = clamp(Math.round(Number(m.s)), 0, 100), k = clamp(Math.round(Number(m.n) || 0), 0, 200);
        if (Number.isFinite(s)) cs.pts = put(cs.pts, u, Math.min(cs.pts[u] == null ? 100 : cs.pts[u], s));
        if (k >= (cs.k[u] || 0)) cs.k = put(cs.k, u, k);
        if (cs.pts[u] === 0 && !(cs.z || {})[u]) cs.z = put(cs.z, u, Math.max(1, Math.round(t * 10)));
        if (m.fin && !cs.fin[u]) { cs.fin = put(cs.fin, u, 1); if (cs.us.every((x) => cs.fin[x])) cs.done = true; }
        (c.at = c.at || {})[u] = c.now(); c.pub();
      },
      tick() { },
      rank(c) { const cs = c.cs, key = (u) => (cs.pts[u] == null ? 100 : cs.pts[u]) * 10 + ((cs.z || {})[u] ? Math.min(8.9, cs.z[u] / 10 / (DJ.PICK + c.W * DJ.P + 8) * 9) : Math.min(9, (cs.k[u] || 0) * 0.05)), wv = (u) => clamp(Math.floor((cs.z[u] / 10 - DJ.PICK) / DJ.P) + 1, 1, c.W); return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: (cs.z || {})[u] ? 'Lost it in wave ' + wv(u) : (cs.pts[u] == null ? 100 : cs.pts[u]) + ' left', p: (cs.pts[u] == null ? 100 : cs.pts[u]) / 100, done: !!cs.fin[u] })); }
    },
    mount(api) {
      const C = DJ.C, R = DJ.R, SZ = DJ.S, GX = DJ.GX, GY = DJ.GY, W_ = () => (api.cs().W || 4);
      const S = { en: [], ns: 0, grid: new Array(C * R).fill(null), scrap: 14, tre: 100, junk: -1, kills: 0, tool: 'bar', paid: -1, dist: null, ver: 0, dver: -1, sched: null, sentAt: 0, sentS: -1, sentK: -1, fin: false, shake: 0, flash: 0, cd: 0, hover: -1 };
      api.ctrl(`<p class="note">Tap a square to build a wall, and tap it again to stack it higher. Taller walls are harder to chew through, and a wall 3 high or more stops the birds too. Bonk anything you can reach!</p>`);
      const cx = (c) => GX + (c + 0.5) * SZ, cy = (r) => GY + (r + 0.5) * SZ;
      const lv = (cell) => (cell && cell.k === 'bar' ? Math.max(1, Math.ceil(cell.hp / 8)) : 0), cost = (cell) => (cell && cell.k === 'bar' ? 3 + 3 * lv(cell) : 1);
      const calcDist = () => {
        const d = new Array(C * R).fill(1e9); d[4 + 4 * C] = 0; let ch = true, n = 0;
        while (ch && n++ < 40) { ch = false; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = c + r * C; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = c + dx, b = r + dy; if (a < 0 || b < 0 || a >= C || b >= R) return; const v = d[a + b * C] + cost(S.grid[a + b * C]); if (v < d[i]) { d[i] = v; ch = true; } }); } }
        S.dist = d; S.dver = S.ver;
      };
      const addScrap = (n, x, y) => { S.scrap += n; if (x != null) pop(x, y, '+' + n + ' scrap', '#bfe6ff'); };
      const toolbar = [{ id: 'bar', x: 10, w: 108, lab: 'WALL', sub: '1 scrap a level' }, { id: 'spk', x: 126, w: 108, lab: 'SPIKES', sub: '2 scrap' }, { id: 'del', x: 242, w: 108, lab: 'REMOVE', sub: 'refund 1' }];
      const bonk = (x, y) => {
        let best = null, bd = 1e9; S.en.forEach((e) => { const d = Math.hypot(cx(e.x) - x, cy(e.y) - y), rr = DJK[e.k].r + 12; if (d < rr && d < bd) { bd = d; best = e; } }); if (!best) return false; if (api.t() < S.cd) return true; S.cd = api.t() + SWING;
        const e = best; e.hp -= 1; e.sh = 0.18; SFX.tap && SFX.tap();
        if (e.hp <= 0) { S.kills++; const bonus = e.k === 'boss' ? 4 : e.k === 'coon' ? 2 : 1; addScrap(bonus, cx(e.x), cy(e.y) - 18); dead.push({ e: { k: e.k, sx: 0, sy: 0, tx: e.fx || 1, ty: 0, ph: e.ph, sh: 0 }, x: cx(e.x), y: cy(e.y), l: 0.6, dir: (e.fx || 1) < 0 ? -1 : 1 }); e.gone = 1; } else pop(cx(e.x), cy(e.y) - 16, 'bonk', '#ffd77a');
        return true;
      };
      api.on('pointerdown', (e) => {
        if (!api.live() || api.over() || S.fin || S.tre <= 0) return; const [x, y] = local(e), t = api.t(); if (pickOpen(t)) { const i = pickAt(x, y); if (i >= 0) { S.junk = i; SFX.good && SFX.good(); } return; } if (t < 0) return;
        if (y > 488) { const b = toolbar.find((q) => x >= q.x && x <= q.x + q.w); if (b) { S.tool = b.id; SFX.tap && SFX.tap(); } return; }
        mal.push({ x, y, l: 0.22 }); if (bonk(x, y)) return;
        const c = Math.floor((x - GX) / SZ), r = Math.floor((y - GY) / SZ); if (c < 0 || r < 0 || c >= C || r >= R || (c === 4 && r === 4)) return; const i = c + r * C, cur = S.grid[i];
        if (S.tool === 'del') { if (cur) { S.grid[i] = null; S.ver++; addScrap(1, cx(c), cy(r) - 14); } return; }
        const up = cur && cur.k === 'bar' && S.tool === 'bar'; if (cur && !up) return; if (up && cur.hp > (DJ.TOP - 1) * 8) { if (cur.hp >= DJ.TOP * 8) pop(cx(c), cy(r) - 22, 'max height', '#bfe6ff'); if (cur.hp >= DJ.TOP * 8) return; } if (!up && S.en.some((q) => Math.hypot(cx(q.x) - x, cy(q.y) - y) < 46)) return; const need = S.tool === 'spk' ? 2 : 1; if (S.scrap < need) { SFX.bad && SFX.bad(); if (api.t() - (S.nsT || -9) > 1.2) { S.nsT = api.t(); pop(cx(c), cy(r) - 10, 'need scrap', '#ff9a8a'); } return; }
        S.scrap -= need; if (up) { cur.hp = Math.min(DJ.TOP * 8, cur.hp + 8); if (lv(cur) === DJ.TALL && !cur.tall) { cur.tall = 1; pop(cx(c), cy(r) - 26, 'bird proof!', '#9bf0a8'); } } else S.grid[i] = S.tool === 'spk' ? { k: 'spk', hp: 10 } : { k: 'bar', hp: 8 }; S.ver++; SFX.good && SFX.good();
      });
      const O = '#1d1622';
      const blob = (g, x, y, rx, ry, fill, rot) => { g.fillStyle = fill; g.strokeStyle = O; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 7); g.fill(); g.stroke(); };
      const poly = (g, pts, fill, lw) => { g.fillStyle = fill; g.strokeStyle = O; g.lineWidth = lw || 2; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); g.stroke(); };
      const box = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.strokeStyle = O; g.lineWidth = 2; rrect(g, x, y, w, h, r); g.fill(); g.stroke(); };
      const eye = (g, x, y, r) => { g.fillStyle = '#fff'; g.strokeStyle = O; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + r * 0.3, y + r * 0.1, r * 0.55, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.5, y - r * 0.2, r * 0.2, 0, 7); g.fill(); };
      const star5 = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.5708 + i * 0.6283, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
      const dead = [], mal = [];
      /* static night-time junkyard backdrop */
      const bgc = document.createElement('canvas'); bgc.width = W; bgc.height = H; {
        const b = bgc.getContext('2d'), r = mkRng(11);
        let gr = b.createLinearGradient(0, 0, 0, 175); gr.addColorStop(0, '#171232'); gr.addColorStop(0.55, '#4a2a5c'); gr.addColorStop(1, '#d0706a'); b.fillStyle = gr; b.fillRect(0, 0, W, 176);
        for (let i = 0; i < 46; i++) { b.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; b.beginPath(); b.arc(r() * W, r() * 110, 0.5 + r() * 1.1, 0, 7); b.fill(); }
        gr = b.createRadialGradient(292, 66, 6, 292, 66, 70); gr.addColorStop(0, 'rgba(255,245,200,.55)'); gr.addColorStop(1, 'rgba(255,245,200,0)'); b.fillStyle = gr; b.fillRect(210, 0, 160, 150);
        b.fillStyle = '#f6efd2'; b.beginPath(); b.arc(292, 66, 25, 0, 7); b.fill(); b.fillStyle = 'rgba(190,175,140,.5)'; [[-8, -6, 6], [9, 5, 5], [-3, 11, 3.5], [10, -10, 3]].forEach(([dx, dy, rr]) => { b.beginPath(); b.arc(292 + dx, 66 + dy, rr, 0, 7); b.fill(); });
        const heap = (base, hmax, col, seed) => { const rr = mkRng(seed); b.fillStyle = col; b.beginPath(); b.moveTo(0, base); let x = 0; while (x < W + 20) { const h = hmax * (0.35 + rr() * 0.65); b.lineTo(x, base - h); x += 10 + rr() * 22; } b.lineTo(W, base); b.closePath(); b.fill(); };
        heap(176, 62, '#2b2040', 3); for (let i = 0; i < 9; i++) { b.fillStyle = '#2b2040'; b.beginPath(); b.arc(10 + i * 41 + r() * 14, 126 + r() * 18, 6 + r() * 7, 0, 7); b.fill(); } heap(176, 36, '#1b1428', 8);
        b.fillStyle = '#120d1c'; b.fillRect(0, 150, W, 4); for (let x = 6; x < W; x += 26) b.fillRect(x, 126, 4, 52); b.strokeStyle = 'rgba(120,110,150,.22)'; b.lineWidth = 1; for (let x = -30; x < W + 30; x += 8) { b.beginPath(); b.moveTo(x, 130); b.lineTo(x + 30, 172); b.stroke(); b.beginPath(); b.moveTo(x + 30, 130); b.lineTo(x, 172); b.stroke(); }
        gr = b.createLinearGradient(0, 172, 0, H); gr.addColorStop(0, '#6e5a49'); gr.addColorStop(0.5, '#54443a'); gr.addColorStop(1, '#382c28'); b.fillStyle = gr; b.fillRect(0, 172, W, H - 172); b.fillStyle = '#120d1c'; b.fillRect(0, 170, W, 5);
        for (let i = 0; i < 70; i++) { b.fillStyle = r() > 0.5 ? 'rgba(30,20,16,.22)' : 'rgba(170,140,105,.18)'; b.beginPath(); b.ellipse(r() * W, 180 + r() * 380, 8 + r() * 18, 2.5 + r() * 5, 0, 0, 7); b.fill(); }
        b.strokeStyle = 'rgba(25,18,14,.3)'; b.lineWidth = 7; [[60, 540], [95, 540]].forEach(([x0]) => { b.beginPath(); b.moveTo(x0, 580); b.bezierCurveTo(x0 + 30, 470, x0 - 30, 390, x0 + 40, 240); b.stroke(); }); b.strokeStyle = 'rgba(25,18,14,.22)'; b.beginPath(); b.moveTo(320, 580); b.bezierCurveTo(300, 480, 340, 430, 280, 320); b.stroke();
        [[70, 470, 30, 9], [300, 250, 26, 8], [280, 505, 34, 10]].forEach(([x, y, rx, ry]) => { gr = b.createLinearGradient(0, y - ry, 0, y + ry); gr.addColorStop(0, 'rgba(120,100,170,.55)'); gr.addColorStop(1, 'rgba(60,50,100,.55)'); b.fillStyle = gr; b.beginPath(); b.ellipse(x, y, rx, ry, 0, 0, 7); b.fill(); b.strokeStyle = 'rgba(255,255,255,.18)'; b.lineWidth = 1; b.beginPath(); b.ellipse(x, y, rx - 3, ry - 2, 0, 3.5, 5.6); b.stroke(); });
        for (let i = 0; i < 26; i++) { const x = r() * W, y = 190 + r() * 370, k = i % 4; if (k === 0) { b.fillStyle = '#9aa3ad'; b.fillRect(x, y, 5, 7); b.fillStyle = '#6b737d'; b.fillRect(x, y, 5, 2); } else if (k === 1) { b.fillStyle = 'rgba(230,225,210,.7)'; b.save(); b.translate(x, y); b.rotate(r() * 3); b.fillRect(-4, -3, 8, 6); b.restore(); } else if (k === 2) { b.fillStyle = '#4c8a3c'; b.fillRect(x, y, 3, 8); b.fillRect(x, y - 3, 3, 3); } else { b.strokeStyle = '#3f6e30'; b.lineWidth = 1.4; b.beginPath(); b.moveTo(x, y); b.lineTo(x - 2, y - 6); b.moveTo(x + 1, y); b.lineTo(x + 3, y - 7); b.stroke(); } }
        gr = b.createRadialGradient(W / 2, 330, 180, W / 2, 330, 420); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,4,16,.55)'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      }
      const critter = (g, e, x, y, t, hits, nobar) => {
        const K = DYK[e.k], ang = Math.atan2(e.ty - e.sy, e.tx - e.sx), flip = Math.cos(ang) < 0 ? -1 : 1, sh = e.sh > 0 ? Math.sin(t * 60) * 3 : 0, run = e.k !== 'cat' && e.k !== 'gold' ? 1 : 0.6;
        g.save(); g.translate(x + sh, y);
        if (!nobar) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, K.r * 0.62 + (e.k === 'gull' ? 14 : 0), K.r * 0.9, K.r * 0.26, 0, 0, 7); g.fill(); }
        if (e.k === 'gull') g.translate(0, -12 + Math.sin(t * 9 + e.ph) * 2.5);
        const hop = e.k === 'rat' || e.k === 'coon' || e.k === 'gold' ? -Math.abs(Math.sin(t * 9 + e.ph)) * 3 : 0; g.translate(0, hop);
        g.scale(flip * 1.2, 1.2); const wag = Math.sin(t * 10 + e.ph), lg = Math.sin(t * 14 + e.ph) * 3;
        if (e.k === 'rat') {
          g.strokeStyle = O; g.lineWidth = 4.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, 3); g.quadraticCurveTo(-24, 5 + wag * 5, -27, -5); g.stroke(); g.strokeStyle = '#e9a3b0'; g.lineWidth = 2.6; g.stroke();
          blob(g, -6 + lg, 9, 3, 2.5, '#6e7480'); blob(g, 7 - lg, 9, 3, 2.5, '#6e7480'); blob(g, 0, 2, 15, 9, '#9aa0ad'); blob(g, 1, 6, 9, 4.5, '#c9cdd6'); blob(g, 13, 0, 8.5, 7, '#9aa0ad');
          blob(g, 10, -7, 4.6, 4.6, '#f0a8b8'); blob(g, 16, -8, 4, 4, '#f0a8b8'); eye(g, 15, -2, 2.8); blob(g, 21, 1.5, 2.3, 2, '#ef7f98'); g.fillStyle = '#fff'; g.strokeStyle = O; g.lineWidth = 1; g.fillRect(19, 3.5, 2.4, 3.2); g.strokeRect(19, 3.5, 2.4, 3.2);
          g.strokeStyle = 'rgba(40,40,50,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(20, 2); g.lineTo(28, -1); g.moveTo(20, 3); g.lineTo(28, 5); g.stroke();
        } else if (e.k === 'coon' || e.k === 'gold') {
          const gd = e.k === 'gold', fur = gd ? '#ffd35a' : '#8f949f', dk = gd ? '#a87a10' : '#2d3036', lt = gd ? '#fff0b8' : '#d9dce3';
          g.lineCap = 'round'; g.strokeStyle = O; g.lineWidth = 14; g.beginPath(); g.moveTo(-14, 2); g.quadraticCurveTo(-32, wag * 7, -34, -12); g.stroke(); g.strokeStyle = fur; g.lineWidth = 10; g.stroke(); g.strokeStyle = dk; g.lineWidth = 10; g.setLineDash([4, 6]); g.stroke(); g.setLineDash([]);
          blob(g, -9 + lg, 13, 4.5, 3.2, dk); blob(g, 8 - lg, 13, 4.5, 3.2, dk); blob(g, 0, 3, 19, 13, fur); blob(g, 3, 8, 11, 6, lt);
          poly(g, [[8, -9], [8, -23], [16, -14]], fur); poly(g, [[18, -14], [25, -23], [26, -9]], fur); blob(g, 16, -3, 12.5, 10.5, fur); blob(g, 23, 1, 7.5, 5.5, lt);
          g.fillStyle = dk; g.strokeStyle = O; g.lineWidth = 1.5; g.beginPath(); g.moveTo(5, -9); g.quadraticCurveTo(16, -17, 29, -8); g.quadraticCurveTo(26, 0, 17, -1); g.quadraticCurveTo(9, 0, 5, -9); g.closePath(); g.fill(); g.stroke();
          eye(g, 12, -6, 3.3); eye(g, 21, -6, 3.3); blob(g, 28, 0, 2.7, 2.2, '#15151a');
          if (gd) { poly(g, [[8, -22], [11, -30], [16, -24], [21, -31], [24, -22]], '#ff9f1a'); g.fillStyle = '#fff'; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 9); star5(g, -12, -16, 4, '#fff'); star5(g, 24, 10, 3, '#fff'); g.globalAlpha = 1; }
        } else if (e.k === 'gull') {
          const fl = Math.sin(t * 12 + e.ph) * 15;
          g.strokeStyle = '#f2a23a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-1, 10); g.lineTo(-3, 17); g.moveTo(5, 10); g.lineTo(5, 17); g.stroke();
          poly(g, [[-2, 2], [-18, -16 - fl], [-6, -22 - fl * 0.6], [8, -2]], '#d6dbe3'); poly(g, [[-16, -15 - fl], [-6, -22 - fl * 0.6], [-4, -13 - fl * 0.6]], '#3b4150');
          blob(g, 0, 4, 15, 9, '#f1f4f8'); poly(g, [[-13, 2], [-24, 6], [-13, 8]], '#e1e5ec'); poly(g, [[-2, 7], [-17, 17 + fl * 0.8], [-8, 22 + fl * 0.8], [8, 9]], '#e6eaf1');
          blob(g, 13, -2, 6.5, 6, '#f7f9fc'); poly(g, [[18, -3], [28, -0.5], [18, 2]], '#ffb830'); eye(g, 15, -4, 2.4); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(10, -9); g.lineTo(18, -7); g.stroke();
        } else if (e.k === 'cat') {
          g.lineCap = 'round'; g.strokeStyle = O; g.lineWidth = 8; g.beginPath(); g.moveTo(-12, 3); g.quadraticCurveTo(-26, -2 + wag * 5, -22, -18); g.stroke(); g.strokeStyle = '#f19a42'; g.lineWidth = 5; g.stroke();
          blob(g, -7 + lg * 0.5, 12, 4.2, 3, '#f7d4a6'); blob(g, 8 - lg * 0.5, 12, 4.2, 3, '#f7d4a6'); blob(g, 0, 3, 16, 10.5, '#f19a42'); g.strokeStyle = 'rgba(150,70,10,.6)'; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 6 - 1, -4); g.lineTo(i * 6 + 1, 2); g.stroke(); }
          poly(g, [[6, -9], [7, -20], [13, -12]], '#f19a42'); poly(g, [[15, -12], [21, -20], [22, -8]], '#f19a42'); blob(g, 15, -3, 10, 9, '#f19a42'); blob(g, 20, 1, 5, 3.6, '#fde3c0');
          g.strokeStyle = O; g.lineWidth = 1.6; g.beginPath(); g.arc(12, -4, 2.4, 3.3, 6.1); g.moveTo(22.4, -4); g.arc(19.5, -4, 2.4, 3.3, 6.1); g.stroke(); blob(g, 22, 0, 1.6, 1.2, '#e0607a');
          g.fillStyle = '#d33c3c'; g.fillRect(6, 4, 4, 9); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(8, 14, 2.3, 0, 7); g.fill();
          g.save(); g.translate(14, -26 + Math.sin(t * 4) * 2); g.fillStyle = '#ff5a8a'; g.strokeStyle = O; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-9, -2, -4, -9, 0, -3); g.bezierCurveTo(4, -9, 9, -2, 0, 5); g.fill(); g.stroke(); g.restore();
        } else {
          const sq = Math.sin(t * 5) * 2.5, arm = Math.sin(t * 6) * 0.4;
          g.fillStyle = '#6f5a3a'; g.strokeStyle = O; g.lineWidth = 2; g.save(); g.translate(30, 2); g.rotate(-0.5 + arm); rrect(g, -4, -38, 9, 54, 3); g.fill(); g.stroke(); box(g, -12, -52, 25, 22, 4, '#8b8f98'); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-9, -46, 3, 14); g.fillRect(-1, -46, 3, 14); g.restore();
          blob(g, -16, 32, 9, 5.5, '#2e4a28'); blob(g, 14, 32, 9, 5.5, '#2e4a28'); blob(g, 0, 8, 40 + sq, 32 - sq, '#4f8c3b'); blob(g, -3, 14, 26, 19, '#8bc76a'); g.strokeStyle = 'rgba(30,60,20,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-14, 6); g.lineTo(-6, 16); g.moveTo(8, 2); g.lineTo(18, 10); g.stroke();
          blob(g, 0, -20, 20, 17, '#5e9e46'); poly(g, [[-18, -26], [-30, -34], [-17, -16]], '#5e9e46'); poly(g, [[18, -26], [30, -34], [17, -16]], '#5e9e46');
          blob(g, 0, -37, 24, 7, '#aeb4bd'); box(g, -14, -49, 28, 14, 5, '#8b919b'); g.fillStyle = '#6b717b'; g.fillRect(-2, -54, 4, 5);
          eye(g, -8, -20, 5.2); eye(g, 9, -20, 5.2); g.strokeStyle = O; g.lineWidth = 3; g.beginPath(); g.moveTo(-15, -27); g.lineTo(-3, -23); g.moveTo(16, -27); g.lineTo(4, -23); g.stroke();
          blob(g, 0, -9, 11, 6, '#2a1618'); poly(g, [[-9, -12], [-6, -4], [-3, -12]], '#fff', 1.5); poly(g, [[9, -12], [6, -4], [3, -12]], '#fff', 1.5);
          g.fillStyle = '#222'; for (let i = 0; i < 3; i++) { const aa = t * 3 + i * 2.1; g.beginPath(); g.arc(Math.cos(aa) * 40, -30 + Math.sin(aa) * 11, 1.8, 0, 7); g.fill(); }
        }
        g.restore();
        if (!nobar && K.hp > 1) { const w = K.r * 1.6, f = 1 - hits / K.hp; g.fillStyle = 'rgba(0,0,0,.6)'; rrect(g, x - w / 2 - 1, y - K.r - 17, w + 2, 8, 4); g.fill(); g.fillStyle = f > 0.5 ? '#6adb6a' : '#ffb03b'; rrect(g, x - w / 2 + 1, y - K.r - 15, Math.max(3, (w - 2) * f), 4, 2); g.fill(); }
      };
      const tire = (g, x, y, rx, ry) => { blob(g, x, y, rx, ry, '#2b2b32'); blob(g, x, y - 1, rx * 0.55, ry * 0.5, '#55555f'); g.fillStyle = '#1a1a1f'; g.beginPath(); g.ellipse(x, y - 1, rx * 0.25, ry * 0.22, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 3.6, 5.2); g.stroke(); };
      /* choose what you are guarding */
      const pickOpen = (t) => S.junk < 0 && t < DJ.PICK, PX = (i) => [i > 15 ? 139.5 : 12 + (i % 4) * 85, 142 + Math.floor(i / 4) * 83], pickAt = (x, y) => { for (let i = 0; i < ALL_ITEMS.length; i++) { const [a, b] = PX(i); if (x >= a && x <= a + 81 && y >= b && y <= b + 79) return i; } return -1; };
      const drawPick = (g, t) => {
        g.fillStyle = 'rgba(12,8,20,.86)'; g.fillRect(0, 94, W, H - 94); T(g, 'What junk are you guarding?', W / 2, 113, '23px ' + L, '#ffe14a'); T(g, t < 0 ? 'Starts in ' + Math.ceil(-t) : 'Pick faster, build longer: ' + Math.ceil(DJ.PICK - t), W / 2, 131, '700 12px "Fredoka",sans-serif', '#fff');
        ALL_ITEMS.forEach((n, i) => { const [x, y] = PX(i); g.fillStyle = '#f7ecd2'; g.strokeStyle = O; g.lineWidth = 2.4; rrect(g, x, y, 81, 79, 9); g.fill(); g.stroke(); item(g, i, x + 40.5, y + 28, 46); const w = n.split(' '), one = w.length < 2 || n.length < 12, a = one ? [n] : [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')]; a.forEach((q, k) => { g.font = '700 10px "Fredoka",sans-serif'; const m = g.measureText(q).width, z = m > 75 ? 750 / m : 10; g.font = '700 ' + z + 'px "Fredoka",sans-serif'; g.fillStyle = '#2a1a0c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q, x + 40.5, y + (one ? 65 : 58.5 + k * 11)); }); });
      };
      /* a heap of whatever you chose. It shrinks as things get stolen. */
      const HEAP = [[0, 8, 1.5], [-25, 12, 1.15], [25, 12, 1.15], [-13, -12, 1.2], [14, -13, 1.2], [0, -31, 1.15]];
      const pile = (g, hpf, t, sh) => {
        g.save(); g.translate(DY.CX + sh, DY.CY + 4); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 26, 50, 13, 0, 0, 7); g.fill(); blob(g, 0, 21, 44, 11, '#8a6a42'); const n = hpf <= 0 ? 0 : Math.max(1, Math.ceil(hpf * HEAP.length)), id = S.junk < 0 ? 0 : S.junk;
        HEAP.slice(0, n).map((q, i) => [...q, i]).sort((a, b) => a[1] - b[1] || a[3] - b[3]).reverse().reverse().forEach(([x, y, k, i]) => { g.save(); g.translate(x, y + Math.sin(t * 2 + i) * 0.5); g.rotate(((i * 53) % 9 - 4) * 0.09); item(g, id, 0, 0, 40 * k); g.restore(); }); g.restore();
      };
      if (window.sx) window.__junk = S;
      const steal = (e) => { const K = DJK[e.k]; e.gone = 1; S.tre = Math.max(0, S.tre - K.dmg); S.shake = 0.35; S.flash = 0.35; SFX.bad && SFX.bad(); pop(cx(4), cy(4) - 30, '-' + K.dmg, '#ff6b5b', 1); };
      const upd = (e, dt) => {
        const K = DJK[e.k]; if (e.sh > 0) e.sh -= dt;
        if (e.k === 'gull') { const dx = 4 - e.x, dy = 4 - e.y, d = Math.hypot(dx, dy); e.fx = dx < 0 ? -1 : 1; if (d < 0.5) { steal(e); return; } const st = Math.min(d, K.spd * dt), ax = e.x + dx / d * 0.62, ay = e.y + dy / d * 0.62, wl = S.grid[Math.round(ax) + Math.round(ay) * C];
          /* a tall wall is in the way: it has to land and peck it down first */
          if (lv(wl) >= DJ.TALL && !(Math.round(ax) === Math.round(e.x) && Math.round(ay) === Math.round(e.y))) { wl.hp -= 1.5 * dt; e.peck = 0.2; if (lv(wl) < DJ.TALL) { wl.tall = 0; S.ver++; pop(cx(Math.round(ax)), cy(Math.round(ay)) - 20, 'pecked down', '#ffb86b'); } return; } e.x += dx / d * st; e.y += dy / d * st; return; }
        if (e.nx == null) {
          if (e.cx === 4 && e.cy === 4) { steal(e); return; }
          let bn = null, bv = 1e9; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = e.cx + dx, b = e.cy + dy; if (a < 0 || b < 0 || a >= C || b >= R) return; const v = cost(S.grid[a + b * C]) + S.dist[a + b * C]; if (v < bv) { bv = v; bn = [a, b]; } });
          if (!bn) return; e.fx = bn[0] < e.cx ? -1 : bn[0] > e.cx ? 1 : e.fx; const cell = S.grid[bn[0] + bn[1] * C];
          if (cell && cell.k === 'bar') { e.atk = 0.2; { const l0 = lv(cell); cell.hp -= K.bite * dt / (1 + 0.3 * (l0 - 1)); if (lv(cell) !== l0) S.ver++; } if (cell.hp <= 0) { S.grid[bn[0] + bn[1] * C] = null; S.ver++; pop(cx(bn[0]), cy(bn[1]) - 12, 'smash!', '#ffb86b'); } return; }
          e.nx = bn[0]; e.ny = bn[1]; e.p = 0;
        }
        if (e.nx != null) {
          e.p += K.spd * dt;
          if (e.p >= 1) { const cell = S.grid[e.nx + e.ny * C]; if (cell && cell.k === 'bar') { e.nx = null; e.p = 0; e.x = e.cx; e.y = e.cy; return; } e.cx = e.nx; e.cy = e.ny; e.nx = null; e.p = 0; e.x = e.cx; e.y = e.cy; }
          else { e.x = e.cx + (e.nx - e.cx) * e.p; e.y = e.cy + (e.ny - e.cy) * e.p; }
        }
        const sc = S.grid[Math.round(e.x) + Math.round(e.y) * C];
        if (sc && sc.k === 'spk') { e.sp -= dt; if (e.sp <= 0) { e.sp = 0.5; e.hp -= 1; e.sh = 0.15; sc.hp--; pop(cx(e.x), cy(e.y) - 16, 'ouch', '#bfe6ff'); if (sc.hp <= 0) { S.grid[Math.round(e.x) + Math.round(e.y) * C] = null; S.ver++; } if (e.hp <= 0) { S.kills++; S.scrap += 1; dead.push({ e: { k: e.k, sx: 0, sy: 0, tx: e.fx || 1, ty: 0, ph: e.ph, sh: 0 }, x: cx(e.x), y: cy(e.y), l: 0.6, dir: (e.fx || 1) < 0 ? -1 : 1 }); e.gone = 1; } } }
      };
      const fin = () => { if (S.fin) return; S.fin = true; api.send({ s: S.tre, n: S.kills, fin: 1 }); api.finish(); };
      api.play = (tr, dt, z) => { const t = tr - DJ.PICK; z.w = (z.w == null ? 1 + z.r() * 4 : z.w) - dt; if (z.w > 0) return; if (pickOpen(tr)) { const [a, b] = PX(Math.floor(z.r() * ALL_ITEMS.length)); z.tap(a + 40, b + 38); z.w = 1; return; } if (t < 0.4) return;
        const near = S.en.filter((e) => !e.gone).sort((a, b) => Math.hypot(a.x - 4, a.y - 4) - Math.hypot(b.x - 4, b.y - 4))[0]; if (near && (S.scrap < 1 || z.r() < 0.8)) { const e = (1.1 - z.q) * 26; z.tap(cx(near.x) + (z.r() - 0.5) * e, cy(near.y) + (z.r() - 0.5) * e); z.w = 0.27 + z.r() * 0.2 + (1 - z.q) * 0.35; return; }
        if (S.scrap < 1) { z.w = 0.3; return; } let b = -1, bs = 1e9; for (let r = 2; r < 7; r++) for (let c = 2; c < 7; c++) { const ring = Math.max(Math.abs(c - 4), Math.abs(r - 4)); if (!ring) continue; const n = lv(S.grid[c + r * C]), sc = (ring === 1 ? n : n + 2.4) + z.r() * 0.8; if (n < 4 && sc < bs) { bs = sc; b = c + r * C; } } if (b >= 0) z.tap(cx(b % C), cy(Math.floor(b / C))); z.w = 0.3 + z.r() * 0.35 + (1 - z.q) * 0.3; };
      const spikeArt = (g, x, y, hp) => { g.fillStyle = '#2a2a33'; g.strokeStyle = O; g.lineWidth = 2; rrect(g, x - 16, y - 10, 32, 24, 4); g.fill(); g.stroke(); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) poly(g, [[x - 13 + i * 10, y + 11 - j * 7], [x - 8 + i * 10, y + 11 - j * 7], [x - 10.5 + i * 10, y + 1 - j * 7]], '#cfd6df', 1.2); if (hp < 6) { g.fillStyle = 'rgba(255,80,60,.45)'; rrect(g, x - 16, y - 10, 32, 24, 4); g.fill(); } };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; }
          const WV = cs.W || 4, tot = WV * DJ.P, tr = t; t -= DJ.PICK; if (S.junk < 0 && t >= 0) S.junk = Math.floor(rnd() * ALL_ITEMS.length); dt = Math.min(dt, 0.05); if (!S.sched) S.sched = djSched(api.seed, WV);
          if (cs.done && !api.over()) fin();
          const wi = Math.max(0, Math.min(WV - 1, Math.floor(t / DJ.P))), within = t - wi * DJ.P, build = tr >= 0 && (t < 0 || within < DJ.BUILD) && t < tot;
          if (tr >= 0 && !S.fin) {
            if (wi > S.paid) { S.paid = wi; if (wi > 0) { S.scrap += 6; pop(W / 2, 130, '+6 scrap', '#bfe6ff', 1); } S.ban = 2; S.banT = 'WAVE ' + (wi + 1) + ' of ' + WV + ': BUILD!'; } if (t < 0 && S.junk < 0) S.ban = 0;
            if (!build && S.lph !== 'f' + wi && t < tot) { S.lph = 'f' + wi; S.ban = 1.6; S.banT = wi === WV - 1 ? 'LAST WAVE! BOSS COMING' : 'INCOMING!'; SFX.bad && SFX.bad(); }
            while (S.ns < S.sched.length && S.sched[S.ns].T <= t) { const q = S.sched[S.ns++]; S.en.push({ i: q.i, k: q.k, x: q.c, y: q.r, cx: q.c, cy: q.r, nx: null, ny: null, p: 0, hp: djHp(q.k, q.w), mhp: djHp(q.k, q.w), ph: q.ph, sh: 0, fx: q.c > 4 ? -1 : 1, sp: 0, atk: 0 }); }
            if (S.dver !== S.ver || !S.dist) calcDist();
            S.en.forEach((e) => upd(e, dt)); S.en = S.en.filter((e) => !e.gone);
            if (S.tre <= 0) fin(); else if (S.ns >= S.sched.length && !S.en.length && t >= tot - 6) fin(); else if (t >= tot + 6) fin();
            if (t - S.sentAt > 0.45 && (S.tre !== S.sentS || S.kills !== S.sentK)) { S.sentAt = t; S.sentS = S.tre; S.sentK = S.kills; api.send({ s: S.tre, n: S.kills }); }
          }
          g.save(); if (S.shake > 0) { S.shake -= dt; g.translate((rnd() - 0.5) * 8, (rnd() - 0.5) * 8); }
          scene(g, 'yard', 0, '#c89660');
          /* the board */
          g.fillStyle = 'rgba(90,48,18,.24)'; rrect(g, GX - 3, GY - 3, C * SZ + 6, R * SZ + 6, 8); g.fill(); g.strokeStyle = 'rgba(70,34,10,.55)'; g.lineWidth = 2; g.stroke();
          for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { g.fillStyle = (c + r) % 2 ? 'rgba(255,240,205,.22)' : 'rgba(110,60,20,.13)'; g.fillRect(GX + c * SZ, GY + r * SZ, SZ, SZ); }
          if (build) { const pul = 0.45 + 0.4 * Math.sin(t * 6); (S.sched || []).forEach((q) => { if (q.w !== wi || q.k === 'gull') return; g.fillStyle = `rgba(255,70,50,${pul * 0.55})`; g.fillRect(GX + q.c * SZ + 3, GY + q.r * SZ + 3, SZ - 6, SZ - 6); }); (S.sched || []).forEach((q) => { if (q.w !== wi || q.k !== 'gull') return; g.fillStyle = `rgba(255,255,255,${pul * 0.5})`; g.fillRect(GX + q.c * SZ + 3, GY + q.r * SZ + 3, SZ - 6, SZ - 6); }); }
          for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const d = S.grid[c + r * C]; if (!d) continue; const x = cx(c), y = cy(r); if (d.k === 'bar') { const n = lv(d), top = d.hp - (n - 1) * 8; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 2, y + 13, 18, 7, 0, 0, 7); g.fill(); for (let q = 0; q < n; q++) tire(g, x + (q % 2 ? 1 : -1) * (q ? 1 : 0), y + 8 - q * 8.5, 16 - q * 0.5, 8.5); if (top < 7.5) { g.fillStyle = `rgba(255,80,50,${(8 - top) / 8 * 0.6})`; g.beginPath(); g.ellipse(x, y + 8 - (n - 1) * 8.5, 15, 8, 0, 0, 7); g.fill(); } const bp = n >= DJ.TALL; g.beginPath(); g.arc(x, y + 7 - (n - 1) * 8.5, 7.5, 0, 7); g.fillStyle = bp ? '#3fae4a' : '#22180f'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.stroke(); T(g, String(n), x, y + 7.5 - (n - 1) * 8.5, '700 11px "Fredoka",sans-serif', '#fff'); } else spikeArt(g, x, y, d.hp); }
          g.save(); g.translate(cx(4), cy(4) + 2); g.scale(0.56, 0.56); g.translate(-DY.CX, -DY.CY); pile(g, S.tre / 100, t, 0); g.restore();
          [...S.en].sort((a, b) => a.y - b.y).forEach((e) => {
            const K = DJK[e.k], x = cx(e.x), y = cy(e.y); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y + 13, K.r * 0.85, K.r * 0.28, 0, 0, 7); g.fill();
            g.save(); g.translate(x + (e.sh > 0 ? Math.sin(t * 60) * 2 : 0), y + 4 - (e.k === 'gull' ? 8 : 0)); const sc = e.k === 'boss' ? 0.78 : e.k === 'coon' ? 0.62 : 0.56; g.scale(sc, sc); critter(g, { k: e.k, sx: 0, sy: 0, tx: e.fx, ty: 0, ph: e.ph, sh: 0 }, 0, 0, t, 0, true); g.restore();
            if (e.mhp > 1) { const w = e.k === 'boss' ? 44 : 26, f = Math.max(0, e.hp / e.mhp); g.fillStyle = 'rgba(0,0,0,.65)'; rrect(g, x - w / 2 - 1, y - K.r - 14, w + 2, 6, 3); g.fill(); g.fillStyle = f > 0.5 ? '#6adb6a' : f > 0.25 ? '#ffb03b' : '#ff5a4a'; rrect(g, x - w / 2, y - K.r - 13, Math.max(3, w * f), 4, 2); g.fill(); }
          });
          dead.forEach((d) => { d.l -= dt; const u = Math.max(0, 0.6 - d.l), a = Math.max(0, d.l / 0.6); g.save(); g.translate(d.x + d.dir * 70 * u, d.y - 100 * u + 150 * u * u); g.rotate(u * 11 * d.dir); g.scale(0.62, 0.62); g.globalAlpha = Math.min(1, a * 1.4); critter(g, d.e, 0, 0, t, 0, true); g.restore(); for (let i = 0; i < 3; i++) { const aa = t * 8 + i * 2.09; star5(g, d.x + Math.cos(aa) * 14, d.y - 22 + Math.sin(aa) * 5, 3.8, '#ffe14a'); } }); for (let i = dead.length - 1; i >= 0; i--) if (dead[i].l <= 0) dead.splice(i, 1);
          mal.forEach((m) => { m.l -= dt; const p = Math.min(1, (0.22 - m.l) / 0.16), a0 = -0.9 + 1.5 * p * p; g.save(); g.translate(m.x + 26, m.y - 42); g.rotate(a0); g.globalAlpha = Math.max(0, Math.min(1, m.l * 10 + 1)); g.strokeStyle = O; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 44); g.stroke(); g.strokeStyle = '#b07a3e'; g.lineWidth = 4; g.stroke(); box(g, -13, 38, 26, 16, 4, '#8b919b'); g.restore(); if (p >= 1) { const r = Math.min(16, 5 + (0.22 - m.l) * 50); star5(g, m.x, m.y - 4, r, `rgba(255,240,140,${Math.max(0, (m.l + 0.12) / 0.12 * 0.85)})`); } }); for (let i = mal.length - 1; i >= 0; i--) if (mal[i].l <= -0.12) mal.splice(i, 1);
          drawPops(g, dt); g.restore();
          if (S.flash > 0) { S.flash -= dt; g.fillStyle = `rgba(255,40,30,${S.flash * 0.55})`; g.fillRect(-(globalThis.__EX||0), 0, 360 + 2 * (globalThis.__EX||0), 560); }
          /* HUD */
          strip(g, api, cs.pts || {});
          panel(g, 10, 48, W - 20, 44, 10); const f = S.tre / 100;
          T(g, 'YOUR JUNK', 20, 62, '700 11px "Fredoka",sans-serif', '#f0d48a', 'left'); g.fillStyle = '#000'; rrect(g, 20, 70, 168, 14, 7); g.fill(); g.fillStyle = f > 0.5 ? '#6adb6a' : f > 0.25 ? '#ffb03b' : '#ff5a4a'; rrect(g, 21, 71, Math.max(6, 166 * f), 12, 6); g.fill(); T(g, String(S.tre), 104, 77.5, '700 12px "Fredoka",sans-serif', '#fff', 'center');
          T(g, 'SCRAP', 270, 62, '700 11px "Fredoka",sans-serif', '#bfe6ff', 'center'); T(g, String(S.scrap), 270, 80, '24px ' + L, '#fff', 'center');
          const wl = tr < 0 ? '' : t >= tot ? 'Last chance' : (build ? 'Build! ' + Math.ceil(t < 0 ? DJ.BUILD - t : DJ.BUILD - within) + 's' : 'Wave ' + (wi + 1) + '/' + WV + ' attacking');
          T(g, wl, W / 2, 106, '700 14px "Fredoka",sans-serif', build ? '#9bf0a8' : '#ffb0a0');
          T(g, build ? 'Red = critters walk in. White = birds (stack walls 3 high!)' : 'Tap the critters to bonk them!', W / 2, 124, '700 11px "Fredoka",sans-serif', 'rgba(255,255,255,.75)');
          if (S.ban > 0) { S.ban -= dt; g.globalAlpha = Math.min(1, S.ban * 1.5); T(g, S.banT, W / 2, 255, '32px ' + L, '#ffe14a'); g.globalAlpha = 1; }
          /* tool bar */
          g.fillStyle = 'rgba(10,8,18,.88)'; g.fillRect(0, 490, W, 70);
          toolbar.forEach((b) => { const on = S.tool === b.id; pblock(g, b.x, 498, b.w, 54, '', on ? 'green' : 'wood', 9); if (on) { g.strokeStyle = '#fff6c0'; g.lineWidth = 3; rrect(g, b.x, 498, b.w, 54, 10); g.stroke(); } T(g, b.lab, b.x + b.w / 2, 518, '20px ' + L, '#fff'); T(g, b.sub, b.x + b.w / 2, 539, '700 12px "Fredoka",sans-serif', '#d8e6f0'); });
          if (pickOpen(tr)) drawPick(g, tr); else if (tr < 0) { T(g, String(Math.ceil(-tr)), W / 2, 236, '80px ' + L, '#ffd77a'); T(g, 'Get ready to build!', W / 2, 200, '24px ' + L, '#fff'); }
          if (S.tre <= 0) T(g, 'Your junk is gone!', W / 2, 300, '34px ' + L, '#ff9a8a');
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const t = sx.t() - DJ.PICK, s = b.sh; if (t < 0 || sx.cs.done) return; const dj = s.dj || (s.dj = { loss: 45 + rnd() * 75, next: 0, fin: 0 });
      if (now() < dj.next) return; dj.next = now() + 1400; const tot = (sx.cs.W || 4) * DJ.P, f = Math.min(1, t / tot), tre = Math.max(0, Math.round(100 - dj.loss * f)), k = Math.round(f * 26 * (0.5 + dj.loss / 140));
      send({ s: tre, n: k }); if (t >= tot + 1 && !dj.fin) { dj.fin = 1; send({ s: tre, n: k, fin: 1 }); }
    }
  };
}
