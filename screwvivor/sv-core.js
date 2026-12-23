// SCREWVIVOR shared core: live link to Firebase (or an offline demo between tabs).
// Everything lives under /sv so it never touches Least Games data under /lg.
// ?arcade runs the separate mini-games arcade under /sva, so it never touches a real game under /sv.
export const ARCADE = /[?&]arcade\b/.test(location.search);
const ROOT = ARCADE ? 'sva' : 'sv';
const FB_VERSION = '10.12.2';

export const SV = { mode: null, uid: null, offset: 0 };
let impl = null;

/* ---------------------------------------------------------------- backend */


export async function init(role) {
  const cfg = (window.LG_CONFIG || {}).firebase;
  if (cfg && cfg.apiKey && !/[?&]demo\b/.test(location.search)) { impl = await firebaseImpl(cfg, role); SV.mode = 'live'; }
  else { impl = demoImpl(role); SV.mode = 'demo'; }
  if (role !== 'host') SV.uid = await impl.anon();
  else SV.uid = await impl.currentUid();
  return SV;
}
export const on = (p, cb) => impl.on(p, cb);
export const set = (p, v) => impl.set(p, v);
export const update = (p, v) => impl.update(p, v);
export const get = (p) => impl.get(p);
export const remove = (p) => impl.set(p, null);
export const push = (p, v) => impl.push(p, v);
export const newKey = (p) => impl.key(p);
export const onDisconnectSet = (p, v) => impl.onDisconnectSet(p, v);
export const onConnected = (cb) => impl.connected(cb);
export const TS = () => impl.TS;
export const now = () => Date.now() + (SV.offset || 0);
export async function hostLogin(email, pw) { SV.uid = await impl.hostLogin(email, pw); return SV.uid; }
export async function hostLogout() { await impl.logout(); SV.uid = null; }
/* Firebase turns objects with number keys into arrays. These keep such maps as maps. */
const isNumKey = (k) => /^\d+$/.test(k);
/* Firebase also deletes empty lists and empty objects, so those are saved as small markers and put back on the way out. */
export const enc = (v) => { if (Array.isArray(v)) return v.length ? v.map(enc) : { _e: 1 }; if (!v || typeof v !== 'object') return v; const ks = Object.keys(v); if (!ks.length) return { _o: 1 }; const num = ks.every(isNumKey); const o = {}; ks.forEach((k) => { o[num ? 'n' + k : k] = enc(v[k]); }); return o; };
export const dec = (v) => { if (Array.isArray(v)) return v.map(dec); if (!v || typeof v !== 'object') return v; const ks = Object.keys(v); if (ks.length === 1 && ks[0] === '_e') return []; if (ks.length === 1 && ks[0] === '_o') return {}; const num = ks.length && ks.every((k) => k[0] === 'n' && isNumKey(k.slice(1))); const o = {}; ks.forEach((k) => { o[num ? k.slice(1) : k] = dec(v[k]); }); return o; };
export const pairKey = (a, b) => (a < b ? a + '__' + b : b + '__' + a);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const strip = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

async function firebaseImpl(cfg, role) {
  const B = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [appM, authM, dbM] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-database.js')
  ]);
  // A separate app name per role keeps the host login separate from the overlay's
  // anonymous login when both run inside OBS.
  const app = appM.initializeApp(cfg, 'sv-' + role);
  const auth = authM.getAuth(app);
  const db = dbM.getDatabase(app);
  const r = (p) => dbM.ref(db, p ? ROOT + '/' + p : ROOT);
  dbM.onValue(dbM.ref(db, '.info/serverTimeOffset'), (s) => { SV.offset = s.val() || 0; });
  const ready = new Promise((res) => { const u = authM.onAuthStateChanged(auth, (x) => { u(); res(x); }); });
  return {
    anon: async () => { const u = await ready; if (u) return u.uid; return (await authM.signInAnonymously(auth)).user.uid; },
    currentUid: async () => { const u = await ready; return u && !u.isAnonymous ? u.uid : null; },
    hostLogin: async (e, pw) => (await authM.signInWithEmailAndPassword(auth, e, pw)).user.uid,
    logout: () => authM.signOut(auth),
    on: (p, cb) => dbM.onValue(r(p), (s) => cb(s.val()), (err) => console.warn('[SV] read denied', p, err.message)),
    // Firebase refuses `undefined` anywhere in a write; drop those fields first.
    set: (p, v) => dbM.set(r(p), strip(v)).catch((e) => { console.error('[SV] write failed', p, e); throw e; }),
    update: (p, v) => dbM.update(r(p), strip(v)).catch((e) => { console.error('[SV] update failed', p, e); throw e; }),
    get: async (p) => (await dbM.get(r(p))).val(),
    onDisconnectSet: (p, v) => dbM.onDisconnect(r(p)).set(v),
    push: (p, v) => dbM.push(r(p), strip(v)).then((x) => x.key),
    connected: (cb) => dbM.onValue(dbM.ref(db, '.info/connected'), (s) => cb(!!s.val())),
    key: (p) => dbM.push(r(p)).key,
    TS: dbM.serverTimestamp()
  };
}

// DEMO MODE: the whole game lives in this browser's storage and syncs between tabs.
function demoImpl(role) {
  const KEY = ROOT + '-demo-db';
  const ch = new BroadcastChannel(ROOT + '-demo');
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
  const uidKey = ROOT + '-demo-uid-' + role;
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
    connected: (cb) => { setTimeout(() => cb(true), 0); },
    push: async (p, v) => { const k = '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); tree = load(); setAt(p + '/' + k, v); commit(); return k; },
    key: () => '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    TS: { '.sv': 'timestamp' }
  };
}


/* a timer that keeps its pace when the page is in a background tab (browsers slow normal timers to once a second there) */
export const every = (ms, fn) => { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),' + ms + ')'], { type: 'text/javascript' }))); w.onmessage = fn; let ok = 0; w.onerror = () => { if (!ok) { ok = 1; setInterval(fn, ms); } }; return w; } catch (e) { return setInterval(fn, ms); } };
