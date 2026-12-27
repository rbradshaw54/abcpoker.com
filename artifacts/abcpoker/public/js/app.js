// The site's pages and behavior. Content lives in the content-*.js files.
{
const $ = i => document.getElementById(i), { mix, sp } = Poker, NAME = 'abcPoker';
globalThis.App = { pages: {}, acts: {} };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const SUIT = { s: ['♠', 'spades'], h: ['♥', 'hearts'], d: ['♦', 'diamonds'], c: ['♣', 'clubs'] };
const card = (c, hot = []) => { const r = c[0] === 'T' ? '10' : c[0]; return `<div class="c ${'hd'.includes(c[1]) ? 'r' : ''} ${hot.includes(c) ? 'hot' : ''}" role="img" aria-label="${r} of ${SUIT[c[1]][1]}"><span>${r}</span><span>${SUIT[c[1]][0]}</span></div>`; };
const cards = s => `<div class="row">${sp(s).map(c => card(c)).join('')}</div>`;
const chip = (c, on) => {
  const art = c.ph && BADGE_ART[c.id]; // classes get a picture; phase badges keep the star
  const n = art ? '' : c.ph ? CLASSES.filter(x => x.ph === c.ph).indexOf(c) + 1 : '★';
  return `<span class="chip p${c.ph || c.n} ${on ? '' : 'off'}" data-n="${n}">${art ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>` : ''}</span>`;
};

// ---------- accounts and progress ----------
const fresh = () => ({ passed: {}, stories: {}, tests: [], x: {} });
let server = false, user = null, P = fresh();
const KEY = 'poker-progress';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const writeLocal = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
async function api(method, url, body) {
  let r;
  try { r = await fetch('api/' + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }); }
  catch { return { error: 'Can’t reach the site right now. Check your connection and try again.', offline: true }; }
  try { return await r.json(); } catch { return { error: 'Something went wrong. Please try again.', offline: true }; }
}
async function save() {
  if (!user) return writeLocal(P);
  const r = await api('PUT', 'progress', { progress: P });
  if (r.progress) { const mine = P.x || {}; P = r.progress; P.x = P.x || {}; for (const k in mine) if (!P.x[k] || mine[k].at > P.x[k].at) P.x[k] = mine[k]; }
  else { writeLocal(P); toast('Your progress is saved on this device for now. We’ll try again next time.'); }
}
async function signedIn(r) {
  user = r.user; P = { ...fresh(), ...r.progress };
  const guest = readLocal();
  if (guest) { const m = await api('PUT', 'progress', { progress: guest }); if (m.progress) { P = m.progress; writeLocal(null); } }
  nav();
}
// Small saved things: the weekly goal, the game plan, the drill level and so on
const getX = (k, none) => P.x && P.x[k] ? P.x[k].v : none;
let later; const setX = (k, v) => { P.x = P.x || {}; P.x[k] = { at: Date.now(), v }; if (!user) return writeLocal(P); clearTimeout(later); later = setTimeout(save, 700); };
const toast = t => { $('note').textContent = t; $('note').hidden = !t; };

// ---------- levels and phases ----------
const AREAS = ['Table talk', 'Starting hands and position', 'Reading the board', 'Bets and odds'], AREA_CLASS = ['talk', 'start', 'flop', 'price'];
const YEARS = ['I’m just starting', 'Less than 1 year', '1 to 5 years', '5 to 10 years', 'More than 10 years'];
const LEVELS = [['New', 0, 'You’re at the start, which is the best time to build good habits.'], ['Novice', 6, 'You know the basics. Filling a few gaps will help you quickly.'], ['Experienced', 10, 'You know your way around the table. A weak spot or two is holding you back.'], ['Advanced', 14, 'You have strong fundamentals and can follow most poker conversations.'], ['Expert', 18, 'You know the fundamentals cold. Only results at the table can show more than this.']];
const levelOf = n => LEVELS.reduce((r, l, i) => n >= l[1] ? i : r, 0), PLACE = [1, 1, 2, 3, 3];
const phaseDone = n => CLASSES.filter(c => c.ph === n).every(c => P.passed[c.id]);
const placed = () => P.tests.reduce((m, t) => Math.max(m, PLACE[levelOf(t.n)]), 1);
const open = n => n === 4 || n <= placed() || phaseDone(n - 1); // WSOP Prep is open to everyone
const locked = c => server && !user && c.id !== CLASSES[0].id;
const nextClass = () => { const left = CLASSES.filter(c => open(c.ph) && !P.passed[c.id]); return left.find(c => c.ph >= placed() && c.ph < 4) || left[0]; };
const phName = p => p.n === 4 ? p.name : `Phase ${p.n}: ${p.name}`;

// ---------- shared pieces ----------
function render(html, title) { $('app').innerHTML = html; document.title = title ? `${title} | ${NAME}` : NAME; }
function top() { scrollTo(0, 0); const h = document.querySelector('main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
const PRACTICE = ['weak', 'practice', 'chart', 'drill', 'quiz', 'guess', 'odds', 'ahead', 'could', 'flop', 'bluff', 'gear', 'ready', 'watch', 'cards'], MINE = ['results', 'game', 'progress', 'notes', 'tonight', 'plan', 'goal', 'badnight'];
const isAdmin = () => !!(user && user.owner), LOGOUT = '<button type="button" id="navout">Log out</button>', ADMIN_PAGES = ['admin', 'owner', 'review', 'about', 'privacy', 'reset'];
function nav() {
  const h = location.hash.slice(1) || 'home', on = (...k) => k.some(x => h === x || h.startsWith(x + '-')) ? 'aria-current="page"' : '';
  // The admin account gets the admin tools only. Members get the learning menu.
  if (isAdmin() || (user && user.mustChange)) return void ($('nav').innerHTML = LOGOUT);
  $('nav').innerHTML = `<a href="#classes" ${on('classes', 'class')}>Classes</a><a href="#practice" ${on(...PRACTICE)}>Practice</a><a href="#stories" ${on('stories', 'story')}>Hand stories</a><a href="#terms" ${on('terms')}>Poker terms</a><a href="#game" ${on(...MINE)}>My game</a><a href="#help" ${on('help')}>Quick help</a><a href="#ask" ${on('ask')}>Ask a question</a><a href="#wsop" ${on('wsop')}>WSOP news</a>` +
    (user ? LOGOUT : server ? `<a href="#signin" ${on('signin', 'signup')}>Log in</a>` : '');
}
const SEATS = ['UTG', 'U1', 'U2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'], SEAT_LABEL = { UTG: '1st', SB: 'SB', BB: 'BB', BTN: '' };
function ring(s) {
  const watching = s.y === 'watch', me = watching ? 6 : SEATS.indexOf(s.y), blind = s.t ? { SB: 'Small blind', BB: 'Big blind' } : { SB: 'Small blind, $1', BB: 'Big blind, $3' };
  return `<div class="ring">${SEATS.map((k, i) => {
    const a = (90 + ((i - me + 9) % 9) * 40) * Math.PI / 180, x = 50 + 40 * Math.cos(a), y = 47 + 38 * Math.sin(a), did = s.a[k], you = !watching && i === me, before = watching ? !did && i < 7 : i < me;
    const text = you ? (blind[k] || (k === 'BTN' ? 'Button' : k === 'UTG' ? 'First to act' : '')) : did || (before ? 'Folds' : blind[k] || '');
    return `<div class="st ${you ? 'you' : did && did !== 'Folds' ? 'did' : before || did === 'Folds' ? 'fold' : ''}" style="left:${x}%;top:${y}%"><b>${you ? 'You' : SEAT_LABEL[k] || ''}</b>${k === 'BTN' ? '<span class="d">D</span>' : ''}<span>${text}</span></div>`;
  }).join('')}</div>`;
}
const spot = x => { const h = x.me || x.bd || x.opp ? `<div class="hands">${x.me ? `<div><b>Your hand</b>${cards(x.me)}</div>` : ''}${x.opp ? `<div><b>Opponent</b>${cards(x.opp)}</div>` : ''}${x.bd ? `<div><b>Board</b>${cards(x.bd)}</div>` : ''}</div>` : ''; const top = `<h1>${x.v}</h1>${x.g ? `<p>${x.g}</p>` : ''}`; return x.s ? `<div class="spot two"><div class="stack">${top}${h}</div>${ring(x.s)}</div>` : `<div class="stack">${top}${h}</div>`; };
const optionList = (x, order, pick) => `<div class="ops">${order.map(j => `<button id="o${j}" data-o="${j}" ${pick != null ? 'aria-disabled="true"' : ''} class="${pick != null && j === 0 ? 'yes' : pick === j ? 'no' : ''}">${x.o[j]}</button>`).join('')}</div>`;
const shuffled = x => { const i = x.o.map((_, i) => i); return x.keep ? i.sort((a, b) => x.keep.indexOf(x.o[a]) - x.keep.indexOf(x.o[b])) : mix(i); };

// Table-talk questions come from the poker terms
function genTalk() {
  const pool = TERMS.filter(t => t[2]), t = pool[Math.floor(Math.random() * pool.length)];
  const wrong = mix(TERMS.filter(x => x !== t && x[4] === t[4])).slice(0, 3);
  while (wrong.length < 3) wrong.push(mix(TERMS.filter(x => x !== t && !wrong.includes(x)))[0]);
  return { id: t[0], v: `“${t[2]}”`, q: `What is the player talking about?`, o: [t[1], ...wrong.map(w => w[1])], e: `<b>${t[0]}:</b> ${t[1].charAt(0).toLowerCase() + t[1].slice(1)}.` };
}

// ---------- home ----------
let heroPick = null, heroOrder;
function home() {
  const x = CLASSES.find(c => c.id === 'position').qs[1], news = App.newest ? App.newest(3) : []; heroOrder = heroOrder || shuffled(x);
  const n = nextClass(), t = P.tests[P.tests.length - 1];
  const hero = user || t || Object.keys(P.passed).length
    ? `<div class="stack"><h1>${user ? `Welcome back, ${esc(user.name)}` : 'Welcome back'}</h1>${n ? `<p class="big">${t ? `Your level is ${LEVELS[levelOf(t.n)][0]}. ` : ''}Your next class is “${n.name}.”</p><div class="nav"><a class="btn go" href="#class-${n.id}">Start the class</a>${t ? '' : '<a class="btn" href="#test">Take the level test</a>'}</div>` : '<p class="big">You’ve passed every class. Take the test again and see how far you’ve come.</p><div class="nav"><a class="btn go" href="#test">Take the level test</a></div>'}</div>`
    : `<div class="stack"><h1>Learn poker by playing hands, not reading about them</h1><p class="big">No Limit Hold’em in plain English. Find your level, practice in 10-minute classes, and finally follow what everyone at the table is saying.</p><div class="nav"><a class="btn go" href="#test">Find my level</a><a class="btn" href="#class-${CLASSES[0].id}">I’m brand new</a></div></div>`;
  const weak = user && App.weakCount ? App.weakCount() : 0;
  render(`<section class="felt"><div class="in hero">${weak ? hero.replace(/<\/div>$/, `<p><a href="#weak">Review my weak spots (${weak})</a></p></div>`) : hero}<div><p style="font-weight:700">Try one: everyone has folded to you on the button.</p><p>$1/$3 cash game. $300 each. There’s $4 in the pot from the two blinds.</p><div style="margin:12px 0">${cards(x.me)}</div>${optionList(x, heroOrder, heroPick)}<p role="status" style="margin-top:12px;min-height:54px">${heroPick == null ? '' : (heroPick === 0 ? '<b>Right.</b> ' : '<b>Not quite.</b> ') + x.e}</p></div></div></section>
  <section class="in pad"><div class="path">
   <div><h2>Take the level test</h2><p>20 questions, about 10 minutes. You’ll see your level and your weak spot, and you’ll start in the right place.</p><a href="#test">Take the test</a></div>
   <div><h2>Practice in classes</h2><p>You play a hand first, then find out why. Any hand you miss comes back. Pass the check and earn a badge.</p><a href="#classes">See all ${CLASSES.length} classes</a></div>
   <div><h2>Follow the talk</h2><p>Tap through hands told the way players really tell them, or type in something you heard and get it in plain English.</p><a href="#stories">Hand stories</a><a href="#terms">Poker terms</a></div>
  </div></section>
  ${news.length ? `<section class="in" style="padding-bottom:clamp(24px,4vw,48px)"><h2>New on the site</h2><div class="list" style="margin-top:12px">${news.map(App.newsRow).join('')}</div><p style="margin-top:14px"><a href="#new">See everything new</a></p></section>` : ''}
  <section class="felt"><div class="in hero"><div class="stack"><h2>Which hands should you play, and from which seat?</h2><p class="big">It comes down to six sentences. Tap a seat and see your hands light up, then practice until you don’t need the chart.</p><div class="nav"><a class="btn go" href="#chart">See the chart</a><a class="btn" href="#drill">Play or fold?</a></div></div><div class="stack"><h2>Before, during and after</h2><p class="big">Check that you’re ready to play, set one goal for the week, and keep a private notebook of your own hands.</p><div class="nav"><a class="btn" href="#practice">All the practice games</a><a class="btn" href="#game">My game</a></div></div></div></section>
  <section class="in pad"><h2>Three phases, plus WSOP Prep</h2>${PHASES.map(p => `<div class="phase phase-h" style="margin-top:18px"><div class="stack"><h3>${p.name}</h3><p>${p.about}</p></div><div class="earned" style="gap:6px;--w:62px">${chip(p, true).replace('class="chip', 'style="--w:62px" class="chip')}<b>${p.badge}</b></div></div>`).join('')}</section>`);
}

// ---------- class list ----------
function classes() {
  const n = nextClass();
  render(`<section class="felt"><div class="in stack"><h1>Classes</h1><p class="big">Each class takes about 10 minutes: six practice hands, then a four-question check. Get three right to earn the badge.</p>${P.tests.length ? '' : '<p>Already play? <a href="#test">Take the level test</a> and skip what you know.</p>'}</div></section>
  <section class="in pad">${PHASES.map(p => { const o = open(p.n), cl = CLASSES.filter(c => c.ph === p.n); return `<div class="phase"><div class="phase-h"><div class="stack"><h2>${phName(p)}</h2><p>${p.about}</p>${p.n === 4 ? '<p class="soft">This class isn’t connected with or endorsed by the World Series of Poker. Check wsop.com for current events, prices and rules.</p>' : ''}${o ? '' : `<p class="soft">Opens when you earn the ${PHASES[p.n - 2].badge} badge, or when the level test places you here.</p>`}</div></div><div class="cls">${cl.map(c => { const inner = `${chip(c, P.passed[c.id])}<span><b>${c.name}</b></span><span class="${n === c ? 'now' : 'soft'}">${P.passed[c.id] ? 'Passed' : !o ? 'Locked' : n === c ? 'Start here' : 'Start'}</span>`; return o ? `<a href="#class-${c.id}">${inner}</a>` : `<div>${inner}</div>`; }).join('')}</div></div>`; }).join('')}<p class="big" style="margin-top:28px">Like watching too? <a href="#learn">Where to learn more</a></p></section>`, 'Classes');
}

// ---------- one class ----------
let L = null;
const makers = { ...Poker, genTalk };
function newClass(c) {
  let qs;
  if (c.gen) {
    const seen = new Set(); qs = [];
    while (qs.length < 10) { const x = makers[c.gen[qs.length % c.gen.length]](), k = x.id || x.v + x.me + x.bd + x.q; if (seen.has(k)) continue; seen.add(k); qs.push(x); }
  } else qs = [...c.qs.slice(0, c.fix), ...mix(c.qs.slice(c.fix))];
  L = { c, prac: qs.slice(0, 6), check: qs.slice(6, 10), stage: 'prac', queue: [0, 1, 2, 3, 4, 5], done: 0, missed: 0, i: 0, right: 0, pick: null, idea: false };
  deal();
}
function deal() { L.x = L.stage === 'prac' ? L.prac[L.queue[0]] : L.check[L.i]; L.order = shuffled(L.x); L.pick = null; }
function classPage(id) {
  const c = CLASSES.find(x => x.id === id);
  if (!c || !open(c.ph)) return go('classes');
  if (locked(c)) return render(`<section class="felt"><div class="in stack"><h1>${c.name}</h1><p class="big">Create a free account to take this class. We’ll save your progress and your badges.</p><div class="nav"><a class="btn go" href="#signup">Create an account</a><a class="btn" href="#signin">Log in</a></div></div></section>`, c.name);
  if (!L || L.c !== c || L.stage === 'end') newClass(c);
  drawClass();
}
function drawClass() {
  const { c, x, stage } = L;
  if (stage === 'mid' || stage === 'end') return classBreak();
  const n = stage === 'prac' ? L.done / 6 * 100 : L.i / 4 * 100, head = stage === 'prac' ? `Practice: ${L.done} of 6 learned` : `Badge check: question ${L.i + 1} of 4`;
  render(`<section class="felt"><div class="in stack"><div><div style="margin-bottom:6px">${c.name}. ${head}</div><div class="bar"><i style="width:${n}%"></i></div></div>${spot(x)}</div></section>
  <section class="in pad"><h2>${x.q}</h2>${optionList(x, L.order, L.pick)}<div id="why" role="status">${L.pick == null ? '' : `<div class="say-why stack"><h3>${L.pick === 0 ? 'Right' : 'Not quite'}</h3><p class="big">${x.e}</p>${stage === 'prac' && L.pick ? '<p class="soft">This one will come back before the check.</p>' : ''}${L.first ? `<h3 style="margin-top:22px">The idea in this class</h3><p class="big">${c.idea}</p>` : ''}</div>`}</div>${L.pick == null ? '' : '<div class="nav"><button class="btn go" id="next">Next</button></div>'}</section>`, c.name);
}
function classPick(j) {
  if (L.pick != null) return;
  L.pick = j; L.first = !L.idea; L.idea = true;
  if (App.note) App.note(L.x, j === 0, L.c.id);
  if (L.stage === 'check' && j === 0) L.right++;
  if (L.stage === 'prac' && j) L.missed++;
  drawClass(); $('next').focus({ preventScroll: true }); $('why').scrollIntoView({ block: 'nearest' });
}
function classNext() {
  if (L.stage === 'prac') {
    const q = L.queue.shift(); L.pick === 0 ? L.done++ : L.queue.push(q);
    if (!L.queue.length) L.stage = 'mid'; else deal();
  } else if (++L.i === 4) {
    L.stage = 'end'; L.won = L.right >= 3; L.had = !!P.passed[L.c.id]; const before = phaseDone(L.c.ph);
    if (L.won && !L.had) { P.passed[L.c.id] = Date.now(); L.phase = !before && phaseDone(L.c.ph); save(); }
  } else deal();
  drawClass(); top();
}
const rateBox = id => { const v = getX('rate', {})[id]; return `<div class="rate"><p>How was this class?</p><div class="filters">${[[-1, 'Too easy'], [0, 'About right'], [1, 'Too hard']].map(([n, t]) => `<button data-rate="${n}" data-c="${id}" aria-pressed="${v === n}">${t}</button>`).join('')}</div></div>`; };
function classBreak() {
  const { c } = L;
  if (L.stage === 'mid') return render(`<section class="felt"><div class="in stack"><h1>Practice done</h1><p class="big">${L.missed ? `You missed ${L.missed} along the way and got every one of them right in the end. That’s how this is supposed to work.` : 'You got every hand right the first time.'}</p><p class="big">Now four new questions. Get three right and the ${c.badge} badge is yours.</p><div class="nav"><button class="btn go" id="check">Start the check</button></div></div></section>`, c.name);
  const p = PHASES[c.ph - 1], n = nextClass();
  render(L.won ? `<section class="felt"><div class="in earned">${chip(c, true)}<h1>${L.had ? 'Passed again' : `You earned ${c.badge}`}</h1><p class="big">${L.right} of 4 on the check.</p>${L.phase ? `<div style="margin-top:14px" class="earned">${chip(p, true)}<h2>${p.n === 4 ? p.name : 'Phase ' + p.n} complete: ${p.badge}</h2></div>` : ''}<div class="nav">${n ? `<a class="btn go" href="#class-${n.id}">Next class: ${n.name}</a>` : '<a class="btn go" href="#test">Take the level test again</a>'}<a class="btn" href="#progress">My badges</a></div>${rateBox(c.id)}${server && !user ? '<p>Create a free account to keep this badge. <a href="#signup">Create an account</a></p>' : ''}</div></section>`
    : `<section class="felt"><div class="in stack"><h1>Not yet. You got ${L.right} of 4</h1><p class="big">You need three for the badge. Go again and the hands will be in a different order${c.gen ? ', with new cards' : ''}.</p><div class="nav"><button class="btn go" id="retry">Try the class again</button><a class="btn" href="#classes">All classes</a></div></div></section><section class="in pad stack"><h2>Remember</h2><p class="big">${c.idea}</p></section>`, c.name);
}

// ---------- level test ----------
let T = null;
function test() {
  if (!T) {
    const last = P.tests[P.tests.length - 1];
    return render(`<section class="felt"><div class="in stack"><h1>How well do you really know poker?</h1><p class="big">20 questions on No Limit Hold’em, about 10 minutes. You’ll get your level, your weak spot, and a plain explanation of every answer.</p>${last ? `<p>Last time you got ${last.n} of 20: ${LEVELS[levelOf(last.n)][0]}.</p>` : ''}${cards('AsKhQdJcTs')}</div></section><section class="in pad"><h2>First, how long have you been playing?</h2><p class="soft">Unless a question says otherwise, picture a $1/$3 cash game (blinds of $1 and $3), nine players, $300 each.</p><p class="soft">Your answer here doesn’t change your score. Pick one to begin.</p><div class="ops">${YEARS.map((y, i) => `<button data-y="${i}">${y}</button>`).join('')}</div></section>`, 'Level test');
  }
  if (T.at === TEST.length) return testResult();
  const x = TEST[T.at];
  render(`<section class="felt"><div class="in stack"><div><div style="margin-bottom:6px">Question ${T.at + 1} of ${TEST.length}: ${AREAS[x.a]}</div><div class="bar"><i style="width:${T.at / TEST.length * 100}%"></i></div></div>${spot(x)}</div></section>
  <section class="in pad"><h2>${x.q}</h2><div class="ops">${T.ord[T.at].map(j => `<button id="o${j}" data-o="${j}" aria-pressed="${T.ans[T.at] === j}">${x.o[j]}</button>`).join('')}</div><div class="nav"><button class="btn" id="back">Back</button><button class="btn" id="skip">I’m not sure</button></div></section>`, 'Level test');
}
function testAnswer(v) {
  T.ans[T.at] = v; T.at++;
  if (T.at === TEST.length) {
    const right = TEST.map((_, i) => T.ans[i] === 0), last = P.tests[P.tests.length - 1];
    T.r = { at: Date.now(), n: right.filter(Boolean).length, ar: AREAS.map((_, a) => TEST.filter((x, i) => x.a === a && right[i]).length), yrs: T.yrs }; T.prev = last ? last.n : null;
    P.tests = [...P.tests, T.r]; save();
    if (App.note) TEST.forEach((x, i) => App.note(x, right[i]));
  }
  test(); top();
}
function testResult() {
  const { n, ar, yrs } = T.r, lv = levelOf(n), low = Math.min(...ar), weak = low < 5 ? ar.indexOf(low) : -1, ph = PHASES[PLACE[lv] - 1], wc = weak < 0 ? null : CLASSES.find(c => c.id === AREA_CLASS[weak]);
  const cmp = yrs >= 3 && lv <= 1 ? 'You’ve put in the years. A few gaps in the basics may be costing you, and they can be fixed.' : yrs <= 1 && lv >= 3 ? 'That’s a strong score for someone new to the game.' : '';
  render(`<section class="felt"><div class="in stack"><h1>Your level: ${LEVELS[lv][0]}</h1><p class="big">You got ${n} of ${TEST.length} right. ${LEVELS[lv][2]} ${cmp}</p>${T.prev != null ? `<p>Last time you got ${T.prev}.</p>` : ''}<div class="steps">${LEVELS.map((l, i) => `<div class="${i === lv ? 'on' : ''}" style="height:${48 + i * 22}px">${l[0]}</div>`).join('')}</div></div></section>
  <section class="in pad"><h2>Start in Phase ${ph.n}: ${ph.name}</h2><p class="big" style="margin-top:8px">${ph.about}${wc ? ` Your weakest area is ${AREAS[weak].toLowerCase()}, so spend extra time on “${wc.name}.”` : ''}</p><div class="nav">${server && !user ? '<a class="btn go" href="#signup">Save my level and start</a>' : '<a class="btn go" href="#classes">Go to my classes</a>'}<button class="btn" id="again">Take the test again</button></div>
  <h2 style="margin-top:36px">Your score in each area</h2><div class="areas">${AREAS.map((t, a) => `<div class="${a === weak ? 'weak' : ''}"><div class="l"><span>${t}</span><span>${ar[a]} of 5</span></div><div class="bar"><i style="width:${ar[a] * 20}%"></i></div></div>`).join('')}</div>
  <h2 style="margin-bottom:14px">Every answer, explained</h2>${TEST.map((x, i) => `<div class="a"><h3>${i + 1}. ${x.v}</h3>${x.g ? `<p class="soft">${x.g}</p>` : ''}${x.me || x.bd ? `<p class="soft">${[x.me && 'Your hand: ' + sp(x.me).map(Poker.show).join(' '), x.opp && 'Opponent: ' + sp(x.opp).map(Poker.show).join(' '), x.bd && 'Board: ' + sp(x.bd).map(Poker.show).join(' ')].filter(Boolean).join('. ')}</p>` : ''}<p>${x.q}</p><p class="${T.ans[i] === 0 ? 'ok' : 'no'}">${T.ans[i] === 0 ? 'Right' : T.ans[i] > 0 ? 'You said: ' + x.o[T.ans[i]] : 'You weren’t sure'}</p><p><b>Answer: ${x.o[0]}${/[.%]$/.test(x.o[0]) ? '' : '.'}</b> ${x.e}</p>${T.ans[i] === 0 ? '' : `<details class="more"><summary>I don’t understand – show me more examples</summary><p>${x.m.p}</p>${x.m.ex.map(([q, a], k) => `<p><b>Example ${k + 1}.</b> ${q}</p><p>${a}</p>`).join('')}</details>`}</div>`).join('')}
  <p class="soft" style="margin-top:20px">This tests knowledge. It can’t show whether someone wins money or plays professionally.</p></section>`, 'Your level');
}

// ---------- hand stories ----------
let S = null;
function stories() {
  render(`<section class="felt"><div class="in stack"><h1>Hand stories</h1><p class="big">Real table talk, one hand at a time. Tap any phrase you don’t know and see what it means on the table.</p></div></section><section class="in pad list">${STORIES.map(s => `<a class="item" href="#story-${s.id}"><h3>${s.title}</h3><span class="st8">${P.stories[s.id] ? 'Done' : 'Open'}</span><span class="soft">${s.who} tells it. ${s.game}.</span></a>`).join('')}<p class="soft" style="margin-top:18px">These hands are made up for teaching.</p></section>`, 'Hand stories');
}
function storyPage(id) {
  const s = STORIES.find(x => x.id === id);
  if (!s) return go('stories');
  if (!S || S.s !== s) S = { s, i: 0, ans: [], qs: mix(s.t).slice(0, 3).map(t => ({ t, o: mix([t, ...mix(s.t.filter(x => x !== t)).slice(0, 2)]) })) };
  const say = s.say.replace(/\d+/g, i => `<button data-i="${i}">${s.t[i].p}</button>`), ni = STORIES[(STORIES.indexOf(s) + 1) % STORIES.length];
  render(`<section class="in pad"><h1>${s.title}</h1><p class="soft" style="margin:8px 0 20px">${s.who} is telling you about a hand from a ${s.game.replace(/^T/, 't')}. Tap any underlined words to see what they mean.</p>
  <div class="tale"><div><p class="say">${say}</p><div class="mean" aria-live="polite"><h2 id="mt"></h2><p id="mm"></p><p class="soft" id="mw"></p></div><div class="nav"><button class="btn" id="prev">Back</button><button class="btn go" id="fwd">Next phrase</button><span id="cnt"></span></div></div><div class="oval" id="oval"></div></div></section>
  <section class="felt"><div class="in cols"><div class="stack"><h2>The same story in plain English</h2><p class="big">${s.plain}</p></div><div class="stack"><h2>Did ${s.who} play it well?</h2>${s.well.map(w => `<p>${w}</p>`).join('')}<p><b>${s.cur ? 'In a tournament' : 'In a cash game'}:</b> ${s.tour}</p></div></div></section>
  <section class="in pad"><h2>What did ${s.who} mean?</h2><div id="sq"></div><div class="nav"><a class="btn" href="#story-${ni.id}">Next story: ${ni.title}</a><a class="btn" href="#stories">All stories</a></div></section>`, s.title);
  phrase(S.i); storyQuiz();
}
function phrase(i) {
  const s = S.s, x = s.t[i], bd = sp(s.bd), money = v => s.cur + v.toLocaleString('en-US'); S.i = i;
  document.querySelectorAll('.say button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
  $('mt').textContent = x.t; $('mm').textContent = x.m; $('mw').textContent = x.w; $('cnt').textContent = `${i + 1} of ${s.t.length}`;
  $('prev').disabled = !i; $('fwd').textContent = i === s.t.length - 1 ? 'Start over' : 'Next phrase';
  const d = w => s.dealer === w ? `<span class="dl ${x.h.includes('D') ? 'hot' : ''}">D</span>` : '';
  $('oval').innerHTML = `<div><div class="who">${s.opp}${d('opp')}</div><div class="row">${x.s ? sp(s.oc).map(c => card(c, x.h)).join('') : '<div class="c back" role="img" aria-label="Hidden card"></div>'.repeat(2)}</div><div class="act">${x.d}</div></div><div><div class="pot">Pot ${money(x.pot)}</div><div class="row">${bd.map((c, j) => j < x.n ? card(c, x.h) : '<div class="c slot"></div>').join('')}</div><div class="run">${x.run || ''}</div></div><div><div class="act">${x.k}</div><div class="row">${sp(s.me).map(c => card(c, x.h)).join('')}</div><div class="who">${s.seat}${d('me')}</div></div>`;
}
function storyQuiz() {
  $('sq').innerHTML = S.qs.map((q, i) => { const a = S.ans[i], d = a != null; return `<div class="a"><h3>“${q.t.p}”</h3><div class="ops">${q.o.map((o, j) => `<button id="s${i}${j}" data-q="${i}" data-j="${j}" ${d ? 'aria-disabled="true"' : ''} class="${d && o === q.t ? 'yes' : a === j ? 'no' : ''}">${o.m}</button>`).join('')}</div><p role="status" class="soft">${d ? (q.o[a] === q.t ? 'Right. ' : 'Not quite. ') + q.t.w : ''}</p></div>`; }).join('');
}

// ---------- poker terms ----------
let tq = '', tg = '';
const words = t => [t[0], ...(t[3] ? t[3].split('|') : [])];
const rx = w => new RegExp(`(^|[^\\p{L}\\p{N}])${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'u');
function findTerms(q) {
  const s = q.toLowerCase().trim();
  if (!s) return { list: TERMS };
  const heard = TERMS.map(t => [t, Math.min(...words(t).map(w => { const m = s.search(rx(w)); return m < 0 ? 1e9 : m; }))]).filter(x => x[1] < 1e9).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  if (s.split(/\s+/).length > 3) return { list: heard, heard: true };
  const near = TERMS.filter(t => words(t).some(w => w.toLowerCase().includes(s)));
  return { list: [...new Set([...heard, ...near])] };
}
const termRow = t => `<div class="term"><h3>${t[0]}</h3><p>${t[1]}.</p><p class="soft">“${t[2]}”</p>${t[5] ? `<p><a href="#story-${t[5]}">See it in a hand story: ${STORIES.find(s => s.id === t[5]).title}</a></p>` : ''}</div>`;
function terms() {
  render(`<section class="felt"><div class="in stack"><h1>What did he just say?</h1><p class="big">Type one word, or the whole sentence you heard at the table.</p><textarea id="tq" rows="2" aria-label="Word or sentence" style="background:#fff;color:#141b2b;border-color:#fff" placeholder="I flopped a gutter and floated him">${esc(tq)}</textarea></div></section><section class="in pad"><div class="filters" id="tf"></div><div id="tl" aria-live="polite"></div></section>`, 'Poker terms');
  listTerms();
}
function listTerms() {
  const r = findTerms(tq), l = tq.trim() ? r.list : r.list.filter(t => !tg || t[4] === tg);
  $('tf').innerHTML = tq.trim() ? '' : [['', 'All'], ...Object.entries(TERM_GROUPS)].map(([k, n]) => `<button data-g="${k}" aria-pressed="${tg === k}">${n}</button>`).join('');
  $('tl').innerHTML = l.length ? (r.heard ? `<h2 style="margin-bottom:12px">In plain English</h2>` : '') + l.map(termRow).join('') : '<p class="big">We don’t have that one yet. Try a shorter piece of it, or a different spelling.</p>';
}

// ---------- badges ----------
function progress() {
  if (server && !user) return go('signin');
  const t = P.tests, n = App.classCount()[0];
  render(`<section class="felt"><div class="in stack"><p><a href="#game">My game</a></p><h1>My badges</h1><p class="big">${n} of ${CLASSES.length} classes passed.${t.length ? ` Your level: ${LEVELS[levelOf(t[t.length - 1].n)][0]}.` : ''}</p></div></section>
  <section class="in pad">${PHASES.map(p => `<h2 style="margin-top:12px">${phName(p)}</h2><div class="badges">${CLASSES.filter(c => c.ph === p.n).map(c => `<div>${chip(c, P.passed[c.id])}<span class="${P.passed[c.id] ? '' : 'soft'}">${c.badge}</span></div>`).join('')}<div>${chip(p, phaseDone(p.n))}<b class="${phaseDone(p.n) ? '' : 'soft'}">${p.badge}</b></div></div><br>`).join('')}
  <h2>My test scores</h2>${t.length ? `<div class="areas">${t.slice(-6).map(x => `<div><div class="l"><span>${new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}: ${LEVELS[levelOf(x.n)][0]}</span><span>${x.n} of 20</span></div><div class="bar"><i style="width:${x.n * 5}%"></i></div></div>`).join('')}</div>` : '<p style="margin-top:8px">You haven’t taken the level test yet. <a href="#test">Take it now</a></p>'}
  ${user ? `<h2 style="margin-top:28px">My account</h2><p style="margin-top:8px">${esc(user.name)}, ${esc(user.email)}</p><div class="nav"><button class="btn" id="out">Log out</button></div><details style="margin-top:18px"><summary>Delete my account</summary><form id="fdel" style="margin-top:12px"><p>This erases your account, badges and scores. It can’t be undone.</p><label>Your password<input type="password" id="dp" autocomplete="current-password" required></label><p class="err" role="alert"></p><button class="btn">Delete my account</button></form></details>` : ''}</section>`, 'My badges');
}

// ---------- log in ----------
function account(kind, tok) {
  if (user) return go('progress');
  const f = { signin: ['Log in', '', 'Log in'], signup: ['Create your account', 'It’s free. We’ll save your level, your classes and your badges.', 'Create account'], forgot: ['Forgot your password?', 'Enter your email and we’ll send you a link to choose a new one.', 'Send the link'], reset: ['Choose a new password', '', 'Save and log in'] }[kind];
  const guest = kind === 'signup' && readLocal() ? ' What you’ve done so far will come with you.' : '';
  render(`<section class="felt"><div class="in stack"><h1>${f[0]}</h1>${f[1] ? `<p class="big">${f[1]}${guest}</p>` : ''}</div></section><section class="in pad">${server ? `<form id="fa" data-kind="${kind}" data-tok="${esc(tok || '')}">
    ${kind === 'signup' ? '<label>First name<input id="an" autocomplete="given-name" maxlength="60" required></label>' : ''}
    ${kind !== 'reset' ? '<label>Email<input id="ae" type="email" autocomplete="email" maxlength="200" required></label>' : ''}
    ${kind !== 'forgot' ? `<label>${kind === 'signin' ? 'Password' : 'Password (at least 8 characters)'}<input id="ap" type="password" autocomplete="${kind === 'signin' ? 'current' : 'new'}-password" ${kind === 'signin' ? '' : 'minlength="8"'} maxlength="200" required></label>` : ''}
    <p class="err" role="alert"></p><button class="btn go">${f[2]}</button></form>${kind === 'signup' ? '<p style="margin-top:18px">See what we keep about you in our <a href="#privacy">privacy policy</a>.</p>' : ''}<p style="margin-top:18px">${kind === 'signin' ? '<a href="#signup">Create an account</a>, or <a href="#forgot">reset your password</a>' : '<a href="#signin">Back to log in</a>'}</p>`
    : '<p class="big">Accounts turn on when the site runs on its own server. In this preview you don’t need one: every class is open, and your progress is kept in this browser.</p><div class="nav"><a class="btn go" href="#classes">Go to the classes</a></div>'}</section>`, f[0]);
}
async function submit(e) {
  e.preventDefault();
  if (App.acts['form-' + e.target.id]) return App.acts['form-' + e.target.id](e.target);
  const f = e.target, err = f.querySelector('.err'), b = f.querySelector('.btn'), v = i => $(i) ? $(i).value : undefined; err.textContent = ''; b.disabled = true;
  if (f.id === 'fdel') {
    const r = await api('DELETE', 'me', { password: v('dp') }); b.disabled = false;
    if (r.error) return err.textContent = r.error;
    return leave();
  }
  const k = f.dataset.kind, r = await api('POST', { signin: 'login', signup: 'signup', forgot: 'forgot', reset: 'reset' }[k], { name: v('an'), email: v('ae'), password: v('ap'), token: f.dataset.tok });
  b.disabled = false;
  if (r.error) return err.textContent = r.error;
  if (k === 'forgot') { f.outerHTML = '<p class="big">If that email has an account, a link is on its way. It works for one hour.</p>'; return; }
  await signedIn(r); if (r.user.mustChange) return route(); go(Object.keys(P.passed).length || P.tests.length ? 'classes' : 'home');
}
function leave() { user = null; P = fresh(); writeLocal(null); L = T = S = null; if (App.forget) App.forget(); go('home'); }

// ---------- moving around ----------
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
function route() {
  const h = location.hash.slice(1) || 'home', [a, ...rest] = h.split('-'), b = rest.join('-');
  if (user && user.mustChange && App.mustChange) { nav(); return App.mustChange(); }
  if (isAdmin() && !ADMIN_PAGES.includes(a)) return location.replace('#admin');
  nav(); if (route.was !== h) toast(''); route.was = h;
  if (a === 'class') classPage(b); else if (a === 'story') storyPage(b);
  else if (a === 'reset') account('reset', b); else if (['signin', 'signup', 'forgot'].includes(a)) account(a);
  else if (App.pages[a]) App.pages[a](b); else ({ classes, stories, terms, test, progress }[a] || home)();
  top();
}
document.addEventListener('submit', submit);
document.addEventListener('input', e => { if (e.target.id === 'tq') { tq = e.target.value; listTerms(); } });
Object.assign(App, { open, genTalk, AREAS, AREA_CLASS, $, esc, card, cards, chip, ring, spot, optionList, shuffled, render, top, toast, api, go, nav, getX, setX, NAME, LEVELS, levelOf, phName, classCount: () => [Object.keys(P.passed).filter(k => CLASSES.some(c => c.id === k)).length, CLASSES.length] });
Object.defineProperties(App, { user: { get: () => user, set: u => { user = u; } }, server: { get: () => server }, P: { get: () => P } }); // live values, not copies
$('app').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act) { const f = App.acts[b.dataset.act]; if (f) await f(b.dataset.v, b); return; }
  const d = b.dataset, page = (location.hash.slice(1) || 'home').split('-')[0];
  if (d.o != null) { const j = +d.o; if (page === 'class') classPick(j); else if (page === 'test') testAnswer(j); else if (App.runPick && App.running(page)) App.runPick(j); else if (heroPick == null && !App.pages[page]) { heroPick = j; home(); $('o' + j).focus({ preventScroll: true }); } }
  else if (d.y != null) { T = { yrs: +d.y, at: 0, ans: [], ord: TEST.map(shuffled) }; test(); top(); }
  else if (d.i != null) phrase(+d.i);
  else if (d.g != null) { tg = d.g; listTerms(); }
  else if (d.q != null) { if (S.ans[d.q] != null) return; S.ans[d.q] = +d.j; storyQuiz(); $(b.id).focus({ preventScroll: true }); if (S.qs.every((_, i) => S.ans[i] != null) && !P.stories[S.s.id]) { P.stories[S.s.id] = Date.now(); save(); } }
  else if (d.rate != null) { setX('rate', { ...getX('rate', {}), [d.c]: +d.rate }); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  else if (b.id === 'next' && page === 'class') classNext();
  else if (b.id === 'check') { L.stage = 'check'; deal(); drawClass(); top(); }
  else if (b.id === 'retry') { newClass(L.c); drawClass(); top(); }
  else if (b.id === 'skip') testAnswer(-1);
  else if (b.id === 'back') { if (T.at) T.at--; else T = null; test(); top(); }
  else if (b.id === 'again') { T = null; test(); top(); }
  else if (b.id === 'prev') phrase(Math.max(0, S.i - 1));
  else if (b.id === 'fwd') phrase((S.i + 1) % S.s.t.length);
  else if (b.id === 'out') await logout();
});
async function logout() { const r = await api('POST', 'logout', {}); if (r.error) toast(r.error); else leave(); }
$('nav').addEventListener('click', e => { if (e.target.id === 'navout') logout(); });
addEventListener('hashchange', route);
async function begin() {
  const guest = readLocal(); if (guest) P = { ...P, ...guest, x: guest.x || {} };
  const r = await api('GET', 'me');
  server = !r.offline && 'user' in r;
  if (server && r.user) await signedIn(r);
  if (App.loadExtras) await App.loadExtras();
  route();
}
document.readyState === 'loading' ? addEventListener('DOMContentLoaded', begin) : begin();
}
