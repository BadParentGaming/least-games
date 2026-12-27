// The season planner on the Screwvivor host page: one row per day, first challenge to last.
// Games are planned by how many players are left, so the season keeps its order if fewer people show up or somebody buys back in.
import * as S from './sv-core.js';
import * as G from './sv-games.js';
const { esc } = S;
const CSS = `
#planner{position:fixed;inset:0;z-index:40;background:var(--bg);overflow:auto;display:none}
body.planning{overflow:hidden}body.planning #planner{display:block}
#planner .in{max-width:940px;margin:0 auto;padding:14px 14px 60px}
#planner .top{position:sticky;top:0;z-index:3;background:var(--bg);padding:10px 0 12px;border-bottom:3px solid var(--line);margin-bottom:12px}
#planner h1{font:700 26px "Fredoka",sans-serif;color:var(--sand);margin:0;flex:1}
#planner .d{display:grid;grid-template-columns:104px minmax(0,1fr) auto;gap:8px 12px;align-items:center;background:var(--deep);border:2px solid var(--line);border-radius:14px;padding:9px 12px;margin-bottom:8px}
#planner .d b{font:700 18px "Fredoka",sans-serif;color:var(--sand);display:block}
#planner .d small{color:var(--soft);font-size:13px}
#planner .d.now{border-color:#ffd77a;box-shadow:0 0 0 2px #ffd77a55}
#planner .d.done{opacity:.72}#planner .d.off{opacity:.5}#planner .d.bonus{border-style:dashed;border-color:#ff8a2a}
#planner .g select{width:100%;font:600 16px "Fredoka",system-ui;min-height:42px;border-radius:9px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:4px 8px}
#planner .g p{margin:5px 2px 0;font-size:13px;color:var(--soft);line-height:1.35}
#planner .g .w{color:#ffb35c}
#planner .g strong{font:600 18px "Fredoka",sans-serif}
#planner .b{display:flex;gap:5px}#planner .b button{min-height:38px;min-width:38px;padding:2px 9px;font-size:14px}
#planner .x{grid-column:1/-1;border-top:1px solid var(--line);padding-top:8px}
@media (max-width:640px){#planner .d{grid-template-columns:1fr auto}#planner .g{grid-column:1/-1;grid-row:2}}`;
export const HIDE_SET = (gm, s) => s.id === 'adv' || s.id === 'bots' || (gm.id === 'plinko' && s.id === 'mode');

