// LEAST GAMES shared core: live link (Firebase or offline demo), planner, game rules.
const ROOT = 'lg';
const FB_VERSION = '10.12.2';

import { MINIS } from './lg-minis.js?v=25';
export const LG = { mode: null, uid: null, offset: 0 };
let impl = null;

/* ---------------------------------------------------------------- backend */

const strip = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

export async function init(role) {
  const cfg = (window.LG_CONFIG || {}).firebase;
  if (cfg && cfg.apiKey) {
    impl = await firebaseImpl(cfg, role);
    LG.mode = 'live';
  } else {
    impl = demoImpl(role);
    LG.mode = 'demo';
  }
  if (role !== 'host') LG.uid = await impl.anon();
  else LG.uid = await impl.currentUid();
  return LG;
}

export const on = (p, cb) => impl.on(p, cb);
export const set = (p, v) => impl.set(p, v);
export const update = (p, v) => impl.update(p, v);
export const get = (p) => impl.get(p);
export const remove = (p) => impl.set(p, null);
export const onDisconnectSet = (p, v) => impl.onDisconnectSet(p, v);
export const TS = () => impl.TS;
export const now = () => Date.now() + (LG.offset || 0);
export async function hostLogin(email, pw) { LG.uid = await impl.hostLogin(email, pw); return LG.uid; }
export async function hostLogout() { await impl.logout(); LG.uid = null; }

async function firebaseImpl(cfg, role) {
  const B = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [appM, authM, dbM] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-database.js')
  ]);
  // A separate app name per role keeps the host login separate from the overlay's
  // anonymous login when both run inside OBS.
  const app = appM.initializeApp(cfg, 'lg-' + role);
  const auth = authM.getAuth(app);
  const db = dbM.getDatabase(app);
  const r = (p) => dbM.ref(db, p ? ROOT + '/' + p : ROOT);
  dbM.onValue(dbM.ref(db, '.info/serverTimeOffset'), (s) => { LG.offset = s.val() || 0; });
  const ready = new Promise((res) => { const u = authM.onAuthStateChanged(auth, (x) => { u(); res(x); }); });
  return {
    anon: async () => { const u = await ready; if (u) return u.uid; return (await authM.signInAnonymously(auth)).user.uid; },
    currentUid: async () => { const u = await ready; return u && !u.isAnonymous ? u.uid : null; },
    hostLogin: async (e, pw) => (await authM.signInWithEmailAndPassword(auth, e, pw)).user.uid,
    logout: () => authM.signOut(auth),
    on: (p, cb) => dbM.onValue(r(p), (s) => cb(s.val()), (err) => console.warn('[LG] read denied', p, err.message)),
    // Firebase refuses `undefined` anywhere in a write; drop those fields first.
    set: (p, v) => dbM.set(r(p), strip(v)).catch((e) => { console.error('[LG] write failed', p, e); throw e; }),
    update: (p, v) => dbM.update(r(p), strip(v)).catch((e) => { console.error('[LG] update failed', p, e); throw e; }),
    get: async (p) => (await dbM.get(r(p))).val(),
    onDisconnectSet: (p, v) => dbM.onDisconnect(r(p)).set(v),
    TS: dbM.serverTimestamp()
  };
}

