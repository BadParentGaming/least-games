// SCREWVIVOR shared-board challenges, part 5: Quick Draw (duel bracket), Conveyor Chaos (belt runner),
// Tower of Trouble (odd shapes with real physics).
import { cover, scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe } from './sv-paint.js';
import { W, H, clamp, SFX, mkRng, rrect, sky, local, drawAv, drawAvFor, $, pnow, rnd, running } from './sv-games.js';
import { ALL_ITEMS, item } from './sv-items.js';
import { snd } from './sv-sound.js';

/* the tournament tree is shared with Rock Paper Scissors */
export const TREE = {};
export function install(SH, U) {
  const { colOf, strip, tieKey, hashStr, shortName } = U;
  const T = (g, txt, x, y, font, col, al = 'center') => { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; const z = parseFloat((/([\d.]+)px/.exec(font) || [0, 14])[1]); if (z >= 10 && col !== '#102') { g.lineJoin = 'round'; g.lineWidth = Math.max(2.4, z * 0.17); g.strokeStyle = 'rgba(22,12,6,.8)'; g.strokeText(txt, x, y); } g.fillStyle = col; g.fillText(txt, x, y); };
  const L = '"Lilita One",sans-serif', F = '700 13px "Fredoka",sans-serif';
  const put = (o, k, v) => Object.assign({}, o || {}, { [k]: v });
  const penal = () => { try { globalThis.dispatchEvent(new Event('penalized')); } catch (e) { } };
  const mine_ = [], POP = () => { const v = running(); return v ? v.pops || (v.pops = []) : mine_; };
  const drawPops = (g, dt) => { const pops = POP(); for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.l -= dt; if (p.l <= 0) { pops.splice(i, 1); continue; } p.y -= 38 * dt; g.globalAlpha = Math.min(1, p.l * 1.6); g.font = (p.big ? '32px ' : '24px ') + L; { const hw = g.measureText(p.txt).width / 2 + 8; T(g, p.txt, clamp(p.x, hw, W - hw), p.y, (p.big ? '32px ' : '24px ') + L, p.c); } g.globalAlpha = 1; } };
  const pop = (x, y, txt, c, big) => POP().push({ x, y, txt, c, l: 1, big });
  const rankPts = (c, cs, labFn, scale) => { const k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: labFn(u), p: Math.max(0, (cs.pts[u] || 0) / scale), done: !!cs.done })); };

  /* the old swinging-block tower keeps working, under a new name */

  /* ===================================================== QUICK DRAW: a knockout tournament */
  /* The whole bracket is drawn before the first shot. Free passes (byes) only happen in round one and are spread out,
     so nobody can skip more than one duel. Early rounds are played all at once; the semifinals and the final are one duel at a time. */
  const qM = (a, b) => ({ a: a || '', b: b || '', w: a && !b ? a : '', ra: 0, rb: 0, ea: 0, eb: 0, bye: a && !b ? 1 : 0 });
  const qFirst = (al, R) => { const n = 1 << (R - 1), byes = 2 * n - al.length, ord = []; for (let i = 0; i < n; i++) { let v = 0; for (let k = 1, q = i; k < n; k <<= 1, q >>= 1) v = v * 2 + (q & 1); ord.push(v); } const by = new Set(ord.slice(0, byes)), m = []; let k = 0; for (let i = 0; i < n; i++) m.push(by.has(i) ? qM(al[k++]) : qM(al[k++], al[k++])); return m; };
  const qNext = (m) => { const o = []; for (let i = 0; i < m.length; i += 2) o.push(qM(m[i].w, m[i + 1].w)); return o; };
  const qOn = (cs, i) => { const q = cs.m[i]; return q && !q.bye && (cs.cur < 0 || cs.cur === i); };
  const qAll = (cs) => cs.m.every((q, i) => !qOn(cs, i) || q.w || q.ea || q.eb || (q.ra && q.rb));
  const qTitle = (cs) => (cs.rd === cs.R - 1 ? 'THE FINAL' : cs.rd === cs.R - 2 ? 'SEMIFINALS' : cs.rd === cs.R - 3 ? 'QUARTERFINALS' : 'ROUND ' + (cs.rd + 1));
  const fireTxt = (g, x, y, z) => { g.save(); g.translate(x, y); g.rotate(-0.05); g.font = Math.round(z) + 'px ' + L; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = z * 0.19; g.strokeStyle = '#2a0a0a'; g.strokeText('FIRE!', 0, 0); g.fillStyle = '#ffe14a'; g.fillText('FIRE!', 0, 0); g.restore(); };
  /* the tournament tree: one column per round, winners move right, the champion ends up on the far side */
  const bracket = (g, cs, x, y, w, h, o) => {
    const R = cs.R, r0 = o.big ? 0 : Math.max(0, Math.min(cs.rd, R - (cs.rd ? 3 : 4))), cols = R - r0 + 1, cw = w / cols, gap = Math.max(6 * o.z, cw * 0.1), n0 = 1 << (R - 1 - r0), rows = [];
    for (let r = 0; r <= R; r++) rows.push(r < cs.rd ? cs.past[r] : r === cs.rd ? cs.m : []);
    for (let r = cs.rd + 1; r < R; r++) for (let i = 0; i < 1 << (R - 1 - r); i++) { const p = rows[r - 1], a = p[i * 2] || {}, b = p[i * 2 + 1] || {}; rows[r][i] = { a: r === cs.rd + 1 ? a.w || '' : '', b: r === cs.rd + 1 ? b.w || '' : '', w: '' }; }
    const hd = 17 * o.z, H0 = h - hd, bh = Math.min(H0 / n0 * 0.84, 62 * o.z), cy = (r, i) => y + hd + H0 * (i + 0.5) / (1 << (R - 1 - r)), fit = (s, mw, z) => { g.font = z + 'px ' + L; let q = s; while (q.length > 2 && g.measureText(q).width > mw) q = q.slice(0, -1); return q === s ? s : q.slice(0, -1) + '\u2026'; };
    for (let r = r0; r < R; r++) {
      const cx = x + (r - r0) * cw, on = r === cs.rd && !cs.done; T(g, r === R - 1 ? 'Final' : r === R - 2 ? 'Semis' : r === R - 3 ? 'Quarters' : 'Round ' + (r + 1), cx + (cw - gap) / 2, y + hd * 0.45, Math.max(10, Math.round(Math.min(13 * o.z, cw * 0.2))) + 'px ' + L, on ? '#ffe14a' : '#fff');
      rows[r].forEach((q, i) => {
        const my = cy(r, i), bw = cw - gap, sh = bh / 2, z = Math.max(9, Math.round(Math.min(sh * 0.7, bw * 0.17, 21 * o.z))), hot = on && !q.bye && !q.w && q.a && q.b && (cs.cur < 0 || cs.cur === i), me = o.me && (q.a === o.me || q.b === o.me);
        /* the line on to the next round */ const nx = cx + cw, ny = r === R - 1 ? my : cy(r + 1, i >> 1) + (i % 2 ? bh / 4 : -bh / 4); [['rgba(20,8,4,.75)', 5 * o.z], [q.w ? '#ffd24a' : 'rgba(255,255,255,.55)', 2.2 * o.z]].forEach(([c, lw]) => { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx + bw, my); g.lineTo(cx + bw + gap / 2, my); g.lineTo(cx + bw + gap / 2, ny); g.lineTo(nx, ny); g.stroke(); });
        rrect(g, cx, my - bh / 2, bw, bh, Math.min(8 * o.z, bh * 0.2)); if (o.neon) { const ng = g.createLinearGradient(cx, my - bh / 2, cx, my + bh / 2); ng.addColorStop(0, 'rgba(14,86,92,.94)'); ng.addColorStop(0.49, 'rgba(18,40,72,.94)'); ng.addColorStop(0.51, 'rgba(74,22,74,.94)'); ng.addColorStop(1, 'rgba(128,24,84,.94)'); g.fillStyle = ng; } else g.fillStyle = 'rgba(30,14,8,.9)'; g.fill(); g.strokeStyle = hot ? '#ffe14a' : me ? '#7dffae' : o.neon ? 'rgba(190,170,255,.6)' : 'rgba(255,220,160,.55)'; g.lineWidth = (hot || me ? 2.4 : 1.3) * o.z; g.stroke();
        [q.a, q.b].forEach((u, k) => { const ty = my - bh / 2 + sh * (k + 0.5) + 0.5, win = q.w && q.w === u, lost = q.w && u && !win, p = sh * 0.5; if (win && !q.bye) { rrect(g, cx + 2, my - bh / 2 + sh * k + 2, bw - 4, sh - 4, 4 * o.z); g.fillStyle = 'rgba(60,170,90,.45)'; g.fill(); }
          if (!u) { if (q.bye) T(g, 'free pass', cx + bw / 2, ty, Math.max(9, Math.round(z * 0.8)) + 'px ' + L, o.neon ? '#b9aede' : '#bfa58c'); return; }
          const a = sh > 11 * o.z && bw > 84 * o.z ? o.av && o.av(u) : null, ax = a ? sh * 0.95 : 5 * o.z; if (a) { g.save(); g.globalAlpha = lost ? 0.4 : 1; drawAvFor(a, g, cx + sh * 0.52, ty + sh * 0.44, sh * 0.88, { pose: 'neutral', shadow: false }); g.restore(); }
          T(g, fit(o.name(u), bw - ax - 4 * o.z, z), cx + ax, ty, z + 'px ' + L, lost ? (o.neon ? '#a79cc4' : '#96806e') : u === o.me ? '#7dffae' : '#fff', 'left'); if (lost) { g.strokeStyle = 'rgba(255,120,100,.75)'; g.lineWidth = 1.6 * o.z; g.beginPath(); g.moveTo(cx + ax, ty); g.lineTo(cx + bw - 6 * o.z, ty); g.stroke(); } void p; });
      });
    }
    /* the winner's spot */ const cx = x + (R - r0) * cw, my = cy(R - 1, 0), bw = cw - 2, bb = Math.min(cw * 0.95, h * 0.5); rrect(g, cx, my - bb / 2, bw, bb, 10 * o.z); if (o.neon) { const ng = g.createRadialGradient(cx + bw / 2, my, 4, cx + bw / 2, my, bb * 0.8); ng.addColorStop(0, 'rgba(122,74,10,.96)'); ng.addColorStop(1, 'rgba(38,16,70,.96)'); g.fillStyle = ng; } else g.fillStyle = 'rgba(60,36,6,.92)'; g.fill(); g.strokeStyle = '#ffd24a'; g.lineWidth = 2.6 * o.z; g.stroke();
    const ch = cs.champ || (cs.rd === R - 1 && cs.m[0].w) || '', a = ch && o.av && o.av(ch); if (a) drawAvFor(a, g, cx + bw / 2, my + bb * 0.22, bb * 0.62, { pose: 'cheer', shadow: false }); else T(g, '?', cx + bw / 2, my - bb * 0.08, Math.round(bb * 0.5) + 'px ' + L, '#ffd24a');
    T(g, ch ? fit(o.name(ch), bw - 6, Math.round(Math.min(bb * 0.17, 20 * o.z))) : 'Champion', cx + bw / 2, my + bb * 0.36, Math.round(Math.min(bb * 0.17, 20 * o.z)) + 'px ' + L, ch ? '#7dffae' : '#ffd24a');
  };
  Object.assign(TREE, { first: qFirst, next: qNext, title: qTitle, draw: bracket });
  /* a bell tolls when a duel is about to start, and every shot is heard when it lands. me: a player's own shot already played on their own tap */
  const duelNoise = (V, cs, now, me) => { const D = cs.rd + '.' + cs.cur, n = {}; cs.m.forEach((q, i) => { if (q.bye) return; if (q.ra) n[D + i + 'a'] = q.a; if (q.rb) n[D + i + 'b'] = q.b; }); const w = V.n; V.n = n; const b = cs.phase === 'wait' ? D : ''; if (w) { if (b && b !== V.b) snd('toll', 0.75, { same: 1, gap: 1 }); let k = 0; Object.keys(n).forEach((x) => { if (!w[x] && n[x] !== me) { snd('shot', k ? 0.75 : 1, { rate: 0.94 + Math.random() * 0.14, wait: k * 0.07, gap: 0 }); k++; } }); if (cs.phase === 'reveal' && V.p !== 'reveal' && cs.m.length <= 2) snd('cheer', cs.m.length < 2 ? 0.8 : 0.5, { wait: 0.6 }); } V.b = b; V.p = cs.phase; void now; };
  SH['quick-draw'] = {
    host: {
      init(c) {
        const r = mkRng(hashStr(c.seed + ':qb')), al = c.us.slice(); for (let i = al.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [al[i], al[j]] = [al[j], al[i]]; }
        c.R = Math.max(1, Math.ceil(Math.log2(Math.max(2, al.length)))); c.rng = r; c.rt = {};
        const e = c.startAt + 3500;
        c.cs = { us: c.us, rd: 0, R: c.R, m: qFirst(al, c.R), past: [], cur: -1, phase: 'bracket', goAt: 0, endsAt: e, out: {}, champ: '', done: false };
        if (al.length === 1) { c.cs.champ = al[0]; c.cs.done = true; c.cs.phase = 'reveal'; }
      },
      input(c, u, m) {
        const cs = c.cs; if (cs.done || m.r !== cs.rd || c.t() < 0 || (cs.phase !== 'wait' && cs.phase !== 'go')) return;
        const i = cs.m.findIndex((x) => !x.bye && (x.a === u || x.b === u)); if (i < 0 || !qOn(cs, i)) return; const x = Object.assign({}, cs.m[i]), a = x.a === u, ek = a ? 'ea' : 'eb', rk = a ? 'ra' : 'rb';
        if (x.w || x[ek] || x[rk]) return;
        if (m.early) { if (cs.phase !== 'wait') return; x[ek] = 1; }
        else if (m.rt != null && c.now() >= cs.goAt - 250) x[rk] = clamp(Math.round(Number(m.rt)) || 3000, 90, 3000);
        else return;
        cs.m = cs.m.map((q, j) => (j === i ? x : q)); (c.at = c.at || {})[u] = c.now();
        if (cs.phase === 'go' && qAll(cs)) cs.endsAt = Math.min(cs.endsAt, c.now() + 300); c.pub();
      },
      tick(c) {
        const cs = c.cs, rng = c.rng; if (cs.done || c.now() < cs.endsAt) return;
        const duel = (cur) => { cs.cur = cur; cs.phase = 'wait'; cs.goAt = c.now() + 1900 + rng() * 3400; cs.endsAt = cs.goAt; c.pub(); };
        const left = (from) => cs.m.findIndex((q, i) => i >= from && !q.bye && !q.w);
        if (cs.phase === 'bracket') { duel(cs.m.length <= 2 ? left(0) : -1); return; }
        if (cs.phase === 'wait') { cs.phase = 'go'; cs.endsAt = c.now() + (qAll(cs) ? 300 : 2600); c.pub(); return; }
        if (cs.phase === 'go') {
          const out = Object.assign({}, cs.out); c.rt = c.rt || {};
          cs.m = cs.m.map((q, i) => {
            if (!qOn(cs, i) || q.w) return q; const x = Object.assign({}, q); let w, why = '';
            if (x.ea && x.eb) { w = rng() < 0.5 ? x.a : x.b; why = 'both'; } else if (x.ea) { w = x.b; why = 'early'; } else if (x.eb) { w = x.a; why = 'early'; }
            else if (x.ra && x.rb) w = x.ra <= x.rb ? x.a : x.b; else if (x.ra) w = x.a; else if (x.rb) w = x.b; else { w = rng() < 0.5 ? x.a : x.b; why = 'asleep'; }
            const l = w === x.a ? x.b : x.a, lrt = (w === x.a ? x.eb || !x.rb : x.ea || !x.ra) ? 3000 : (w === x.a ? x.rb : x.ra); x.w = w; x.why = why; out[l] = cs.rd; c.rt[l] = lrt; return x;
          });
          cs.out = out; cs.phase = 'reveal'; cs.endsAt = c.now() + 3300; c.pub(); return;
        }
        const nx = cs.cur >= 0 ? left(cs.cur + 1) : -1; if (nx >= 0) { duel(nx); return; }
        if (cs.m.length <= 1) { cs.champ = cs.m[0].w; cs.done = true; c.pub(); return; }
        cs.past = cs.past.concat([cs.m.map((q) => ({ a: q.a, b: q.b, w: q.w, bye: q.bye }))]); cs.m = qNext(cs.m); cs.rd++; cs.cur = -1; cs.phase = 'bracket'; cs.goAt = 0; cs.endsAt = c.now() + 3800; c.pub();
      },
    rank(c) {
        const cs = c.cs, key = (u) => (cs.champ === u ? 1000 : cs.out[u] == null ? 500 + cs.rd : cs.out[u] * 10 + (3000 - ((c.rt || {})[u] || 3000)) / 3000 * 9);
        return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: cs.champ === u ? 'Champion!' : cs.out[u] == null ? 'Round ' + (cs.rd + 1) + ' of ' + cs.R : 'Out in round ' + (cs.out[u] + 1), p: cs.champ === u ? 1 : cs.out[u] == null ? (cs.rd + 1) / (cs.R + 1) : cs.out[u] / (cs.R + 1), done: cs.champ === u || cs.out[u] != null }));
      }
    },
    mount(api) {
      const NZ = {}, st = { rd: -1, sent: false, early: false, goSeen: 0, lph: '', myRt: 0, shotAt: -9 };
      api.ctrl(`<button class="big" id="qdBtn" style="min-height:96px;width:100%">FIRE</button><p class="note">One-on-one duels in a knockout bracket. Wait for the signal, then tap first. Tap early and you lose the duel.</p>`);
      const phaseNow = (cs) => (cs.phase === 'wait' && api.now() >= (cs.goAt || cs.endsAt) ? 'go' : cs.phase);
      const mine = (cs) => (cs.m || []).findIndex((x) => !x.bye && (x.a === api.me || x.b === api.me));
      const myMatch = (cs) => { const i = mine(cs); return i >= 0 && cs.phase !== 'bracket' && qOn(cs, i) ? cs.m[i] : null; };
      const tap = () => {
        const cs = api.cs(); if (!api.live() || !cs.m || cs.done || st.sent) return; const mm = myMatch(cs); if (!mm || mm.w) return; const ph = phaseNow(cs);
        if (ph === 'wait') { st.sent = true; st.early = true; api.send({ r: cs.rd, early: 1 }); SFX.bad && SFX.bad(); penal(); }
        else if (ph === 'go') { st.sent = true; st.myRt = Math.round(pnow() - st.goSeen); st.shotAt = pnow(); api.send({ r: cs.rd, rt: st.myRt }); snd('shot', 1); }
      };
      $('qdBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
      api.on('pointerdown', tap); api.key((k) => { if (k === ' ' || k === 'Enter') tap(); });
      const nm = (u) => (u === api.me ? 'You' : api.name(u));
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.m) { sky(g, '#222', '#111'); return; }
          if (cs.rd !== st.rd) { st.rd = cs.rd; st.sent = false; st.early = false; st.goSeen = 0; st.myRt = 0; st.lph = ''; st.shotAt = -9; }
          duelNoise(NZ, cs, api.now(), api.me); const ph = cs.done ? 'reveal' : phaseNow(cs); if (ph !== st.lph) { st.lph = ph; if (ph === 'go') { st.goSeen = pnow(); if (myMatch(cs)) SFX.good && SFX.good(); } }
          const mm = myMatch(cs); if (cs.done && !api.over()) api.finish();
          const btn = $('qdBtn'); if (btn) btn.style.opacity = mm && !mm.w && !st.sent && !cs.done ? 1 : 0.35;
          scene(g, 'west', 0, '#f0705a');
          panel(g, 10, 8, W - 20, 34, 10); T(g, cs.done ? 'WE HAVE A CHAMPION' : qTitle(cs), W / 2, 25, '20px ' + L, '#ffe14a');
          if (mm && !cs.done) {
            const opp = mm.a === api.me ? mm.b : mm.a, won = mm.w === api.me, lost = mm.w && mm.w !== api.me, shotSince = (pnow() - st.shotAt) / 1000;
            const oav = api.av && api.av(opp), MX = 96, OX = 264, YY = 440, hh = 170;
            if (ph === 'go' && !mm.w) fireTxt(g, W / 2, 140, 74);
            const mePose = lost ? 'knocked' : won ? 'cheer' : st.early ? 'stunned' : st.sent ? (shotSince < 0.4 ? 'blaster' : 'neutral') : ph === 'go' ? 'blaster' : 'crouch';
            const opPose = won ? 'knocked' : lost ? 'cheer' : ph === 'go' ? 'blaster' : 'crouch';
            if (!drawAv(g, MX, YY, hh, { pose: mePose, flip: true })) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(MX, YY - 80, 30, 0, 7); g.fill(); }
            if (!(oav && drawAvFor(oav, g, OX, YY, hh, { pose: opPose }))) { g.fillStyle = '#6ab0ff'; g.beginPath(); g.arc(OX, YY - 80, 30, 0, 7); g.fill(); }
            T(g, 'You', MX, YY + 22, '22px ' + L, '#ffd77a'); T(g, shortName(nm(opp)), OX, YY + 22, '22px ' + L, '#fff');
            if (ph === 'wait') { if (st.early) { txt(g, 'Too early!', W / 2, 100, 44, '#ffb0a0'); txt(g, 'You lose the duel', W / 2, 142, 25, '#fff'); } else txt(g, 'Steady\u2026', W / 2, 110, 40, '#fff'); }
            if (st.sent && !st.early && ph !== 'reveal' && !mm.w) T(g, st.myRt + ' ms', W / 2, 200, '40px ' + L, '#fff');
            if (mm.w) { const big = won ? (cs.rd === cs.R - 1 ? 'CHAMPION!' : 'YOU WIN!') : 'YOU LOSE'; T(g, big, W / 2, 112, '54px ' + L, won ? '#7dffae' : '#ff9a8a'); const A = mm.a === api.me, my = A ? mm.ra : mm.rb, theirs = A ? mm.rb : mm.ra, me_e = A ? mm.ea : mm.eb, th_e = A ? mm.eb : mm.ea;
              panel(g, 40, 148, W - 80, 58, 10); T(g, me_e ? 'You jumped the gun' : my ? 'You: ' + my + ' ms' : 'You did not fire', W / 2, 166, '16px ' + L, '#fff'); T(g, th_e ? shortName(nm(opp)) + ' jumped the gun' : theirs ? shortName(nm(opp)) + ': ' + theirs + ' ms' : shortName(nm(opp)) + ' did not fire', W / 2, 188, '16px ' + L, '#fff');
              if (won && cs.rd < cs.R - 1) T(g, 'On to the ' + (cs.rd === cs.R - 2 ? 'final!' : cs.rd === cs.R - 3 ? 'semifinals!' : 'next round!'), W / 2, 230, '22px ' + L, '#ffe14a'); }
          } else {
            const i = mine(cs), bye = cs.m.some((x) => x.bye && x.a === api.me), outR = cs.out ? cs.out[api.me] : null, q = i >= 0 ? cs.m[i] : null, opp = q ? (q.a === api.me ? q.b : q.a) : '';
            const live = cs.cur >= 0 && cs.phase !== 'bracket' ? cs.m[cs.cur] : null;
            T(g, cs.done ? (cs.champ === api.me ? 'YOU WIN THE TOURNAMENT!' : shortName(nm(cs.champ)) + ' wins the tournament!') : bye ? 'Free pass: you skip this round' : outR != null ? (live ? shortName(nm(live.a)) + ' vs ' + shortName(nm(live.b)) : 'You are out. Watch the bracket!') : q ? (cs.phase === 'bracket' && !(cs.m.length === 2 && i === 1 && !cs.m[0].bye) ? 'You duel ' + shortName(nm(opp)) + ' next!' : 'Your duel with ' + shortName(nm(opp)) + ' is after this one') : 'Watch the duels', W / 2, 62, '20px ' + L, cs.champ === api.me || q ? '#7dffae' : '#fff');
            if (cs.done && cs.champ) { const cav = api.av && api.av(cs.champ); bracket(g, cs, 8, 86, W - 16, 290, { name: nm, av: api.av, me: api.me, z: 1 }); if (cav) drawAvFor(cav, g, W / 2, 540, 150, { pose: 'cheer' }); }
            else bracket(g, cs, 8, 86, W - 16, 460, { name: nm, av: api.av, me: api.me, z: 1 });
          }
        }
      };
    },
    /* the stream: the whole bracket between rounds, every duel at once in the early rounds, then one big duel at a time */
    watch() { let seenP = null; const NZ = {};
      return (g, vw, vh, api, t) => {
        const cs = api.cs(); if (!cs.us || !cs.m) return; duelNoise(NZ, cs, api.now()); cover(g, 'west', vw, vh, '#f0705a'); { const k = cs.m.map((q, i) => (q.w && !q.bye && (q.ea || q.eb) ? cs.rd + '.' + i : '')).filter(Boolean); if (seenP && k.some((x) => !seenP.includes(x))) penal(); seenP = k; }
        const X = vw * 0.02, Y = vh * 0.135, AW = vw * 0.745, AH = vh * 0.615, fz = (z) => Math.round(z) + 'px ' + L, ph = cs.phase === 'wait' && api.now() >= cs.goAt ? 'go' : cs.phase;
        const pose = (q, u) => (q.w ? (q.w === u ? 'cheer' : 'knocked') : (q.a === u ? q.ea : q.eb) ? 'stunned' : ph === 'go' ? 'blaster' : 'crouch');
        const how = (q, u) => { const e = q.a === u ? q.ea : q.eb, r = q.a === u ? q.ra : q.rb; return e ? 'Too early!' : r ? r + ' ms' : q.w ? 'No shot' : ''; };
        const duel = (q, x, y, w, h) => {
          const ah = Math.min(h * 0.62, w * 0.36), by = y + h * 0.86, x1 = x + w * 0.25, x2 = x + w * 0.75;
          [[q.a, x1, true], [q.b, x2, false]].forEach(([u, cx, f]) => { const a = api.av(u); if (a) drawAvFor(a, g, cx, by, ah, { pose: pose(q, u), flip: f }); T(g, shortName(api.name(u)), cx, y + h * 0.93, fz(Math.min(h * 0.1, w * 0.075)), q.w ? (q.w === u ? '#7dffae' : '#c9b4a4') : '#fff'); const s = how(q, u); if (s) T(g, s, cx, by - ah * 1.12, fz(Math.min(h * 0.085, w * 0.06)), q.w === u ? '#7dffae' : '#ffd0c0'); });
          if (!q.w) { if (ph === 'go') fireTxt(g, x + w / 2, y + h * 0.17, Math.min(h * 0.22, w * 0.16)); else T(g, 'vs', x + w / 2, y + h * 0.6, fz(Math.min(h * 0.13, w * 0.09)), '#ffe14a'); }
        };
        panel(g, X, Y, AW, vh * 0.065, 12); T(g, cs.done ? api.name(cs.champ) + ' wins the tournament!' : qTitle(cs) + (cs.phase === 'bracket' ? '' : ph === 'wait' ? ': steady\u2026' : ''), X + AW / 2, Y + vh * 0.034, fz(vh * 0.04), '#ffe14a');
        const y0 = Y + vh * 0.08, h0 = AH - vh * 0.08;
        if (cs.done || cs.phase === 'bracket' || t < 0) { bracket(g, cs, X, y0, AW, h0, { name: api.name, av: api.av, z: vh / 560, big: 1 }); return; }
        if (cs.cur >= 0) { duel(cs.m[cs.cur], X + AW * 0.12, y0, AW * 0.76, h0); return; }
        const L2 = cs.m.filter((q) => !q.bye), n = L2.length; let c = 1, bk = 0; for (let k = 1; k <= n; k++) { const r = Math.ceil(n / k), s = Math.min(AW / k / 1.5, h0 / r); if (s > bk) { bk = s; c = k; } }
        const rows = Math.ceil(n / c), cw = Math.min(AW / c, bk * 1.9), ch = h0 / rows; L2.forEach((q, i) => { const r = Math.floor(i / c), m = Math.min(c, n - r * c), x = X + AW / 2 - m * cw / 2 + (i % c) * cw, y = y0 + r * ch; panel(g, x + 5, y + 4, cw - 10, ch - 8, 12); duel(q, x + 8, y + 6, cw - 16, ch - 12); });
      };
    },
    bot(b, sx, send, dt, now) {
      const cs = sx.cs; if (cs.done || !cs.m) return; const i = cs.m.findIndex((q) => !q.bye && (q.a === b.u || q.b === b.u)); if (i < 0 || !qOn(cs, i) || cs.m[i].w) return; const s = b.sh;
      if (cs.phase === 'go' && s.qbr !== cs.rd) { if (s.qbg !== cs.rd) { s.qbg = cs.rd; s.qrt = 220 + rnd() * 480; s.qat = now() + s.qrt; } else if (now() >= s.qat) { s.qbr = cs.rd; send({ r: cs.rd, rt: Math.round(s.qrt) }); } }
      else if (cs.phase === 'wait' && s.qbr !== cs.rd && rnd() < dt * 0.01) { s.qbr = cs.rd; send({ r: cs.rd, early: 1 }); }
    }
  };

  /* ===================================================== CONVEYOR CHAOS: run on the belt, grab coins, dodge junk */
  const CB = { Y: 400, TH: 38, SPD: 150 };
  function cbPlan(seed, limit) {
    const r = mkRng(hashStr(seed + ':cb2')), seg = []; let t = 0, dir = r() < 0.5 ? 1 : -1, k = 0;
    while (t < limit + 15) { const d = 5.5 + r() * 3.5; seg.push({ t0: t, t1: t + d, v: dir * Math.min(112, 66 + k * 6) }); t += d; dir = -dir; k++; }
    const ev = []; let te = 1.2, i = 0, lk = '', lt = -9;
    while (te < limit + 2) {
      const q = r(), fast = Math.min(1, te / 80), kd = q < 0.21 ? 'crate' : q < 0.4 ? 'drone' : '';
      /* a crate and a drone never come so close together that you would have to jump and duck at once */
      if (kd && lk && lk !== kd && te - lt < 1.15) te = lt + 1.15; if (kd) { lk = kd; lt = te; ev.push({ i: i++, t: te, k: kd, h: kd === 'drone' ? 1 : 0 }); }
      else if (q < 0.47) ev.push({ i: i++, t: te, k: 'gold', h: r() < 0.5 ? 0 : 1 });
      else if (q < 0.6) { const h = r() < 0.6 ? 1 : 0; for (let j = 0; j < 5; j++) ev.push({ i: i++, t: te + j * 0.2, k: 'coin', h }); te += 0.7; }
      else ev.push({ i: i++, t: te, k: 'coin', h: r() < 0.35 ? 1 : 0 });
      te += (0.75 - fast * 0.28) * (0.75 + r() * 0.5);
    }
    return { seg, ev };
  }
  const cbV = (plan, t) => { const s = plan.seg; for (let i = 0; i < s.length; i++) if (t < s[i].t1) return s[i].v; return s[s.length - 1].v; };
  const cbFlipIn = (plan, t) => { const s = plan.seg; for (let i = 0; i < s.length; i++) if (t < s[i].t1) return s[i].t1 - t; return 9; };
  SH['conveyor-chaos'] = {
    host: {
      init(c) { c.cs = { us: c.us, pts: {}, done: false }; c.us.forEach((u) => { c.cs.pts[u] = 0; }); },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0) return; const t = c.t(), s = clamp(Math.round(Number(m.s)), 0, Math.floor(10 + t * 9)); if (!Number.isFinite(s)) return;
        if (s !== cs.pts[u]) { if (s > (cs.pts[u] || 0)) (c.at = c.at || {})[u] = c.now(); cs.pts = put(cs.pts, u, s); c.pub(); }
      },
      tick() { },
      rank(c) { return rankPts(c, c.cs, (u) => (c.cs.pts[u] || 0) + ' pts', 110); }
    },
    mount(api) {
      const plan = cbPlan(api.seed, api.limit), P = { x: W / 2, h: 0, vy: 0, face: 1, stun: 0, inv: 0, fall: 0, walk: 0, moving: 0 };
      const S = { items: [], ni: 0, sc: 0, sentAt: 0, sentS: -1, belt: 0, keys: { l: 0, r: 0, d: 0 }, flash: 0, shake: 0, warned: -1, lastDir: 0 };
      api.ctrl(`<div style="display:flex;gap:8px"><button class="big" id="cbL" style="flex:1;min-height:84px;padding:4px;touch-action:none">◀</button><button class="big" id="cbR" style="flex:1;min-height:84px;padding:4px;touch-action:none">▶</button><button class="big" id="cbD" style="flex:1.15;min-height:84px;padding:4px;touch-action:none">DUCK</button><button class="big" id="cbJ" style="flex:1.15;min-height:84px;padding:4px;touch-action:none">JUMP</button></div><p class="note">Run against the belt. JUMP over crates and hold DUCK under drones. Grab coins, and do not fall off the ends!</p>`);
      const hold = (id, k) => { const el = $(id), on = (e) => { e.preventDefault(); S.keys[k] = 1; }, off = () => { S.keys[k] = 0; }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off); };
      hold('cbL', 'l'); hold('cbR', 'r'); hold('cbD', 'd');
      const jump = () => { if (!api.live() || api.over() || P.h > 1 || P.stun > 0 || P.fall > 0) return; P.vy = 400; SFX.tap && SFX.tap(); };
      $('cbJ').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
      api.key((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') S.keys.l = 1; if (k === 'ArrowRight' || k === 'd' || k === 'D') S.keys.r = 1; if (k === 'ArrowDown' || k === 's' || k === 'S') S.keys.d = 1; if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') jump(); });
      api.keyUp((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') S.keys.l = 0; if (k === 'ArrowRight' || k === 'd' || k === 'D') S.keys.r = 0; if (k === 'ArrowDown' || k === 's' || k === 'S') S.keys.d = 0; });
      const bg = document.createElement('canvas'); bg.width = W; bg.height = H; {
        const b = bg.getContext('2d'), r = mkRng(31); let gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16222e'); gr.addColorStop(1, '#2c3a46'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
        for (let i = 0; i < 6; i++) { b.fillStyle = 'rgba(255,255,255,.04)'; b.fillRect(0, 70 + i * 52, W, 2); }
        for (let i = 0; i < 4; i++) { b.fillStyle = '#3a4a58'; b.fillRect(20 + i * 92, 60, 14, 250); b.fillStyle = '#4a5c6c'; b.fillRect(20 + i * 92, 60, 4, 250); }
        for (let i = 0; i < 5; i++) { b.fillStyle = '#243240'; b.fillRect(20, 110 + i * 40, W - 40, 7); }
        for (let i = 0; i < 3; i++) { b.fillStyle = '#ffd54a'; b.beginPath(); b.arc(60 + i * 120, 40, 7, 0, 7); b.fill(); b.fillStyle = 'rgba(255,213,74,.12)'; b.beginPath(); b.moveTo(60 + i * 120 - 8, 44); b.lineTo(60 + i * 120 + 8, 44); b.lineTo(60 + i * 120 + 70, 330); b.lineTo(60 + i * 120 - 70, 330); b.fill(); }
        b.fillStyle = '#10161c'; b.fillRect(0, CB.Y + CB.TH, W, H - CB.Y - CB.TH);
        b.fillStyle = '#ff7a1a'; for (let x = 0; x < 14; x++) { b.globalAlpha = 0.35; b.fillRect(x * 26 - 4, CB.Y + CB.TH + 30, 14, 90); } b.globalAlpha = 1;
      }
      api.play = (t, dt, z) => { if (P.fall > 0) { z.hold('', 'm'); z.hold('', 'd'); return; } const v = cbV(plan, t), up = v > 0 ? -1 : 1; let hz = null, ht = 9; S.items.forEach((it) => { if (it.gone || it.k === 'coin' || it.k === 'gold') return; const w = (P.x - it.x) * Math.sign(v) / Math.abs(v); if (w > -0.22 && w < ht) { ht = w; hz = it; } });
        const M = z.m || (z.m = {}); if (hz && M[hz.i] == null) M[hz.i] = z.r() < 0.13 * (1.2 - z.q) ? 1 : 0; const see = hz && !M[hz.i];
        z.hold(see && hz.k === 'drone' && ht < 0.5 ? 'ArrowDown' : '', 'd'); if (see && hz.k === 'crate' && ht < 0.3 && ht > 0 && P.h <= 0.1) z.tapKey(' ');
        const hi = S.items.find((it) => !it.gone && (it.k === 'coin' || it.k === 'gold') && it.h > 0 && Math.abs(it.x - P.x) < 40); if (hi && !hz && P.h <= 0.1 && z.r() < 0.12) z.tapKey(' ');
        const want = W / 2 + up * 30 + Math.sin(t * 0.7 + z.ph) * 46, d = want - P.x; if (Math.abs(d) > 7) z.dir = Math.sign(d); else z.dir = 0; z.hold(z.dir > 0 ? 'ArrowRight' : z.dir < 0 ? 'ArrowLeft' : '', 'm'); };
      const cx0 = (it) => it.x, cy0 = (it) => CB.Y - 14 - it.h * 46;
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; } dt = Math.min(dt, 0.05);
          if (api.over() && t >= api.limit) { } if (cs.done && !api.over()) api.finish();
          const v = t >= 0 ? cbV(plan, t) : 0, flipIn = t >= 0 ? cbFlipIn(plan, t) : 9;
          if (t >= 0 && !api.over()) {
            S.belt = (S.belt + v * dt) % 40;
            while (S.ni < plan.ev.length && plan.ev[S.ni].t <= t) { const e = plan.ev[S.ni++]; S.items.push({ i: e.i, k: e.k, h: e.h, x: v > 0 ? -22 : W + 22, ph: e.i * 1.7, hit: 0 }); }
            S.items.forEach((it) => { it.x += v * dt; }); S.items = S.items.filter((it) => it.x > -70 && it.x < W + 70 && !it.gone);
            if (P.fall > 0) { P.fall -= dt; if (P.fall <= 0) { P.x = W / 2; P.h = 0; P.vy = 0; P.inv = 1.3; } }
            else {
              const dirIn = (S.keys.r ? 1 : 0) - (S.keys.l ? 1 : 0); if (P.stun > 0) P.stun -= dt;
              P.duck = !!S.keys.d && P.h < 2 && P.stun <= 0; if (P.h > 2 && S.keys.d) P.vy -= 1400 * dt;
              if (P.stun <= 0) { P.x += dirIn * CB.SPD * (P.duck ? 0.72 : 1) * dt; if (dirIn) { P.face = dirIn; P.walk += dt * 12; } } P.moving = P.stun <= 0 && dirIn !== 0;
              if (P.h <= 0.01 && P.vy <= 0) { P.x += v * dt; P.h = 0; P.vy = 0; } else { P.vy -= 1050 * dt; P.h += P.vy * dt; P.x += v * dt * 0.25; if (P.h <= 0) { P.h = 0; P.vy = 0; } }
              if (P.inv > 0) P.inv -= dt;
              if (P.x < 6 || P.x > W - 6) { if (P.h < 6) { P.fall = 1.0; S.sc = Math.max(0, S.sc - 3); S.shake = 0.3; SFX.bad && SFX.bad(); pop(clamp(P.x, 66, W - 66), CB.Y - 40, '-3 SPLASH', '#ff6b5b', 1); } else P.x = clamp(P.x, 6, W - 6); }
              S.items.forEach((it) => {
                if (it.gone) return; const dx = Math.abs(it.x - P.x), py = P.h, iy = it.h * 46;
                if (it.k === 'coin' || it.k === 'gold') { if (dx < 20 && Math.abs(py + (P.duck ? 12 : 22) - (iy + 14)) < 30) { it.gone = 1; const d = it.k === 'gold' ? 3 : 1; S.sc += d; SFX.good && SFX.good(); pop(it.x, CB.Y - 50 - iy, '+' + d, '#ffd77a'); } }
                else if (P.inv <= 0 && P.stun <= 0) { const hitCrate = it.k === 'crate' && dx < 20 && py < 22, hitDrone = it.k === 'drone' && dx < 23 && !P.duck; if (hitCrate || hitDrone) { it.gone = 1; S.sc = Math.max(0, S.sc - 2); P.stun = 0.5; P.inv = 1.2; P.x += (v > 0 ? 1 : -1) * 16; S.shake = 0.25; S.flash = 0.25; SFX.bad && SFX.bad(); pop(it.x, CB.Y - 60, '-2', '#ff6b5b'); } }
              });
            }
            if (flipIn < 1.3 && S.warned !== Math.round(t + flipIn)) { S.warned = Math.round(t + flipIn); SFX.bad && SFX.bad(); }
            if (t - S.sentAt > 0.35 && S.sc !== S.sentS) { S.sentAt = t; S.sentS = S.sc; api.send({ s: S.sc }); }
          }
          g.save(); if (S.shake > 0) { S.shake -= dt; g.translate((rnd() - 0.5) * 7, (rnd() - 0.5) * 7); }
          scene(g, 'factory', 0, '#6a4a40');
          /* the belt */
          { const fl = (v || 1) < 0; for (let x = -44 + ((S.belt % 40) + 40) % 40; x < W + 44; x += 40) spr(g, 'belt', fl ? x + 40 : x, CB.Y, 0.95, { flip: fl, sx: 40 / 41 }); g.fillStyle = '#22180f'; g.fillRect(0, CB.Y - 1.6, W, 2.6); g.fillStyle = '#8d98a8'; g.fillRect(0, CB.Y + 0.4, W, 1.6);
            g.save(); g.beginPath(); g.rect(0, CB.Y + CB.TH - 7, W, 9); g.clip(); g.fillStyle = '#f2b91e'; g.fillRect(0, CB.Y + CB.TH - 7, W, 9); g.fillStyle = '#22180f'; for (let x = -10; x < W + 10; x += 18) { g.beginPath(); g.moveTo(x, CB.Y + CB.TH + 2); g.lineTo(x + 9, CB.Y + CB.TH + 2); g.lineTo(x + 17, CB.Y + CB.TH - 7); g.lineTo(x + 8, CB.Y + CB.TH - 7); g.fill(); } g.restore(); g.strokeStyle = '#22180f'; g.lineWidth = 1.6; g.strokeRect(-3, CB.Y + CB.TH - 7, W + 6, 9);
            for (const x of [0, W]) { const q = 0.5 + 0.5 * Math.sin(pnow() / 150); pglow(g, x, CB.Y - 36, 58, '255,90,40', 0.35 + 0.35 * q); }
            for (const x of [2, W - 2]) { ball(g, x, CB.Y + 17, 19, '#8a96a6'); ball(g, x, CB.Y + 17, 7, '#f2b91e'); } }
          /* things riding the belt */
          S.items.forEach((it) => {
            const x = cx0(it), y = CB.Y - it.h * 46;
            if (it.k === 'coin' || it.k === 'gold') { const gd = it.k === 'gold'; if (gd) pglow(g, x, y - 14, 26, '255,225,110', 0.6 + 0.25 * Math.sin(pnow() / 120)); spr(g, gd ? 'coinG' : 'coin', x, y - 14, gd ? 0.95 : 0.92, { sx: Math.max(0.22, Math.abs(Math.cos(pnow() / 260 + it.ph))) }); }
            else if (it.k === 'crate') { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, CB.Y + 1, 17, 4, 0, 0, 7); g.fill(); spr(g, 'crate2', x, CB.Y - 15, 0.54); }
            else { const by = CB.Y - 66 + Math.sin(pnow() / 180 + it.ph) * 3; g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, CB.Y + 1, 12, 3, 0, 0, 7); g.fill(); spr(g, 'drone', x, by, 0.92, { rot: Math.sin(pnow() / 260 + it.ph) * 0.09 }); }
          });
          /* me */
          if (P.fall <= 0) { const blink = P.inv > 0 && Math.floor(pnow() / 80) % 2; if (!blink) { const pose = P.stun > 0 ? 'stunned' : P.h > 4 ? 'jump' : P.duck ? 'crouch' : P.moving ? null : 'neutral'; if (!drawAv(g, P.x, CB.Y - P.h, P.duck ? 54 : 70, { pose, walk: pose ? null : P.walk, flip: P.face > 0, shadow: true })) { g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(P.x, CB.Y - P.h - 30, 18, 0, 7); g.fill(); } } }
          drawPops(g, dt); g.restore();
          if (S.flash > 0) { S.flash -= dt; g.fillStyle = `rgba(255,40,30,${S.flash * 0.5})`; g.fillRect(-(globalThis.__EX||0), 0, 360 + 2 * (globalThis.__EX||0), 560); }
          strip(g, api, Object.assign({}, cs.pts, { [api.me]: S.sc }));
          /* belt direction sign */
          const dirL = v > 0 ? 'BELT  \u25B6  \u25B6  \u25B6' : 'BELT  \u25C0  \u25C0  \u25C0', warn = flipIn < 1.6 && t >= 0;
          panel(g, 60, 52, W - 120, 34, 10); if (warn) { g.fillStyle = Math.floor(pnow() / 150) % 2 ? 'rgba(255,70,50,.85)' : 'rgba(150,30,20,.7)'; rrect(g, 63, 55, W - 126, 28, 8); g.fill(); } T(g, warn ? 'REVERSING!' : dirL, W / 2, 69, '20px ' + L, '#fff');
          txt(g, 'Your coins: ' + S.sc, W / 2, 106, 25, '#ffd77a');
          if (t < 0) { g.fillStyle = 'rgba(10,14,20,.7)'; g.fillRect(0, 120, W, 260); T(g, String(Math.ceil(-t)), W / 2, 230, '90px ' + L, '#ffd77a'); T(g, 'Run against the belt!', W / 2, 310, '26px ' + L, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const t = sx.t(), s = b.sh; if (t < 0 || sx.cs.done) return; const cv = s.cv || (s.cv = { next: 0, s: 0, sk: 0.4 + rnd() * 0.6 }); if (now() < cv.next) return; cv.next = now() + 500 + rnd() * 400;
      const r = rnd(); if (r < 0.55 * cv.sk + 0.2) cv.s += rnd() < 0.15 ? 3 : 1; else if (r > 0.92) cv.s = Math.max(0, cv.s - 2); send({ s: cv.s });
    }
  };

  /* ===================================================== TOWER OF TROUBLE: a pile of odd things with real physics. Every piece rolls, slides, leans and falls for real. */
  let MX = null, MXp = null; const matter = () => { if (!MXp) MXp = new Promise((ok) => { if (window.Matter) { MX = window.Matter; ok(); return; } const s = document.createElement('script'); s.src = 'sv-matter.js'; s.onload = () => { MX = window.Matter; ok(); }; s.onerror = () => { MXp = null; }; document.head.append(s); }); return MXp; };
  const TWG = { L: 92, R: 268, BASE: 484 };
  /* basic and not so basic shapes: a list of convex parts each, in pixels. d = weight for its size */
  const bx = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ng = (n, r, a = 0, sy = 1) => Array.from({ length: n }, (_, i) => [Math.cos(a + i / n * 6.2832) * r, Math.sin(a + i / n * 6.2832) * r * sy]);
  const SHP = [
    { n: 'plank', c: '#d9a05c', p: [bx(-52, -7, 104, 14)] }, { n: 'brick', c: '#d8604a', p: [bx(-30, -14, 60, 28)] }, { n: 'cube', c: '#4fa8e0', p: [bx(-21, -21, 42, 42)] }, { n: 'pillar', c: '#8fd06a', p: [bx(-13, -32, 26, 64)] },
    { n: 'triangle', c: '#ffcf4a', p: [[[0, -30], [36, 24], [-36, 24]]] }, { n: 'ramp', c: '#ff9a4a', p: [[[-34, 20], [34, 20], [34, -22]]] }, { n: 'diamond', c: '#d68cff', p: [[[0, -32], [25, 0], [0, 32], [-25, 0]]] }, { n: 'hex', c: '#5fd6c4', p: [ng(6, 26)] },
    { n: 'L', c: '#ff7ab0', p: [bx(-26, -34, 20, 68), bx(-6, 14, 40, 20)] }, { n: 'T', c: '#7f9cff', p: [bx(-36, -28, 72, 19), bx(-10, -9, 20, 42)] }, { n: 'plus', c: '#ff6a5a', p: [bx(-10, -31, 20, 62), bx(-31, -10, 21, 20), bx(10, -10, 21, 20)] }, { n: 'Z', c: '#a6e05a', p: [bx(-36, -20, 42, 20), bx(-6, 0, 42, 20)] },
    { n: 'arch', c: '#e8d9b8', p: [bx(-36, -26, 72, 17), bx(-36, -9, 17, 36), bx(19, -9, 17, 36)] }, { n: 'dome', c: '#ffb0d0', p: [[[-34, 14], [-31, -4], [-20, -18], [0, -24], [20, -18], [31, -4], [34, 14]]] }, { n: 'trapezoid', c: '#59c0ff', p: [[[-22, -18], [22, -18], [38, 18], [-38, 18]]] }, { n: 'anvil', c: '#5a6474', d: 3.2, p: [bx(-34, -22, 68, 15), bx(-12, -7, 24, 14), bx(-25, 7, 50, 14)] },
    { n: 'boomerang', c: '#f2a03a', p: [[[-38, 18], [-6, -22], [6, -6], [-26, 26]], [[6, -22], [38, 18], [26, 26], [-6, -6]]] }, { n: 'wedge', c: '#66d08a', p: [[[-38, 13], [38, 13], [38, 3], [-38, -13]]] }, { n: 'ball', c: '#ff5a8a', p: [ng(16, 20)] }
  ];
  const ISZ = [92, 60, 74, 80, 66, 72, 78, 74, 80, 80, 70, 74, 66, 54, 62, 74, 92], IW = { 1: 1.3, 4: 1.5, 13: 0.8, 14: 1.6, 16: 2 };
  /* pieces come in a shuffled order so there is always something new; about half are community things */
  const twOrder = (seed) => { const r = mkRng(hashStr(seed + ':tw3')), mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, o = []; while (o.length < 140) { const A = mix(SHP.map((_, i) => 's' + i)), B = mix(ALL_ITEMS.map((_, i) => 'i' + i)); while (A.length || B.length) { if (A.length) o.push(A.pop()); if (B.length) o.push(B.pop()); } } o[0] = 's' + [0, 14, 1][Math.floor(r() * 3)]; return o; };
  const hull = (P) => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (Q) => { const s = []; Q.forEach((p) => { while (s.length > 1 && x(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); }); s.pop(); return s; }; return h(P).concat(h(P.reverse())); };
  const PC = {};
  /* picture + outline of a piece. For the painted things the outline is read straight off the picture, in slices, so what you see is what stacks */
  const piece = (id) => {
    if (PC[id]) return PC[id]; const n = Number(id.slice(1)), K = 3, S = 150, c = document.createElement('canvas'); c.width = c.height = S * K; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(K, K); g.translate(S / 2, S / 2); let parts, d = 1, name = '';
    if (id[0] === 's') { const q = SHP[n]; parts = q.p; d = q.d || 1; g.lineJoin = 'round'; g.strokeStyle = '#22180f'; g.lineWidth = 5; const all = () => { parts.forEach((p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }); }; parts.forEach((p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); });
      parts.forEach((p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = q.c; g.fill(); g.strokeStyle = q.c; g.lineWidth = 1; g.stroke(); }); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, -36, 0, 36); l.addColorStop(0, 'rgba(255,255,255,.42)'); l.addColorStop(0.45, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = l; g.fillRect(-75, -75, 150, 150); const r = mkRng(n * 31 + 7); g.strokeStyle = 'rgba(40,20,5,.16)'; g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const x = r() * 130 - 65, y = r() * 110 - 55; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + r() * 22, y + r() * 2 - 1); g.stroke(); } if (q.d) { g.fillStyle = '#fff'; g.font = '700 10px "Fredoka",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HEAVY', 0, -14); } g.globalCompositeOperation = 'source-over'; name = '';
    } else {
      item(g, n, 0, 0, ISZ[n] || 72); name = ALL_ITEMS[n]; d = IW[n] || 1; const D = g.getImageData(0, 0, S * K, S * K).data, pts = []; let mx = 0, my = 0; for (let y = 0; y < S * K; y += 3) for (let x = 0; x < S * K; x += 3) if (D[(y * S * K + x) * 4 + 3] > 150) { const a = x / K - S / 2, b = y / K - S / 2; pts.push([a, b]); mx += a; my += b; } mx /= pts.length; my /= pts.length;
      /* keep the biggest solid piece: drop little sparkles and motion lines floating near it */
      { const G = new Map(pts.map((p, i) => [Math.round((p[0] + 75) * 1) + ',' + Math.round(p[1] + 75), i])), seen = new Set(); let best = []; pts.forEach((p, i) => { if (seen.has(i)) return; const st = [i], cp = []; seen.add(i); while (st.length) { const j = st.pop(); cp.push(j); const [x, y] = pts[j], X = Math.round(x + 75), Y = Math.round(y + 75); for (let dx = -2; dx < 3; dx++) for (let dy = -2; dy < 3; dy++) { const k = G.get((X + dx) + ',' + (Y + dy)); if (k != null && !seen.has(k)) { seen.add(k); st.push(k); } } } if (cp.length > best.length) best = cp; }); const keep = best.map((i) => pts[i]); pts.length = 0; keep.forEach((p) => pts.push(p)); mx = my = 0; pts.forEach(([a, b]) => { mx += a; my += b; }); mx /= pts.length; my /= pts.length; }
      let sxx = 0, syy = 0, sxy = 0; pts.forEach(([a, b]) => { sxx += (a - mx) ** 2; syy += (b - my) ** 2; sxy += (a - mx) * (b - my); }); const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(th), sa = Math.sin(th), R = pts.map(([a, b]) => [(a - mx) * ca + (b - my) * sa, -(a - mx) * sa + (b - my) * ca]); let lo = 1e9, hi = -1e9; R.forEach(([a]) => { lo = Math.min(lo, a); hi = Math.max(hi, a); });
      const ns = 5; parts = []; for (let i = 0; i < ns; i++) { const a = lo + (hi - lo) * i / ns - 0.6, b = lo + (hi - lo) * (i + 1) / ns + 0.6, h = hull(R.filter((p) => p[0] >= a && p[0] <= b)); if (h.length > 2) parts.push(h.map(([x, y]) => [x * ca - y * sa + mx, x * sa + y * ca + my])); }
    }
    return (PC[id] = { c, S, parts, d, name });
  };
  const area = (p) => { let a = 0; p.forEach((q, i) => { const w = p[(i + 1) % p.length]; a += q[0] * w[1] - w[0] * q[1]; }); return Math.abs(a / 2); };
  const cen = (p) => { let a = 0, x = 0, y = 0; p.forEach((q, i) => { const w = p[(i + 1) % p.length], c = q[0] * w[1] - w[0] * q[1]; a += c; x += (q[0] + w[0]) * c; y += (q[1] + w[1]) * c; }); return [x / (3 * a), y / (3 * a)]; };
  const ext = (id, a) => { const c = Math.cos(a), s = Math.sin(a), o = [1e9, 1e9, -1e9, -1e9]; piece(id).parts.forEach((p) => p.forEach(([x, y]) => { const X = x * c - y * s, Y = x * s + y * c; o[0] = Math.min(o[0], X); o[1] = Math.min(o[1], Y); o[2] = Math.max(o[2], X); o[3] = Math.max(o[3], Y); })); return o; };

  SH['tower-trouble'] = {
    host: {
      init(c) { c.cs = { us: c.us, pts: {}, best: {}, tp: {}, done: false }; c.us.forEach((u) => { c.cs.pts[u] = 0; c.cs.best[u] = 0; c.cs.tp[u] = 0; }); },
      input(c, u, m) {
        const cs = c.cs; if (!cs.us.includes(u) || c.t() < 0) return; const t = c.t(), cap = Math.min(900, Math.floor(t * 40) + 60);
        const h = clamp(Math.round(Number(m.h)) || 0, 0, cap), b = clamp(Math.round(Number(m.b)) || 0, 0, cap), k = clamp(Math.round(Number(m.n)) || 0, 0, 99);
        cs.pts = put(cs.pts, u, h); cs.best = put(cs.best, u, Math.max(cs.best[u] || 0, b, h)); cs.tp = put(cs.tp, u, k); if (h >= (cs.best[u] || 0)) (c.at = c.at || {})[u] = c.now(); c.pub();
      },
      tick() { },
      rank(c) { const cs = c.cs, key = (u) => (cs.pts[u] || 0) * 10 + (cs.best[u] || 0) * 0.01; return cs.us.slice().sort((a, b) => key(b) - key(a)).map((u) => ({ u, key: key(u), lab: ((cs.pts[u] || 0) / 10).toFixed(1) + ' ft' + (cs.tp[u] ? ' (' + cs.tp[u] + ' fell)' : ''), p: (cs.pts[u] || 0) / 600, done: !!cs.done })); }
    },
    mount(api) {
      matter(); const ord = twOrder(String(api.seed)), S = { i: 0, a: 0, px: W / 2, best: 0, lost: 0, cam: 0, sentAt: 0, next: 0, h: 0, shake: 0, all: [], vis: 0, sent: -1 }; let eng = null, acc = 0;
      api.ctrl(`<div style="display:flex;gap:8px"><button class="big" id="twT" style="flex:1;min-height:84px;touch-action:none">TURN</button><button class="big" id="twP" style="flex:1.6;min-height:84px;touch-action:none">LOWER</button></div><p class="note">Drag to line it up, TURN to spin it, then LOWER. The rope sets it down gently, and you can still slide it on the way. Anything that falls off the stand is gone!</p>`);
      const boot = () => { eng = MX.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 }); eng.gravity.y = 1; eng.gravity.scale = 0.0011; const st = MX.Bodies.rectangle((TWG.L + TWG.R) / 2, TWG.BASE + 12, TWG.R - TWG.L, 24, { isStatic: true, friction: 1 }); st.stand = 1; MX.Composite.add(eng.world, st); };
      const drop = () => {
        if (!eng || !api.live() || api.over() || api.t() < 0 || S.low || pnow() < S.next) return; const id = ord[S.i], P = piece(id), e = ext(id, S.a), x = clamp(S.px, -e[0] + 4, W - e[2] - 4), y = topY() - 58 - e[3];
        const o = { friction: 0.85, frictionStatic: 1.4, restitution: 0, density: 0.0016 * P.d, slop: 0.04 }, ps = P.parts.map((p) => { const c = cen(p); return MX.Body.create(Object.assign({ position: { x: c[0], y: c[1] }, vertices: MX.Vertices.clockwiseSort(p.map(([X, Y]) => ({ x: X, y: Y }))) }, o)); }); let A = 0, ox = 0, oy = 0; P.parts.forEach((p) => { const a = area(p), c = cen(p); A += a; ox += c[0] * a; oy += c[1] * a; }); ox /= A; oy /= A;
        const b = ps.length > 1 ? MX.Body.create(Object.assign({ parts: ps }, o)) : ps[0]; b.off = [b.position.x, b.position.y]; b.id2 = id; MX.Body.setAngle(b, S.a); const c = Math.cos(S.a), s = Math.sin(S.a); MX.Body.setPosition(b, { x: x + b.off[0] * c - b.off[1] * s, y: y + b.off[0] * s + b.off[1] * c }); b.ox = x; b.oy = y; b.ew = [e[0], e[2]]; S.low = b; S.i++; S.a = 0; SFX.tap && SFX.tap();
      };
      /* a piece hangs on the rope and comes down slowly until it touches something. Then the rope lets go with no speed at all, so nothing gets knocked or bounces. */
      const touch = (b) => MX.Query.collides(b, MX.Composite.allBodies(eng.world)).some((c) => c.depth > 0.05);
      const letGo = (b) => { MX.Body.setVelocity(b, { x: 0, y: 0 }); MX.Body.setAngularVelocity(b, 0); b.sleepThreshold = 45; b.t0 = api.t(); MX.Composite.add(eng.world, b); S.all.push(b); S.low = null; S.next = pnow() + 260; SFX.drop && SFX.drop(); };
      const lower = (dt) => {
        const b = S.low, wx = clamp(S.px, -b.ew[0] + 4, W - b.ew[1] - 4), dx = clamp(wx - b.ox, -120 * dt, 120 * dt);
        if (Math.abs(dx) > 0.01) { MX.Body.translate(b, { x: dx, y: 0 }); if (touch(b)) MX.Body.translate(b, { x: -dx, y: 0 }); else b.ox += dx; }
        let d = 82 * dt; while (d > 0) { const st = Math.min(0.6, d); d -= st; MX.Body.translate(b, { x: 0, y: st }); b.oy += st; if (touch(b)) { MX.Body.translate(b, { x: 0, y: -st * 0.5 }); letGo(b); return; } if (b.bounds.min.y > TWG.BASE + 6) { letGo(b); return; } }
      };
      /* only pieces that have come to rest count as height; anything already landed counts when working out where the next one hangs */
      const topY = (rest) => { let y = TWG.BASE; const now = api.t(); S.all.forEach((b) => { if (b.position.y < TWG.BASE + 10 && (b.isSleeping || (now - b.t0 > (rest ? 0.8 : 0.35) && b.speed < (rest ? 0.45 : 2.5)))) y = Math.min(y, b.bounds.min.y); }); return y; };
      const turn = () => { S.a = (S.a + Math.PI / 4) % (Math.PI * 2); SFX.tap && SFX.tap(); };
      $('twP').addEventListener('pointerdown', (e) => { e.preventDefault(); drop(); }); $('twT').addEventListener('pointerdown', (e) => { e.preventDefault(); turn(); });
      api.on('pointerdown', (e) => { S.px = local(e)[0]; }); api.on('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') S.px = local(e)[0]; });
      const K = {}; api.key((k) => { K[k] = 1; if (k === ' ' || k === 'Enter' || k === 'ArrowDown') drop(); if (k === 'ArrowUp' || k === 'r' || k === 'R') turn(); }); api.keyUp((k) => { K[k] = 0; });
      api.play = (t, dt, z) => { if (!eng) return; z.w = (z.w == null ? 0.6 : z.w) - dt; if (S.low) { z.i = -1; z.w = 0.35 + z.r() * 0.7; return; } if (z.w > 0 || pnow() <= S.next) return;
        if (z.i !== S.i) { z.i = S.i; let b = 0, bs = 1e9; for (let k = 0; k < 8; k++) { const e = ext(ord[S.i], k * Math.PI / 4), sc = (e[3] - e[1]) * 0.75 - (e[2] - e[0]) + z.r() * 60 * (1.1 - z.q); if (sc < bs) { bs = sc; b = k; } } z.k = b; const y = topY(true); let x = 180; S.all.forEach((q) => { if (Math.abs(q.bounds.min.y - y) < 3) x = (q.bounds.min.x + q.bounds.max.x) / 2; }); const e = ext(ord[S.i], b * Math.PI / 4); z.x = clamp(x * 0.6 + 180 * 0.4, 130, 230) - (e[0] + e[2]) / 2 + (z.r() - 0.5) * 34 * (1.15 - z.q); }
        if (z.k > 0) { z.k--; z.tapKey('ArrowUp'); z.w = 0.16; return; } z.down(z.x, 300); z.up(z.x, 300); z.tapKey(' '); };
      const art = (g, id, x, y, a, off) => { const P = piece(id); g.save(); g.translate(x, y); g.rotate(a); g.drawImage(P.c, -P.S / 2 - (off ? off[0] : 0), -P.S / 2 - (off ? off[1] : 0), P.S, P.S); g.restore(); };
      if (window.sx) window.__tower = { S, drop, lower, turn, get eng() { return eng; } };
      return {
        frame(t, dt) {
          const g = api.g, cs = api.cs(); if (!cs.us) { sky(g, '#223', '#111'); return; } dt = Math.min(dt, 0.05); if (cs.done && !api.over()) api.finish(); if (!eng && MX) boot(); if (t < 0 && MX) for (let i = 0; i < 5; i++) piece(ord[i]); else if (MX) piece(ord[S.i + 2]);
          if (K.ArrowLeft || K.a) S.px = Math.max(20, S.px - 190 * dt); if (K.ArrowRight || K.d) S.px = Math.min(W - 20, S.px + 190 * dt);
          if (eng && t >= 0) { acc = Math.min(acc + dt, 0.05); while (acc >= 1 / 120) { MX.Engine.update(eng, 1000 / 120); acc -= 1 / 120; } if (S.low) { if (api.over()) S.low = null; else lower(dt); }
            for (let i = S.all.length - 1; i >= 0; i--) { const b = S.all[i]; if (b.position.y > TWG.BASE + 60 && !b.gone) { b.gone = 1; S.lost++; S.shake = 0.18; SFX.bad && SFX.bad(); pop(clamp(b.position.x, 50, W - 50), 440, 'SPLASH', '#bfe6ff'); } if (b.position.y > TWG.BASE + 260) { MX.Composite.remove(eng.world, b); S.all.splice(i, 1); } }
            S.h = Math.max(0, Math.round(TWG.BASE - topY(true))); if (S.h > S.best) S.best = S.h; if (t - S.sentAt > 0.5 && S.h + S.lost * 1e4 !== S.sent && !api.over()) { S.sentAt = t; S.sent = S.h + S.lost * 1e4; api.send({ h: S.h, b: S.best, n: S.lost }); } }
          const top = TWG.BASE - S.h; S.cam += (Math.max(0, 312 - top) - S.cam) * Math.min(1, dt * 3);
          g.save(); if (S.shake > 0) { S.shake -= dt; g.translate((rnd() - 0.5) * 6, (rnd() - 0.5) * 6); } scene(g, 'beach', Math.min(0, -300 + S.cam * 0.34), '#7ec8e8'); g.translate(0, S.cam);
          g.fillStyle = 'rgba(90,56,20,.32)'; g.beginPath(); g.ellipse(180, TWG.BASE + 60, 122, 13, 0, 0, 7); g.fill(); pblock(g, TWG.L + 34, TWG.BASE + 18, TWG.R - TWG.L - 68, 44, '', 'stone', 5); pblock(g, TWG.L, TWG.BASE, TWG.R - TWG.L, 24, '', 'stone', 4);
          if (S.low) { const b = S.low, x = b.position.x, y = b.bounds.min.y; g.strokeStyle = '#22180f'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, -S.cam - 20); g.lineTo(x, y + 4); g.stroke(); g.strokeStyle = '#d9b26a'; g.lineWidth = 2.4; g.stroke(); }
          S.all.concat(S.low || []).forEach((b) => art(g, b.id2, b.position.x, b.position.y, b.angle, b.off));
          if (t >= 0 && !api.over() && MX && !S.low && pnow() > S.next) { const id = ord[S.i], e = ext(id, S.a), x = clamp(S.px, -e[0] + 4, W - e[2] - 4), y = topY() - 58 - e[3]; g.save(); g.globalAlpha = 0.45; g.strokeStyle = '#fff'; g.setLineDash([5, 6]); g.lineWidth = 2; [e[0], e[2]].forEach((q) => { g.beginPath(); g.moveTo(x + q, y + e[3] * 0.4); g.lineTo(x + q, topY() + 30); g.stroke(); }); g.restore(); art(g, id, x, y + Math.sin(pnow() / 300) * 2, S.a); const nm = piece(id).name; if (nm) T(g, nm, clamp(x, 74, W - 74), y + e[1] - 13, '700 13px "Fredoka",sans-serif', '#fff'); }
          drawPops(g, dt); g.restore();
          const ftx = (v) => (v / 10).toFixed(1), hs = {}; Object.keys(cs.pts || {}).forEach((u) => { hs[u] = Math.round((cs.pts[u] || 0) / 10); }); strip(g, api, Object.assign(hs, { [api.me]: Math.round(S.h / 10) }));
          panel(g, 10, 48, 128, 60, 10); T(g, 'HEIGHT', 20, 61, '700 11px "Fredoka",sans-serif', '#bcd0ff', 'left'); T(g, ftx(S.h) + ' ft', 20, 81, '25px ' + L, '#fff', 'left'); T(g, 'best ' + ftx(S.best) + '  fell ' + S.lost, 20, 100, '700 10.5px "Fredoka",sans-serif', '#9fb4e8', 'left');
          if (MX) { const id = ord[S.i + 1], e = ext(id, 0), sc = Math.min(1, 74 / (e[2] - e[0]), 40 / (e[3] - e[1])); panel(g, W - 106, 48, 96, 66, 10); T(g, 'NEXT', W - 58, 60, '700 11px "Fredoka",sans-serif', '#bcd0ff'); g.save(); g.translate(W - 58 - (e[0] + e[2]) / 2 * sc, 89 - (e[1] + e[3]) / 2 * sc); g.scale(sc, sc); art(g, id, 0, 0, 0); g.restore(); }
          if (t < 0) { T(g, String(Math.ceil(-t)), W / 2, 240, '90px ' + L, '#ffd77a'); T(g, 'Stack the weird stuff!', W / 2, 310, '28px ' + L, '#fff'); }
        }
      };
    },
    bot(b, sx, send, dt, now) {
      const t = sx.t(), s = b.sh; if (t < 0 || sx.cs.done) return; const tw = s.tw || (s.tw = { next: 0, h: 0, b: 0, k: 0, sk: 0.5 + rnd() * 0.6 }); if (now() < tw.next) return; tw.next = now() + 1900 + rnd() * 1700;
      if (rnd() < 0.24 / tw.sk && tw.h > 40) { tw.h = Math.max(20, tw.h - Math.round(20 + rnd() * 90)); tw.k += 1 + Math.floor(rnd() * 3); } else tw.h += Math.round((6 + rnd() * 34) * tw.sk); tw.b = Math.max(tw.b, tw.h); send({ h: tw.h, b: tw.b, n: tw.k });
    }
  };
}
