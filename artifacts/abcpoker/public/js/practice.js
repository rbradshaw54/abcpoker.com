// Practice games and table tools: everything under "Practice."
{
const { $, esc, card, cards, spot, optionList, shuffled, render, top, getX, setX, acts, pages } = App;
const { sp, mix, pickOne, rnd, equity, ways, best } = Poker;
const felt = (h, body = '') => `<section class="felt"><div class="in stack">${h}${body}</div></section>`;
const back = (to = 'practice', name = 'Practice') => `<p><a href="#${to}">${name}</a></p>`;
const pills = (act, list, on, label) => `<div class="pills" role="group" aria-label="${label}">${list.map(([v, t, c]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(on)}" class="${c || ''}">${t}</button>`).join('')}</div>`;
const row = (href, name, about, tag = '') => `<a class="item" href="#${href}"><h3>${name}</h3><span class="st8">${tag}</span><span class="soft">${about}</span></a>`;
Object.assign(App, { felt, back, pills, row });

// ---------- card picker (used by several pages) ----------
let Pad = null;
const pad = (groups, cb) => { Pad = { groups, v: Object.fromEntries(groups.map(g => [g.k, sp(g.start || '')])), at: 0, rank: null, cb }; };
const padHtml = () => {
  const used = Object.values(Pad.v).flat();
  return `<div id="pad" class="pad-box"><div class="pad-slots">${Pad.groups.map((g, i) => `<div><b>${g.label}</b><div class="row">${Array.from({ length: g.n }, (_, j) => { const c = Pad.v[g.k][j]; return `<button type="button" class="slotb ${Pad.at === i ? 'on' : ''}" data-act="pad-slot" data-v="${i}" aria-label="${c ? Poker.show(c) : 'Empty card'}">${c ? card(c) : '<div class="c slot2"></div>'}</button>`; }).join('')}</div></div>`).join('')}</div>
  <p class="soft">${Pad.rank ? 'Now the suit.' : `Pick a card for: ${Pad.groups[Pad.at].label.toLowerCase()}.`}</p>
  ${Pad.rank ? `<div class="keys">${[['s', '♠'], ['h', '♥'], ['d', '♦'], ['c', '♣']].map(([s, t]) => `<button type="button" data-act="pad-suit" data-v="${s}" class="s-${s}" ${used.includes(Pad.rank + s) ? 'disabled' : ''}>${Pad.rank === 'T' ? '10' : Pad.rank}${t}</button>`).join('')}<button type="button" data-act="pad-back">Back</button></div>` : `<div class="keys">${[...'AKQJT98765432'].map(r => `<button type="button" data-act="pad-rank" data-v="${r}">${r === 'T' ? '10' : r}</button>`).join('')}<button type="button" data-act="pad-clear">Clear</button></div>`}</div>`;
};
const padDraw = () => { const b = $('pad'); if (b) b.outerHTML = padHtml(); };
Object.assign(App, { pad, padHtml, padCards: k => Pad.v[k].join('') });
acts['pad-slot'] = v => { Pad.at = +v; const g = Pad.groups[Pad.at]; if (Pad.v[g.k].length === g.n) Pad.v[g.k] = []; Pad.rank = null; padDraw(); Pad.cb(); };
acts['pad-rank'] = v => { Pad.rank = v; padDraw(); };
acts['pad-back'] = () => { Pad.rank = null; padDraw(); };
acts['pad-clear'] = () => { for (const k in Pad.v) Pad.v[k] = []; Pad.at = 0; Pad.rank = null; padDraw(); Pad.cb(); };
acts['pad-suit'] = s => {
  let g = Pad.groups[Pad.at]; if (Pad.v[g.k].length >= g.n) return;
  Pad.v[g.k].push(Pad.rank + s); Pad.rank = null;
  if (Pad.v[g.k].length === g.n) { const next = Pad.groups.findIndex(x => Pad.v[x.k].length < x.n); if (next >= 0) Pad.at = next; }
  padDraw(); Pad.cb();
};

// ---------- the list of everything ----------
pages.practice = () => {
  const lv = getX('drill', { lv: 0 }).lv;
  render(felt('<h1>Practice</h1><p class="big">Short games you can play for two minutes or twenty, and a few tools to use before and after you play.</p>') + `<section class="in pad list">
  <h2>Your weak spots</h2>${row('weak', 'Weak-spot review', 'The questions you’ve missed, brought back until you have them.')}
  <h2>Before the flop</h2>${row('chart', 'Starting-hand chart', 'Tap a seat and what happened, and see what to do with every hand.')}${row('drill', 'Play or fold?', 'Learn the chart one sentence at a time. The ones you miss come back.', lv ? `Step ${Math.min(lv + 1, 8)} of 8` : '')}${row('quiz-family', 'What family is this hand in?', 'Big pair, small pair, high cards or junk? Know what your hand is for.')}
  <h2>The numbers, made easy</h2>${row('guess', 'Guess the odds', 'Two hands face off. How often does yours win?')}${row('quiz-pot', 'What’s in the pot?', 'Count the pot the way you’ll have to at the table.')}${row('ahead', 'Who’s ahead? And is the call worth it?', 'Put in the cards or the bet and get the answer.')}${row('odds', 'How often does that happen?', 'Aces, flushes, sets and more, in plain numbers.')}
  <h2>Reading hands and people</h2>${row('could', 'What could he have?', 'Cross off what doesn’t fit and see what’s left.')}${row('flop', 'What should I do on this flop?', 'Six quick answers, one suggestion, and the reason.')}${row('watch', 'Watch the table', 'Ten things happen. What did you notice?')}
  <h2>Quick quizzes</h2>${QUIZZES.map(q => row('quiz-' + q.id, q.name, q.about)).join('')}
  <h2>At the table</h2>${row('ready', 'Ready to play?', 'Six questions before you sit down.')}${row('gear', 'What gear am I in?', 'For tournaments: turn your chips into a plan.')}${row('bluff', 'Should I bluff?', 'Five questions. One “no” can be enough.')}${row('cards', 'Pocket cards', 'Three short lists to print or keep on your phone.')}</section>`, 'Practice');
};

// ---------- starting-hand chart ----------
const C = Chart; let seat = 'BTN', sit = 'open', hand = 'A5s';
const nice = h => h.length === 2 ? h.replace(/T/g, '10').replace(/^(10|.)(10|.)$/, '$1‑$2') : (h[0] + '‑' + h[1]).replace(/T/g, '10') + (h[2] === 's' ? ' suited' : '');
function sumUp(a) { // turns a set of hands into a readable line
  const has = h => C.act(seat, sit, h) === a, R = Poker.R, out = [];
  let run = []; const flush = () => { if (run.length > 1) out.push(`${nice(run[run.length - 1])} to ${nice(run[0])}`); else if (run.length) out.push(nice(run[0])); run = []; };
  for (let i = 12; i >= 0; i--) { const h = R[i] + R[i]; if (has(h)) run.push(h); else flush(); } flush();
  const both = [], suited = [], off = [];
  for (let i = 12; i > 0; i--) for (let j = i - 1; j >= 0; j--) { const n = R[i] + R[j], s = has(n + 's'), o = has(n + 'o'); (s && o ? both : s ? suited : o ? off : []).push(n); }
  const show = l => l.map(n => (n[0] + '‑' + n[1]).replace(/T/g, '10')).join(', ');
  if (both.length) out.push(show(both)); if (suited.length) out.push(`suited only: ${show(suited)}`); if (off.length) out.push(`different suits: ${show(off)}`);
  return out.join(', ');
}
const seatPills = () => pills('chart-seat', C.SEAT.map(([k, n, g]) => [k, n, 'g-' + g]), seat, 'Your seat');
pages.chart = () => {
  if (!C.possible(seat, sit)) sit = C.SIT.find(([k]) => C.possible(seat, k))[0];
  const a = C.act(seat, sit, hand), W = C.WORD, L = { R: 'Raise', C: 'Call', F: 'Fold', K: 'Check' }, has = x => C.percent(seat, sit, x);
  render(`<div class="noprint">${felt(back() + '<h1>Starting-hand chart</h1><p class="big">Where are you sitting, and what happened before you?</p>' + seatPills() + pills('chart-sit', C.SIT.filter(([k]) => C.possible(seat, k)), sit, 'What happened') + '<p class="soft2">Early seats are careful. Late seats play more hands. The blinds act first after the flop.</p>')}
  <section class="in pad"><div class="chart2"><div class="c-grid"><div class="grid13" role="group" aria-label="All starting hands">${C.ALL.map(h => { const x = C.act(seat, sit, h); return `<button data-act="chart-hand" data-v="${h}" class="a${x}" aria-pressed="${h === hand}" aria-label="${C.words(h)}: ${W[x]}"><b>${h.slice(0, 2)}</b><i>${x}</i></button>`; }).join('')}</div>
  <p class="legend">${['R', 'C', 'K', 'F'].filter(x => has(x) > 0).map(x => `<span class="key a${x}">${x}</span> ${L[x]}`).join(' ')}</p><p class="soft">T is a ten. Pairs run down the middle. Same-suit hands are above them, different suits below.</p></div>
  <div class="c-tap" aria-live="polite"><div class="tap-h"><h2>${C.words(hand)}</h2><p class="verdict a${a}">${W[a]}</p></div><p class="big">${C.why(seat, sit, hand)}</p></div>
  <div class="c-info stack">${['R', 'C'].filter(x => has(x) > 0).map(x => `<p><b>${L[x]} (${Math.round(has(x)) || 1}% of hands):</b> ${sumUp(x)}.</p>`).join('')}${sit === 'limp' ? '<p><b>How much?</b> $15 plus $5 for each player who called.</p>' : sit === 'open' ? '<p><b>How much?</b> $15 at $1/$3, every time. In tournaments, a little over two big blinds.</p>' : sit === 'crowd' ? '<p><b>How much?</b> Three times the raise, plus one more for each caller.</p>' : sit === 'early' || sit === 'late' ? '<p><b>How much?</b> About three times his raise.</p>' : ''}
  <div class="nav"><a class="btn go" href="#drill">Practice this</a><button class="btn" data-act="print">Print the one-page version</button></div></div></div>
  <h2 style="margin-top:36px">The whole chart in six sentences</h2><p class="soft" style="margin-top:6px">This is for when everyone folds to you. Each seat adds to the ones above it.</p><table class="six"><tbody>${C.STEPS.map(t => `<tr><th scope="row">${t.name}</th><td>${t.say}</td></tr>`).join('')}</tbody></table>
  <p class="soft" style="margin-top:16px">A solid, careful plan for $1/$3 and similar games. It’s a starting point, not a law.</p></section></div>${printSheet()}`, 'Starting-hand chart');
};
const printSheet = () => `<section class="print"><h1>Which hands do I play?</h1><p>No Limit Hold’em, $1/$3, when everyone has folded to you. Raise to $15. Each seat adds to the ones above it.</p><table class="six"><tbody>${C.STEPS.map(t => `<tr><th>${t.name}</th><td>${t.say}</td></tr>`).join('')}</tbody></table><h2>If something already happened</h2><table class="six"><tbody><tr><th>People just called</th><td>Raise your big hands to $15 plus $5 for each caller. Call along with small pairs, and from late seats with suited aces and suited neighbors.</td></tr><tr><th>Someone raised</th><td>Re-raise Q-Q and up and A-K, and against a late raise also J-J, 10-10 and suited A-Q. Call with other pairs and a few strong hands. Fold the rest.</td></tr><tr><th>A raise and a re-raise</th><td>Only Q-Q, K-K, A-A and suited A-K.</td></tr></tbody></table><p>Find your level at ${App.NAME}: a free 20-question test.</p></section>`;
acts['chart-seat'] = v => { seat = v; pages.chart(); document.querySelector(`[data-act="chart-seat"][data-v="${v}"]`).focus({ preventScroll: true }); };
acts['chart-sit'] = v => { sit = v; pages.chart(); document.querySelector(`[data-act="chart-sit"][data-v="${v}"]`).focus({ preventScroll: true }); };
acts['chart-hand'] = v => { hand = v; pages.chart(); document.querySelector(`[data-act="chart-hand"][data-v="${v}"]`).focus({ preventScroll: true }); };
acts.print = () => window.print();

// ---------- a simple quiz runner ----------
let Run = null; // { id, title, qs, queue, learn, right, missed, end(), again }
const start = o => { Run = { queue: o.qs.map((_, i) => i), done: 0, right: 0, missed: 0, pick: null, ...o }; nextQ(); };
const nextQ = () => { Run.x = Run.qs[Run.queue[0]]; Run.order = shuffled(Run.x); Run.pick = null; };
App.running = page => Run && Run.page === page && !Run.over;
App.startRun = o => start(o);
App.drawRun = () => drawRun();
App.runPick = j => {
  if (Run.pick != null) return; Run.pick = j;
  const first = !Run.x.seen; Run.x.seen = true; if (j === 0) { if (first) Run.right++; } else if (first) Run.missed++;
  if (Run.mark) Run.mark(Run.x, j === 0);
  drawRun(); $('rn').focus({ preventScroll: true }); $('why').scrollIntoView({ block: 'nearest' });
};
acts['run-next'] = () => {
  const q = Run.queue.shift();
  if (Run.learn && Run.pick !== 0) Run.queue.splice(Math.min(3, Run.queue.length), 0, q); else Run.done++;
  if (!Run.queue.length) { Run.over = true; if (Run.end) Run.end(); } else nextQ();
  drawRun(); top();
};
acts['run-again'] = () => { Run.again(); drawRun(); top(); };
function drawRun() {
  const n = Run.qs.length;
  if (Run.over) return render(felt(`${back()}<h1>${Run.won || `${Run.right} of ${n} right the first time`}</h1><p class="big">${Run.word ? Run.word() : Run.right === n ? 'You didn’t miss one.' : Run.learn ? 'You missed a few, and you got every one of them in the end.' : 'Go again and see if you can beat it.'}</p><div class="nav"><button class="btn go" data-act="${Run.act || 'run-again'}">${Run.next || 'Play again'}</button><a class="btn" href="#practice">All practice</a></div>`), Run.title);
  const x = Run.x;
  render(felt(`<div><div style="margin-bottom:6px">${Run.title.replace(/[?!.]$/, m => m === '.' ? '' : m)} ${Run.done} of ${n} done</div><div class="bar"><i style="width:${Run.done / n * 100}%"></i></div></div>${spot(x)}`) + `<section class="in pad">${x.photo ? `<img class="photo" src="${x.photo}" alt="">` : ''}<h2>${x.q}</h2>${optionList(x, Run.order, Run.pick)}<div id="why" role="status">${Run.pick == null ? '' : `<div class="say-why stack"><h3>${Run.pick === 0 ? 'Right' : 'Not quite'}</h3><p class="big">${x.e}</p>${Run.learn && Run.pick ? '<p class="soft">You’ll see this one again in a minute.</p>' : ''}</div>`}</div>${Run.pick == null ? '' : '<div class="nav"><button class="btn go" id="rn" data-act="run-next">Next</button></div>'}</section>`, Run.title);
}

// ---------- quick quizzes ----------
pages.quiz = id => {
  const made = { family: ['What family is this hand in?', Poker.genFamily], pot: ['What’s in the pot?', Poker.genPot] }[id], q = QUIZZES.find(x => x.id === id);
  if (!made && (!q || !q.qs.length)) return App.go('practice');
  const go = () => start({ page: 'quiz', id, title: made ? made[0] : q.name, qs: made ? Array.from({ length: 10 }, made[1]) : mix(q.qs).slice(0, 12).map(x => ({ ...x, ...(q.id === 'reason' ? { keep: ['Yes', 'No'] } : q.id === 'sayings' ? { keep: ['Mostly true', 'False'] } : {}) })), learn: !!made, again: go });
  if (!Run || Run.id !== id || Run.over || Run.stamp !== App.stamp) { go(); Run.stamp = App.stamp; }
  drawRun();
};

// ---------- Play or fold? ----------
const TEMPT = 'A9o A8o A7o A5o A2o K9s K9o K8o K7s K2s KTo QTo Q9s Q9o Q8o J9o J8o J8s J7s T9o T8o T7s 98o 97o 96s 87o 85s 76o 65o 54s 43s J4s Q6s'.split(' ');
const LEVEL = [...C.STEPS.map((t, i) => ({ name: t.name, say: t.say, make: () => { const s = pickOne(t.seats), yes = Math.random() < .55, later = C.STEPS.slice(i + 1).flatMap(x => x.add), no = [...TEMPT, ...later, ...later].filter(h => !C.OPEN[s].has(h)); return [s, 'open', yes ? pickOne(i && Math.random() < .75 ? t.add : [...C.OPEN[s]].filter(h => h !== 'AA' && h !== 'KK')) : pickOne(no)]; } })),
  { name: 'When people just call', say: 'Raise your big hands. Call along with small pairs, and from late seats with suited hands that work together.', make: () => { const s = pickOne(['LJ', 'HJ', 'CO', 'BTN', 'BB']); return [s, 'limp', pickOne('AA QQ TT 99 88 55 22 AKo AQo AJo ATo KJo KTo A5s A9s KJs JTs T9s 87s 75s K9o Q9o 98o K4s'.split(' '))]; } },
  { name: 'When someone raised', say: 'Re-raise queens and up and ace-king, and a few more against a late raise. Call with other pairs and a few strong hands. Fold the rest, especially when the raise came from an early seat.', make: () => { const s = pickOne(['CO', 'BTN', 'BTN', 'BB']); return [s, pickOne(['early', 'late', 'crowd', 'three']), pickOne('AA KK QQ JJ TT 88 44 AKs AKo AQs AQo AJo ATo KQo KJo KQs JTs A5s T9s 98o'.split(' '))]; } }];
function drillQ([s, t, h], again) {
  const i = Chart.SEAT.findIndex(x => x[0] === s), a = {}, act = C.act(s, t, h), W = C.WORD[act];
  let v = 'Everyone folded to you.';
  if (t === 'limp') { a.UTG = 'Calls $3'; if (i > 3) a.LJ = 'Calls $3'; if (s === 'BB') a.SB = 'Folds'; v = `${Object.values(a).filter(x => x[0] === 'C').length > 1 ? 'Two players' : 'One player'} just called.`; }
  if (t === 'early') { a.UTG = 'Raises to $15'; v = 'The first seat raised to $15.'; }
  if (t === 'late') { a[s === 'CO' ? 'HJ' : 'CO'] = 'Raises to $15'; v = `The ${s === 'CO' ? 'hijack' : 'cutoff'} raised to $15.`; }
  if (t === 'crowd') { a.U1 = 'Raises to $15'; a.LJ = 'Calls $15'; v = 'A raise to $15 and a call.'; }
  if (t === 'three') { a.U1 = 'Raises to $15'; a.LJ = 'Raises to $45'; v = 'A raise, then a re-raise.'; }
  if (s === 'BB' && !a.SB) a.SB = 'Folds';
  const all = t === 'open' ? ['Raise', 'Fold'] : s === 'BB' && t === 'limp' ? ['Raise', 'Check'] : ['Raise', 'Call', 'Fold'], w = pickOne(ways(h));
  return { k: [s, t, h].join(), v: (again ? 'You missed this one before. ' : '') + v, me: w.join(''), s: { y: s, a }, q: `${C.SEAT[i][1]}. What do you do?`, o: [W, ...all.filter(x => x !== W)], keep: ['Raise', 'Call', 'Check', 'Fold'], e: C.why(s, t, h) };
}
let lvl = 0;
function startDrill(i) {
  lvl = i; const saved = getX('drill', { lv: 0, miss: [] }), seen = new Set(), qs = [];
  for (const m of (saved.miss || []).slice(0, 3)) { const p = m.split(','); if (C.possible(p[0], p[1])) { seen.add(m); qs.push(drillQ(p, true)); } }
  for (let n = 0; qs.length < 10 && n < 500; n++) { const p = LEVEL[i].make(), k = p.join(); if (seen.has(k)) continue; seen.add(k); qs.push(drillQ(p)); }
  start({ page: 'drill', id: 'drill', title: 'Play or fold?', qs, learn: true, again: () => { Run = null; pages.drill(); },
    mark: (x, ok) => { const d = getX('drill', { lv: 0, miss: [] }); let miss = d.miss || []; if (!ok && !miss.includes(x.k)) miss = [x.k, ...miss].slice(0, 30); else if (ok && miss.includes(x.k) && Run.missedNow !== x.k) miss = miss.filter(k => k !== x.k); Run.missedNow = ok ? null : x.k; setX('drill', { ...d, miss }); },
    end: () => { const d = getX('drill', { lv: 0, miss: [] }), pass = Run.right >= 8; if (pass && d.lv <= i) setX('drill', { ...d, lv: i + 1 }); Run.won = pass ? (i === 7 ? 'You know the whole chart' : `You’ve got it: ${LEVEL[i].name.toLowerCase()}`) : `${Run.right} of 10 the first time`; Run.next = 'Keep going'; Run.word = () => pass ? (i === 7 ? 'Come back once a week to keep it fresh.' : `Next: ${LEVEL[i + 1].say}.`.replace('..', '.')) : 'Get 8 of 10 right the first time to open the next step. The ones you missed will be back.'; } });
}
pages.drill = () => {
  if (App.running('drill')) return drawRun();
  const d = getX('drill', { lv: 0, miss: [] });
  render(felt(back() + `<h1>Play or fold?</h1><p class="big">Learn the chart one sentence at a time. Get 8 of 10 right the first time and the next step opens.</p>${(d.miss || []).length ? `<p>${d.miss.length} hand${d.miss.length > 1 ? 's' : ''} you missed before will show up again.</p>` : ''}`) + `<section class="in pad list">${LEVEL.map((l, i) => `<button class="item" data-act="drill-go" data-v="${i}" ${i > d.lv ? 'disabled' : ''}><h3>${i + 1}. ${l.name}</h3><span class="st8">${i < d.lv ? 'Done' : i === d.lv ? 'Start here' : 'Locked'}</span><span class="soft">${l.say}${l.say.endsWith('.') ? '' : '.'}</span></button>`).join('')}<p style="margin-top:18px"><a href="#chart">See the whole chart</a></p></section>`, 'Play or fold?');
};
acts['drill-go'] = v => { startDrill(+v); drawRun(); top(); };

// ---------- Guess the odds ----------
const MATCH = [['AA', 'KK'], ['AA', 'AKo'], ['AA', 'T9s'], ['AA', 'A5s'], ['AA', 'QJs'], ['KK', 'AKo'], ['KK', 'A4s'], ['KK', '88'], ['AKs', '72o'], ['AKo', 'QQ'], ['AKo', 'AQo'], ['AKo', 'T9s'], ['AKo', 'KQs'], ['AKo', '88'], ['AKo', 'QJo'], ['AKo', 'A7o'], ['QTs', '77'], ['T9s', '98s'], ['ATo', 'KQs'], ['AQo', 'KJs'], ['A5s', '77'], ['A3s', 'A6s'], ['66', 'AKo'], ['JJ', 'KQo'], ['A5o', 'AKo']];
const TIP = h => { const [a, b] = h, p = x => x.length === 2, hi = x => Poker.R.indexOf(x[0]), lo = x => Poker.R.indexOf(x[1]);
  if (p(a) && p(b)) return 'A bigger pair beats a smaller pair about 4 times in 5.';
  const [pr, o] = p(a) ? [a, b] : [b, a];
  if (p(pr)) return hi(pr) < lo(o) ? 'A pair against two higher cards is close to a coin flip.' : hi(o) === hi(pr) ? 'You share a card, so very few cards are left to save the other hand. The pair is a huge favorite.' : hi(pr) > hi(o) ? 'A big pair is a big favorite, but connected suited cards give it the most trouble.' : 'The pair is ahead, and one higher card is all that can catch it.';
  if (hi(a) === hi(b) || lo(a) === lo(b) || hi(a) === lo(b) || lo(a) === hi(b)) return Math.max(lo(a), lo(b)) < 6 ? 'The small cards often don’t matter, so you split the pot a lot.' : 'You share a card, so the better side card decides most of these.';
  return 'Two different hands with no pair are closer than most people think.'; };
let G = null;
const newG = () => { G = { i: 0, off: 0, list: mix(MATCH).slice(0, 8).map(m => { const [a, b] = Math.random() < .5 ? m : [m[1], m[0]], x = pickOne(ways(a)), y = pickOne(ways(b, x)); return { a, b, x: x.join(''), y: y.join('') }; }) }; };
pages.guess = () => { if (!G || G.i >= 8) newG(); drawG(); };
function drawG() {
  if (G.i >= 8) { const m = Math.round(G.off / 8); return render(felt(`${back()}<h1>You were off by ${m} point${m === 1 ? '' : 's'} on average</h1><p class="big">${m <= 5 ? 'That’s excellent.' : m <= 10 ? 'That’s good enough to make the right decision most of the time.' : 'These four rules will get you close every time.'}</p>${rules}<div class="nav"><button class="btn go" data-act="guess-new">Play again</button><a class="btn" href="#practice">All practice</a></div>`), 'Guess the odds'); }
  const r = G.list[G.i];
  render(felt(`<div style="margin-bottom:6px">Guess the odds. Round ${G.i + 1} of 8</div><h1>Both players are all in before the flop</h1><div class="hands"><div><b>Your hand</b>${cards(r.x)}</div><div><b>Opponent</b>${cards(r.y)}</div></div>`) + `<section class="in pad"><label class="slide"><span>How often do you win? <output id="gv">${r.g ?? 50}</output>%</span><input type="range" id="gr" min="0" max="100" value="${r.g ?? 50}" ${r.t ? 'disabled' : ''}></label>${r.t ? `<div class="say-why stack" role="status"><h3>${Math.abs(r.g - r.t) <= 5 ? 'Very close' : Math.abs(r.g - r.t) <= 12 ? 'Not bad' : 'Surprised?'}</h3><p class="big">You win about <b>${Math.round(r.t)}%</b> of the time. You said ${r.g}%.</p><p class="big">${TIP([r.a, r.b])}</p></div><div class="nav"><button class="btn go" data-act="guess-next">Next</button></div>` : '<div class="nav"><button class="btn go" data-act="guess-ok">That’s my guess</button></div>'}</section>`, 'Guess the odds');
}
const rules = '<div class="rules"><p><b>Big pair against a smaller pair:</b> about 80%</p><p><b>Pair against two higher cards:</b> about 55%</p><p><b>Same high card, better side card:</b> about 70 to 75%</p><p><b>Two higher cards against two lower:</b> about 60 to 65%</p></div>';
document.addEventListener('input', e => { if (e.target.id === 'gr') $('gv').textContent = e.target.value; });
acts['guess-ok'] = () => { const r = G.list[G.i]; r.g = +$('gr').value; r.t = equity([r.x, r.y], '', 60000)[0]; G.off += Math.abs(r.g - r.t); drawG(); };
acts['guess-next'] = () => { G.i++; drawG(); top(); };
acts['guess-new'] = () => { newG(); drawG(); top(); };

// ---------- Who's ahead / is the call worth it ----------
const num = i => { const v = parseFloat(($(i) || {}).value); return v > 0 && v < 1e9 ? v : 0; };
let money = { pot: 100, bet: 50, outs: 9 };
pages.ahead = () => {
  pad([{ k: 'me', n: 2, label: 'Your hand' }, { k: 'opp', n: 2, label: 'His hand' }, { k: 'bd', n: 5, label: 'Board' }], drawAhead);
  render(felt(back() + '<h1>Who’s ahead?</h1><p class="big">Put in both hands. Add the board if there is one.</p>') + `<section class="in pad">${App.padHtml()}<div id="ah" class="result" aria-live="polite"></div></section>
  <section class="felt"><div class="in stack"><h2>Is the call worth it?</h2><p class="big">Type in the pot before his bet, and what he bet.</p><div class="three"><label>Pot<input id="mp" inputmode="decimal" value="${money.pot}"></label><label>His bet<input id="mb" inputmode="decimal" value="${money.bet}"></label><label>Cards that help you<input id="mo" inputmode="numeric" value="${money.outs}"></label></div><div id="mr" aria-live="polite" class="stack"></div></div></section>
  <section class="in pad"><h2>Learn these six and skip the math</h2><table class="six"><thead><tr><th>He bets</th><th>You need to win</th><th>If you bluff that much, it must work</th></tr></thead><tbody>${[['A quarter of the pot', .25], ['A third', 1 / 3], ['Half', .5], ['Two-thirds', 2 / 3], ['The whole pot', 1], ['Twice the pot', 2]].map(([n, b]) => `<tr><th scope="row">${n}</th><td>${Math.round(b / (1 + 2 * b) * 100)}%</td><td>${Math.round(b / (1 + b) * 100)}%</td></tr>`).join('')}</tbody></table></section>`, 'Who’s ahead?');
  drawAhead(); drawMoney();
};
function drawAhead() {
  const me = App.padCards('me'), opp = App.padCards('opp'), bd = App.padCards('bd'), n = bd.length / 2, el = $('ah'); if (!el) return;
  if (me.length < 4 || opp.length < 4) return el.innerHTML = '';
  if (n === 1 || n === 2) return el.innerHTML = '<p class="big">Finish the flop: it’s three cards.</p>';
  const w = equity([me, opp], bd), now = n ? Math.sign(Poker.cmp(best(me + bd), best(opp + bd))) : null;
  el.innerHTML = `<div class="vs"><i style="width:${w[0]}%"></i></div><p class="big"><b>You ${Math.round(w[0])}%, him ${Math.round(w[1])}%.</b> ${n === 5 ? (now > 0 ? 'You win.' : now < 0 ? 'He wins.' : 'You split the pot.') : n ? (now > 0 ? 'You’re ahead right now.' : now < 0 ? 'He’s ahead right now.' : 'You’re tied right now.') : ''} ${n ? `You have ${Poker.describe(best(me + bd))}. He has ${Poker.describe(best(opp + bd))}.` : ''}</p>`;
}
function drawMoney() {
  const el = $('mr'); if (!el) return; const pot = num('mp'), bet = num('mb'), outs = Math.min(20, Math.floor(num('mo'))); money = { pot: $('mp').value, bet: $('mb').value, outs: $('mo').value };
  if (!pot || !bet) return el.innerHTML = '<p>Fill in the pot and his bet.</p>';
  const need = bet / (pot + 2 * bet) * 100, one = outs / 46 * 100, two = (1 - (47 - outs) / 47 * (46 - outs) / 46) * 100, $$ = v => '$' + Math.round(v).toLocaleString('en-US');
  el.innerHTML = `<p class="big">You pay ${$$(bet)} for a final pot of ${$$(pot + 2 * bet)}. <b>You need to win about ${Math.round(need)}% of the time.</b></p>${outs ? `<p class="big">With ${outs} helpful card${outs > 1 ? 's' : ''}, the next card gets you there about ${Math.round(one)}% of the time. ${one >= need ? '<b>Calling makes sense.</b>' : `<b>On its own, that’s not enough.</b> ${two >= need ? `If one of you is all in, you see both cards for this price and hit about ${Math.round(two)}%, which is enough.` : 'You’d need to win a lot more later when you hit.'}`}</p>` : ''}`;
}
document.addEventListener('input', e => { if (['mp', 'mb', 'mo'].includes(e.target.id)) drawMoney(); });

// ---------- How often does that happen? ----------
const FREQ = [['Before the flop', 'At about 30 hands an hour', [['Any pair', '1 in 17', 'about twice an hour'], ['Two cards 10 or higher', '1 in 7', 'about four times an hour'], ['Two cards of the same suit', '1 in 4', 'about seven times an hour'], ['Two cards next to each other in rank, like 9-8', '1 in 6', 'about five times an hour'], ['Next to each other and the same suit', '1 in 26', 'about once an hour'], ['Ace-king', '1 in 83', 'about every 3 hours'], ['Aces, kings or queens', '1 in 74', 'about every 2½ hours'], ['Aces', '1 in 221', 'about every 7 hours']]],
  ['On the flop', '', [['Your pair hits a third one', '1 in 8½', '12%'], ['Your two different cards make a pair or better', '1 in 3', '32%'], ['Two suited cards get a flush draw', '1 in 9', '11%'], ['Two suited cards make a flush', '1 in 119', 'under 1%']]],
  ['From the flop to the river', 'If you see both cards', [['Flush draw gets there', '1 in 3', '35%'], ['Open-ended straight draw gets there', '1 in 3', '32%'], ['Inside straight draw gets there', '1 in 6', '17%'], ['Three of a kind becomes a full house or better', '1 in 3', '33%']]],
  ['Bad nights', '', [['Three hours without aces, kings or queens', '3 in 10', 'normal'], ['An 80% favorite loses', '1 in 5', 'normal'], ['It happens twice in a row', '1 in 25', 'it will happen to you'], ['You’re an 80% favorite five times and lose at least once', '2 in 3', 'expected']]]];
pages.odds = () => render(felt(back() + '<h1>How often does that happen?</h1><p class="big">You don’t have to memorize these. Knowing them roughly keeps you calm.</p>') + `<section class="in pad">${FREQ.map(([n, s, l]) => `<h2 style="margin-top:20px">${n}</h2>${s ? `<p class="soft">${s}</p>` : ''}<table class="six freq"><tbody>${l.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`).join('')}</section>`, 'How often does that happen?');

// ---------- What could he have? ----------
const SPOTS = [{ me: 'KhQh', bd: 'Qc7s2d' }, { me: '9s9h', bd: 'Ac7d2s' }, { me: 'AsKd', bd: 'Kh8h4c' }, { me: 'JcTc', bd: 'Js9d5h' }, { me: 'AdAc', bd: 'Td9d6s' }];
const LOOSE = { tight: ['Very careful', C.ALL.filter(h => C.OPEN.U1.has(h))], normal: ['Average', C.ALL.filter(h => C.OPEN.BTN.has(h) || h === 'A9o')], loose: ['Plays almost anything', C.ALL.filter(h => { const a = Poker.R.indexOf(h[0]), b = Poker.R.indexOf(h[1]), s = h[2] === 's'; return h.length === 2 || a === 12 || (s ? a >= 9 || a - b <= 3 : a + b >= 15 && b >= 5 || a - b === 1 && b >= 4); })] };
const KIND = [['strong', 'Two pair or better'], ['top', 'Top pair or a bigger pair'], ['pair', 'A smaller pair'], ['draw', 'A flush or straight draw'], ['none', 'Nothing yet']];
let H = { n: 0, who: 'normal', on: { strong: 1, top: 1, pair: 1, draw: 1, none: 1 } };
function kindOf(c, flop) {
  const v = best([...c, ...flop]), R = Poker.R, hi = Math.max(...flop.map(x => R.indexOf(x[0])));
  if (v[0] >= 2) return 'strong'; // no board pairs in these spots
  const suit = [...'shdc'].some(s => [...c, ...flop].filter(x => x[1] === s).length === 4);
  if (v[0] === 1) return v[1] >= hi ? 'top' : suit ? 'draw' : 'pair';
  return suit || Poker.outsOf(c, flop).length >= 8 ? 'draw' : 'none';
}
const memo = {};
function sortHands() {
  const k = H.n + H.who; if (memo[k]) return memo[k];
  const s = SPOTS[H.n], flop = sp(s.bd), dead = [...sp(s.me), ...flop], mine = best(s.me + s.bd), out = {};
  KIND.forEach(([t]) => out[t] = { n: 0, w: 0, beat: 0 });
  for (const h of LOOSE[H.who][1]) for (const c of ways(h, dead)) { const g = out[kindOf(c, flop)]; g.n++; g.w += equity([s.me, c.join('')], s.bd)[0]; if (Poker.cmp(best([...c, ...flop]), mine) > 0) g.beat++; }
  return memo[k] = out;
}
pages.could = () => {
  const s = SPOTS[H.n], g = sortHands(), on = KIND.filter(([k]) => H.on[k]), tot = on.reduce((a, [k]) => a + g[k].n, 0), all = KIND.reduce((a, [k]) => a + g[k].n, 0), w = tot ? on.reduce((a, [k]) => a + g[k].w, 0) / tot : 0, beat = on.reduce((a, [k]) => a + g[k].beat, 0);
  render(felt(back() + `<h1>What could he have?</h1><p class="big">He called your raise, and here’s the flop. Start with everything he could have, then cross off what doesn’t fit.</p><div class="hands"><div><b>Your hand</b>${cards(s.me)}</div><div><b>Flop</b>${cards(s.bd)}</div></div>`) + `<section class="in pad"><h2>1. What kind of player is he?</h2>${pills('could-who', Object.entries(LOOSE).map(([k, v]) => [k, v[0]]), H.who, 'Kind of player')}
  <h2 style="margin-top:26px">2. What did he do on the flop?</h2><div class="pills"><button data-act="could-did" data-v="call">He called my bet</button><button data-act="could-did" data-v="raise">He raised my bet</button><button data-act="could-did" data-v="all">Nothing yet</button></div>
  <h2 style="margin-top:26px">3. Cross off what doesn’t fit</h2><p class="soft" style="margin-top:4px">Play it back. Would he really have played each of these this way? The numbers are how many ways he can have it.</p><div class="kinds">${KIND.map(([k, t]) => `<button data-act="could-kind" data-v="${k}" aria-pressed="${!!H.on[k]}"><b>${t}</b><span>${g[k].n} ways</span><i style="width:${all ? g[k].n / all * 100 : 0}%"></i></button>`).join('')}</div>
  <div class="result" aria-live="polite">${tot ? `<p class="big"><b>You’ll win about ${Math.round(w)}% of the time</b> against what’s left. Right now ${beat} of those ${tot} hands ${beat === 1 ? 'has' : 'have'} you beat.</p><p>${w >= 65 ? 'You’re in good shape. Bet and let worse hands pay you.' : w >= 45 ? 'It’s close. Keep the pot small and watch what he does next.' : w >= 30 ? 'You’re behind most of what’s left. One small call at most.' : 'Nearly everything left has you in trouble. This is a fold against a bet.'}</p>` : '<p class="big">You crossed off everything. He has something, so put one back.</p>'}</div>
  <div class="nav"><button class="btn go" data-act="could-next">Try another flop</button></div></section>`, 'What could he have?');
};
const redo = q => { pages.could(); const b = q && document.querySelector(q); if (b) b.focus({ preventScroll: true }); };
acts['could-who'] = v => { H.who = v; redo(`[data-act="could-who"][data-v="${v}"]`); };
acts['could-kind'] = v => { H.on[v] = !H.on[v]; redo(`[data-act="could-kind"][data-v="${v}"]`); };
acts['could-did'] = v => { H.on = v === 'all' ? { strong: 1, top: 1, pair: 1, draw: 1, none: 1 } : v === 'call' ? { top: 1, pair: 1, draw: 1, strong: 1 } : { strong: 1, draw: H.who === 'tight' ? 0 : 1 }; redo(`[data-act="could-did"][data-v="${v}"]`); };
acts['could-next'] = () => { H = { ...H, n: (H.n + 1) % SPOTS.length, on: { strong: 1, top: 1, pair: 1, draw: 1, none: 1 } }; pages.could(); top(); };

// ---------- What should I do on this flop? ----------
const ASK = [['last', 'Do you act last?', [['y', 'Yes'], ['n', 'No']]], ['one', 'How many opponents?', [['y', 'Just one'], ['n', 'Two or more']]], ['me', 'Did you raise before the flop?', [['y', 'Yes'], ['n', 'No']]], ['wet', 'Are straight or flush draws possible?', [['y', 'Yes'], ['n', 'Not really']]], ['h', 'How strong is your hand?', [['s', 'Two pair or better'], ['t', 'Top pair or a bigger pair'], ['m', 'A smaller pair'], ['d', 'A strong draw'], ['x', 'Nothing']]], ['b', 'Has anyone bet?', [['n', 'No'], ['b', 'One bet'], ['r', 'A bet and a raise']]]];
let F = {};
App.ASK = ASK;
App.advise = advise;
function advise({ last, one, me, wet, h, b }) {
  if (b === 'r') return h === 's' ? ['Raise', 'Two people like this flop and you have a big hand. Get the money in now.'] : h === 'd' ? ['Check the price, then usually fold', 'You’d be paying a lot, and someone could raise again. Call only if the pot is big and your draw is to the best hand.'] : ['Fold', 'A bet and a raise means real strength. One pair, or less, isn’t enough here.'];
  if (b === 'b') {
    if (h === 's') return ['Raise to about three times his bet', wet === 'y' ? 'Charge the draws while you’re ahead.' : 'He bet, so he has something. Start building the pot now.'];
    if (h === 't') return one === 'y' ? ['Call', 'You’re often ahead, but a raise mostly gets called by better hands. See what he does on the next card.'] : ['Call once, and be careful', 'In a crowd, one pair is worth less. If someone raises or keeps betting big, let it go.'];
    if (h === 'm') return one === 'y' ? ['Call a small bet, fold to a big one', 'You might be ahead, but you don’t want a big pot with this.'] : ['Fold', 'With this many people in, somebody has you beat.'];
    if (h === 'd') return ['Call if the price is right', 'With 9 cards that help you, the next card gets you there about 1 time in 5. A half-pot bet or less is usually fine if he has money behind to pay you.'];
    return ['Fold', 'You missed and someone bet. It costs nothing to wait for a better one.'];
  }
  if (h === 's') return me === 'n' && last === 'n' ? ['Check, then raise when he bets', 'The player who raised before the flop will usually bet for you. If you think he won’t, bet it yourself.'] : [wet === 'y' ? 'Bet big, close to the whole pot' : 'Bet about two-thirds of the pot', wet === 'y' ? 'Make anyone who’s drawing pay.' : 'Don’t slow-play. Pots don’t build themselves.'];
  if (h === 't') return me === 'n' && last === 'n' ? ['Check and call', 'Let the raiser bet. You keep the pot reasonable and he may bluff.'] : [one === 'y' ? 'Bet about half to two-thirds of the pot' : 'Bet about two-thirds of the pot', 'Worse pairs will pay you. If someone raises, slow down and ask what you beat.'];
  if (h === 'm') return ['Check', 'If you bet, better hands call and worse ones fold. This hand wants a cheap showdown.'];
  if (h === 'd') return one === 'y' && me === 'y' ? ['Bet about half the pot', 'You can win two ways: he folds now, or you hit later.'] : ['Check', last === 'y' ? 'Take the free card. If you hit it, then bet.' : 'See what they do. If the price is good, you can call.'];
  return one === 'y' && me === 'y' && wet === 'n' ? ['Bet about half the pot once, then stop', 'You raised, he checked, and most flops miss most people. If he calls, he has something.'] : ['Check and let it go', one === 'n' ? 'You can’t bluff a crowd.' : 'This isn’t a pot worth fighting for.'];
}
pages.flop = () => {
  const done = ASK.every(([k]) => F[k]), a = done && advise(F);
  render(felt(back() + '<h1>What should I do on this flop?</h1><p class="big">Think of a hand you played, or make one up. Tap six answers.</p>') + `<section class="in pad">${ASK.map(([k, q, o]) => `<h3 style="margin-top:18px">${q}</h3>${pills('flop-' + k, o, F[k], q)}`).join('')}<div class="result" id="fr" aria-live="polite">${a ? `<h2>${a[0]}</h2><p class="big">${a[1]}</p>` : '<p class="soft">Your suggestion shows up here.</p>'}</div>${a ? '<div class="nav"><button class="btn" data-act="flop-clear">Start over</button></div>' : ''}<p class="soft" style="margin-top:16px">For practice and for going over hands later. Card rooms don’t allow help from a phone during a hand.</p></section>`, 'What should I do on this flop?');
};
ASK.forEach(([k]) => acts['flop-' + k] = v => { F[k] = v; pages.flop(); document.querySelector(`[data-act="flop-${k}"][data-v="${v}"]`).focus({ preventScroll: true }); if (ASK.every(([x]) => F[x])) $('fr').scrollIntoView({ block: 'nearest' }); });
acts['flop-clear'] = () => { F = {}; pages.flop(); top(); };

// ---------- yes/no checklists ----------
function checklist(id, title, intro, qs, verdict) {
  let A = {};
  pages[id] = () => { const n = qs.filter((_, i) => A[i]).length;
    render(felt(back() + `<h1>${title}</h1><p class="big">${intro}</p>`) + `<section class="in pad">${qs.map((q, i) => `<h3 style="margin-top:18px">${q[0]}</h3>${pills(`${id}-${i}`, [['y', 'Yes'], ['n', 'No']], A[i], q[0])}${A[i] === 'n' ? `<p class="soft" style="margin-top:8px">${q[1]}</p>` : ''}`).join('')}<div class="result" aria-live="polite">${n === qs.length ? verdict(A) : `<p class="soft">${n} of ${qs.length} answered.</p>`}</div>${n ? `<div class="nav"><button class="btn" data-act="${id}-clear">Start over</button></div>` : ''}</section>`, title); };
  qs.forEach((_, i) => acts[`${id}-${i}`] = v => { A[i] = v; pages[id](); document.querySelector(`[data-act="${id}-${i}"][data-v="${v}"]`).focus({ preventScroll: true }); });
  acts[id + '-clear'] = () => { A = {}; pages[id](); top(); };
}
checklist('bluff', 'Should I bluff?', 'Answer honestly. Most bluffs that fail had a “no” in here somewhere.', [
  ['Can this player fold?', 'Then stop here. You can’t bluff someone who always calls.'],
  ['Is it just one opponent?', 'Every extra player is one more person who may have something.'],
  ['Does your story make sense?', 'If you’d play a real hand differently, he’ll notice.'],
  ['Is it true that you can’t win by checking?', 'If your hand might be the best one, check and find out for free.'],
  ['Does he have enough chips left to be worried?', 'If he’s nearly all in already, he’ll call.']],
  A => { const no = Object.values(A).filter(x => x === 'n').length; return A[0] === 'n' ? '<h2>No</h2><p class="big">He doesn’t fold. Save your money for when you have a hand.</p>' : no === 0 ? '<h2>It’s a reasonable spot</h2><p class="big">Bet the amount you’d bet with a real hand. A half-pot bluff has to work about 1 time in 3.</p>' : no === 1 ? '<h2>Probably not</h2><p class="big">You have one good reason to give up. That’s usually enough.</p>' : '<h2>No</h2><p class="big">Too many things have to go right. Check and wait for a better spot.</p>'; });
checklist('ready', 'Ready to play?', 'Six questions before you sit down. Nobody sees your answers.', [
  ['Can you lose everything you’re bringing and be fine?', 'Then bring less, or don’t play tonight. This is the one that matters most.'],
  ['Are you rested?', 'Tired players call too much. A short session may be better.'],
  ['Are you in a decent mood?', 'If you’re angry or upset about something, poker usually makes it worse.'],
  ['Do you know when you’ll stop?', 'Pick a time now. It’s much harder to pick one later.'],
  ['Do you have one thing to work on tonight?', 'Pick one under “My game.” It gives you something to win even on a losing night.'],
  ['Are you playing because you want to, not to win money back?', 'Trying to get even is the most expensive way to play. If it’s hard to stop, free help is at 1-800-MY-RESET.']],
  A => A[0] === 'n' || A[5] === 'n' ? '<h2>Not tonight</h2><p class="big">The game will be there tomorrow. Do some practice hands here instead.</p>' : Object.values(A).filter(x => x === 'n').length > 1 ? '<h2>Think about waiting</h2><p class="big">You’d be starting with a few things against you. If you go, keep it short.</p>' : '<h2>You’re ready</h2><p class="big">Play your normal game and enjoy it.</p>');

// ---------- What gear am I in? ----------
let gear = { chips: '24,000', bb: '1,000' };
const GEARS = [[60, 'Patient', 'You have lots of time. Play your normal hands, and don’t lose a big pot with one pair. Raise to about 2½ big blinds.'], [30, 'Steady', 'You can still raise, call and fold. Raise to a little over 2 big blinds, and win a pot without a fight each time around.'], [15, 'Watchful', 'Every call hurts now. Skip small pairs and suited neighbors unless you’re raising. Look at who’s behind you before you raise.'], [0, 'Go or fold', 'Under about 10, go all in or fold. From 10 to 15, go all in with your good hands and don’t just call. It works best when everyone has folded to you.']];
pages.gear = () => { render(felt(back() + `<h1>What gear am I in?</h1><p class="big">For tournaments. Type in your chips and the big blind.</p><div class="three"><label>My chips<input id="gc" inputmode="numeric" value="${gear.chips}"></label><label>Big blind<input id="gb" inputmode="numeric" value="${gear.bb}"></label></div>`) + '<section class="in pad" id="go2" aria-live="polite"></section>', 'What gear am I in?'); drawGear(); };
function drawGear() {
  const n = i => parseFloat($(i).value.replace(/[^\d.]/g, '')) || 0, c = n('gc'), b = n('gb'), el = $('go2'); gear = { chips: $('gc').value, bb: $('gb').value };
  if (!c || !b) return el.innerHTML = '<p class="big">Fill in both numbers.</p>';
  const x = c / b, g = GEARS.find(k => x >= k[0]);
  el.innerHTML = `<h2>${x >= 10 ? Math.floor(x) : Math.round(x * 10) / 10} big blinds: ${g[1]}</h2><p class="big" style="margin-top:8px">${g[2]}</p><div class="gears">${[...GEARS].reverse().map(k => `<div class="${k === g ? 'on' : ''}"><b>${k[1]}</b><span>${k[0] === 60 ? '60 or more' : k[0] === 30 ? '30 to 60' : k[0] === 15 ? '15 to 30' : 'Under 15'}</span></div>`).join('')}</div>`;
}
document.addEventListener('input', e => { if (['gc', 'gb'].includes(e.target.id)) drawGear(); });

// ---------- Watch the table ----------
let W = null;
function newWatch() {
  const seats = mix([1, 2, 3, 4, 5]), [station, wild, nit, plain, bluffed] = seats, N = s => `Seat ${s}`, stacks = mix([180, 240, 310, 420, 650]);
  const ev = mix([`${N(station)} calls $15 before the flop.`, `${N(wild)} raises to $20.`, `${N(plain)} folds.`, `${N(station)} calls again on the flop.`, `${N(wild)} raises to $25.`, `${N(bluffed)} bets the river, gets called, and shows nothing.`, `${N(wild)} re-raises to $60.`, `${N(station)} calls a big bet and shows a pair of fours.`, `${N(plain)} raises, everyone folds.`]);
  ev.splice(4 + rnd(4), 0, `${N(nit)} folds again. He hasn’t played a hand all night.`);
  const order = [1, 2, 3, 4, 5], q = (v, qq, right, e) => ({ v, q: qq, o: [N(right), ...order.filter(x => x !== right).map(N)], keep: order.map(N), e });
  const big = 1 + stacks.indexOf(650);
  W = { i: 0, ev, stacks, qs: [q('Think back over those ten things.', 'Who calls too much?', station, 'Three calls, and the last one with only a pair of fours. Bet your good hands and never bluff him.'), q('Someone kept putting in raises.', 'Who raises with a lot of hands?', wild, 'Three raises in ten things. He can’t have a great hand every time. Wait for a good one and let him bet.'),
    { v: `${N(nit)} raises to $20. It’s his first hand all night.`, me: 'AsJd', q: 'What do you do?', o: ['Fold', 'Call $20', 'Re-raise to $60'], e: 'He folded everything until now. When the quiet one wakes up, believe him.' },
    { v: `${N(bluffed)} showed a bluff one time.`, q: 'What do you know about him?', o: ['Not much yet. Once isn’t a pattern', 'He always bluffs', 'He never has a hand'], e: 'Keep watching. Two or three times starts to mean something.' },
    q('Chips matter too.', 'Who had the most chips?', big, `Seat ${big} had $650. Know who can take everything you have before you’re in a hand with him.`)] };
}
pages.watch = () => { if (App.running('watch')) return drawRun(); if (!W || W.i > W.ev.length) newWatch(); drawWatch(); };
function drawWatch() {
  const w = W;
  render(felt(back() + `<h1>Watch the table</h1><p class="big">You folded, so now’s the time to look around. Ten things will happen. Then five questions.</p><div class="seats5">${w.stacks.map((s, i) => `<div class="${w.i && w.ev[w.i - 1].startsWith(`Seat ${i + 1} `) ? 'on' : ''}"><b>Seat ${i + 1}</b><span>$${s}</span></div>`).join('')}</div>`) + `<section class="in pad"><p class="saw" aria-live="polite">${w.i ? w.ev[w.i - 1] : 'Look at the chips first. Ready?'}</p><p class="soft">${w.i} of ${w.ev.length}</p><div class="nav"><button class="btn go" id="wn" data-act="watch-next">${w.i < w.ev.length ? (w.i ? 'What’s next?' : 'Start watching') : 'I’m ready for the questions'}</button></div></section>`, 'Watch the table');
}
acts['watch-next'] = () => { if (W.i < W.ev.length) { W.i++; drawWatch(); $('wn').focus({ preventScroll: true }); } else { start({ page: 'watch', id: 'watch', title: 'Watch the table', qs: W.qs, again: () => { Run = null; newWatch(); App.go('watch'); }, word: () => 'At a real table, the hands you’re not in are the best time to learn.' }); drawRun(); top(); } };
{ const old = acts['run-again']; acts['run-again'] = () => { if (Run.page === 'watch' || Run.page === 'drill') { Run.again(); return top(); } old(); }; }

// ---------- pocket cards ----------
pages.cards = () => render(`<div class="noprint">${felt(back() + '<h1>Pocket cards</h1><p class="big">Three short lists. Read them before you play. Print them if you like.</p><div class="nav"><button class="btn" data-act="print">Print</button></div>')}</div><section class="in pad pocket"><div><h2>Before you put chips in</h2><ol><li>Why am I betting? For value (a worse hand calls), as a bluff (a better hand folds), or as a semi-bluff (a draw that can win either way).</li><li>What happened before me?</li><li>Where am I sitting?</li><li>How big is the pot?</li><li>How many chips do we both have?</li><li>How much? About two-thirds of the pot is a good start.</li></ol></div><div><h2>Who is he, and what do I do?</h2><table class="six"><tbody><tr><th>Plays a lot, mostly calls</th><td>Bet your good hands. Believe him when he raises.</td></tr><tr><th>Plays a lot, bets everything</th><td>Wait for a good hand and let him bet.</td></tr><tr><th>Plays little, mostly calls</th><td>Take his blinds. Fold when he wakes up.</td></tr><tr><th>Plays little, bets hard</th><td>Don’t pay him off with one so-so pair.</td></tr><tr><th>Plays well</th><td>Stay out of his way.</td></tr></tbody></table></div><div><h2>Before a big decision</h2><ol><li>Take a breath.</li><li>Count the pot.</li><li>Play it back. What would he do this with?</li><li>What do I actually beat?</li><li>Then decide, and don’t look back.</li></ol></div></section>`, 'Pocket cards');
}