// DEMO MODE: the whole game lives in this browser's storage and syncs between tabs.
function demoImpl(role) {
  const KEY = 'lg-demo-db';
  const ch = new BroadcastChannel('lg-demo');
  const subs = new Set();
  let tree = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  const parts = (p) => (ROOT + (p ? '/' + p : '')).split('/').filter(Boolean);
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const resolveTS = (v) => {
    if (v && typeof v === 'object') {
      if (v['.sv'] === 'timestamp') return Date.now();
      for (const k of Object.keys(v)) v[k] = resolveTS(v[k]);
    }
    return v;
  };
  function prune(n) {
    if (!n || typeof n !== 'object') return n;
    for (const k of Object.keys(n)) {
      n[k] = prune(n[k]);
      if (n[k] === null || n[k] === undefined || (typeof n[k] === 'object' && !Array.isArray(n[k]) && !Object.keys(n[k]).length)) delete n[k];
    }
    return n;
  }
  function getAt(p) {
    let n = tree;
    for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
    return n === undefined ? null : n;
  }
  function setAt(p, v) {
    const ks = parts(p);
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) {
      if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {};
      n = n[ks[i]];
    }
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete n[last];
    else n[last] = resolveTS(clone(v));
  }
  function fire() {
    for (const s of subs) {
      const v = getAt(s.path);
      const str = JSON.stringify(v);
      if (str !== s.last) { s.last = str; try { s.cb(clone(v)); } catch (e) { console.error(e); } }
    }
  }
  function commit() { prune(tree); localStorage.setItem(KEY, JSON.stringify(tree)); ch.postMessage(1); fire(); }
  ch.onmessage = () => { tree = load(); fire(); };
  const uidKey = 'lg-demo-uid-' + role;
  return {
    anon: async () => {
      let u = sessionStorage.getItem(uidKey);
      if (!u) { u = 'demo_' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem(uidKey, u); }
      return u;
    },
    currentUid: async () => 'demo_host',
    hostLogin: async () => 'demo_host',
    logout: async () => {},
    on: (p, cb) => {
      const s = { path: p, cb, last: undefined };
      subs.add(s);
      setTimeout(() => { if (subs.has(s)) { s.last = JSON.stringify(getAt(p)); cb(clone(getAt(p))); } }, 0);
      return () => subs.delete(s);
    },
    set: async (p, v) => { tree = load(); setAt(p, v); commit(); },
    update: async (p, obj) => { tree = load(); for (const k of Object.keys(obj)) setAt((p ? p + '/' : '') + k, obj[k]); commit(); },
    get: async (p) => { tree = load(); return clone(getAt(p)); },
    onDisconnectSet: () => {},
    TS: { '.sv': 'timestamp' }
  };
}

/* ---------------------------------------------------------------- games */

