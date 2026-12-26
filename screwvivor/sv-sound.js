// Sports sounds: the crowd, the ball, the pins, the bat. All made from scratch for the community games.
const NAMES = ['aww', 'beep', 'bounce', 'buzzer', 'cheer', 'clatter', 'crack', 'doink', 'gun', 'gutter', 'kick', 'mitt', 'organ', 'penal', 'pins', 'pinsfew', 'rim', 'roar', 'roll', 'sand', 'step', 'swish', 'tick', 'whistle', 'whoosh'];
const STREAM = /stream/.test(location.pathname || ''), q = new URLSearchParams(location.search), OFF = q.get('sound') === '0' || !(globalThis.AudioContext || globalThis.webkitAudioContext); let VOL = STREAM ? clampV(q.get('vol')) : 0.8;
function clampV(v) { const n = Number(v); return v != null && v !== '' && n >= 0 && n <= 100 ? n / 100 : 0.55; }
let C = null, out = null, on = 0; const B = {}, last = {};
const boot = () => { if (OFF) return false; try { if (!C) { C = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); out = C.createGain(); out.gain.value = VOL; const k = C.createDynamicsCompressor(); out.connect(k); k.connect(C.destination); } if (C.state === 'suspended') C.resume(); if (!on) { on = 1; NAMES.forEach((n) => fetch('snd/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).then((a) => a && C.decodeAudioData(a, (b) => { B[n] = b; }, () => { })).catch(() => { })); } return true; } catch (e) { return false; } };
if (!OFF && globalThis.addEventListener) { ['pointerdown', 'keydown', 'touchend'].forEach((e) => addEventListener(e, () => boot(), { passive: true })); }
/* play one sound. v: loudness, o.rate: pitch, o.gap: do not repeat it within this many seconds */
export const snd = (n, v = 1, o = {}) => { if (!boot() || !B[n] || C.state !== 'running') return null; const t = C.currentTime; if (last[n] != null && t - last[n] < (o.gap == null ? 0.05 : o.gap)) return null; last[n] = t; const s = C.createBufferSource(), g = C.createGain(); s.buffer = B[n]; s.playbackRate.value = (o.rate || 1) * (o.same ? 1 : 0.96 + Math.random() * 0.08); g.gain.value = v; s.connect(g); g.connect(out); s.start(t + (o.wait || 0)); return { stop: (f = 0.08) => { try { g.gain.setTargetAtTime(0, C.currentTime, f / 3); s.stop(C.currentTime + f * 2); } catch (e) { } } }; };
/* the steady crowd noise under the sports games was distracting, so it is off. The cheers, kicks and buzzers still play */
export const ambience = () => { };
/* Sam: "He has to be penalized!" Played once for every new penalty. pen: who is penalized (0 or nothing means free), V: a place to remember the last look. The first look is silent, so opening the page late says nothing */
export const sam = (o = {}) => snd('penal', 1, Object.assign({ gap: 2, same: 1 }, o));
export const penalties = (V, pen, us) => { if (!V.penK) boot(); const k = us.filter((u) => (pen || {})[u]).map((u) => u + ':' + pen[u]), was = V.penK; V.penK = k; if (was && k.some((x) => !was.includes(x))) sam(); };
/* games that do not load this file can still call it */ if (globalThis.addEventListener) globalThis.addEventListener('penalized', () => sam());
