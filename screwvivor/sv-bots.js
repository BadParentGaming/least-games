// SCREWVIVOR test bots. They run inside the host page and act through the same inputs a phone sends,
// so a game with bots exercises the real rules. Add them from the Players box; remove them before a real game.
import * as S from './sv-core.js';
import * as G from './sv-games.js';
import { SH } from './sv-shared.js';

const NAMES = ['Bot Bustin', 'Bot Otipel', 'Bot Jaime', 'Bot Matt', 'Bot Valkyrie', 'Bot Viking', 'Bot Twisty', 'Bot Gremlin', 'Bot BST', 'Bot Arigato', 'Bot Rillos', 'Bot Puppet', 'Bot Shad', 'Bot Duke'];
const CHAT = ['I think we should stick together.', 'Who are you voting for?', 'Trust me, it is not you.', 'Did you find anything out there?', 'I heard your name today...', 'Let\'s work the well together.', 'I am with you all the way.', 'Watch out for the quiet ones.', 'Lol no', 'Keep this between us.'];
const ANSWERS = ['Honestly? I trust nobody.', 'I am just here to have fun.', 'Whoever has the most credits.', 'I feel pretty safe tonight.', 'No comment, Peff.', 'The person sitting next to me knows what they did.', 'I would play an idol in a heartbeat.', 'I have been working camp all day, ask anyone.'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const CY = 478, CW = 27; // Snack Attack beach line and cup half-width (match sv-shared)

export function createBots(E, island) {
  const bots = {}; // uid -> brain
  const isBot = (u) => u.startsWith('bot_');
  const now = () => S.now();
  let timer = null, posT = 0;

  async function add(n) {
    const P = E.players, taken = new Set(Object.values(P).map((p) => p.ch));
    const free = Object.keys(island.CH).filter((k) => k !== 'survivorhost' && !taken.has(k));
    const used = new Set(Object.values(P).map((p) => p.name));
    const names = NAMES.filter((x) => !used.has(x));
    for (let i = 0; i < n && free.length && names.length; i++) {
      const u = 'bot_' + Math.random().toString(36).slice(2, 9), ch = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      const [x, y] = island.campSpot(Object.keys(P).length + i);
      await S.set('players/' + u, { name: names.shift(), ch, status: 'alive', joinedAt: S.TS(), bot: 1 });
      await S.set('pos/' + u, { x: Math.round(x), y: Math.round(y), f: 1, m: 0, w: '', t: S.TS() });
    }
    start();
  }
  async function removeAll() {
    const us = Object.keys(E.players).filter(isBot);
    await Promise.all(us.map((u) => Promise.all(['players', 'pos', 'live', 'private'].map((p) => S.remove(p + '/' + u)))));
    us.forEach((u) => delete bots[u]);
  }
  function brain(u) {
    if (bots[u]) return bots[u];
    const q = E.pos[u] || {}, kinds = ['worker', 'worker', 'searcher', 'talker', 'wanderer'];
    return (bots[u] = { u, x: q.x || island.zones[4].cx, y: q.y || island.zones[4].cy, f: 1, kind: rnd(kinds), tx: null, ty: null, wait: 0, work: '', workUntil: 0, nextAct: now() + 2000 + Math.random() * 4000, answered: {}, lastSeq: null, chalSeed: null, sim: null });
  }

  /* ---------------- camp: walk, work, search, talk ---------------- */
  function pickTarget(b) {
    if (b.kind === 'worker' || Math.random() < 0.3) { const s = rnd(island.stations); return [s.sx + (Math.random() - 0.5) * 10, s.sy + (Math.random() - 0.5) * 6, s.id]; }
    if (b.kind === 'talker') { const others = E.alive().filter((x) => x !== b.u && E.pos[x]); if (others.length) { const o = E.pos[rnd(others)]; return [o.x + 20, o.y, null]; } }
    const sp = island.randomSpot(Math.random); return [sp.x, sp.y, null];
  }
  function camp(b, dt) {
    const t = now();
    if (b.work) { if (t > b.workUntil) { b.work = ''; } return; }
    if (b.tx == null) { const [x, y, st] = pickTarget(b); b.tx = x; b.ty = y; b.goal = st; }
    const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), sp = 70 * dt;
    if (d < 6) {
      b.tx = null;
      if (b.goal && E.eng.phase === 'camp') { b.work = b.goal; b.workUntil = t + (40 + Math.random() * 70) * 1000; b.goal = null; return; }
      if (b.kind === 'searcher' || Math.random() < 0.25) E.input(b.u, { k: 'look', x: Math.round(b.x), y: Math.round(b.y) });
      return;
    }
    const moved = island.tryMove(b, (dx / d) * sp, (dy / d) * sp); /* scraping along a wall or a tree looks like jogging in place: after a moment, go somewhere else */ b.slow = moved < sp * 0.6 ? (b.slow || 0) + dt : 0; if (moved < 0.05 || b.slow > 0.25) { b.tx = null; b.slow = 0; } if (Math.abs(dx) > 1) b.f = dx < 0 ? -1 : 1;
  }
  /* claims: each day the bots settle on a target, so the 50% alert gets exercised */
  function talk(b) {
    const t = now(); if (t < b.nextAct || E.eng.phase !== 'camp') return; b.nextAct = t + 8000 + Math.random() * 14000;
    const others = E.alive().filter((x) => x !== b.u); if (!others.length) return;
    const day = E.eng.round; if (E.botTarget?.day !== day || !E.alive().includes(E.botTarget.u)) E.botTarget = { day, u: rnd(others) };
    const to = rnd(others), pk = 'dm/' + S.pairKey(b.u, to);
    const name = Math.random() < 0.7 && E.botTarget.u !== b.u ? E.botTarget.u : rnd(others);
    if (Math.random() < 0.5) S.push(pk, { f: b.u, t: S.TS(), k: 'tell', n: name, h: (E.eng.credits[b.u] || 0) > 2 && Math.random() < 0.2 ? 1 : 0 });
    else S.push(pk, { f: b.u, t: S.TS(), k: 'msg', x: rnd(CHAT) });
  }
  /* answer people who ask a bot who it is voting for, and now and then reply to messages */
  function replies(b) {
    const D = E.dm; Object.keys(D).forEach((pk) => {
      if (!pk.split('__').includes(b.u)) return;
      Object.entries(D[pk] || {}).forEach(([k, m]) => {
        if (!m || m.f === b.u || b.answered[k]) return; if (now() - (m.t || 0) < 2500) return; b.answered[k] = 1;
        if (now() - (m.t || 0) > 120000) return;
        const others = E.alive().filter((x) => x !== b.u);
        if (m.k === 'ask') S.push('dm/' + pk, { f: b.u, t: S.TS(), k: 'ans', n: rnd(others), h: 0, re: m.k2 });
        else if (m.k === 'msg' && Math.random() < 0.6) S.push('dm/' + pk, { f: b.u, t: S.TS(), k: 'msg', x: rnd(CHAT) });
      });
    });
  }

  /* ---------------- challenges ---------------- */
  function prechallenge(b) {
    const c = E.eng.challenge, st = E.eng.settings; if (!c || b.chalSeed === c.seed) return; b.chalSeed = c.seed; b.sim = null;
    const cr = E.eng.credits[b.u] || 0;
    setTimeout(() => {
      if ((c.sell || {}).own && cr >= st.advCost && Math.random() < 0.35) E.input(b.u, { k: 'buy', seed: c.seed, what: 'own' });
      else if (((c.sell || {}).late || (c.sell || {}).fog) && cr >= st.screwCost && Math.random() < 0.3) {
        const v = rnd(E.alive().filter((x) => x !== b.u && !(c.screw || {})[x])); if (v) E.input(b.u, { k: 'screw', seed: c.seed, v, type: (c.sell || {}).late ? 'late' : 'fog' });
      }
    }, 1000 + Math.random() * 4000);
  }
  /* games on your own screen: the bot plays the real game and sends the same tape a phone does, so the stream can show it */
  function auto(b, sh) {
    const c = E.eng.challenge, u = b.u; if (!c || !c.startAt) return; const t = (now() - c.startAt) / 1000; if (t < -3) return;
    if (!b.ap || b.ap.seed !== c.seed) { const a = b.ap = { seed: c.seed, id: Math.random().toString(36).slice(2, 8), n: 0, at: 0 }, put = (s) => S.set('live/' + u, Object.assign({}, s, { seed: c.seed })), av = (w) => { const q = island.CH[(E.players[w] || {}).ch]; return q ? { k: q.k, img: q.img, w: q.w, h: q.h, glide: q.glide, bounce: q.bounce } : null; };
      a.g = G.autoplay(Object.assign({ gameId: c.id, opts: c.opts, seed: c.seed, avatar: av(u) }, sh ? { mount: sh.mount, extra: { me: u, cs: () => Object.assign({ adv: c.adv || {} }, (E.sx || {}).cs), lv: () => (E.sx && E.sx.lv ? E.sx.lv() : {}), name: (w) => (E.players[w] || {}).name || '?', av, now, priv: () => ({}), pub: () => { }, send: (m) => E.input(u, Object.assign({ seed: c.seed }, m, { k: 'cg' })) } } : { onReport: put, onEnd: (s) => put(Object.assign({}, s, { ended: 1 })) })); }
    const a = b.ap; if (a.g.over) return; a.g.step(t * 1000); const n = performance.now(); if (n - a.at < 380) return; const tp = a.g.take(); if (!tp) return; a.at = n; const k = 'c' + String(a.n).padStart(4, '0');
    if (!a.n++) S.set('pos/' + u + '/tp', { seed: c.seed, id: a.id, c: { [k]: tp } }); else S.set('pos/' + u + '/tp/c/' + k, tp);
  }
  function soloSim(b) { return auto(b, null); }
  /* shared boards: act through the referee the same way a phone would */
  function sharedSim(b, dt) {
    const c = E.eng.challenge, sx = E.sx; if (!sx || sx.seed !== c.seed || !sx.cs) return; if (SH[c.id] && SH[c.id].own) return auto(b, SH[c.id]); const t = sx.t(), cs = sx.cs; if (t < 0) return;
    const send = (m) => E.input(b.u, Object.assign({ seed: c.seed }, m, { k: 'cg' }));
    b.sh = b.sh && b.sh.seed === c.seed ? b.sh : { seed: c.seed, next: 0, x: 40 + Math.random() * 280 };
    { const H2 = SH[c.id]; if (H2 && H2.bot) { H2.bot(b, sx, send, dt, now, (x) => S.set('live/' + b.u, Object.assign({ seed: c.seed }, x))); return; } }
    if (c.id === 'face-off') { if (cs.phase === 'ask' && !(cs.picked || {})[b.u] && Math.random() < dt * 0.5) { const fav = cs.us[(cs.q * 7) % cs.us.length]; send({ q: cs.q, pick: Math.random() < 0.55 ? fav : rnd(cs.us) }); } }
    if (c.id === 'plinko') { if (cs.phase === 'aim' && (cs.alive || []).includes(b.u) && !(cs.drops || {})[b.u] && Math.random() < dt * 0.6) send({ round: cs.round, aim: 40 + Math.random() * 280 }); }
    if (c.id === 'cookies') { if (now() > b.sh.next) { b.sh.next = now() + 500 + Math.random() * 900; const pl = sx.plate || [], tk = cs.taken || {};
        const open = pl.filter((ck) => tk[ck.i] == null).sort((a, z) => z.z - a.z).slice(0, 6); if (open.length) send({ i: rnd(open).i }); } }
    if (c.id === 'snack-attack') {
      const tk = cs.taken || {}; let best = null, bs = -1e9;
      (sx.drops || []).forEach((d) => { if (tk[d.i] != null || t < d.t || d.type === 'rock') return; const y = (t - d.t) * d.v; if (y > CY + 10) return; const tl = (CY - y) / d.v, dist = Math.abs(d.x - b.sh.x); if (dist / 300 > tl + 0.1) return; const sc = -tl - dist / 300; if (sc > bs) { bs = sc; best = d; } });
      if (best && !((cs.stun || {})[b.u] > t)) { const dx = best.x - b.sh.x; b.sh.x += Math.max(-300 * dt, Math.min(300 * dt, dx)); }
      (sx.drops || []).forEach((d) => { if (tk[d.i] != null || t < d.t) return; const y = (t - d.t) * d.v; if (y >= CY - 6 && y <= CY + 14 && Math.abs(d.x - b.sh.x) < CW + 5 && (d.type !== 'rock' || Math.random() < 0.3)) send({ c: d.i, t }); });
      if (!b.sh.pubT || now() - b.sh.pubT > 150) { b.sh.pubT = now(); S.set('live/' + b.u, { seed: c.seed, sx: Math.round(b.sh.x), sl: 0 }); }
    }
  }

  /* ---------------- tribal council and the jury ---------------- */
  function tribal(b) {
    const tr = E.eng.tribal; if (!tr) return;
    const st = tr.stage, key = tr.seq + ':' + st;
    if (st === 'talk' && tr.qa) tr.qa.forEach((x, i) => { if (x.to === b.u && x.a == null && !b.answered['q' + x.t] && now() - x.t > 3000) { b.answered['q' + x.t] = 1; E.input(b.u, { k: 'tans', i, a: rnd(ANSWERS) }); } });
    if (b.lastSeq === key) return;
    if (['vote', 'revote'].includes(st) && tr.voters.includes(b.u) && !(tr.votes[b.u] || []).length) {
      b.lastSeq = key; const cands = tr.cands.filter((x) => x !== b.u); if (!cands.length) return;
      const tgt = E.botTarget && cands.includes(E.botTarget.u) && Math.random() < 0.6 ? E.botTarget.u : rnd(cands);
      setTimeout(() => E.input(b.u, { k: 'vote', to: tgt, s: tr.seq }), 1500 + Math.random() * 6000);
    }
    if (st === 'jury' && tr.voters.includes(b.u) && !(tr.votes[b.u] || []).length) { b.lastSeq = key; setTimeout(() => E.input(b.u, { k: 'jvote', to: rnd(tr.cands), s: tr.seq }), 1500 + Math.random() * 5000); }
    if (st === 'idols' && (E.eng.inv[b.u] || {}).idol > 0) { b.lastSeq = key; if (Math.random() < 0.6) setTimeout(() => E.input(b.u, { k: 'idol', for: b.u, s: tr.seq }), 2000); }
  }
  function jury(b) {
    const t = now(); if (E.eng.phase !== 'camp' || t < b.nextAct) return; b.nextAct = t + 20000 + Math.random() * 20000;
    const fv = (E.eng.favors || {})[b.u] || 0, al = E.alive(); if (!al.length) return;
    if (fv >= (Number(E.eng.settings.hintCost) || 2) && Math.random() < 0.5) E.input(b.u, { k: 'jgift', to: rnd(al), what: 'hint', type: rnd(['idol', 'steal', 'extra']), anon: Math.random() < 0.5 });
    else if (fv >= (Number(E.eng.settings.giftCreditCost) || 1)) E.input(b.u, { k: 'jgift', to: rnd(al), what: 'credit', anon: Math.random() < 0.5 });
  }

  /* ---------------- the loop ---------------- */
  let last = performance.now();
  function tick() {
    const n = performance.now(), dt = Math.min(0.5, (n - last) / 1000); last = n;
    const e = E.eng; if (!e) return; const P = E.players;
    const us = Object.keys(P).filter(isBot); if (!us.length) return;
    const ph = e.phase, writePos = n - posT > 190; if (writePos) posT = n;
    us.forEach((u) => {
      const p = P[u], b = brain(u);
      if (p.status === 'alive') {
        if (ph === 'lobby' || ph === 'camp') { camp(b, dt); talk(b); replies(b); }
        if (ph === 'prechallenge') prechallenge(b);
        if (ph === 'challenge' && e.challenge) (G.SHARED.has(e.challenge.id) ? sharedSim : soloSim)(b, dt);
        if (ph === 'tribal' || ph === 'final') tribal(b);
        if (writePos && (ph === 'lobby' || ph === 'camp')) S.set('pos/' + u, { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, f: b.f, m: b.tx != null && !b.work ? 1 : 0, w: b.work || '', t: S.TS() });
      } else if (p.status === 'jury') {
        if (ph === 'challenge' && e.challenge && (e.challenge.jury || []).includes(u)) soloSim(b, dt);
        if (ph === 'challenge' && e.challenge && e.challenge.predict && b.predSeed !== e.challenge.seed) { b.predSeed = e.challenge.seed; const al = E.alive(); if (al.length) setTimeout(() => E.input(u, { k: 'predict', seed: e.challenge.seed, to: rnd(al) }), 3000 + Math.random() * 6000); }
        if (ph === 'final') tribal(b);
        jury(b);
      }
    });
  }
  function start() { if (!timer) timer = S.every(100, tick); }
  return { add, removeAll, start, isBot, count: () => Object.keys(E.players).filter(isBot).length };
}