export const GAMES = {
  tower: {
    name: 'Tower Stack', kind: 'skill', secs: 150,
    rules: 'A block swings back and forth. Tap to drop it on your stack. Anything hanging over the edge gets sliced off, so your block shrinks. Miss completely and your tower falls. Tallest towers survive.'
  },
  sacrifice: {
    name: 'Group Sacrifice', kind: 'social',
    rules: 'You are in a group. Each group must send ONE player home. Pick someone in your group, or pick yourself to volunteer. Any volunteer goes first. No volunteer? Most votes goes. Ties or no votes: the lowest scorer from the last skill game goes.'
  },
  redlight: {
    name: 'Red Light, Green Light', kind: 'skill', secs: 75,
    rules: 'Hold the RUN button to move toward the finish. When the light turns RED you must let go. Get caught moving on red and you go all the way back to the start. Furthest along, or first to finish, survives.'
  },
  /* retired: kept only so an old saved plan still opens. It is not offered anywhere */
  snake: {
    name: 'Carrot', kind: 'skill', secs: 120, retired: true,
    rules: 'Steer your carrot. Swipe or tap the arrows to turn. Eat the baby carrots to grow longer. Hit a wall or yourself and your run is over. Everyone gets the same baby carrots. Longest carrot survives.'
  },
  dalgona: {
    name: 'Dalgona', kind: 'skill', secs: 120,
    rules: 'Press and drag to trace the shape pressed into your cookie. Keep your finger down the whole way, stay right on the line and take your time: lift your finger, wander off, or rush, and the cookie cracks. If it breaks you are done. Whoever traces the most of their shape survives. Ties go to the fastest.'
  },
  memory: {
    name: 'Memory Tiles', kind: 'skill', secs: 180,
    rules: 'Watch the tiles light up, then tap them back in the same order. Every level adds one more tile. One wrong tap and you are done. Highest level survives. Ties go to whoever got there first.'
  },
  clockout: {
    name: 'Clock Out', kind: 'skill', secs: 120,
    rules: 'Three rounds of timing. HOLD rounds: press and hold, the countdown shows for 3 seconds and then vanishes, so let go when you think it hits zero (going over scores nothing). COUNT rounds: tap START, count in your head, tap STOP at the target time. Closest to perfect scores the most. Highest total survives.'
  },
  marbles: {
    name: 'Marbles', kind: 'social',
    rules: 'Head-to-head pairs, 10 marbles each. Each round one of you hides some of your marbles, and the other bets marbles and guesses ODD or EVEN. Guess right and you win your bet from them; guess wrong and you pay it. Take all their marbles to win. When time runs out, whoever has more marbles wins. Exactly half of you go home.'
  },
  vote: {
    name: 'Elimination Vote', kind: 'social',
    rules: 'Round 1: everyone secretly votes. The top vote-getters are put on the block, and everyone sees who voted for whom. Then the nominees get a bribe round: offer cult coins to anyone who will spare you. Take a bribe and you only get paid if you do NOT vote for that nominee. Final vote: everyone not on the block votes, and the most-voted nominees go home.'
  },
  buyout: {
    name: 'The Buyout', kind: 'social',
    rules: 'A pile of cult coins starts small and keeps climbing. The first player to grab it leaves the game right now and keeps whatever it reached. Grab too early and you leave money on the table. Wait too long and someone else takes it. Only one person can take it, and there is no coming back.'
  },
  finale: {
    name: "What's in the Box", kind: 'finale',
    rules: "The final two play one Clock Out round. The winner gets a box and is the only one who knows what's inside. Nobody is ever told what the top prize is, so they can't be sure if theirs is the big one. First they must tell the other finalist how many coins are in it, and they're allowed to lie. Then the other finalist decides: steal their box, or take the other box. The boxes are revealed one at a time."
  },
  allegiance: {
    name: 'Allegiance Chain', kind: 'social',
    rules: 'The top scorer from the last game is safe and saves one player. That player saves the next, and so on down the chain until the lifeboat is full. Anyone left unsaved goes home. Stall for 30 seconds and the game saves the highest scorer for you.'
  },
  train: {
    name: 'The Train', kind: 'social',
    rules: 'The train has a set number of seats, and every seat goes home. The captain (top scorer from the last game) picks who rides. Pick in time and the captain earns 50 million coins. Refuse or run out of time and the captain rides the train, with the lowest scorers filling the other seats.'
  },
  circle: {
    name: 'Circle of Trust', kind: 'social',
    rules: 'One secret giver sends a box to another player, and it must come with a message: anything they want. The player with the box must guess who gave it. Guess wrong and you go home. Guess right and the giver goes home.'
  },
  bridge: {
    name: 'Glass Bridge', kind: 'skill', secs: 90,
    rules: 'Cross the bridge one step at a time: tap LEFT or RIGHT. One glass panel in each pair is tempered, the other shatters. Everyone gets the same bridge. Fall and you wait 3 seconds, then start over from the beginning. Furthest step reached survives; ties go to whoever got there first.'
  },
  whack: {
    name: 'Whack-a-Parent', kind: 'skill', secs: 60,
    rules: 'Community members pop up out of the holes. Tap them before they duck back down: +10 each, and +30 for Ferb or Chickie. Tap a BOMB and lose 20. Everyone gets the exact same pop-ups. Highest score survives.'
  },
  steady: {
    name: 'Steady Hand', kind: 'skill', secs: 90,
    rules: 'Your canoe paddles up a winding river that keeps speeding up and getting narrower. Drag anywhere on the screen to steer it left and right. Hit the riverbank and you capsize. Everyone gets the same river. Furthest distance survives.'
  },
  lifeboat: {
    name: 'Lifeboat', kind: 'social',
    rules: 'You are split into lifeboats, and every boat has one seat too few. Everyone secretly bids cult coins for a seat. The lowest bidder in each boat goes home. Survivors really pay what they bid. Ties: the lower score from the last skill game goes.'
  },
  poison: {
    name: 'Poison Cup', kind: 'social',
    rules: 'Head-to-head pairs, three cups. One player secretly poisons a cup, the other picks one to drink, then you swap. If one of you drinks poison and the other does not, the poisoned player goes home. Both safe or both poisoned? Go again. Exactly half of you go home.'
  },
  ticket: {
    name: 'Golden Ticket', kind: 'social',
    rules: 'One player secretly holds the Golden Ticket, and only they know it. Everyone votes for someone to send home. The most-voted players go, but the ticket holder cannot be voted out: if it is them, the next most-voted player goes instead.'
  },
  vault: {
    name: 'The Vault', kind: 'social',
    rules: 'A pile of cult coins sits in the vault. One at a time, in a secret random order, each player goes in alone and takes as much or as little as they want. You only see what is left when it is your turn. Nobody knows the order or who took what until everyone has gone. Then it is all revealed, you talk it out, and everyone votes someone off. Whatever you took is yours to keep, even if you go home.'
  },
  hearts: {
    name: 'Heartbreakers', kind: 'social',
    rules: 'Every player has a heart in one row along the top of a long, tall arena, and 3 lives. Take turns firing the cannon from the very bottom: drag to aim at anyone you like, then hit fire. It is a long shot, and the aim sways. Miss and you might hit the heart next door, or the bullet ricochets off the sides up to 3 times and can hit someone else, even you. Lose all your lives and you are out.'
  },
  rigged: {
    name: 'Rigged', kind: 'social',
    rules: 'There is a secret rule that decides who goes home, and nobody knows it. Two players are each handed a rule on their phone: one is the real rule, one is a fake, and neither knows which they have. Talk it out, then everyone votes. The real rule is revealed after the vote, and exactly one player goes home.'
  }
};

