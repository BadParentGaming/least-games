// SCREWVIVOR shared-board challenges: everyone plays on the same board at the same time.
// Each game has a host half (runs inside the host page and settles who got what)
// and a phone half (draws the board and sends this player's moves).
import { scene, tileScene, spr, panel, bar as pbar, txt, ball, block as pblock, rope, flame, puffs, glow as pglow, cached, mprop, frame as pframe } from './sv-paint.js';
import { PLK, W, H, clamp, SFX, tone, mkRng, rrect, sky, local, esc, FACEQ, drawAv, drawAvFor, $ } from './sv-games.js';
import { beachBG, basket, snack as snackArt, cookie as cookieArt, cookieTable } from './sv-art.js';

export const SH = {};
const COL = ['#ff8a2a', '#ff6b5b', '#7fe08a', '#4fb3ff', '#ffd34a', '#c07aff', '#5fe0d0', '#ff9ad0', '#a0d040', '#e8e8e8', '#ff7040', '#60a0ff', '#f0a060', '#80f0b0', '#d080ff', '#ffe080'];
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const colOf = (us, u) => COL[Math.max(0, us.indexOf(u)) % COL.length];
const byScore = (us, pts) => us.slice().sort((a, b) => (pts[b] || 0) - (pts[a] || 0));
/* same points: whoever got there first ranks higher */
const tieKey = (c, cs) => (u) => (cs.pts[u] || 0) + (c.at && c.at[u] ? 0.5 / (1 + (c.at[u] - c.startAt) / 1000) : 0);
const shortName = (n) => (n.length > 11 ? n.slice(0, 10) + '…' : n);

/* scoreboard strip used by the point games: top three plus you */
function strip(g, api, pts) { if (api.tv) return;
  const us = api.cs().us || [], order = byScore(us, pts), me = api.me;
  let show = order.slice(0, 3); if (!show.includes(me) && us.includes(me)) show = show.slice(0, 2).concat(me);
  panel(g, 8, 8, W - 16, 34, 10);
  g.font = '700 13px "Fredoka",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
  show.forEach((u, i) => { g.fillStyle = u === me ? '#ffd77a' : colOf(us, u); g.fillText(`${order.indexOf(u) + 1}. ${u === me ? 'You' : shortName(api.name(u))} ${pts[u] || 0}`, 8 + (W - 16) * (i + 0.5) / show.length, 25); });
}

