// SCREWVIVOR game engine. It runs inside the host page and is the only place that knows
// where advantages are hidden, who holds them, and how everyone voted.
import * as S from './sv-core.js';
import * as G from './sv-games.js';
import { SH } from './sv-shared.js';

export const DEFAULTS = {
  mode: 'host',          // 'host': you moderate and see everything. 'auto': the game runs itself and hides secrets.
  campLen: 240,          // seconds per camp phase
  workPerCredit: 45,     // seconds of camp work for each credit (0 = old rule: one credit for working a job more than half the camp)
  jobReward: 1,          // old rule only: credits for working one job more than half of a camp phase
  cap: 5,                // most credits a player can hold
  hideCost: 1,           // credits to keep a claimed name out of the 50% count
  advCost: 2,            // credits to buy the challenge advantage
  headCost: 1,           // credits for a 3-second head start (races and score games)
  screwCost: 2,          // credits to screw another player in a challenge
  campScrewCost: 2,      // credits to screw another player at camp
  campScrewLen: 60,      // seconds a camp screw lasts
  juryPlays: 1,          // 1 = jurors play the solo challenges for favors
  juryFavor1: 2,         // solo games: favors when a juror's score beats every active player's
  juryFavor2: 1,         // solo games: favors when it would have placed in the top third (at least top 2) of the active players
  juryPredict: 2,        // shared-board games: favors for a juror who picks the winner (0 = jurors just watch)
  giftCreditCost: 1,     // favors for a juror to give a player 1 credit
  hintCost: 2,           // favors for a juror to whisper which area an advantage is in
  buybackCost: 6,        // favors for a juror to buy back into the game (only one buyback per game; 0 = off)
  buybackClose: 3,       // no buybacks once this many players (or fewer) are left
  tribalMode: 'voice',   // 'voice': talk on Discord. 'text': Peff asks questions on screen and players type answers
  answerLen: 30,         // text mode: seconds to answer a question
  autoQs: 4,             // text mode, self-moderated: questions Peff asks at each tribal
  findR: 30,             // how close a Look has to be to a hidden advantage (map pixels)
  buyLen: 20,            // seconds to buy advantages before a challenge
  talkLen: 30,           // auto mode: seconds of tribal talk before voting
  voteLen: 60,           // seconds to vote
  idolLen: 20,           // seconds to play idols
  readGap: 3,            // auto mode: seconds between votes being read
  jury: 0,               // jury size; 0 = automatic (always odd)
  seq: 'camp,challenge,camp,tribal', // what happens each day
  games: '',             // challenge ids for auto mode, comma separated; blank = all solo ones
  arcade: 0              // 1 = mini-games arcade: challenges only, nobody is voted out, points go on a leaderboard
};
export const ADV = { idol: 'Hidden Immunity Idol', steal: 'Steal a Vote', extra: 'Extra Vote' };
export const TRIBAL_QS = ['Who do you trust least right now?', 'Who is running this tribe?', 'How safe do you feel tonight, from 1 to 10?', 'Has anyone lied to you this game?', 'Who is playing harder than they let on?', 'What would you say to anyone thinking of writing your name down?', 'Who did the most work around camp?', 'If you had an idol tonight, would you play it?', 'Who would you least want to sit next to at the end?', 'Did today\'s challenge change the vote?', 'Who has the most credits, and should that worry us?', 'Is there an alliance in this tribe? Who is in it?', 'Who is the biggest threat to win?', 'What is one thing you would do differently so far?', 'Who did you talk to the most today, and why?', 'Is someone here being screwed over? By who?'];
export const FINAL_QS = ['Why do you deserve to win over the person next to you?', 'What was your best move?', 'Who did you betray, and was it worth it?', 'What would you say to the jurors you voted out?'];
export const SCREWS = { late: 'Late start', fog: 'Fogged screen', freeze: 'Frozen job', mute: 'Muted' };