// Rigged: every rule sends exactly one player home. Ties: the lower score from the last skill game goes.
export const RIGGED = {
  most: { name: 'Most votes', text: 'The player with the MOST votes goes home.' },
  fewest: { name: 'Fewest votes', text: 'The player with the FEWEST votes goes home. Zero votes counts.' },
  reverse: { name: 'Reverse vote', text: 'Whoever you vote for is SAFE. If your pick gets the most votes, YOU go home.' },
  onevote: { name: 'One vote counts', text: 'After the vote, ONE random voter is picked. Only their vote counts: their pick goes home.' },
  holder: { name: 'Rule holder decides', text: 'Only the RULE HOLDER\'s vote counts. Whoever they vote for goes home.' },
  second: { name: 'Second place', text: 'The player with the SECOND-most votes goes home. First place is safe.' },
  bandwagon: { name: 'Last on the bandwagon', text: 'Of everyone who voted for the top vote-getter, whoever voted LAST goes home.' },
  oddone: { name: 'Odd one out', text: 'Find the player with the fewest votes (at least 1). Whoever voted for them goes home. More than one? The last to vote.' }
};
export const RIGGED_OPP = { most: ['fewest', 'reverse', 'second'], fewest: ['most'], reverse: ['most'], onevote: ['holder'], holder: ['onevote'], second: ['most'], bandwagon: ['oddone', 'reverse'], oddone: ['bandwagon'] };
// picks: { voter: { pick, at } }; worse(u) = higher means worse last skill score (goes first on ties)
export function riggedResolve(rule, alive, picks, realHolder, worse, rand = Math.random) {
  const tally = {}; alive.forEach((u) => { tally[u] = 0; });
  const voters = alive.filter((u) => picks[u] && picks[u].pick && alive.includes(picks[u].pick) && picks[u].pick !== u);
  voters.forEach((u) => { tally[picks[u].pick]++; });
  const rank = alive.slice().sort((a, b) => tally[b] - tally[a] || worse(b) - worse(a));
  const worst = alive.slice().sort((a, b) => worse(b) - worse(a))[0];
  const top = rank[0], lastOf = (us) => us.slice().sort((a, b) => (picks[b].at || 0) - (picks[a].at || 0))[0];
  let out = null, chosen = null;
  if (rule === 'most') out = top;
  else if (rule === 'fewest') out = alive.slice().sort((a, b) => tally[a] - tally[b] || worse(b) - worse(a))[0];
  else if (rule === 'second') out = rank[1] || top;
  else if (rule === 'reverse') {
    const maxT = tally[top], tops = alive.filter((u) => tally[u] === maxT && maxT > 0);
    const guilty = voters.filter((u) => tops.includes(picks[u].pick));
    out = guilty.length ? guilty.sort((a, b) => tally[b] - tally[a] || worse(b) - worse(a))[0] : worst;
  } else if (rule === 'onevote') {
    if (voters.length) { chosen = voters[Math.floor(rand() * voters.length)]; out = picks[chosen].pick; } else out = worst;
  } else if (rule === 'holder') {
    out = voters.includes(realHolder) ? picks[realHolder].pick : top;
  } else if (rule === 'bandwagon') {
    const on = voters.filter((u) => picks[u].pick === top);
    out = on.length ? lastOf(on) : top;
  } else if (rule === 'oddone') {
    const got = alive.filter((u) => tally[u] > 0).sort((a, b) => tally[a] - tally[b] || worse(b) - worse(a));
    const target = got[0], on = target ? voters.filter((u) => picks[u].pick === target) : [];
    out = on.length ? lastOf(on) : worst;
  }
  return { out: out || worst, tally, chosen };
}