/* ======================================================================= FACE OFF */
SH['face-off'] = {
  host: {
    init(c) {
      const r = mkRng(c.seed), N = clamp(Number(c.o.n) || 6, 3, 20), SEC = clamp(Number(c.o.secs) || 12, 5, 60);
      const own = String(c.o.qs || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const pool = FACEQ.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const qs = own.concat(pool).slice(0, N); while (qs.length < N) qs.push(pool[qs.length % pool.length]);
      c.picks = {}; c.N = N; c.SEC = SEC;
      c.cs = { us: c.us, qs, q: 0, phase: 'ask', endsAt: c.startAt + SEC * 1000, picked: {}, pts: {}, rev: null };
    },
    input(c, u, m) {
      const cs = c.cs; if (cs.phase !== 'ask' || m.q !== cs.q || !cs.us.includes(u) || !cs.us.includes(m.pick) || c.t() < 0) return;
      if (!c.picks[u]) { c.speed = c.speed || {}; c.speed[u] = (c.speed[u] || 0) + Math.max(0, c.now() - (c.qStart || c.startAt)); }
      c.picks[u] = m.pick; cs.picked = Object.assign({}, cs.picked, { [u]: 1 });
      if (cs.us.every((x) => cs.picked[x])) cs.endsAt = Math.min(cs.endsAt, c.now() + 1200);
      c.pub();
    },
    tick(c) {
      const cs = c.cs; if (cs.done || c.now() < cs.endsAt) return;
      if (cs.phase === 'ask') {
        const cnt = {}, by = {}; Object.keys(c.picks).forEach((u) => { const t = c.picks[u]; cnt[t] = (cnt[t] || 0) + 1; (by[t] = by[t] || []).push(u); });
        const mx = Math.max(0, ...Object.values(cnt)); const top = mx <= 1 ? [] : Object.keys(cnt).filter((t) => cnt[t] === mx);
        const pts = Object.assign({}, cs.pts), got = [];
        Object.keys(c.picks).forEach((u) => { if (top.includes(c.picks[u])) { pts[u] = (pts[u] || 0) + (c.adv[u] && cs.q === 0 ? 2 : 1); got.push(u); } });
        cs.pts = pts; cs.rev = { cnt, by, top, got, mine: Object.assign({}, c.picks) }; cs.phase = 'reveal'; cs.endsAt = c.now() + 6000; c.picks = {};
      } else {
        cs.q++; cs.rev = null; cs.picked = {}; c.qStart = c.now();
        if (cs.q >= c.N) { cs.done = true; } else { cs.phase = 'ask'; cs.endsAt = c.now() + c.SEC * 1000; }
      }
      c.pub();
    },
    rank(c) { const cs = c.cs, sp = c.speed || {}, k = (u) => (cs.pts[u] || 0) + 0.5 / (1 + (sp[u] == null ? 1e9 : sp[u]) / 1000); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / c.N, done: !!cs.done })); }
  },
  mount(api) {
    const o = api.opts; let lastQ = -1, myPick = null, lastPhase = '';
    const buildBtns = () => {
      const cs = api.cs(), us = cs.us || [];
      api.ctrl(`<div id="foBtns" style="display:grid;grid-template-columns:repeat(${us.length > 8 ? 3 : 2},minmax(0,1fr));gap:6px;width:100%">${us.map((u) => `<button data-u="${u}" style="min-height:46px;font-size:${us.length > 8 ? 14 : 17}px">${u === api.me ? 'Me' : esc(api.name(u))}</button>`).join('')}</div>`);
      document.querySelectorAll('#foBtns button').forEach((b) => { b.onclick = (e) => { e.currentTarget.blur(); const c2 = api.cs(); if (!api.live() || c2.phase !== 'ask') return; myPick = b.dataset.u; api.send({ pick: myPick, q: c2.q }); SFX.tap(); document.querySelectorAll('#foBtns button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
    };
    buildBtns();
    return {
      frame(t) {
        const g = api.g, cs = api.cs(); if (!cs.qs) { sky(g, '#123a4a', '#0a2019'); return; }
        if (document.querySelectorAll('#foBtns button').length !== (cs.us || []).length) buildBtns();
        if (cs.q !== lastQ || cs.phase !== lastPhase) { if (cs.q !== lastQ) { myPick = null; document.querySelectorAll('#foBtns button').forEach((x) => x.setAttribute('aria-pressed', 'false')); } if (cs.phase === 'reveal' && lastPhase === 'ask') { const ok = cs.rev && (cs.rev.got || []).includes(api.me); ok ? SFX.good() : SFX.bad(); } lastQ = cs.q; lastPhase = cs.phase; }
        if (cs.done && !api.over()) api.finish();
        scene(g, 'tribal', 0, '#1a1c4a');
        const N = cs.qs.length, q = cs.qs[Math.min(cs.q, N - 1)];
        g.fillStyle = '#f0d48a'; g.font = '700 14px "Fredoka",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(`Question ${Math.min(cs.q + 1, N)} of ${N}` + ((api.cs().adv || {})[api.me] && cs.q === 0 ? ' · double points for you' : ''), W / 2, 58);
        strip(g, api, cs.pts || {});
        g.fillStyle = '#fff'; g.font = '24px "Lilita One",sans-serif'; const words = q.split(' '), lines = []; let ln = '';
        words.forEach((w) => { const tst = ln ? ln + ' ' + w : w; if (g.measureText(tst).width > W - 40) { lines.push(ln); ln = w; } else ln = tst; }); lines.push(ln);
        panel(g, 12, 72, W - 24, lines.length * 30 + 26, 12); lines.forEach((l, i) => txt(g, l, W / 2, 100 + i * 30, 24, '#fff'));
        const y0 = 130 + lines.length * 30, left = Math.max(0, Math.ceil((cs.endsAt - api.now()) / 1000));
        if (cs.phase === 'ask') {
          const n = Object.keys(cs.picked || {}).length;
          txt(g, `${n} of ${cs.us.length} locked in`, W / 2, y0 + 14, 19, '#e8f4ea');
          txt(g, t < 0 ? '' : left, W / 2, y0 + 72, 62, '#ffd77a');
          txt(g, myPick ? 'You picked ' + (myPick === api.me ? 'yourself' : api.name(myPick)) : 'Pick a name below', W / 2, y0 + 130, 21, myPick ? '#9af0a0' : '#fff6dc');
        } else if (cs.rev) {
          const rows = Object.keys(cs.rev.cnt || {}).sort((a, b) => cs.rev.cnt[b] - cs.rev.cnt[a]).slice(0, 6);
          rows.forEach((u, i) => { const y = y0 + i * 46, isTop = (cs.rev.top || []).includes(u); pblock(g, 24, y, W - 48, 42, '', isTop ? 'green' : 'wood', 8);
            txt(g, api.name(u), 38, y + 21, 19, u === api.me ? '#ffd77a' : '#fff', 'left');
            txt(g, cs.rev.cnt[u] + ' vote' + (cs.rev.cnt[u] === 1 ? '' : 's'), W - 38, y + 21, 16, '#fff', 'right'); });
          const mine = (cs.rev.mine || {})[api.me], ok = (cs.rev.got || []).includes(api.me);
          g.textAlign = 'center'; g.font = '22px "Lilita One",sans-serif'; g.fillStyle = ok ? '#7fe08a' : '#ff6b5b';
          g.fillText(!(cs.rev.top || []).length ? 'No majority: no points' : !mine ? 'No answer' : ok ? 'You matched the tribe!' : 'Not the tribe\u2019s pick', W / 2, H - 26);
        }
      }
    };
  }
};

/* ======================================================================= PLINKO */
const PK = { PX0: 24, PX1: W - 24, TOP: 96, ROWS: 10, SY: 32, SX: 32, SLOTY: 430, BOTY: 500, NS: 9, BR: 7, PR: 4 };
PK.SW = (PK.PX1 - PK.PX0) / PK.NS;
PK.pegs = []; for (let i = 0; i < PK.ROWS; i++) { const off = i % 2 ? PK.SX / 2 : 0; for (let x = PK.PX0 + 12 + off; x <= PK.PX1 - 10; x += PK.SX) PK.pegs.push([x, PK.TOP + 40 + i * PK.SY]); }
const PK_VALS = [10, 20, 30, 50, 80, 100, 150, 200, 500];
const PK_DT = 1 / 240;
/* one ball, fully determined by the game seed, round, player and try, so every screen shows the same fall */
function pkBall(seed, round, u, k, aimX) { const r = mkRng(hashStr(seed + ':' + round + ':' + u + ':' + k)); return { r, x: aimX + (r() - 0.5) * 2, y: PK.TOP, vx: (r() - 0.5) * 12, vy: 0, done: false, steps: 0 }; }
function pkStep(b, sound) {
  const h = PK_DT; b.vy += 900 * h; b.x += b.vx * h; b.y += b.vy * h; b.steps++;
  for (const [px, py] of PK.pegs) { const dx = b.x - px, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy); if (d < PK.BR + PK.PR && d > 0) { const nx = dx / d, ny = dy / d; b.x = px + nx * (PK.BR + PK.PR); b.y = py + ny * (PK.BR + PK.PR); const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.vx += (b.r() - 0.5) * 18; if (sound) tone(900 + b.r() * 300, 0.02, 'triangle', 0.015); } } }
  if (b.x < PK.PX0 + PK.BR) { b.x = PK.PX0 + PK.BR; b.vx = Math.abs(b.vx) * 0.5; } if (b.x > PK.PX1 - PK.BR) { b.x = PK.PX1 - PK.BR; b.vx = -Math.abs(b.vx) * 0.5; }
  if (b.y > PK.SLOTY) { for (let k = 1; k < PK.NS; k++) { const dx = PK.PX0 + k * PK.SW; if (Math.abs(b.x - dx) < PK.BR + 1.5) { b.x = b.x < dx ? dx - PK.BR - 1.5 : dx + PK.BR + 1.5; b.vx *= -0.4; } } }
  if (b.y >= PK.BOTY - PK.BR || b.steps > 240 * 12) { b.y = PK.BOTY - PK.BR; b.vy = 0; b.done = true; }
}
const pkSlot = (x) => clamp(Math.floor((x - PK.PX0) / PK.SW), 0, PK.NS - 1);
function pkLand(seed, round, u, k, aimX) { const b = pkBall(seed, round, u, k, aimX); while (!b.done) pkStep(b, false); return pkSlot(b.x); }
const pkSlots = (seed, round) => { const r = mkRng(hashStr(seed + ':slots:' + round)), a = PK_VALS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

SH.plinko = {
  host: {
    init(c) {
      c.AIM = Math.max(3, Number(c.o.aim) || 8); c.used = {};
      c.cs = { us: c.us, alive: c.us.slice(), out: [], round: 1, phase: 'aim', endsAt: c.startAt + c.AIM * 1000, slots: pkSlots(c.seed, 1), drops: {}, vals: null, log: '' };
    },
    input(c, u, m) {
      const cs = c.cs; if (!cs.alive.includes(u) || m.round !== cs.round) return;
      if (m.aim != null && cs.phase === 'aim' && !cs.drops[u] && c.t() >= 0) {
        const x = clamp(Number(m.aim) || W / 2, PK.PX0 + 8, PK.PX1 - 8);
        cs.drops = Object.assign({}, cs.drops, { [u]: { x, k: 0 } }); if (cs.alive.every((x2) => cs.drops[x2])) cs.endsAt = Math.min(cs.endsAt, c.now() + 400); c.pub();
      }
      if (m.redrop && cs.phase === 'choice' && c.adv[u] && !c.used[u]) {
        c.used[u] = 1; cs.drops = Object.assign({}, cs.drops, { [u]: { x: cs.drops[u].x, k: 1 } }); cs.phase = 'drop'; cs.endsAt = c.now() + 6000; c.pub();
      }
    },
    tick(c) {
      const cs = c.cs; if (cs.done || c.now() < cs.endsAt) return;
      if (cs.phase === 'aim') {
        const d = Object.assign({}, cs.drops); cs.alive.forEach((u) => { if (!d[u]) d[u] = { x: PK.PX0 + 20 + mkRng(hashStr(c.seed + u + cs.round))() * (PK.PX1 - PK.PX0 - 40), k: 0, auto: 1 }; });
        cs.drops = d; cs.phase = 'drop'; cs.endsAt = c.now() + 6000; c.pub(); return;
      }
      if (cs.phase === 'drop') {
        const holders = cs.alive.filter((u) => c.adv[u] && !c.used[u]);
        if (holders.length && !cs.chose) { cs.chose = 1; cs.phase = 'choice'; cs.choice = holders; cs.endsAt = c.now() + 4500; c.pub(); return; }
        const vals = {}; cs.alive.forEach((u) => { const dr = cs.drops[u]; vals[u] = cs.slots[pkLand(c.seed, cs.round, u, dr.k, dr.x)]; });
        const sorted = cs.alive.slice().sort((a, b) => vals[a] - vals[b] || (mkRng(hashStr(c.seed + a + cs.round))() - mkRng(hashStr(c.seed + b + cs.round))()));
        const lo = sorted[0]; cs.vals = vals; cs.alive = cs.alive.filter((u) => u !== lo); cs.out = cs.out.concat(lo);
        cs.log = cs.alive.length === 1 ? `${c.name(cs.alive[0])} wins with ${vals[cs.alive[0]]}!` : `${c.name(lo)} is out with ${vals[lo]}`;
        cs.phase = 'reveal'; cs.endsAt = c.now() + 4000; c.pub(); return;
      }
      if (cs.phase === 'choice') { cs.phase = 'drop'; cs.endsAt = c.now() + 200; c.pub(); return; }
      if (cs.phase === 'reveal') {
        if (cs.alive.length <= 1) { cs.done = true; c.pub(); return; }
        cs.round++; cs.phase = 'aim'; cs.slots = pkSlots(c.seed, cs.round); cs.drops = {}; cs.vals = null; cs.chose = 0; cs.choice = null; cs.endsAt = c.now() + c.AIM * 1000; c.pub();
      }
    },
    rank(c) {
      const cs = c.cs, al = cs.alive.slice().sort((a, b) => ((cs.vals || {})[b] || 0) - ((cs.vals || {})[a] || 0));
      const order = al.concat(cs.out.slice().reverse());
      return order.map((u, i) => ({ u, key: order.length - i, lab: cs.done && i === 0 ? 'Winner' : cs.alive.includes(u) ? (cs.vals && cs.vals[u] != null ? 'Landed ' + cs.vals[u] : 'Round ' + cs.round) : 'Out in round ' + (cs.out.indexOf(u) + 1), p: cs.alive.includes(u) ? 0.5 + (cs.done ? 0.5 : 0) : (cs.out.indexOf(u) + 1) / (order.length + 1) * 0.4, done: cs.done && i === 0, fail: !cs.alive.includes(u) }));
    }
  },
  mount(api) {
    const st = { aimX: W / 2, drag: false, keys: {}, balls: {}, key: '', sentRound: 0, reShown: false };
    api.ctrl(`<button class="big" id="pkDrop">Drop</button><button id="pkRe" style="display:none">Re-drop</button>`);
    const drop = () => { const cs = api.cs(); if (!api.live() || cs.phase !== 'aim' || !(cs.alive || []).includes(api.me) || (cs.drops || {})[api.me] || st.sentRound === cs.round) return; st.sentRound = cs.round; api.send({ aim: Math.round(st.aimX), round: cs.round }); SFX.drop(); };
    $('pkDrop').onclick = (e) => { e.currentTarget.blur(); drop(); };
    $('pkRe').onclick = (e) => { e.currentTarget.blur(); const cs = api.cs(); api.send({ redrop: true, round: cs.round }); e.currentTarget.style.display = 'none'; SFX.drop(); };
    api.on('pointerdown', (e) => { st.drag = true; st.aimX = clamp(local(e)[0], PK.PX0 + 8, PK.PX1 - 8); });
    api.on('pointermove', (e) => { if (st.drag) st.aimX = clamp(local(e)[0], PK.PX0 + 8, PK.PX1 - 8); });
    api.on('pointerup', () => { st.drag = false; }); api.on('pointercancel', () => { st.drag = false; });
    api.key((k) => { if (k === 'ArrowLeft') st.keys.l = true; if (k === 'ArrowRight') st.keys.r = true; if (k === ' ' || k === 'Enter') drop(); });
    api.keyUp((k) => { if (k === 'ArrowLeft') st.keys.l = false; if (k === 'ArrowRight') st.keys.r = false; });
    return {
      frame(t, dt) {
        const g = api.g, cs = api.cs(); if (!cs.slots) { sky(g, '#3b1f5a', '#7a3a5a'); return; }
        if (cs.done && !api.over()) api.finish();
        const us = cs.us || [], me = api.me, inGame = (cs.alive || []).includes(me);
        if (st.keys.l) st.aimX = clamp(st.aimX - 180 * dt, PK.PX0 + 8, PK.PX1 - 8); if (st.keys.r) st.aimX = clamp(st.aimX + 180 * dt, PK.PX0 + 8, PK.PX1 - 8);
        /* rebuild balls when drops change; then run them all at the same fixed step */
        Object.keys(cs.drops || {}).forEach((u) => { const d = cs.drops[u], id = cs.round + ':' + d.k + ':' + d.x; if (!st.balls[u] || st.balls[u].id !== id) { st.balls[u] = pkBall(api.seed, cs.round, u, d.k, d.x); st.balls[u].id = id; st.balls[u].go = cs.phase !== 'aim'; } });
        Object.keys(st.balls).forEach((u) => { if (!(cs.drops || {})[u]) delete st.balls[u]; });
        if (cs.phase === 'drop' || cs.phase === 'choice' || cs.phase === 'reveal') Object.values(st.balls).forEach((b) => { let n = Math.round(dt / PK_DT); while (n-- > 0 && !b.done) pkStep(b, false); });
        const reBtn = $('pkRe'); if (reBtn) reBtn.style.display = cs.phase === 'choice' && (cs.choice || []).includes(me) ? '' : 'none';
        const db = $('pkDrop'); if (db) db.disabled = !(cs.phase === 'aim' && inGame && !(cs.drops || {})[me] && st.sentRound !== cs.round);
        PLK.board(g, { PX0: PK.PX0, PX1: PK.PX1, TOP: PK.TOP, SLOTY: PK.SLOTY, BOTY: PK.BOTY, NS: PK.NS, SW: PK.SW, PR: PK.PR, pegs: PK.pegs, slots: cs.slots });
        if (cs.phase === 'aim' && inGame && !(cs.drops || {})[me]) { g.fillStyle = '#ffd77a'; g.beginPath(); g.moveTo(st.aimX, PK.TOP - 4); g.lineTo(st.aimX - 9, PK.TOP - 18); g.lineTo(st.aimX + 9, PK.TOP - 18); g.fill(); }
        Object.keys(st.balls).forEach((u) => { const b = st.balls[u]; const y = cs.phase === 'aim' ? PK.TOP - 10 : b.y; g.globalAlpha = u === me ? 1 : 0.7; ball(g, b.x, y, PK.BR + 0.6, colOf(us, u), u === me ? '#ffffff' : undefined); g.globalAlpha = 1; });
        panel(g, 8, 8, W - 16, 64, 10); g.fillStyle = '#f6ead0'; g.textAlign = 'center';
        const left = Math.max(0, Math.ceil((cs.endsAt - api.now()) / 1000));
        g.font = '18px "Lilita One",sans-serif'; g.fillText(cs.done ? 'Game over' : `Round ${cs.round} · ${(cs.alive || []).length} left` + (cs.phase === 'aim' && t >= 0 ? ` · drop in ${left}` : ''), W / 2, 26);
        g.font = '700 13px "Fredoka",sans-serif'; g.fillStyle = inGame || api.tv ? '#7fe08a' : '#ff6b5b';
        g.fillText(api.tv ? 'Lowest landing is out' : inGame ? (cs.phase === 'aim' ? ((cs.drops || {})[me] ? 'Dropped. Waiting for the others.' : 'Slide, then press Drop. Lowest landing is out.') : 'Still in') : 'You are out: watching', W / 2, 50);
        if (cs.phase === 'choice' && (cs.choice || []).includes(me)) { panel(g, 30, 236, W - 60, 44, 10); g.fillStyle = '#7fe08a'; g.font = '18px "Lilita One",sans-serif'; g.fillText('Not happy? Re-drop in ' + left, W / 2, 258); }
        if (cs.phase === 'reveal' || cs.done) { panel(g, 24, 236, W - 48, 44, 10); g.fillStyle = '#ffd77a'; g.font = '19px "Lilita One",sans-serif'; g.fillText(cs.log, W / 2, 258); }
      }
    };
  }
};

/* ======================================================================= GRAB THE COOKIES */
const CK = { CX: W / 2, CY: 262, PR: 158 };
const CK_KIND = [{ pts: 1, base: '#d9a25a', top: '#4a2a14', kind: 'chip' }, { pts: 2, base: '#e8c58a', top: null, kind: 'sprinkle' }, { pts: 3, base: '#f2b8c6', top: '#e0384a', kind: 'straw' }, { pts: 5, base: '#ffd34a', top: '#fff4b0', kind: 'gold' }];
function ckPlate(seed, N) {
  const r = mkRng(seed), out = [];
  for (let i = 0; i < N; i++) { const k = r(), kind = k < 0.55 ? 0 : k < 0.8 ? 1 : k < 0.93 ? 2 : 3, rad = 24 + r() * 6; const a = r() * 6.283, d = Math.sqrt(r()) * (CK.PR - rad - 6);
    const dots = []; for (let j = 0; j < 7; j++) { const aa = r() * 6.283, dd = r() * rad * 0.7; dots.push([Math.cos(aa) * dd, Math.sin(aa) * dd, r()]); }
    out.push({ i, x: CK.CX + Math.cos(a) * d, y: CK.CY + Math.sin(a) * d, rad, kind, z: i, dots }); }
  return out;
}
const ckCovered = (cs, taken, c) => cs.some((d) => taken[d.i] == null && d.z > c.z && Math.hypot(d.x - c.x, d.y - c.y) < d.rad + c.rad - 8);
const ckN = (o) => clamp(Number(o.count) || 40, 12, 80);

SH.cookies = {
  host: {
    init(c) { const N = Math.max(ckN(c.o), Math.min(80, c.us.length * 6)); c.plate = ckPlate(c.seed, N); c.cs = { us: c.us, n: N, taken: {}, pts: {} }; },
    input(c, u, m) {
      const cs = c.cs, ck = c.plate[m.i]; if (!ck || cs.taken[m.i] != null || !cs.us.includes(u)) return;
      const t = c.t(); if (t < (c.adv[u] ? -2 : 0) || t > c.limit) return;
      if (ckCovered(c.plate, cs.taken, ck)) return;
      cs.taken = Object.assign({}, cs.taken, { [m.i]: u }); cs.pts = Object.assign({}, cs.pts, { [u]: (cs.pts[u] || 0) + CK_KIND[ck.kind].pts }); (c.at = c.at || {})[u] = c.now();
      if (Object.keys(cs.taken).length >= c.plate.length) cs.done = true; c.pub();
    },
    tick() {},
    rank(c) { const cs = c.cs, k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / 30, done: !!cs.done })); }
  },
  mount(api) {
    let plate = null, plateN = 0; const pend = {}, fly = {}, pops = [];
    api.ctrl(`<p class="note">Tap a cookie with nothing on top of it</p>`);
    const mine = () => (api.cs().adv || {})[api.me];
    api.on('pointerdown', (e) => {
      const cs = api.cs(); if (!plate || api.over() || api.t() < (mine() ? -2 : 0)) return; const [x, y] = local(e); const taken = Object.assign({}, cs.taken, pend);
      const hits = plate.filter((c) => taken[c.i] == null && Math.hypot(x - c.x, y - c.y) <= c.rad).sort((a, b) => b.z - a.z); if (!hits.length) return; const top = hits[0];
      if (ckCovered(plate, taken, top)) { SFX.bad(); pops.push({ x, y: y - 10, txt: 'Covered!', c: '#ff6b5b', l: 0.6 }); return; }
      pend[top.i] = api.me; api.send({ i: top.i }); SFX.tap();
    });
    const draw = (g, c, x, y, s, free) => cookieArt(g, c, x, y, s, free);
    let seen = {};
    return {
      frame(t, dt) {
        const g = api.g, cs = api.cs(); if (!cs.n) return; if (!plate || plateN !== cs.n) { plate = ckPlate(api.seed, cs.n); plateN = cs.n; }
        if (cs.done && !api.over()) api.finish();
        Object.keys(cs.taken || {}).forEach((i) => { if (!seen[i]) { seen[i] = 1; const u = cs.taken[i], c = plate[i]; fly[i] = { u, k: 0 }; if (u === api.me) { SFX.good(); pops.push({ x: c.x, y: c.y - 10, txt: '+' + CK_KIND[c.kind].pts, c: '#ffd77a', l: 0.9 }); } else if (pend[i] === api.me) { pops.push({ x: c.x, y: c.y - 10, txt: shortName(api.name(u)) + ' got it', c: '#ff6b5b', l: 0.9 }); } delete pend[i]; } });
        Object.keys(pend).forEach((i) => { if (!pend[i]) delete pend[i]; });
        const taken = Object.assign({}, cs.taken);
        cookieTable(g, CK.CX, CK.CY, CK.PR);
        plate.forEach((c) => { if (taken[c.i] != null) return; g.globalAlpha = pend[c.i] ? 0.5 : 1; draw(g, c, c.x, c.y, 1, !ckCovered(plate, taken, c)); g.globalAlpha = 1; });
        Object.keys(fly).forEach((i) => { const f = fly[i], c = plate[i]; f.k += dt * 2.2; if (f.k >= 1) { delete fly[i]; return; } const tx = f.u === api.me ? W / 2 : (f.u.charCodeAt(5) % 2 ? W + 30 : -30), ty = f.u === api.me ? H : 300; draw(g, c, c.x + (tx - c.x) * f.k, c.y + (ty - c.y) * f.k, 1 - f.k * 0.5, true); });
        pops.forEach((p) => { p.l -= dt; p.y -= 40 * dt; g.globalAlpha = Math.max(0, p.l); g.fillStyle = p.c; g.font = '18px "Lilita One",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.txt, p.x, p.y); }); for (let i = pops.length - 1; i >= 0; i--) if (pops[i].l <= 0) pops.splice(i, 1); g.globalAlpha = 1;
        strip(g, api, cs.pts || {});
        panel(g, W / 2 - 90, H - 48, 180, 36, 9); g.fillStyle = '#f6ead0'; g.font = '700 15px "Fredoka",sans-serif'; g.textAlign = 'center';
        g.fillText(t < 0 && mine() && t > -2 ? 'Head start! Grab now' : `${plate.length - Object.keys(taken).length} cookies left` + (api.tv ? '' : ` · you ${(cs.pts || {})[api.me] || 0}`), W / 2, H - 30);
      }
    };
  }
};

/* ======================================================================= SNACK ATTACK */
const SN = { CY: 478, CW: 27, HOP: 0.5 };
SN.HD = 2.6 * SN.CW;
const SN_TYPES = { coco: 1, banana: 1, fish: 2, gold: 5, rock: 0 };
function snDrops(seed, o, L) {
  const r = mkRng(seed), SPD = ({ slow: 0.8, normal: 1, fast: 1.25 })[o.speed] || 1, out = []; let tt = 0.8;
  while (tt < L - 1) { const u = tt / L, k = r(), rock = 0.14 + 0.12 * u; const type = k < rock ? 'rock' : k < rock + 0.05 ? 'gold' : k < rock + 0.2 ? 'fish' : k < rock + 0.46 ? 'banana' : 'coco';
    out.push({ i: out.length, t: tt, x: 24 + r() * (W - 48), type, v: (170 + 140 * u) * SPD * (0.85 + r() * 0.3) });
    tt += Math.max(0.12, (0.8 - 0.45 * u) * (0.75 + r() * 0.5) / SPD / Math.max(1, Math.sqrt(o._n || 4) / 2)); }
  return out;
}
const snY = (d, t) => (t - d.t) * d.v;

SH['snack-attack'] = {
  host: {
    init(c) { c.o._n = c.us.length; c.drops = snDrops(c.seed, c.o, c.limit); c.shield = {}; c.us.forEach((u) => { if (c.adv[u]) c.shield[u] = 1; }); c.cs = { us: c.us, n: c.us.length, taken: {}, pts: {}, stun: {} }; },
    input(c, u, m) {
      const cs = c.cs, d = c.drops[m.c]; if (!d || cs.taken[m.c] != null || !cs.us.includes(u)) return;
      const t = c.t(); if (t < d.t || t > c.limit + 1) return;
      const y = snY(d, Math.min(t, Number(m.t) || t)); if (y < SN.CY - 90 || y > SN.CY + 40) return;
      if ((cs.stun[u] || 0) > t) return;
      cs.taken = Object.assign({}, cs.taken, { [m.c]: u });
      if (d.type === 'rock') { if (c.shield[u]) { delete c.shield[u]; cs.blocked = Object.assign({}, cs.blocked, { [u]: m.c }); } else cs.stun = Object.assign({}, cs.stun, { [u]: t + 2.5 }); }
      else { cs.pts = Object.assign({}, cs.pts, { [u]: (cs.pts[u] || 0) + SN_TYPES[d.type] }); (c.at = c.at || {})[u] = c.now(); }
      c.pub();
    },
    tick() {},
    rank(c) { const cs = c.cs, k = tieKey(c, cs); return cs.us.slice().sort((a, b) => k(b) - k(a)).map((u) => ({ u, key: k(u), lab: (cs.pts[u] || 0) + ' pts', p: (cs.pts[u] || 0) / 40, done: false })); }
  },
  mount(api) {
    const o = Object.assign({}, api.opts); let drops = null; const pend = {}, pops = [], seen = {};
    const cs0 = api.cs(), us0 = cs0.us || [api.me], idx = Math.max(0, us0.indexOf(api.me));
    const me = { x: clamp(30 + (idx + 0.5) * (W - 60) / us0.length, SN.CW, W - SN.CW), tx: 0, face: 1, air: 0, hx0: 0, hx1: 0, hopCd: 0 }; me.tx = me.x;
    const others = {}; const keys = {}; let drag = false;
    const lift = (p) => (p.air > 0 ? Math.sin((1 - p.air / SN.HOP) * Math.PI) * 70 : 0);
    const stunned = () => ((api.cs().stun || {})[api.me] || 0) > api.t();
    const hop = (d) => { if (me.air > 0 || stunned() || me.hopCd > 0 || !api.live()) return; me.face = d; me.air = SN.HOP; me.hx0 = me.x; me.hx1 = clamp(me.x + d * SN.HD, SN.CW, W - SN.CW); me.hopCd = 0.15; tone(520, 0.08, 'triangle', 0.05, 1.6); };
    /* hold an arrow to slide, HOP jumps the way you are going */
    const sb = 'flex:1;min-height:84px;font-size:32px;touch-action:none;padding:4px'; api.ctrl(`<div style="display:flex;gap:8px;width:100%;user-select:none;-webkit-user-select:none"><button class="big" id="saL" aria-label="Left" style="${sb}">\u25C0</button><button class="big" id="saR" aria-label="Right" style="${sb}">\u25B6</button><button class="big" id="saH" style="${sb};flex:1.4;font-size:28px">HOP</button></div><p class="note">Hold an arrow to slide. HOP over baskets in your way.</p>`);
    const hold = (id, f) => { const b = $(id), on = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } f(true); }, off = () => f(false); b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, off)); b.addEventListener('contextmenu', (e) => e.preventDefault()); };
    hold('saL', (v) => { keys.l = v; if (v) me.face = -1; }); hold('saR', (v) => { keys.r = v; if (v) me.face = 1; }); hold('saH', (v) => { if (v) hop(me.face); });
    api.on('pointerdown', (e) => { drag = true; me.tx = local(e)[0]; }); api.on('pointermove', (e) => { if (drag) me.tx = local(e)[0]; });
    const up = () => { drag = false; }; api.on('pointerup', up); api.on('pointercancel', up);
    api.key((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.l = true; me.face = -1; } if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.r = true; me.face = 1; } if (k === 'ArrowUp' || k === ' ' || k === 'w' || k === 'W') hop(me.face); });
    api.keyUp((k) => { if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = false; if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = false; });
    const icon = (g, type, x, y) => {
      if (type === 'rock') { g.fillStyle = '#6e726c'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = '#8f948b'; g.beginPath(); g.arc(x - 4, y - 4, 6, 0, 7); g.fill(); return; }
      if (type === 'coco' || type === 'gold') { g.fillStyle = type === 'gold' ? '#ffd34a' : '#6b4423'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = type === 'gold' ? '#fff4b0' : '#8a5a2b'; g.beginPath(); g.arc(x - 3, y - 3, 4, 0, 7); g.fill(); return; }
      if (type === 'banana') { g.strokeStyle = '#ffd23a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - 8, 12, 0.4, 2.7); g.stroke(); return; }
      g.fillStyle = '#4fb3ff'; g.beginPath(); g.ellipse(x, y, 13, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + 19, y - 7); g.lineTo(x + 19, y + 7); g.fill(); };
    const cup = (g, x, lf, col, label, dim, shield, mine, av) => {
      if (lf) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, SN.CY + 30, SN.CW * (1 - lf / 140), 5, 0, 0, 7); g.fill(); }
      g.save(); g.globalAlpha = dim;
      if (mine) drawAv(g, x, SN.CY - lf + 79, 50, { pose: 'cheer' }); else if (av) drawAvFor(av, g, x, SN.CY - lf + 79, 50, { pose: 'cheer' });
      basket(g, x, SN.CY - lf, SN.CW * 0.95, col);
      g.restore();
      if (shield) { g.strokeStyle = 'rgba(127,224,138,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(x, SN.CY - lf + 8, SN.CW + 8, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
      g.fillStyle = col; g.font = '700 11px "Fredoka",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(30,20,8,.6)'; g.fillStyle = '#fff'; g.strokeText(label, x, SN.CY - lf + 17); g.fillText(label, x, SN.CY - lf + 17); };
    return {
      frame(t, dt) {
        const g = api.g, cs = api.cs(); if (!cs.us) return;
        if (!drops) { o._n = cs.n || cs.us.length; drops = snDrops(api.seed, o, api.limit); }
        const lv = api.lv(), us = cs.us;
        Object.keys(cs.taken || {}).forEach((i) => { if (seen[i]) return; seen[i] = 1; const u = cs.taken[i], d = drops[i]; if (!d) return;
          if (u === api.me) { if (d.type === 'rock') { if ((cs.blocked || {})[u] == i) pops.push({ x: d.x, y: SN.CY - 30, txt: 'Blocked!', c: '#7fe08a', l: 1 }); else { pops.push({ x: d.x, y: SN.CY - 30, txt: 'Stunned!', c: '#ff6b5b', l: 1 }); SFX.bad(); } } else { pops.push({ x: d.x, y: SN.CY - 30, txt: '+' + SN_TYPES[d.type], c: '#ffd77a', l: 0.9 }); SFX.good(); } }
          delete pend[i]; });
        /* others' cups, eased toward where their phone says they are */
        us.forEach((u) => { if (u === api.me) return; const q = lv[u]; if (!q || q.sx == null) return; const p = others[u] || (others[u] = { x: q.sx, air: 0 }); const k = Math.min(1, dt * 12); p.x += (q.sx - p.x) * k; p.lift = q.sl || 0; });
        if (api.live() && !api.tv) {
          if (me.hopCd > 0 && me.air <= 0) me.hopCd -= dt;
          if (me.air > 0) { me.air -= dt; const k = clamp(1 - me.air / SN.HOP, 0, 1); me.x = me.hx0 + (me.hx1 - me.hx0) * k;
            if (me.air <= 0) { me.air = 0; me.x = me.hx1; me.tx = me.x; for (let it = 0; it < 6; it++) { const q = Object.values(others).find((p) => !p.lift && Math.abs(p.x - me.x) < SN.CW * 2); if (!q) break; let nx = q.x + (me.x >= q.x ? 1 : -1) * SN.CW * 2; if (nx < SN.CW || nx > W - SN.CW) nx = q.x - (me.x >= q.x ? 1 : -1) * SN.CW * 2; me.x = clamp(nx, SN.CW, W - SN.CW); } } }
          else { if (keys.l) me.tx = me.x - 60; if (keys.r) me.tx = me.x + 60; if (!keys.l && !keys.r && !drag) me.tx = me.x;
            const sp = stunned() ? 0 : drag ? 520 : 330; let d = clamp(me.tx - me.x, -sp * dt, sp * dt); if (d) me.face = Math.sign(d);
            for (const q of Object.values(others)) { if (q.lift) continue; const gap = q.x - me.x; if (d > 0 && gap > 0 && gap < SN.CW * 2 + d) d = Math.max(0, gap - SN.CW * 2); if (d < 0 && gap < 0 && -gap < SN.CW * 2 - d) d = Math.min(0, gap + SN.CW * 2); }
            me.x = clamp(me.x + d, SN.CW, W - SN.CW); }
          /* my catches: the host has the final say */
          if (!stunned()) { const lf = lift(me); for (const d of drops) { if (t < d.t || (cs.taken || {})[d.i] != null || pend[d.i]) continue; const y = snY(d, t); if (y > H + 30) continue; if (y >= SN.CY - lf - 6 && y <= SN.CY - lf + 14 && Math.abs(d.x - me.x) < SN.CW + 5) { pend[d.i] = 1; api.send({ c: d.i, t: Math.round(t * 1000) / 1000 }); } } }
          api.pub({ sx: Math.round(me.x), sl: Math.round(lift(me)) });
        }
        if (cs.done && !api.over()) api.finish();
        beachBG(g, t);
        if (t >= 0) for (const d of drops) { if (t < d.t || (cs.taken || {})[d.i] != null || pend[d.i]) continue; const y = snY(d, t); if (y < -20 || y > H + 20) continue; snackArt(g, d.type, d.x, y, t, d.x * 0.37); }
        us.forEach((u) => { if (u === api.me) return; const p = others[u]; if (!p) return; cup(g, p.x, p.lift || 0, colOf(us, u), shortName(api.name(u)), ((cs.stun || {})[u] || 0) > t ? 0.5 : api.tv ? 1 : 0.85, false, false, api.av && api.av(u)); });
        if (!api.tv) cup(g, me.x, lift(me), '#ff8a2a', 'You', stunned() ? 0.5 + 0.3 * Math.sin(t * 20) : 1, (cs.adv || {})[api.me] && !(cs.blocked || {})[api.me], true);
        pops.forEach((p) => { p.l -= dt; p.y -= 40 * dt; g.globalAlpha = Math.max(0, p.l); txt(g, p.txt, p.x, p.y, 22, p.c); }); for (let i = pops.length - 1; i >= 0; i--) if (pops[i].l <= 0) pops.splice(i, 1); g.globalAlpha = 1;
        strip(g, api, cs.pts || {});
      }
    };
  }
};

