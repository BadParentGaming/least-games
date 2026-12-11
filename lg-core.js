// LEAST GAMES shared core: live link (Firebase or offline demo), planner, game rules.
const ROOT = 'lg';
const FB_VERSION = '10.12.2';

export const LG = { mode: null, uid: null, offset: 0 };
let impl = null;

/* ---------------------------------------------------------------- backend */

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
    set: (p, v) => dbM.set(r(p), v),
    update: (p, v) => dbM.update(r(p), v),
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
    name: 'Tower Stack', kind: 'skill',
    rules: 'A block swings back and forth. Tap to drop it on your stack. Anything hanging over the edge gets sliced off, so your block shrinks. Miss completely and your tower falls. Tallest towers survive.'
  },
  sacrifice: {
    name: 'Group Sacrifice', kind: 'social',
    rules: 'You are in a group. Each group must send ONE player home. Pick someone in your group, or pick yourself to volunteer. Any volunteer goes first. No volunteer? Most votes goes. Ties or no votes: the lowest scorer from the last skill game goes.'
  },
  circle: {
    name: 'Circle of Trust', kind: 'social',
    rules: 'One secret giver sends a box to another player. The player with the box must guess who gave it. Guess wrong and you go home. Guess right and the giver goes home.'
  }
};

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

// Fill in the cut line for every game so the night lands on `final` players.
// Skill games share the big cuts; Group Sacrifice cuts one per group; Circle of Trust one per round.
export function autoPlan(lineup, N, final = 2) {
  const items = lineup.map((x) => ({ type: x.type, rounds: x.rounds || (x.type === 'circle' ? 2 : undefined) }));
  const run = (f, force = {}) => {
    let n = N; const cuts = [];
    items.forEach((it, i) => {
      let c;
      if (i in force) c = force[i];
      else if (it.type === 'sacrifice') c = n >= 4 ? groupSizes(n).length : 0;
      else if (it.type === 'circle') c = it.rounds;
      else c = Math.round(n * f);
      c = Math.max(0, Math.min(c, n - final));
      cuts.push(c); n -= c;
    });
    return { n, cuts };
  };
  let best = null;
  for (let f = 0.05; f <= 0.75; f += 0.005) {
    const s = run(f); const score = Math.abs(s.n - final) * 100 + Math.abs(f - 0.3);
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
  });
  return { items, end: n };
}

// Tower ranking: taller first; same height -> whoever reached it first.
export function rankTower(uids, live) {
  return uids.map((u) => {
    const l = (live || {})[u] || {};
    return { uid: u, h: l.h || 0, t: l.t || Infinity, dead: !!l.dead };
  }).sort((a, b) => b.h - a.h || a.t - b.t);
}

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
export function cutBackground(gradient, holes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><defs><mask id="m"><rect width="1920" height="1080" fill="white"/>${holes.map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="black"/>`).join('')}</mask></defs><rect width="1920" height="1080" fill="white" mask="url(#m)"/></svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const d = document.createElement('div');
  d.id = 'bgLayer';
  d.style.cssText = `position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:-1;pointer-events:none;background:${gradient};-webkit-mask-image:${url};mask-image:${url};-webkit-mask-size:100% 100%;mask-size:100% 100%`;
  document.body.prepend(d);
}