export const TOWER = {
  W: 300,          // world width
  baseW: 190,      // starting block width
  blockH: 26,      // world height per block
  seconds: 150,
  speed: (lvl) => Math.min(150 + lvl * 9, 430), // world units per second
  perfect: 5       // within this many units snaps perfectly
};

// Groups of 4, with some groups of 3 when the count doesn't divide evenly.
export function groupSizes(n) {
  if (n <= 0) return [];
  if (n <= 4) return [n];
  const g = Math.ceil(n / 4);
  const base = Math.floor(n / g), extra = n % g;
  return Array.from({ length: g }, (_, i) => base + (i < extra ? 1 : 0));
}

// Games where the host picks how many go home (the plan's cut number).
// The Buyout: the amount climbs slowly at first, then faster, until the timer runs out.
export function buyoutValue(g, t) {
  if (!g || g.startedAt == null) return g && g.start || 0;
  const span = Math.max(1, (g.endsAt || 0) - g.startedAt), f = Math.max(0, Math.min(1, (t - g.startedAt) / span));
  return Math.round(((g.start || 0) + ((g.max || 0) - (g.start || 0)) * f * f) / 100000) * 100000;
}
export const CUT_GAMES = ['train', 'allegiance', 'vote', 'lifeboat', 'ticket', 'vault', 'hearts'];

// Fill in the cut line for every game so the night lands on `final` players.
// Skill games share the big cuts; Group Sacrifice cuts one per group; Circle of Trust one per round.
export function autoPlan(lineup, N, final = 2) {
  const items = lineup.map((x) => ({ type: x.type, rounds: x.rounds || (x.type === 'circle' ? 2 : undefined), cut: x.cut }));
  const run = (f, force = {}) => {
    let n = N; const cuts = [];
    items.forEach((it, i) => {
      let c;
      if (i in force) c = force[i];
      else if (it.type === 'sacrifice') c = n >= 4 ? groupSizes(n).length : 0;
      else if (it.type === 'circle') c = it.rounds;
      else if (CUT_GAMES.includes(it.type)) c = it.cut || (it.type === 'hearts' ? 1 : 2);
      else if (it.type === 'marbles' || it.type === 'poison') c = Math.floor(n / 2);
      else if (it.type === 'buyout' || it.type === 'finale') c = 0;
      else if (it.type === 'rigged') c = 1;
      else c = Math.round(n * f);
      if (it.type === 'lifeboat') c = Math.min(c, Math.floor(n / 2)); // every boat needs at least 2 players
      c = Math.max(0, Math.min(c, n - final));
      cuts.push(c); n -= c;
    });
    return { n, cuts };
  };
  let best = null;
  for (let f = 0.05; f <= 0.75; f += 0.005) {
    const s = run(f); const zeros = s.cuts.filter((x) => x === 0).length;
    const score = Math.abs(s.n - final) * 100 + zeros * 5 + Math.abs(f - 0.3);
    if (!best || score < best.score) best = { ...s, score, f };
  }
  let res = best;
  if (res.n > final) { // still too many: give the extra to the last circle, else the last skill game
    let idx = -1;
    for (let i = items.length - 1; i >= 0; i--) if (items[i].type === 'circle') { idx = i; break; }
    if (idx < 0) for (let i = items.length - 1; i >= 0; i--) if (GAMES[items[i].type].kind === 'skill') { idx = i; break; }
    if (idx >= 0) res = run(best.f, { [idx]: res.cuts[idx] + (res.n - final) });
  }
  let n = N;
  items.forEach((it, i) => {
    it.from = n; it.cutTo = n - res.cuts[i]; n = it.cutTo;
    if (it.type === 'circle') it.rounds = Math.max(1, res.cuts[i]);
    if (CUT_GAMES.includes(it.type)) it.cut = res.cuts[i];
  });
  return { items, end: n };
}