export function createPlanner({ E, say }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const root = document.createElement('div'); root.id = 'planner'; root.innerHTML = '<div class="in"><div class="top"><div class="row"><h1>Season planner</h1><button id="plX">Close</button></div><div class="row" id="plBar"></div><p class="note" id="plSum" style="margin:4px 0 0"></p></div><div id="plRows"></div></div>'; document.body.append(root);
  const $ = (i) => document.getElementById(i), games = G.GAMES.slice().sort((a, b) => a.name.localeCompare(b.name)), openSet = new Set();
  const plan = () => E.eng.plan || {}, put = (p) => E.setPlan(p);
  const count = () => Object.values(E.players || {}).filter((p) => p && (p.status || 'alive') === 'alive').length;
  const planN = () => Math.max(3, Math.min(32, Number(plan().n) || Math.max(count(), 0) || 12));
  const fresh = (gm) => { const o = Object.assign(G.defaults(gm), E.saved ? E.saved(gm.id) : {}); delete o.adv; return { id: gm.id, opts: o, sell: { own: true, head: false, late: true, fog: true } }; };
  const secs = (x) => { const gm = x && G.gameById(x.id); if (!gm) return 0; try { return G.limitOf(gm, Object.assign(G.defaults(gm), x.opts || {})); } catch (e) { return 120; } };

  /* what already happened, then what is still to come */
  function timeline() {
    const e = E.eng, on = e.phase !== 'lobby', L = on ? e.chalLog || [] : [], rows = L.map((x) => ({ done: 1, n: x.n, day: x.day, slot: x.slot, id: x.id, src: x.src })), used = new Set(L.map((x) => x.n));
    const last = L[L.length - 1], busy = last && last.day === e.round && ['prechallenge', 'challenge'].includes(e.phase); if (busy) rows[rows.length - 1].now = 1;
    const doneToday = last && last.day === e.round, al = on ? E.alive().length : planN(); let bonusLeft = e.buyback && !L.some((x) => x.slot === 'bonus'), day = on ? e.round + (doneToday ? 1 : 0) : 1;
    /* today's vote has not happened yet if today's challenge is over or running */
    const voted = e.phase === 'camp' && !doneToday; let n = on ? (doneToday && !voted ? al - 1 : al) : al; if (e.phase === 'tribal' && e.tribal && e.tribal.out) n = al;
    if (e.phase === 'over' || e.phase === 'final') n = 0;
    for (let first = 1; n >= 3; n--, day++, first = 0) { if (used.has(n) && bonusLeft) { rows.push({ n, day, slot: 'bonus', next: first }); bonusLeft = 0; } else rows.push({ n, day, slot: used.has(n) ? '' : 'p' + n, next: first }); }
    return rows;
  }
  const label = (id) => (G.gameById(id) || {}).name || 'Random';
  function warn(x, n, seen, i) {
    const gm = x && G.gameById(x.id); if (!gm) return ''; const o = Object.assign(G.defaults(gm), x.opts || {}), w = [];
    if (gm.max && n > gm.max) w.push(`Only works with up to ${gm.max} players, so a random game would be played instead.`);
    if (G.tooEarly(gm.id, i)) w.push('Not in the first two games, so a random game would be played instead.');
    if (gm.check) { const c = gm.check(o); if (c) w.push(c); }
    if (seen[x.id] > 1) w.push('This game is in the plan more than once.');
    return w.join(' ');
  }
  const opts = (cur, n, i) => `<option value="">Random (picked when the day comes)</option>` + [['Everyone on one board', 1], ['Everyone plays their own copy', 0]].map(([t, sh]) => `<optgroup label="${t}">${games.filter((g) => G.SHARED.has(g.id) === !!sh).map((g) => `<option value="${g.id}" ${g.id === cur ? 'selected' : ''} ${G.tooEarly(g.id, i) ? 'disabled' : ''}>${esc(g.name)}${g.max && n > g.max ? ' (up to ' + g.max + ' players)' : ''}${G.tooEarly(g.id, i) ? ' (not in the first two games)' : ''}</option>`).join('')}</optgroup>`).join('');
  function form(slot, x) {
    const gm = G.gameById(x.id), o = Object.assign(G.defaults(gm), x.opts || {}), s = x.sell || {}, own = gm.settings.some((q) => q.id === 'adv'), ha = G.headAllowed(gm, o);
    const f = gm.settings.filter((q) => !HIDE_SET(gm, q)).map((q) => { const v = o[q.id], a = `data-o="${q.id}" data-s="${slot}"`; const i = q.type === 'check' ? `<input type="checkbox" ${a} ${v ? 'checked' : ''} style="width:22px;height:22px">` : q.type === 'select' ? `<select ${a}>${q.opts.map((z) => `<option ${z === v ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select>` : q.type === 'area' ? `<textarea class="inp" rows="3" ${a}>${esc(v)}</textarea>` : `<input ${a} type="${q.type === 'number' ? 'number' : 'text'}" value="${esc(v)}">`; return `<label>${esc(q.label)}</label>${i}`; }).join('');
    const c = (k, t, ok) => `<label class="note"><input type="checkbox" data-l="${k}" data-s="${slot}" ${s[k] && ok ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${t}</label>`;
    return `<div class="x"><p class="note" style="margin:0 0 8px">${esc(gm.rules)}</p><div class="form">${f}</div><div class="row">${c('own', 'Sell its advantage', own)}${c('head', 'Sell a 3-second head start', ha)}${c('late', 'Screw: late start', ha)}${c('fog', 'Screw: fogged screen', true)}</div></div>`;
  }
  let sig = '';
  function render(force) {
    if (!document.body.classList.contains('planning')) return; const e = E.eng, on = e.phase !== 'lobby', P = plan(), R = timeline(), ac = document.activeElement;
    const s = JSON.stringify([P, R, on, count(), [...openSet]]); if (!force && (s === sig || (ac && root.contains(ac) && /INPUT|SELECT|TEXTAREA/.test(ac.tagName)))) return; sig = s;
    const seen = {}; R.forEach((r) => { const id = r.done ? r.id : (P[r.slot] || {}).id; if (id) seen[id] = (seen[id] || 0) + 1; }); if (P.bonus && !R.some((r) => r.slot === 'bonus')) seen[P.bonus.id] = (seen[P.bonus.id] || 0) + 1;
    $('plBar').innerHTML = (on ? `<span class="note">Started with ${e.started || e.startCount} players. ${E.alive().length} still in.</span>` : `<label class="note">Players: <input class="inp" id="plN" type="number" min="3" max="32" value="${planN()}" style="width:76px;display:inline-block"></label>${count() >= 3 && count() !== planN() ? `<button class="s" id="plUse">Use ${count()} (joined now)</button>` : ''}`) + '<span class="sp" style="flex:1"></span><button class="s" id="plFill">Fill the random days for me</button><button class="s" id="plClr">Clear the plan</button>';
    const left = R.filter((r) => !r.done), tot = left.reduce((a, r) => a + (P[r.slot] ? secs(P[r.slot]) : 0), 0), set = left.filter((r) => P[r.slot]).length;
    $('plSum').textContent = left.length ? `${left.length} ${left.length === 1 ? 'challenge' : 'challenges'} ${on ? 'to go' : 'until the final two'}, ${set} planned${tot ? `, up to ${Math.round(tot / 60)} minutes of play` : ''}. Everything saves by itself. Only you can see this.` : 'No challenges left. The final two go to the jury.';
    const row = (r, i, cls, title, sub) => {
      if (r.done) return `<div class="d done ${r.now ? 'now' : ''}"><div><b>Day ${r.day}</b><small>${r.n} players</small></div><div class="g"><strong>${esc(label(r.id))}</strong><p>${r.now ? 'Happening now' : 'Played'}${r.slot === 'bonus' ? ' as the buy-back game' : ''}${r.src === 'random' ? ', picked at random' : ''}.</p></div><span></span></div>`;
      const x = P[r.slot], w = warn(x, r.n, seen, i), ed = !!r.slot, k = left.indexOf(r), up = left[k - 1], dn = left[k + 1];
      return `<div class="d ${cls} ${r.next && on ? 'now' : ''}"><div><b>${title}</b><small>${sub}</small></div><div class="g">${ed ? `<select data-g="${r.slot}">${opts(x && x.id, r.n, i)}</select>` : '<strong>Random</strong>'}<p>${x ? `${G.SHARED.has(x.id) ? 'Everyone on one board' : 'Own copy, jury plays too'} · up to ${Math.floor(secs(x) / 60)}:${String(Math.round(secs(x) % 60)).padStart(2, '0')}` : r.slot === 'bonus' && !k ? 'If you leave this on random, a game nobody has played yet is picked.' : 'Never repeats a game that was played or is planned.'}${w ? ` <span class="w">${esc(w)}</span>` : ''}</p></div><div class="b">${k >= 0 && ed ? `<button data-up="${r.slot}" data-to="${up ? up.slot : ''}" ${up && up.slot ? '' : 'disabled'} title="Move earlier" aria-label="Move earlier">▲</button><button data-up="${r.slot}" data-to="${dn ? dn.slot : ''}" ${dn && dn.slot ? '' : 'disabled'} title="Move later" aria-label="Move later">▼</button>` : ''}${x ? `<button data-op="${r.slot}">${openSet.has(r.slot) ? 'Hide' : 'Options'}</button>` : ''}</div>${x && openSet.has(r.slot) ? form(r.slot, x) : ''}</div>`;
    };
    let h = R.map((r, i) => row(r, i, r.slot === 'bonus' ? 'bonus' : '', 'Day ' + r.day, r.slot === 'bonus' ? r.n + ' left again: buy-back game' : r.n + ' players left' + (r.n === 3 ? ', last one!' : ''))).join('');
    if (!R.some((r) => r.slot === 'bonus') && e.phase !== 'over' && e.phase !== 'final') h += Number(e.settings.buybackCost) ? row({ n: Math.max(...R.map((r) => r.n), 3), slot: 'bonus' }, 99, 'bonus', 'Extra day', 'Only if someone buys back in') + '<p class="note">A buy-back adds one day. This game fills it, and every game you planned after that stays in the same order. It can only happen once per game, and not once 3 or fewer players are left.</p>'.replace('3 or fewer', (Number(e.settings.buybackClose) || 0) + ' or fewer') : '<p class="note">Buying back in is turned off in Settings, so no extra day can happen.</p>';
    $('plRows').innerHTML = h; wire();
  }
  const edit = (slot, f) => { const p = Object.assign({}, plan()), x = JSON.parse(JSON.stringify(p[slot])); x.opts = x.opts || {}; x.sell = x.sell || {}; f(x); p[slot] = x; put(p); render(true); };
  function wire() {
    const q = (s, f) => root.querySelectorAll(s).forEach(f);
    if ($('plN')) $('plN').onchange = (e) => { put(Object.assign({}, plan(), { n: Math.max(3, Math.min(32, Math.round(Number(e.target.value)) || 12)) })); render(true); };
    if ($('plUse')) $('plUse').onclick = () => { put(Object.assign({}, plan(), { n: count() })); render(true); };
    $('plFill').onclick = () => {
      const p = Object.assign({}, plan()), R = timeline(), slots = R.map((r, i) => [r.slot, r.n, i, r.done]).filter((r) => !r[3] && r[0] && !p[r[0]]); if (!R.some((r) => r.slot === 'bonus') && !p.bonus && Number(E.eng.settings.buybackCost)) slots.push(['bonus', Math.max(3, ...R.map((r) => r.n)), 99]);
      const no = new Set(R.filter((r) => r.done).map((r) => r.id)); Object.keys(p).forEach((k) => { if (p[k] && p[k].id) no.add(p[k].id); });
      const allow = String(E.eng.settings.games || '').split(',').map((z) => z.trim()).filter(Boolean);
      slots.forEach(([s, n, i]) => { const ok = games.filter((g) => !G.tooEarly(g.id, i) && (!g.max || n <= g.max) && (!allow.length || allow.includes(g.id)) && !(g.check && g.check(G.defaults(g)))); let f = ok.filter((g) => !no.has(g.id)); if (!f.length) f = ok; const g = f[Math.floor(Math.random() * f.length)]; if (g) { no.add(g.id); p[s] = fresh(g); } }); put(p); render(true);
    };
    $('plClr').onclick = () => { if (!confirm('Clear every game in the plan?')) return; const n = plan().n; openSet.clear(); put(n ? { n } : {}); render(true); };
    q('[data-g]', (el) => { el.onchange = () => { const p = Object.assign({}, plan()), gm = G.gameById(el.value); if (gm) p[el.dataset.g] = fresh(gm); else { delete p[el.dataset.g]; openSet.delete(el.dataset.g); } put(p); el.blur(); render(true); }; });
    q('[data-up]', (el) => { el.onclick = () => { const p = Object.assign({}, plan()), a = el.dataset.up, b = el.dataset.to, x = p[a], y = p[b]; if (y) p[a] = y; else delete p[a]; if (x) p[b] = x; else delete p[b]; const oa = openSet.has(a), ob = openSet.has(b); openSet[ob ? 'add' : 'delete'](a); openSet[oa ? 'add' : 'delete'](b); put(p); render(true); }; });
    q('[data-op]', (el) => { el.onclick = () => { const k = el.dataset.op; if (!openSet.delete(k)) openSet.add(k); render(true); }; });
    q('[data-o]', (el) => { el.onchange = () => edit(el.dataset.s, (x) => { const gm = G.gameById(x.id), d = gm.settings.find((z) => z.id === el.dataset.o); x.opts[d.id] = d.type === 'check' ? el.checked : d.type === 'number' ? Number(el.value) : d.id === 'word' ? el.value.toUpperCase().trim() : el.value; }); });
    q('[data-l]', (el) => { el.onchange = () => edit(el.dataset.s, (x) => { x.sell[el.dataset.l] = el.checked; }); });
  }
  const close = () => { document.body.classList.remove('planning'); };
  $('plX').onclick = close; document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  return { open() { document.body.classList.add('planning'); sig = ''; render(true); root.scrollTop = 0; }, render };
}