/* practice players for the three boards above */
SH.plinko.bot = (b, sx, send, dt) => { const cs = sx.cs; if (sx.t() >= 0 && cs.phase === 'aim' && (cs.alive || []).includes(b.u) && !(cs.drops || {})[b.u] && Math.random() < dt * 0.6) send({ round: cs.round, aim: 40 + Math.random() * 280 }); };
SH.cookies.bot = (b, sx, send, dt, now) => { if (sx.t() < 0 || now() < (b.sh.next || 0)) return; b.sh.next = now() + (1500 + Math.random() * 2300) * Math.max(1, sx.us.length / 6); const tk = sx.cs.taken || {}, open = (sx.plate || []).filter((c) => tk[c.i] == null && !ckCovered(sx.plate, tk, c)).slice(-7); if (open.length) send({ i: open[Math.floor(Math.random() * open.length)].i }); };
SH['snack-attack'].bot = (b, sx, send, dt, now, live) => { const t = sx.t(), cs = sx.cs, s = b.sh; if (t < 0) return; const tk = cs.taken || {}, D = sx.drops || []; let best = null, bs = -1e9; if (s.sk == null) { s.sk = 0.5 + Math.random() * 0.5; s.x = clamp(30 + (Math.max(0, cs.us.indexOf(b.u)) + 0.5) * (W - 60) / cs.us.length, SN.CW, W - SN.CW); }
  D.forEach((d) => { if (tk[d.i] != null || t < d.t || d.type === 'rock') return; const y = snY(d, t); if (y > SN.CY + 10) return; const tl = (SN.CY - y) / d.v, q = Math.abs(d.x - s.x) / 300; if (q > tl + 0.1) return; const v = -tl - q; if (v > bs) { bs = v; best = d; } });
  if (best && !((cs.stun || {})[b.u] > t)) { const x = Math.max(-280 * dt, Math.min(280 * dt, best.x - s.x)) * s.sk, nx = clamp(s.x + x, SN.CW, W - SN.CW), lv = sx.lv() || {}; const hit = cs.us.some((u) => u !== b.u && lv[u] && lv[u].sx != null && Math.abs(lv[u].sx - nx) < SN.CW * 1.6 && Math.abs(lv[u].sx - nx) < Math.abs(lv[u].sx - s.x)); if (hit && !(s.hop > t)) { if (Math.random() < 0.3) { s.hop = t + SN.HOP; s.h0 = s.x; s.h1 = clamp(s.x + Math.sign(x) * SN.HD, SN.CW, W - SN.CW); } } else if (!hit && !(s.hop > t)) s.x = nx; }
  let lf = 0; if (s.hop > t) { const k = 1 - (s.hop - t) / SN.HOP; s.x = s.h0 + (s.h1 - s.h0) * k; lf = Math.sin(k * Math.PI) * 70; }
  D.forEach((d) => { if (tk[d.i] != null || t < d.t) return; const y = snY(d, t); if (y >= SN.CY - lf - 18 && y <= SN.CY - lf + 26 && Math.abs(d.x - s.x) < SN.CW + 5 && (d.type !== 'rock' || Math.random() < 0.12)) send({ c: d.i, t }); });
  live({ sx: Math.round(s.x), sl: Math.round(lf) }); };