// Skill ranking: higher score first; same score -> whoever reached it first.
export function rankTower(uids, live) {
  return uids.map((u) => {
    const l = (live || {})[u] || {};
    const s = l.s ?? l.h ?? 0;
    return { uid: u, h: s, s, t: l.t || Infinity, dead: !!l.dead };
  }).sort((a, b) => b.s - a.s || a.t - b.t);
}
export const rankSkill = rankTower;
// The community mini games: played, watched and refereed by the community games pages, ranked and cut here like any skill game.
MINIS.forEach((m) => { GAMES['m_' + m.id] = { name: m.name, kind: 'skill', mini: m.id, secs: m.secs || 0, rules: m.rules, opts: m.opts, words: m.words, max: m.max }; });
export const miniPage = (page, ghost) => '../community-games/' + page + '?lg' + (ghost ? '&ghost' : '') + (LG.mode === 'demo' ? '&demo' : '');
// Eliminated players get their own copy of every mini game. These need somebody to play against, so two ghosts at least.
const GHOST2 = ['parent-ball', 'rps-tourney', 'quick-draw', 'face-off', 'plinko', 'island-push', 'bombs-away', 'pick-side'];
export const ghostsNeeded = (mini) => (GHOST2.includes(mini) ? 2 : 1);
export const isSkill = (type) => (GAMES[type] || {}).kind === 'skill';

// Decide who leaves each group. fallbackRank(uid) -> lower is better.
export function resolveSacrifice(groups, inputs, fallbackRank) {
  return groups.map((g) => {
    const picks = {};
    const votes = {};
    let volunteer = null;
    for (const u of g) {
      const inp = (inputs || {})[u];
      if (!inp || !inp.pick || !g.includes(inp.pick)) continue;
      picks[u] = inp.pick;
      votes[inp.pick] = (votes[inp.pick] || 0) + 1;
      if (inp.pick === u && (!volunteer || (inp.at || 0) < volunteer.at)) volunteer = { uid: u, at: inp.at || 0 };
    }
    const worst = (list) => list.slice().sort((a, b) => fallbackRank(b) - fallbackRank(a))[0];
    if (volunteer) return { out: volunteer.uid, reason: 'volunteered', votes };
    const max = Math.max(0, ...Object.values(votes));
    if (max > 0) {
      const top = Object.keys(votes).filter((u) => votes[u] === max);
      if (top.length === 1) return { out: top[0], reason: 'voted out', votes };
      return { out: worst(top), reason: 'tied vote, lowest score', votes };
    }
    return { out: worst(g), reason: 'no votes, lowest score', votes };
  });
}

