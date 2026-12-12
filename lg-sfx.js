// Sounds for Least Games. Files live in ./sfx/ and are named by the number on the sound list
// (sfx/1.ogg is the social music loop, sfx/2.mp3 the skill music, sfx/8.mp3 the shot, and so on).
// A file that isn't there yet is simply skipped, so a sound can be added later just by uploading it.
const BASE = new URL('./sfx/', import.meta.url);
let ctx = null, unlocked = false;
const bufs = {}, loading = {}, failedAt = {};
const vol = { sfx: 1, music: 0.55 };
let music = { name: null, src: null, gain: null }, duckOn = false;

function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (e) { return null; } }
  return ctx;
}
export function setVolume(sfx, mus) { if (sfx != null) vol.sfx = sfx; if (mus != null) vol.music = mus; if (music.gain && ctx) music.gain.gain.setTargetAtTime(vol.music * (duckOn ? 0.35 : 1), ctx.currentTime, 0.2); }
// Phones only allow sound after a tap: call once, and the first tap anywhere turns sound on.
export function unlockOnTap() {
  const go = () => { const c = ac(); if (c && c.state !== 'running') c.resume().catch(() => {}); unlocked = true; };
  ['pointerdown', 'touchend', 'keydown'].forEach((e) => window.addEventListener(e, go, { capture: true, passive: true }));
}
function load(name) {
  if (bufs[name]) return Promise.resolve(bufs[name]);
  if (loading[name]) return loading[name];
  if (failedAt[name] && Date.now() - failedAt[name] < 60000) return Promise.resolve(null);
  const c = ac(); if (!c) return Promise.resolve(null);
  loading[name] = fetch(new URL(name, BASE)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((b) => new Promise((res, rej) => c.decodeAudioData(b, res, rej)))
    .then((b) => (bufs[name] = b))
    .catch(() => { failedAt[name] = Date.now(); return null; })
    .finally(() => { delete loading[name]; });
  return loading[name];
}
export function preload(names) { names.forEach((n) => load(n)); }
async function ready() {
  const c = ac(); if (!c) return null;
  if (c.state !== 'running') { try { await c.resume(); } catch (e) {} }
  return c.state === 'running' ? c : null;
}
// Play a one-shot sound. delayMs schedules it a little later (used for bullet bounces).
export async function play(name, level = 1, delayMs = 0) {
  const c = await ready();
  if (!c) { // no Web Audio yet (sound not unlocked): fall back to a plain audio element
    if (delayMs > 0) { setTimeout(() => play(name, level), delayMs); return null; }
    try { const a = new Audio(new URL(name, BASE)); a.volume = Math.min(1, level * vol.sfx); a.play().catch(() => {}); return { stop: () => { a.pause(); } }; } catch (e) {}
    return null;
  }
  const b = await load(name); if (!b) return null;
  const s = c.createBufferSource(); s.buffer = b;
  const g = c.createGain(); g.gain.value = level * vol.sfx;
  s.connect(g); g.connect(c.destination);
  s.start(c.currentTime + Math.max(0, delayMs) / 1000);
  return s;
}
// Switch the background music (null = silence) with a gentle fade.
export async function musicTo(name, fadeMs = 1500) {
  if (music.name === name) return;
  const c = await ready(); if (!c) return;
  const old = music; music = { name, src: null, gain: null };
  if (old.src) { const t = c.currentTime; old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1000); try { old.src.stop(t + fadeMs / 1000 + 0.05); } catch (e) {} }
  if (!name) return;
  const b = await load(name);
  if (!b || music.name !== name) { if (music.name === name) music.name = null; return; }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true;
  const g = c.createGain(); const t = c.currentTime;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol.music * (duckOn ? 0.35 : 1), t + fadeMs / 1000);
  s.connect(g); g.connect(c.destination); s.start();
  music.src = s; music.gain = g;
}
// Turn the music down (not off) while something else needs to be heard.
export function duck(on) {
  if (duckOn === on) return; duckOn = on;
  if (music.gain && ctx) music.gain.gain.setTargetAtTime(vol.music * (on ? 0.35 : 1), ctx.currentTime, 0.25);
}
export const musicName = () => music.name;

// Heartbreakers: the shot, each wall bounce, and the hit, timed to the bullet's flight.
export function shotSounds(shot, livesBefore, now) {
  if (!shot || !shot.pts) return;
  const pts = shot.pts; let len = 0; const at = [0];
  for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); at.push(len); }
  const base = shot.at - now, t = (d) => base + (len ? (d / len) * shot.dur : 0);
  if (base > -400) play('8.mp3');
  for (let i = 1; i < pts.length - 1; i++) { const ms = t(at[i]); if (ms > -100) play('9.mp3', 1, ms); }
  if (shot.hit) { const ms = t(len); if (ms > -200) play((livesBefore || 0) <= 1 ? '11.mp3' : '10.mp3', 1, ms); }
}
