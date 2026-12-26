// Arcade only: what the phones and the stream show. A real Screwvivor game is never touched by this. When no game is really being run (the host dock is closed, or an old game was left on), they get the home screen instead.
import * as S from './sv-core.js';
const GRACE = 6000; // a short internet hiccup in the dock should not throw everybody out of a game
/* ms until this state counts as over: 0 = already over, Infinity = running fine */
export function staleIn(v, now) {
  if (!v || !v.phase || v.phase === 'lobby') return Infinity; const w = [Infinity];
  if (v.off) w.push(v.off + GRACE - now);
  if (v.endsAt) w.push(v.endsAt + 60000 - now); else if (v.phase === 'results') w.push((v.at || 0) + 90000 - now);
  return Math.max(0, Math.min(...w));
}
export function watchState(cb) {
  let t = null; S.on('state', (v) => {
    clearTimeout(t); v = v || {}; if (!S.ARCADE) return cb(v);
    const go = () => { const ms = staleIn(v, S.now()); if (!ms) return cb({ phase: 'lobby', arcade: 1, board: v.board, played: v.played }); if (ms < 2e9) t = setTimeout(go, ms + 50); };
    if (staleIn(v, S.now())) cb(v); go();
  });
}