import { install } from './sv-shared2.js';
install(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install3 } from './sv-shared3.js';
install3(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install4 } from './sv-shared4.js';
install4(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install5 } from './sv-shared5.js';
install5(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install6 } from './sv-shared6.js';
install6(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install7 } from './sv-shared7.js';
install7(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install8 } from './sv-shared8.js';
install8(SH, { colOf, strip, tieKey, hashStr, shortName });
import { install as install9 } from './sv-shared9.js';
install9(SH);
import { install as install10 } from './sv-shared10.js';
install10(SH);
import { install as install16 } from './sv-shared16.js';
install16(SH);
import { install as install17 } from './sv-shared17.js';
install17(SH);
import { install as install18 } from './sv-shared18.js';
install18(SH);
import { wall, board } from './sv-wall.js';
/* own: everybody has a board of their own, so the stream shows a wall of them. The others share one board, so the stream shows that */
['conveyor-chaos', 'tower-trouble', 'defend-junk'].forEach((id) => { const h = SH[id]; if (!h) return; h.own = 1; h.wall = 1; h.watch = () => wall(id, h.mount); });
['plinko', 'cookies', 'snack-attack', 'dont-blink', 'bombs-away', 'fishy-business'].forEach((id) => { const h = SH[id]; if (!h) return; h.board = 1; h.watch = () => board(id, h.mount); });