export function createEngine(ui) {
  let eng = null, players = {}, pos = {}, live = {}, dm = {};
  const proc = new Set();
  const now = () => S.now();
  const alive = () => Object.keys(players).filter((u) => players[u].status === 'alive');
  const name = (u) => players[u]?.name || '?';
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const log = (k, o) => { eng.log.push(Object.assign({ t: now(), k, round: eng.round }, o)); if (eng.log.length > 400) eng.log.splice(0, eng.log.length - 400); };

  const fresh = () => ({
    settings: Object.assign({}, DEFAULTS), phase: 'lobby', round: 0, seqI: 0, campI: 0, endsAt: null,
    credits: {}, work: {}, inv: {}, spots: {}, claims: {}, alerted: {}, alert: null, immune: {},
    challenge: null, nextGame: null, results: null, tribal: null, history: [], finds: [], uses: [], screws: [], gifts: [], favors: {}, log: [],
    outOrder: [], jury: [], juryFrom: 0, winner: null, startCount: 0, board: {}, played: 0, view: { mode: 'zone', z: 4 }, priv: {}, proc: {}, claimSince: 0
  });

  /* ------------------------------------------------ persistence + publishing */
  let saveT = null, pubT = null;
  const save = () => { if (saveT) return; saveT = setTimeout(() => { saveT = null; S.set('hostonly/eng', Object.assign({}, eng, { log: eng.log.slice(-200) })); }, 400); };
  const publish = () => {
    clearTimeout(pubT);
    pubT = setTimeout(() => {
      const s = eng.settings, tr = eng.tribal;
      S.set('state', {
        phase: eng.phase, round: eng.round, campI: eng.campI, endsAt: eng.endsAt, campLen: s.campLen,
        credits: eng.credits, answerLen: s.answerLen, favors: eng.favors || {}, giftCreditCost: s.giftCreditCost, hintCost: s.hintCost, buybackCost: s.buybackCost, buybackClose: s.buybackClose, buyback: eng.buyback || null, juryPlays: s.juryPlays, juryPredict: s.juryPredict, juryRank: eng.juryRank || null, cap: s.cap, workPerCredit: s.workPerCredit, hideCost: s.hideCost, advCost: s.advCost, headCost: s.headCost, screwCost: s.screwCost, campScrewCost: s.campScrewCost, campScrewLen: s.campScrewLen, alert: eng.alert,
        immune: eng.immune, view: eng.view, mode: s.mode, jury: eng.jury, winner: eng.winner, recap: eng.recap || null, campStart: eng.campStart || null,
        challenge: eng.challenge ? { id: eng.challenge.id, opts: eng.challenge.opts, seed: eng.challenge.seed, startAt: eng.challenge.startAt, limit: eng.challenge.limit, jury: eng.challenge.jury || [], predict: eng.challenge.predict || 0, adv: eng.challenge.adv || {}, head: eng.challenge.head || {}, sell: eng.challenge.sell || {}, screwed: Object.fromEntries(Object.entries(eng.challenge.screw || {}).map(([v, x]) => [v, x.type])) } : null,
        results: eng.results, arcade: s.arcade ? 1 : 0, board: s.arcade ? eng.board || {} : null, played: eng.played || 0, last: s.arcade ? eng.lastPts || null : null, at: now(),
        tribal: tr ? { stage: tr.stage, seq: tr.seq, voters: tr.voters, cands: tr.cands, allAlive: tr.allAlive, reads: tr.reads.slice(0, tr.readI), idolsPlayed: tr.stage === 'read' || tr.stage === 'result' || tr.stage === 'deadlock' ? Object.keys(tr.idols) : [], out: tr.stage === 'result' ? tr.out : null, outJury: tr.stage === 'result' ? !!tr.outJury : false, tie: tr.tie || null, rocks: tr.rocks || null, winner: tr.winner || null, final: !!tr.final, finalists: tr.finalists || null, nVoted: Object.keys(tr.votes).length, text: s.tribalMode === 'text', qa: (tr.qa || []).map((x) => ({ q: x.q, to: x.to, by: x.by || null, a: x.hid ? null : x.a, hid: !!x.hid, t: x.t, open: x.a == null && !x.hid && now() - x.t < s.answerLen * 1000 })) } : null,
        reveal: eng.phase === 'over' ? { history: eng.history, finds: eng.finds, uses: eng.uses, outOrder: eng.outOrder, screws: eng.screws, gifts: eng.gifts } : null
      });
    }, 60);
    save();
    ui.refresh();
  };
  const privSet = (u, k, v) => { eng.priv[u] = eng.priv[u] || {}; eng.priv[u][k] = v; S.set('private/' + u + '/' + k, v); };

  /* ------------------------------------------------ phases */
  const seqList = () => String(eng.settings.seq).split(',').map((x) => x.trim()).filter((x) => ['camp', 'challenge', 'tribal'].includes(x));
  /* arcade only: results stay up for a minute, then it is back to the home screen */
  const HOME = 60000; let homeAt = 0;
  const toLobby = () => { homeAt = 0; eng.phase = 'lobby'; eng.endsAt = null; eng.allEndAt = null; eng.challenge = null; eng.results = null; if (S.ARCADE) { sx = null; eng.sxSave = null; S.remove('cs'); } publish(); };
  const setPhase = (p, endsAt = null) => { homeAt = S.ARCADE && p === 'results' && !endsAt ? now() + HOME : 0; eng.phase = p; eng.endsAt = endsAt; log('phase', { p }); publish(); };

  function startGame() {
    const a = alive();
    if (a.length < (eng.settings.arcade ? 1 : 3)) return ui.say(eng.settings.arcade ? 'Nobody has joined yet.' : 'You need at least 3 players.');
    eng.round = 1; eng.seqI = 0; eng.startCount = a.length; eng.outOrder = []; eng.jury = []; eng.history = []; eng.finds = []; eng.uses = []; eng.screws = []; eng.gifts = []; eng.favors = {}; eng.chalLog = []; eng.started = a.length;
    a.forEach((u) => { eng.credits[u] = 0; eng.inv[u] = { idol: 0, steal: 0, extra: 0 }; privSet(u, 'inv', eng.inv[u]); });
    const J = jurySize(a.length); eng.juryFrom = Math.max(0, (a.length - 2) - J);
    ['idol', 'steal', 'extra'].forEach(placeSpot);
    log('start', { n: a.length, jury: J });
    runStep();
  }
  function jurySize(n) { const max = Math.max(1, n - 2); let j = Number(eng.settings.jury) || 0; if (!j) { j = Math.min(max, 9); } j = Math.min(j, max); if (j % 2 === 0) j -= 1; return Math.max(1, j); }
  function placeSpot(type) { const sp = ui.island.randomSpot(Math.random); eng.spots[type] = sp; log('spot', { type, x: sp.x, y: sp.y }); }

  /* run whatever comes next in the day */
  function runStep() {
    const seq = seqList(); if (!seq.length) return;
    if (eng.seqI >= seq.length) { eng.seqI = 0; eng.round++; }
    const step = seq[eng.seqI];
    if (step === 'camp') startCamp();
    else if (step === 'challenge') startPreChallenge();
    else if (step === 'tribal') startTribal();
  }
  function next() {
    if (eng.phase === 'lobby') return startGame();
    if (eng.phase === 'camp') return endCamp();
    if (eng.phase === 'prechallenge') return startChallenge();
    if (eng.phase === 'challenge') return endChallenge();
    if (eng.phase === 'results') { eng.seqI++; return runStep(); }
    if (eng.phase === 'tribal' || eng.phase === 'final') return tribalNext();
  }

  function startCamp() {
    eng.work = {}; eng.paid = {}; alive().forEach((u) => privSet(u, 'work', {}));
    if (eng.seqI === 0) { eng.claims = {}; eng.alerted = {}; eng.alert = null; eng.immune = {}; eng.proc = {}; eng.claimSince = now(); }
    eng.campI = eng.seqI; eng.campStart = now(); eng.campScrewed = {};
    setPhase('camp', now() + eng.settings.campLen * 1000);
  }
  function endCamp() {
    const need = eng.settings.campLen / 2, s = eng.settings;
    if ((Number(s.workPerCredit) || 0) > 0) { eng.seqI++; return runStep(); }
    alive().forEach((u) => {
      const w = eng.work[u] || {}; let earned = 0, job = null;
      Object.keys(w).forEach((k) => { if (w[k] >= need - 0.5) { earned += s.jobReward; job = k; } });
      if (earned) { const before = eng.credits[u] || 0; eng.credits[u] = Math.min(s.cap, before + earned); log('earn', { u, job, got: eng.credits[u] - before }); }
    });
    eng.seqI++; runStep();
  }

  /* ------------------------------------------------ challenges */
  const soloGames = () => G.GAMES.slice();
  let sx = null, sxPubT = null, sxRankT = 0, sxLate = null;
  /* The host's season plan. A game is planned for each number of players left (p12, p11 ... p3), not for a day number:
     if somebody buys back in, that number comes up a second time, and the spare "bonus" game is played instead, so the rest of the plan keeps its order. */
  const doneN = () => (eng.settings.arcade ? eng.played || 0 : (eng.chalLog || []).length);
  const usable = (g) => { const gm = g && G.gameById(g.id); return !!gm && !G.tooEarly(gm.id, doneN()) && !(gm.max && alive().length > gm.max) && !(gm.check && gm.check(Object.assign(G.defaults(gm), g.opts || {}))); };
  function planned(n = alive().length) {
    if (eng.settings.arcade) return null; const L = eng.chalLog || [], P = eng.plan || {};
    if (!L.some((x) => x.n === n)) return { slot: 'p' + n, g: P['p' + n] || null };
    return eng.buyback && !L.some((x) => x.slot === 'bonus') ? { slot: 'bonus', g: P.bonus || null } : null;
  }
  let savedOpts = null; // what the host page remembers about each game's settings
  function pickGame() {
    const sl = planned(), took = (g, src) => { if (!eng.settings.arcade) (eng.chalLog = eng.chalLog || []).push({ n: alive().length, slot: sl ? sl.slot : '', id: g.id, day: eng.round, src }); return g; };
    if (eng.nextGame && G.gameById(eng.nextGame.id) && !G.tooEarly(eng.nextGame.id, doneN())) { const g = eng.nextGame; eng.nextGame = null; return took(g, 'pick'); }
    if (sl && sl.g && usable(sl.g)) return took(sl.g, 'plan');
    if (sl && sl.g) log('planskip', { game: sl.g.id });
    const allow = String(eng.settings.games || '').split(',').map((x) => x.trim()).filter(Boolean);
    const np = alive().length, fits = soloGames().filter((g) => (!g.max || np <= g.max) && !G.tooEarly(g.id, doneN())); let pool = fits.filter((g) => !allow.length || allow.includes(g.id));
    /* a random game is one that has not been played yet and is not coming up later in the plan */
    if (!eng.settings.arcade) { const no = new Set((eng.chalLog || []).map((x) => x.id)); Object.keys(eng.plan || {}).forEach((k) => { if (eng.plan[k] && eng.plan[k].id) no.add(eng.plan[k].id); }); const f = pool.filter((g) => !no.has(g.id)); if (f.length) pool = f; }
    const gm = pool[Math.floor(Math.random() * pool.length)] || fits[0];
    return took({ id: gm.id, opts: Object.assign(G.defaults(gm), savedOpts ? savedOpts(gm.id) : {}) }, 'random');
  }
  function startPreChallenge() {
    const g = pickGame(), gm = G.gameById(g.id), o = Object.assign(G.defaults(gm), g.opts || {}); delete o.adv;
    const sell = eng.settings.arcade ? { own: false, head: false, late: false, fog: false } : Object.assign({ own: gm.settings.some((s) => s.id === 'adv'), head: false, late: false, fog: false }, g.sell || {}); if (!G.headAllowed(gm, o)) { sell.head = false; sell.late = false; } if (!gm.settings.some((s) => s.id === 'adv')) sell.own = false;
    eng.challenge = { id: g.id, opts: o, seed: Math.floor(Math.random() * 1e9), adv: {}, head: {}, screw: {}, sell, jury: Number(eng.settings.juryPlays) && !G.SHARED.has(g.id) ? (eng.jury || []).slice() : [], predict: G.SHARED.has(g.id) && Number(eng.settings.juryPredict) && (eng.jury || []).length ? 1 : 0, limit: G.limitOf(gm, o), startAt: null };
    alive().concat(eng.jury || []).forEach((u) => S.remove('live/' + u));
    eng.results = null; eng.juryRank = null; eng.pred = {}; sx = null; eng.sxSave = null; S.remove('cs');
    setPhase('prechallenge', now() + eng.settings.buyLen * 1000);
  }
  function startChallenge() {
    const c = eng.challenge; c.startAt = now() + 5000;
    if (SH[c.id]) { makeSx(c, alive()); SH[c.id].host.init(sx); sx.pub(); }
    setPhase('challenge', c.startAt + c.limit * 1000 + 2500);
  }
  /* the shared-board referee; its working state is saved so a host refresh can pick the game back up */
  const SX_KEEP = ['cs', 'picks', 'speed', 'qStart', 'used', 'shield', 'at'];
  function makeSx(c, us) {
    sx = { id: c.id, o: Object.assign({}, c.opts), seed: c.seed, us, adv: c.adv || {}, startAt: c.startAt, limit: c.limit, now, name, t: () => (now() - c.startAt) / 1000, cs: null, pv: {}, lv: () => live };
    /* things only one player may see (cards, answers): they go to that player's private spot, never to the shared board */
    us.forEach((u) => { const q = (eng.priv[u] || {}).cg; if (q && q.seed === c.seed) sx.pv[u] = S.dec(q.v) || {}; });
    sx.priv = (u, v) => { sx.pv[u] = v; privSet(u, 'cg', { seed: c.seed, v: S.enc(v) }); };
    /* sends the score at a steady pace. (It used to wait for a quiet moment, and with a lot of players there never was one.) The host page redraws too, not just the phones and the stream. */
    sx.pub = () => { if (sxPubT) return; sxPubT = setTimeout(() => { sxPubT = null; if (!sx || !sx.cs) return; if (Date.now() - sxRankT > 400) { sxRankT = Date.now(); ui.refresh(); } else if (!sxLate) sxLate = setTimeout(() => { sxLate = null; ui.refresh(); }, 450); const rk = SH[sx.id].host.rank(sx); sx.cs.rank = rk.map((r) => ({ u: r.u, lab: r.lab, p: r.p, done: !!r.done, fail: !!r.fail })); sx.cs.adv = sx.adv;
      S.set('cs', S.enc(sx.cs)); const keep = { us: sx.us }; SX_KEEP.forEach((k) => { if (sx[k] !== undefined) keep[k] = sx[k]; }); eng.sxSave = S.enc(JSON.parse(JSON.stringify(keep))); save(); }, SH[sx.id].pubMs || 70); };
    return sx;
  }
  function resumeSx() {
    const c = eng.challenge; if (eng.phase !== 'challenge' || !c || !SH[c.id] || !eng.sxSave) return;
    const sv = S.dec(eng.sxSave); makeSx(c, sv.us || alive()); SH[c.id].host.init(sx); SX_KEEP.forEach((k) => { if (sv[k] === undefined) return; sx[k] = k === 'cs' ? Object.assign(sx.cs || {}, sv.cs) : sv[k]; }); sx.pub(); log('resume', { game: c.id });
  }
  function rankChallenge() {
    const c = eng.challenge, gm = G.gameById(c.id);
    if (sx && sx.id === c.id) return SH[c.id].host.rank(sx).map((r) => ({ u: r.u, key: r.key, s: { p: r.p, done: r.done, fail: r.fail, lab: r.lab }, lab: r.lab }));
    return alive().map((u) => { const s = live[u] && live[u].seed === c.seed ? live[u] : null; return { u, s, key: G.rankKey(gm, c.opts, s, c.limit) }; })
      .sort((a, b) => b.key - a.key);
  }
  function rankJury() {
    const c = eng.challenge, gm = G.gameById(c.id);
    return (c.jury || []).filter((u) => players[u]).map((u) => { const s = live[u] && live[u].seed === c.seed ? live[u] : null; return { u, s, key: G.rankKey(gm, c.opts, s, c.limit) }; }).sort((a, b) => b.key - a.key);
  }
  function endChallenge() {
    const c = eng.challenge, rk = rankChallenge();
    /* the jury's own race: the best jurors earn favors to hand out to players */
    const jr = rankJury().filter((r) => r.s); eng.juryRank = jr.map((r) => r.u); eng.favors = eng.favors || {};
    const award = (u, n) => { if (!n) return; eng.favors[u] = (eng.favors[u] || 0) + n; log('favor', { u, n }); };
    /* solo games: a juror earns favors by where the score would have landed among the active players (jurors never affect the real result) */
    jr.forEach((j) => { const pos = 1 + rk.filter((r) => r.key >= j.key).length, n = rk.length, top = Math.max(2, Math.ceil(n / 3));
      const got = pos === 1 ? Number(eng.settings.juryFavor1) || 0 : pos <= top ? Number(eng.settings.juryFavor2) || 0 : 0; award(j.u, got); privSet(j.u, 'jres', { seed: c.seed, pos, n, got, t: Date.now() }); });
    /* shared-board games: jurors who picked the winner earn favors */
    if (c.predict && eng.pred && rk[0]) { const win = rk[0].u, fv = Number(eng.settings.juryPredict) || 0; Object.keys(eng.pred).forEach((u) => { const ok = eng.pred[u] === win; if (ok) award(u, fv); privSet(u, 'predRes', { seed: c.seed, to: eng.pred[u], win, ok, got: ok ? fv : 0, t: Date.now() }); }); }
    eng.results = rk.map((r) => r.u);
    if (eng.settings.arcade) { /* leaderboard: last place gets 1 point, each place above gets one more, the winner a bonus point */
      const played = rk.filter((r) => r.s), n = played.length; eng.board = eng.board || {}; eng.lastPts = {}; eng.played = (eng.played || 0) + 1;
      played.forEach((r, i) => { const pts = n - i + (i === 0 && n > 1 ? 1 : 0), b = eng.board[r.u] || (eng.board[r.u] = { pts: 0, wins: 0, games: 0 }); b.pts += pts; b.games++; if (i === 0) b.wins++; eng.lastPts[r.u] = pts; }); }
    const seq = seqList(), tribalAhead = seq.slice(eng.seqI + 1).includes('tribal');
    if (rk.length && tribalAhead) { eng.immune = { [rk[0].u]: 1 }; log('immunity', { u: rk[0].u, game: eng.challenge.id }); }
    eng.history.push({ round: eng.round, challenge: eng.challenge.id, order: eng.results });
    setPhase('results', eng.settings.mode === 'auto' ? now() + 10000 : null);
  }

  /* ------------------------------------------------ tribal council */
  function startTribal() {
    const a = alive();
    if (a.length <= 2) return startFinal();
    eng.tribal = { qa: [], stage: 'talk', seq: (eng.seqN = (eng.seqN || 0) + 1), voters: a, cands: a.filter((u) => !eng.immune[u]), allAlive: a, votes: {}, extra: {}, stolen: {}, idols: {}, reads: [], readI: 0, tie: null, revote: false, out: null };
    a.forEach((u) => { privSet(u, 'vote', null); privSet(u, 'stolen', null); privSet(u, 'extraVotes', null); });
    setPhase('tribal', eng.settings.mode === 'auto' ? now() + (eng.settings.tribalMode === 'text' ? (Number(eng.settings.autoQs) || 4) * ((Number(eng.settings.answerLen) || 30) + 6) : eng.settings.talkLen) * 1000 : null);
  }
  function startFinal() {
    const fin = alive(); const jury = eng.jury.slice();
    eng.tribal = { qa: [], stage: 'talk', seq: (eng.seqN = (eng.seqN || 0) + 1), final: true, finalists: fin, voters: jury, cands: fin, allAlive: fin, votes: {}, extra: {}, stolen: {}, idols: {}, reads: [], readI: 0, tie: null, out: null };
    jury.forEach((u) => { privSet(u, 'vote', null); privSet(u, 'stolen', null); privSet(u, 'extraVotes', null); });
    setPhase('final', eng.settings.mode === 'auto' ? now() + (eng.settings.tribalMode === 'text' ? 150 : Math.max(60, eng.settings.talkLen * 2)) * 1000 : null);
  }
  const trEnds = (sec) => { eng.endsAt = now() + sec * 1000; };
  function openVote() {
    const tr = eng.tribal; tr.stage = tr.final ? 'jury' : tr.revote ? 'revote' : 'vote'; tr.votes = {}; tr.seq = (eng.seqN = (eng.seqN || 0) + 1);
    tr.voters.forEach((u) => privSet(u, 'vote', { r: eng.round, s: tr.seq, to: [] }));
    trEnds(eng.settings.voteLen); log('voteopen', { revote: !!tr.revote }); publish();
  }
  function closeVote() {
    const tr = eng.tribal;
    if (tr.final) return startRead();
    const holders = tr.allAlive.filter((u) => (eng.inv[u] || {}).idol > 0);
    if (!tr.revote && holders.length) { tr.stage = 'idols'; trEnds(eng.settings.idolLen); publish(); return; }
    if (!tr.revote) { tr.stage = 'idols'; trEnds(Math.min(6, eng.settings.idolLen)); publish(); return; }
    startRead();
  }
  function startRead() {
    const tr = eng.tribal, list = [];
    Object.keys(tr.votes).forEach((by) => tr.votes[by].forEach((to) => list.push({ by, to, void: !!tr.idols[to] })));
    const tally = {}; list.forEach((v) => { if (!v.void) tally[v.to] = (tally[v.to] || 0) + 1; });
    let max = 0; Object.values(tally).forEach((n) => { max = Math.max(max, n); });
    const top = Object.keys(tally).filter((u) => tally[u] === max);
    tr.tally = tally; tr.top = top; tr.allVotes = list;
    /* read void votes first, then the rest, saving the deciding vote for last */
    const voids = shuffle(list.filter((v) => v.void)), valid = shuffle(list.filter((v) => !v.void));
    if (top.length === 1) { const i = valid.findIndex((v) => v.to === top[0]); if (i >= 0) { const d = valid.splice(i, 1)[0]; valid.push(d); } }
    tr.reads = voids.map(() => 'x').concat(valid.map((v) => v.to)); tr.readI = 0; tr.stage = 'read';
    trEnds(eng.settings.mode === 'auto' ? eng.settings.readGap : 9999); eng.endsAt = eng.settings.mode === 'auto' ? eng.endsAt : null;
    publish();
  }
  function readNext() {
    const tr = eng.tribal;
    if (tr.readI < tr.reads.length) { tr.readI++; if (eng.settings.mode === 'auto') trEnds(eng.settings.readGap); publish(); return; }
    decide();
  }
  function decide() {
    const tr = eng.tribal, top = tr.top || [];
    const rec = { round: eng.round, final: !!tr.final, votes: tr.allVotes.map((v) => ({ by: v.by, to: v.to, void: v.void })), idols: Object.keys(tr.idols).map((f) => ({ by: tr.idols[f], for: f })), revote: !!tr.revote };
    if (tr.final) {
      if (top.length === 1) { tr.winner = top[0]; eng.winner = top[0]; rec.winner = top[0]; eng.history.push(rec); tr.stage = 'result'; eng.endsAt = eng.settings.mode === 'auto' ? now() + 15000 : null; log('winner', { u: top[0] }); publish(); return; }
      tr.tie = top.length ? top : tr.finalists; tr.stage = 'deadlock'; tr.rocks = null; eng.history.push(rec); publish(); return;
    }
    if (top.length === 1) return eliminate(top[0], rec);
    if (!top.length) { // nobody voted: Peff picks at random among the candidates
      return eliminate(tr.cands[Math.floor(Math.random() * tr.cands.length)], Object.assign(rec, { random: true }));
    }
    eng.history.push(rec);
    if (!tr.revote) {
      tr.revote = true; tr.tie = top; tr.voters = tr.allAlive.filter((u) => !top.includes(u)); tr.cands = top.slice();
      tr.stage = 'tie'; eng.endsAt = eng.settings.mode === 'auto' ? now() + 8000 : null; publish(); return;
    }
    tr.tie = top; tr.stage = 'deadlock'; eng.endsAt = eng.settings.mode === 'auto' ? now() + 10000 : null; publish();
  }
  function drawRocks() {
    const tr = eng.tribal;
    if (tr.final) { const w = tr.tie[Math.floor(Math.random() * tr.tie.length)]; tr.rocks = { winner: w }; tr.winner = w; eng.winner = w; tr.stage = 'result'; log('rocks', { winner: w }); publish(); return; }
    const pool = tr.allAlive.filter((u) => !tr.tie.includes(u) && !eng.immune[u] && !tr.idols[u]);
    const loser = pool.length ? pool[Math.floor(Math.random() * pool.length)] : tr.tie[Math.floor(Math.random() * tr.tie.length)];
    tr.rocks = { loser, pool }; log('rocks', { loser, pool });
    eliminate(loser, { round: eng.round, rocks: { loser, pool }, votes: [], idols: [] });
  }
  function agree(u) { const tr = eng.tribal; if (tr.final) { tr.winner = u; eng.winner = u; tr.stage = 'result'; publish(); return; } eliminate(u, { round: eng.round, agreed: u, votes: [], idols: [] }); }
  function eliminate(u, rec) {
    const tr = eng.tribal; tr.out = u; rec.out = u; eng.history.push(rec);
    /* a bought-back player's first exit doesn't count while they are back in the game */
    const idx = eng.outOrder.filter((x) => players[x]?.status !== 'alive').length, total = idx + alive().length; eng.outOrder.push(u);
    eng.juryFrom = Math.max(0, (total - 2) - jurySize(total)); eng.startCount = total;
    const juror = idx >= eng.juryFrom; if (juror) eng.jury.push(u); tr.outJury = juror;
    { const valid = (tr.allVotes || []).filter((v) => !v.void), against = valid.filter((v) => v.to === u).length;
      eng.recap = { round: eng.round, out: u, against, total: valid.length, rocks: !!rec.rocks, agreed: !!rec.agreed, juror, immune: Object.keys(eng.immune || {})[0] || null, idols: Object.keys(tr.idols || {}), revote: !!tr.revote }; }
    players[u] = Object.assign({}, players[u], { status: juror ? 'jury' : 'out' });
    S.update('players/' + u, { status: juror ? 'jury' : 'out' });
    /* anything they were holding goes back into the island */
    const inv = eng.inv[u] || {}; ['idol', 'steal', 'extra'].forEach((k) => { if (inv[k] > 0) { inv[k] = 0; placeSpot(k); log('lost', { u, type: k }); } });
    privSet(u, 'inv', inv);
    tr.stage = 'result'; eng.endsAt = eng.settings.mode === 'auto' ? now() + 12000 : null;
    log('out', { u, juror }); publish();
  }
  /* a copy of every finished game, kept under hostonly/archive */
  function archive() {
    const names = {}; Object.keys(players).forEach((u) => { names[u] = players[u].name; });
    S.set('hostonly/archive/' + Date.now(), S.enc(JSON.parse(JSON.stringify({ at: now(), winner: eng.winner, names, history: eng.history, finds: eng.finds, uses: eng.uses, outOrder: eng.outOrder, jury: eng.jury, log: eng.log }))));
  }
  function tribalNext() {
    const tr = eng.tribal; if (!tr) return;
    if (tr.stage === 'talk' || tr.stage === 'tie') return openVote();
    if (tr.stage === 'vote' || tr.stage === 'revote' || tr.stage === 'jury') return closeVote();
    if (tr.stage === 'idols') return startRead();
    if (tr.stage === 'read') return readNext();
    if (tr.stage === 'deadlock') return drawRocks();
    if (tr.stage === 'result') {
      if (tr.final || eng.winner) { eng.phase = 'over'; eng.endsAt = null; log('over', {}); publish(); archive(); return; }
      eng.tribal = null;
      if (alive().length <= 2) return startFinal();
      eng.seqI++; return runStep();
    }
  }

  /* ------------------------------------------------ inputs from phones */
  function onInput(u, key, m) {
    S.remove('inputs/' + u + '/' + key);
    if (!m || !players[u]) return;
    const tr = eng.tribal, inv = eng.inv[u] || (eng.inv[u] = { idol: 0, steal: 0, extra: 0 });
    if (m.k === 'look') {
      if (eng.phase !== 'camp' || players[u].status !== 'alive') return;
      const last = eng.lastLook?.[u] || 0; eng.lastLook = eng.lastLook || {}; if (now() - last < 1000) return; eng.lastLook[u] = now();
      const p = pos[u]; if (p && Math.hypot(p.x - m.x, p.y - m.y) > 80) return;
      let found = null;
      for (const type of ['idol', 'steal', 'extra']) { const sp = eng.spots[type]; if (sp && Math.hypot(sp.x - m.x, sp.y - m.y) <= eng.settings.findR) { found = type; break; } }
      if (found) { eng.spots[found] = null; inv[found] = (inv[found] || 0) + 1; privSet(u, 'inv', inv); eng.finds.push({ u, type: found, round: eng.round, t: now() }); log('find', { u, type: found }); }
      else log('look', { u, x: m.x, y: m.y });
      privSet(u, 'look', { t: Date.now(), found }); publish(); return;
    }
    if (m.k === 'screw') {
      const c = eng.challenge, type = m.type; if (eng.phase !== 'prechallenge' || !c || m.seed !== c.seed || !['late', 'fog'].includes(type) || !(c.sell || {})[type]) return;
      const v = m.v; c.screw = c.screw || {}; if (!v || v === u || players[v]?.status !== 'alive' || c.screw[v] || (eng.credits[u] || 0) < eng.settings.screwCost) return;
      eng.credits[u] -= eng.settings.screwCost; c.screw[v] = { type, by: u }; privSet(v, 'screwed', { seed: c.seed, type });
      eng.screws.push({ by: u, v, type, round: eng.round, where: c.id }); log('screw', { u, v, type, game: c.id }); publish(); return;
    }
    if (m.k === 'tans') {
      const tr2 = eng.tribal, x = tr2 && (tr2.qa || [])[m.i]; if (!x || x.to !== u || x.a != null || tr2.stage !== 'talk') return;
      if (now() - x.t > (Number(eng.settings.answerLen) || 30) * 1000 + 3000) return;
      x.a = String(m.a || '').trim().slice(0, 200) || '(no answer)'; log('answer', { u, q: x.q, a: x.a }); publish(); return;
    }
    if (m.k === 'jq') {
      const tr2 = eng.tribal; if (!tr2 || !tr2.final || tr2.stage !== 'talk' || eng.settings.tribalMode !== 'text' || !eng.jury.includes(u) || !(tr2.finalists || []).includes(m.to)) return;
      if ((tr2.qa || []).filter((x) => x.by === u).length >= 2) return;
      const q = String(m.q || '').trim().slice(0, 160); if (!q) return;
      tr2.qa.push({ q, to: m.to, by: u, a: null, t: now() }); log('ask', { u, to: m.to, q }); publish(); return;
    }
    if (m.k === 'predict') {
      const c = eng.challenge; if (!c || !c.predict || eng.phase !== 'prechallenge' && eng.phase !== 'challenge' || players[u]?.status !== 'jury' || !eng.jury.includes(u) || m.seed !== c.seed || !alive().includes(m.to)) return;
      if (c.startAt && now() > c.startAt + 15000) return; /* picks lock 15 seconds into the game */
      eng.pred = eng.pred || {}; eng.pred[u] = m.to; privSet(u, 'pred', { seed: c.seed, to: m.to }); log('predict', { u, to: m.to }); return;
    }
    if (m.k === 'buyback') {
      const cost = Number(eng.settings.buybackCost) || 0; eng.favors = eng.favors || {};
      if (!cost || eng.buyback || players[u]?.status !== 'jury' || eng.phase !== 'camp' || (eng.favors[u] || 0) < cost || alive().length <= (Number(eng.settings.buybackClose) || 0)) return;
      eng.favors[u] -= cost; eng.buyback = { u, round: eng.round, t: now() };
      eng.jury = eng.jury.filter((x) => x !== u);
      players[u] = Object.assign({}, players[u], { status: 'alive' }); S.update('players/' + u, { status: 'alive' });
      eng.credits[u] = 0; eng.inv[u] = { idol: 0, steal: 0, extra: 0 }; privSet(u, 'inv', eng.inv[u]); privSet(u, 'work', {});
      eng.history.push({ round: eng.round, buyback: u }); log('buyback', { u }); publish(); return;
    }
    if (m.k === 'jgift') {
      if (players[u]?.status !== 'jury' || eng.phase !== 'camp') return;
      const to = m.to; if (!to || players[to]?.status !== 'alive') return; eng.favors = eng.favors || {}; const have = eng.favors[u] || 0;
      if (m.what === 'credit') {
        const cost = Number(eng.settings.giftCreditCost) || 1; if (have < cost || (eng.credits[to] || 0) >= eng.settings.cap) return;
        eng.favors[u] = have - cost; eng.credits[to] = (eng.credits[to] || 0) + 1; privSet(to, 'gift', { t: Date.now(), from: m.anon ? null : u, what: 'credit' });
        eng.gifts.push({ by: u, to, what: 'credit', anon: !!m.anon, round: eng.round }); log('gift', { u, to, what: 'credit', anon: !!m.anon }); publish(); return;
      }
      if (m.what === 'hint') {
        const cost = Number(eng.settings.hintCost) || 2, type = m.type, sp = eng.spots[type]; if (have < cost || !sp) return;
        const zone = ui.island.zAt(sp.x, sp.y).name; eng.favors[u] = have - cost;
        /* only the player's phone learns where it is; the juror never sees it */
        const from = m.anon ? null : u, hints = (eng.priv[to] && eng.priv[to].hints) || []; privSet(to, 'hints', hints.concat({ t: Date.now(), from, type, zone, round: eng.round }).slice(-8));
        privSet(to, 'gift', { t: Date.now(), from, what: 'hint', type, zone });
        eng.gifts.push({ by: u, to, what: 'hint', type, zone, anon: !!m.anon, round: eng.round }); log('gift', { u, to, what: 'hint', type, zone, anon: !!m.anon }); publish(); return;
      }
      return;
    }
    if (m.k === 'cscrew') {
      const type = m.type, v = m.v; if (eng.phase !== 'camp' || !['freeze', 'mute'].includes(type) || players[u]?.status !== 'alive') return;
      eng.campScrewed = eng.campScrewed || {}; if (!v || v === u || players[v]?.status !== 'alive' || eng.campScrewed[v] || (eng.credits[u] || 0) < eng.settings.campScrewCost) return;
      const until = now() + eng.settings.campScrewLen * 1000;
      eng.credits[u] -= eng.settings.campScrewCost; eng.campScrewed[v] = { type, by: u, until }; privSet(v, 'cscrew', { type, until });
      eng.screws.push({ by: u, v, type, round: eng.round, where: 'camp' }); log('screw', { u, v, type, game: 'camp' }); publish(); return;
    }
    if (m.k === 'buy') {
      const c = eng.challenge; if (eng.phase !== 'prechallenge' || !c || m.seed !== c.seed) return;
      const what = m.what === 'head' ? 'head' : 'own', map = what === 'head' ? (c.head = c.head || {}) : c.adv, cost = what === 'head' ? eng.settings.headCost : eng.settings.advCost;
      if (!(c.sell || {})[what] || map[u] || (eng.credits[u] || 0) < cost) return;
      eng.credits[u] -= cost; map[u] = 1; log('buy', { u, game: c.id, what }); publish(); return;
    }
    if (m.k === 'cg') { if (sx && eng.phase === 'challenge' && m.seed === sx.seed) SH[sx.id].host.input(sx, u, m); return; }
    if (!tr || m.s !== tr.seq) return;
    if (m.k === 'vote' && (tr.stage === 'vote' || tr.stage === 'revote')) {
      if (!tr.voters.includes(u) || tr.stolen[u] || !tr.cands.includes(m.to) || m.to === u) return;
      const max = 1 + (tr.extra[u] || 0), cur = tr.votes[u] || []; if (cur.length >= max) return;
      tr.votes[u] = cur.concat(m.to); privSet(u, 'vote', { r: eng.round, s: tr.seq, to: tr.votes[u] }); log('vote', { u, to: m.to });
      if (tr.voters.every((v) => tr.stolen[v] || (tr.votes[v] || []).length >= 1 + (tr.extra[v] || 0)) && eng.settings.mode === 'auto') eng.endsAt = now() + 2000;
      publish(); return;
    }
    if (m.k === 'jvote' && tr.stage === 'jury') {
      if (!tr.voters.includes(u) || !tr.cands.includes(m.to) || (tr.votes[u] || []).length) return;
      tr.votes[u] = [m.to]; privSet(u, 'vote', { r: eng.round, s: tr.seq, to: [m.to] }); log('jvote', { u, to: m.to });
      if (tr.voters.every((v) => (tr.votes[v] || []).length) && eng.settings.mode === 'auto') eng.endsAt = now() + 2000;
      publish(); return;
    }
    if (m.k === 'extra' && tr.stage === 'vote' && inv.extra > 0 && !(tr.votes[u] || []).length) {
      inv.extra--; tr.extra[u] = (tr.extra[u] || 0) + 1; privSet(u, 'inv', inv); privSet(u, 'extraVotes', { s: tr.seq, n: tr.extra[u] });
      eng.uses.push({ u, type: 'extra', round: eng.round }); placeSpot('extra'); log('use', { u, type: 'extra' }); publish(); return;
    }
    if (m.k === 'steal' && tr.stage === 'vote' && inv.steal > 0 && !(tr.votes[u] || []).length && tr.voters.includes(m.from) && m.from !== u && !tr.stolen[m.from]) {
      inv.steal--; tr.stolen[m.from] = u; tr.extra[u] = (tr.extra[u] || 0) + 1; delete tr.votes[m.from];
      privSet(u, 'inv', inv); privSet(u, 'extraVotes', { s: tr.seq, n: tr.extra[u] }); privSet(m.from, 'stolen', { s: tr.seq, by: u }); privSet(m.from, 'vote', null);
      eng.uses.push({ u, type: 'steal', from: m.from, round: eng.round }); placeSpot('steal'); log('use', { u, type: 'steal', from: m.from }); publish(); return;
    }
    if (m.k === 'idol' && tr.stage === 'idols' && inv.idol > 0 && tr.allAlive.includes(m.for)) {
      inv.idol--; tr.idols[m.for] = u; privSet(u, 'inv', inv);
      eng.uses.push({ u, type: 'idol', for: m.for, round: eng.round }); placeSpot('idol'); log('use', { u, type: 'idol', for: m.for }); publish(); return;
    }
  }

  /* ------------------------------------------------ the 50% name count */
  function onDM(pair, msgs) {
    if (!eng || eng.round < 1) return;
    let changed = false;
    Object.entries(msgs || {}).forEach(([k, m]) => {
      const id = pair + '/' + k; if (proc.has(id) || eng.proc[k]) return; proc.add(id); eng.proc[k] = 1;
      if (!m || (m.k !== 'tell' && m.k !== 'ans') || !m.n) return;
      if ((m.t || 0) < (eng.claimSince || 0)) return;
      const f = m.f; if (!players[f] || players[f].status !== 'alive') return; const cz = (eng.campScrewed || {})[f]; if (cz && cz.type === 'mute' && cz.until > (m.t || 0)) return;
      let hid = false;
      if (m.h && (eng.credits[f] || 0) >= eng.settings.hideCost) { eng.credits[f] -= eng.settings.hideCost; hid = true; }
      eng.claims[f] = { n: m.n, h: hid, t: m.t }; log('claim', { u: f, n: m.n, hid, to: pair.split('__').find((x) => x !== f) }); changed = true;
    });
    if (changed) { checkAlert(); publish(); }
  }
  function counts() { const c = {}; Object.keys(eng.claims || {}).forEach((f) => { const cl = eng.claims[f]; if (!cl.h && players[f]?.status === 'alive') c[cl.n] = (c[cl.n] || 0) + 1; }); return c; }
  function checkAlert() {
    const c = counts(), thr = Math.max(2, Math.ceil(alive().length * 0.5));
    Object.keys(c).forEach((n) => { if (c[n] >= thr && !eng.alerted[n] && players[n]?.status === 'alive') { eng.alerted[n] = 1; eng.alert = { uid: n, t: now() }; log('alert', { n, count: c[n] }); } });
  }

  /* ------------------------------------------------ the clock */
  let tickN = 0;
  function tick() {
    if (!eng) return; tickN++;
    const t = now(); if (homeAt && t >= homeAt && eng.phase === 'results') return toLobby();
    let pubNeeded = false;
    if (eng.phase === 'camp') {
      const changed = [];
      alive().forEach((u) => {
        const q = pos[u]; if (!q || !q.w) return; const cz = (eng.campScrewed || {})[u]; if (cz && cz.type === 'freeze' && cz.until > t) return; const s = ui.island.stations.find((x) => x.id === q.w); if (!s) return;
        if (Math.hypot(s.sx - q.x, s.sy - q.y) > 50) return;
        const w = eng.work[u] || (eng.work[u] = {}); w[q.w] = (w[q.w] || 0) + 1; changed.push(u);
        const per = Number(eng.settings.workPerCredit) || 0;
        if (per > 0) { /* a credit for every <per> seconds worked this camp, across all jobs */
          const total = Object.values(w).reduce((a, b) => a + b, 0), got = Math.floor(total / per); eng.paid = eng.paid || {};
          if (got > (eng.paid[u] || 0)) { eng.paid[u] = got; const before = eng.credits[u] || 0; eng.credits[u] = Math.min(eng.settings.cap, before + 1); log('earn', { u, job: q.w, got: eng.credits[u] - before }); pubNeeded = true; }
        }
      });
      if (tickN % 2 === 0 || pubNeeded) changed.forEach((u) => privSet(u, 'work', eng.work[u]));
      if (pubNeeded) publish();
    }
    if (eng.phase === 'challenge' && eng.challenge && eng.challenge.startAt && t > eng.challenge.startAt + 1500) {
      const c = eng.challenge, a = alive(); const allEnded = a.length && a.every((u) => live[u] && live[u].seed === c.seed && live[u].ended) && (c.jury || []).every((u) => !players[u] || (live[u] && live[u].seed === c.seed && live[u].ended) || t > c.startAt + c.limit * 1000);
      if (allEnded && !eng.allEndAt && !sx) eng.allEndAt = t + 1500;
      if (eng.allEndAt && t > eng.allEndAt) { eng.allEndAt = null; return endChallenge(); }
    }
    if ((eng.phase === 'tribal' || eng.phase === 'final') && eng.tribal && eng.tribal.stage === 'talk' && eng.settings.tribalMode === 'text' && eng.settings.mode === 'auto') {
      const tr2 = eng.tribal, qa = tr2.qa || (tr2.qa = []), last = qa[qa.length - 1], lim = (Number(eng.settings.answerLen) || 30) * 1000;
      const pool = tr2.final ? tr2.finalists : tr2.allAlive, peffQs = qa.filter((x) => !x.by).length;
      if (peffQs < (Number(eng.settings.autoQs) || 4) && (!last || last.a != null || t - last.t > lim + 3000) && (!last || t - last.t > 5000)) {
        const asked = new Set(qa.map((x) => x.to)), fresh = pool.filter((u2) => !asked.has(u2)), who = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh : pool).length)];
        const bank = tr2.final ? FINAL_QS : TRIBAL_QS, used = new Set(qa.map((x) => x.q)), opts = bank.filter((q) => !used.has(q));
        if (who) { qa.push({ q: (opts.length ? opts : bank)[Math.floor(Math.random() * (opts.length ? opts : bank).length)], to: who, a: null, t }); publish(); }
      }
    }
    if (eng.endsAt && t >= eng.endsAt) {
      const auto = eng.settings.mode === 'auto';
      if (eng.phase === 'camp') return endCamp();
      if (eng.phase === 'prechallenge') return startChallenge();
      if (eng.phase === 'challenge') return endChallenge();
      if (eng.phase === 'results' && auto) { eng.seqI++; return runStep(); }
      if (eng.phase === 'tribal' || eng.phase === 'final') {
        const tr = eng.tribal;
        if (['vote', 'revote', 'jury', 'idols'].includes(tr.stage)) return tribalNext(); // voting has a hard time limit in both modes
        if (auto) return tribalNext();
        eng.endsAt = null; publish();
      }
    }
  }

  /* ------------------------------------------------ wiring */
  async function boot() {
    const saved = await S.get('hostonly/eng');
    eng = saved && saved.settings ? Object.assign(fresh(), saved) : fresh();
    eng.settings = Object.assign({}, DEFAULTS, eng.settings || {});
    /* Firebase drops empty lists and maps; put them back so a refreshed host page carries on */
    ['credits', 'work', 'inv', 'spots', 'claims', 'alerted', 'immune', 'priv', 'proc', 'favors'].forEach((k) => { eng[k] = eng[k] || {}; });
    ['history', 'finds', 'uses', 'log', 'outOrder', 'jury', 'screws', 'gifts'].forEach((k) => { eng[k] = eng[k] || []; });
    if (eng.tribal) { const tr = eng.tribal; tr.qa = tr.qa || []; ['votes', 'extra', 'stolen', 'idols', 'tally'].forEach((k) => { tr[k] = tr[k] || {}; }); ['voters', 'cands', 'allAlive', 'reads', 'allVotes', 'top'].forEach((k) => { tr[k] = tr[k] || []; }); tr.readI = tr.readI || 0; }
    eng.campScrewed = eng.campScrewed || {};
    if (eng.challenge) { eng.challenge.screw = eng.challenge.screw || {}; eng.challenge.adv = eng.challenge.adv || {}; eng.challenge.head = eng.challenge.head || {}; eng.challenge.sell = eng.challenge.sell || {}; }
    eng.claimSince = eng.claimSince || 0; eng.proc = eng.proc || {};
    if (S.ARCADE) {
      /* a game left over from an earlier time is over. A quick refresh of the dock carries on */
      players = (await S.get('players')) || {}; const old = (await S.get('state')) || {}, away = old.off ? now() - old.off : 0;
      if (eng.phase !== 'lobby' && (away > 60000 || (eng.endsAt && now() > eng.endsAt + 30000) || (eng.phase === 'results' && now() - (old.at || 0) > HOME))) toLobby();
      if (eng.phase === 'results' && !eng.endsAt) homeAt = now() + HOME;
      /* when this page closes, the database itself marks the show as off. While it is open, the mark is taken away again */
      S.onConnected((ok) => { if (ok) { S.onDisconnectSet('state/off', S.TS()); if (eng) publish(); } }); S.on('state/off', (v) => { if (v) S.remove('state/off'); });
    }
    resumeSx();
    S.on('players', (v) => { players = v || {}; ui.refresh(); });
    S.on('pos', (v) => { pos = v || {}; });
    S.on('live', (v) => { live = v || {}; const n = Date.now(); if (n - sxRankT > 500) { sxRankT = n; ui.refresh(); } });
    S.every(40, () => { if (sx && eng.phase === 'challenge') { const sh = SH[sx.id], n = now(); if (n - (sx.lastTk || 0) < (sh.tickMs || 150) - 8) return; sx.lastTk = n; sh.host.tick(sx); if (sx.cs.done === true && !eng.allEndAt) eng.allEndAt = now() + 2500; } });
    S.on('dm', (v) => { dm = v || {}; Object.keys(dm).forEach((p) => onDM(p, dm[p])); ui.refreshDM && ui.refreshDM(); });
    S.on('inputs', (v) => { Object.keys(v || {}).forEach((u) => Object.keys(v[u] || {}).forEach((k) => onInput(u, k, v[u][k]))); });
    S.every(1000, tick);
    publish();
  }

  return {
    set saved(f) { savedOpts = f; }, get saved() { return savedOpts; },
    boot, next, startGame, drawRocks, agree, readNext,
    input(u, m) { onInput(u, 'bot', m); }, get sx() { return sx; },
    get eng() { return eng; }, get players() { return players; }, get pos() { return pos; }, get live() { return live; }, get dm() { return dm; },
    alive, name, counts, rankChallenge, rankJury, jurySize,
    setSetting(k, v) { eng.settings[k] = v; publish(); },
    setView(v) { eng.view = v; publish(); },
    setNextGame(g) { eng.nextGame = g; save(); ui.refresh(); },
    doneN, planned, setPlan(p) { eng.plan = p; save(); ui.refresh(); },
    give(u, type) { const inv = eng.inv[u] || (eng.inv[u] = { idol: 0, steal: 0, extra: 0 }); inv[type] = (inv[type] || 0) + 1; privSet(u, 'inv', inv); log('given', { u, type }); publish(); },
    askQ(to, q) { const tr = eng.tribal; if (!tr || tr.stage !== 'talk' || !q) return; (tr.qa = tr.qa || []).push({ q: String(q).slice(0, 160), to, a: null, t: now() }); publish(); },
    hideAnswer(i) { const x = eng.tribal && (eng.tribal.qa || [])[i]; if (x) { x.hid = true; publish(); } },
    talkTimer(sec) { const tr = eng.tribal; if (tr && tr.stage === 'talk') { eng.endsAt = now() + sec * 1000; publish(); } },
    giveCredit(u, d) { eng.credits[u] = Math.max(0, Math.min(eng.settings.cap, (eng.credits[u] || 0) + d)); publish(); },
    skipTo(p) { const i = seqList().indexOf(p); if (i >= 0) eng.seqI = i; if (p === 'tribal') startTribal(); else if (p === 'camp') startCamp(); else if (p === 'challenge') startPreChallenge(); },
    extendTimer(sec) { if (eng.endsAt) { eng.endsAt += sec * 1000; publish(); } },
    endNow() { if (eng.endsAt) { eng.endsAt = now(); } else next(); },
    clearAlert() { eng.alert = null; publish(); },
    kick(u) { S.remove('players/' + u); S.remove('pos/' + u); },
    resetBoard() { eng.board = {}; eng.lastPts = null; eng.played = 0; publish(); },
    toLobby,
    reset: async () => { const plan = eng.plan, set = eng.settings; eng = fresh(); eng.settings = Object.assign(eng.settings, set); if (plan) eng.plan = plan; save(); proc.clear(); eng.claimSince = now(); await Promise.all(['players', 'pos', 'live', 'inputs', 'private', 'dm', 'joinkeys'].map((p) => S.remove(p))); publish(); },
    markClaimsFromNow() { eng.claimSince = now(); }
  };
}