/* ---------------------------------------------------------------- helpers */

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, seed) { const r = rng(seed); const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function makeCode() { const c = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nameOf = (p) => (p ? p.ytName || p.name || '???' : '???');
export function colorFor(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 70% 45%)`; }
export function avatar(p, size = 48, uid = '') {
  const n = nameOf(p);
  if (p && p.avatar) return `<img class="av" src="${esc(p.avatar)}" style="width:${size}px;height:${size}px" alt="" referrerpolicy="no-referrer">`;
  return `<span class="av" style="width:${size}px;height:${size}px;background:${colorFor(uid || n)};font-size:${Math.round(size * 0.42)}px">${esc(n.slice(0, 1).toUpperCase())}</span>`;
}
export function fmtClock(ms) { if (ms <= 0) return '0:00'; const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
// Ignore half-made records (e.g. a disconnect marker for someone who never joined)
export const clean = (v) => Object.fromEntries(Object.entries(v || {}).filter(([, p]) => p && p.name));
export const alive = (players) => Object.keys(players || {}).filter((u) => players[u].status === 'alive');
export const byJoin = (players) => (u1, u2) => ((players[u1] || {}).joinedAt || 0) - ((players[u2] || {}).joinedAt || 0);

// Paint the page background with see-through holes where the webcams go,
// so cams can sit BEHIND the browser source in OBS.
export function cutBackground(gradient, holes, opts = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><defs><mask id="m"><rect width="1920" height="1080" fill="white"/>${holes.map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="black"/>`).join('')}</mask></defs><rect width="1920" height="1080" fill="white" mask="url(#m)"/></svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  if (!document.getElementById('bgFx')) document.head.insertAdjacentHTML('beforeend', `<style id="bgFx">
    #bgLayer>*{position:absolute;pointer-events:none}
    #bgLayer .lt{border-radius:50%;will-change:transform}
    #bgLayer .lt1{width:1500px;height:1500px;left:-450px;top:-650px;background:radial-gradient(circle,rgba(1,184,228,.30) 0%,rgba(1,184,228,0) 62%);animation:bgd1 47s ease-in-out infinite alternate}
    #bgLayer .lt2{width:1300px;height:1300px;right:-420px;top:-200px;background:radial-gradient(circle,rgba(139,61,255,.24) 0%,rgba(139,61,255,0) 62%);animation:bgd2 61s ease-in-out infinite alternate}
    #bgLayer .lt3{width:1200px;height:1200px;left:300px;bottom:-750px;background:radial-gradient(circle,rgba(255,95,210,.13) 0%,rgba(255,95,210,0) 62%);animation:bgd3 73s ease-in-out infinite alternate}
    #bgLayer .sweep{width:3200px;height:3200px;left:-640px;top:-2700px;background:conic-gradient(from 0deg,transparent 0 20deg,rgba(47,214,255,.07) 28deg,transparent 36deg,transparent 110deg,rgba(255,255,255,.045) 116deg,transparent 122deg,transparent 200deg,rgba(139,61,255,.07) 210deg,transparent 220deg,transparent 290deg,rgba(47,214,255,.05) 296deg,transparent 302deg);animation:bgsw 140s linear infinite;will-change:transform}
    #bgLayer .pt{width:6px;height:6px;border-radius:50%;background:#bdf4ff;box-shadow:0 0 10px #2fd6ff;bottom:-20px;opacity:0;animation:bgpt linear infinite}
    @keyframes bgd1{to{transform:translate(800px,280px) scale(1.15)}}
    @keyframes bgd2{to{transform:translate(-900px,330px) scale(.9)}}
    @keyframes bgd3{to{transform:translate(700px,-260px) scale(1.2)}}
    @keyframes bgsw{to{transform:rotate(360deg)}}
    @keyframes bgpt{0%{transform:translate(0,0);opacity:0}10%{opacity:.5}90%{opacity:.35}100%{transform:translate(var(--dx),-1140px);opacity:0}}
    .peekWin{position:absolute;width:300px;height:300px;overflow:hidden}
    .peekWin img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 6px 10px #000a)}
  </style>`);
  const d = document.createElement('div');
  d.id = 'bgLayer';
  d.style.cssText = `position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:-1;pointer-events:none;overflow:hidden;-webkit-mask-image:${url};mask-image:${url};-webkit-mask-size:100% 100%;mask-size:100% 100%`;
  let parts = `<div style="inset:0;background:${gradient}"></div><div class="sweep"></div><div class="lt lt1"></div><div class="lt lt2"></div><div class="lt lt3"></div>`;
  for (let i = 0; i < 22; i++) parts += `<div class="pt" style="left:${Math.round(Math.random() * 1900)}px;--dx:${Math.round(Math.random() * 160 - 80)}px;animation-duration:${(22 + Math.random() * 26).toFixed(1)}s;animation-delay:-${(Math.random() * 40).toFixed(1)}s;transform:scale(${(0.5 + Math.random() * 0.9).toFixed(2)})"></div>`;
  d.innerHTML = parts;
  document.body.prepend(d);
  if (opts.peeks && opts.peeks.length) startPeeks(d, opts.peeks, opts.every || [50, 110]);
}
// Characters that pop in from an edge now and then. spots: [{edge:'left'|'right'|'top'|'bottom', x?, y?, from, to}]
// x/y ranges pick where along the edge; 'bottom' can sit on any line (e.g. the top of a webcam box) via y.
async function startPeeks(layer, spots, every) {
  let art = {};
  try { const [a, b] = await Promise.all([import('./peek-art-a.js'), import('./peek-art-b.js')]); art = { ...a.default, ...b.default }; } catch (e) { console.warn('peek art missing', e); return; }
  const names = Object.keys(art); if (!names.length) return;
  let last = '';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const peek = () => {
    let n = names[Math.floor(Math.random() * names.length)]; if (n === last && names.length > 1) n = names[(names.indexOf(n) + 1) % names.length]; last = n;
    const s = spots[Math.floor(Math.random() * spots.length)], S = 300;
    const w = document.createElement('div'); w.className = 'peekWin';
    const img = document.createElement('img'); img.src = art[n]; w.appendChild(img);
    let rot = 0, hide, show;
    if (s.edge === 'left') { w.style.left = '0px'; w.style.top = rnd(s.from, s.to) + 'px'; rot = 90; hide = 'translateX(-105%)'; show = 'translateX(-22%)'; }
    else if (s.edge === 'right') { w.style.left = (1920 - S) + 'px'; w.style.top = rnd(s.from, s.to) + 'px'; rot = -90; hide = 'translateX(105%)'; show = 'translateX(22%)'; }
    else if (s.edge === 'top') { w.style.top = '0px'; w.style.left = rnd(s.from, s.to) + 'px'; rot = 180; hide = 'translateY(-105%)'; show = 'translateY(-22%)'; }
    else { w.style.top = ((s.y ?? 1080) - S) + 'px'; w.style.left = rnd(s.from, s.to) + 'px'; hide = 'translateY(105%)'; show = 'translateY(20%)'; }
    const tilt = rnd(-10, 10), r = (deg) => `rotate(${rot + deg}deg)`;
    layer.appendChild(w);
    const hold = rnd(2200, 3400), inT = 500, outT = 420, tot = inT + hold + outT;
    const a = img.animate([
      { transform: `${hide} ${r(tilt)}`, offset: 0, easing: 'cubic-bezier(.2,1.4,.4,1)' },
      { transform: `${show} ${r(tilt)}`, offset: inT / tot },
      { transform: `${show} ${r(tilt + 5)}`, offset: (inT + hold * 0.3) / tot },
      { transform: `${show} ${r(tilt - 4)}`, offset: (inT + hold * 0.65) / tot },
      { transform: `${show} ${r(tilt)}`, offset: (inT + hold) / tot, easing: 'ease-in' },
      { transform: `${hide} ${r(tilt)}`, offset: 1 }
    ], { duration: tot, fill: 'both' });
    a.onfinish = () => w.remove();
  };
  window.peekNow = peek;
  const loop = () => setTimeout(() => { peek(); loop(); }, rnd(every[0], every[1]) * 1000);
  setTimeout(() => { peek(); loop(); }, rnd(15, 35) * 1000);
}
