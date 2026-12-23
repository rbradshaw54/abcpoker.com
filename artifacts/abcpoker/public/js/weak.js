// Weak-spot review: remembers missed class and level-test questions and brings them back.
// Saved with the member's progress as P.x.miss = { key: [days answered right, last day] }.
{
const { esc, render, top, felt, back, row, acts, pages, getX, setX, mix } = { ...App, mix: Poker.mix };
const MAKERS = { ...Poker, genTalk: (...a) => App.genTalk(...a) };
const today = () => new Date().toLocaleDateString('en-CA'); // the member's own day
// A short fingerprint of a question, so it's still found if questions are added or reordered.
const key = x => { let h = 5381; for (const c of [x.v, x.q, x.o[0], x.me, x.bd].join('|')) h = (h * 33 + c.charCodeAt(0)) >>> 0; return 'q' + h.toString(36); };

// classId is given for class questions. Classes that deal new hands are remembered by class.
function note(x, right, classId) {
  const c = CLASSES.find(c => c.id === classId), k = c && c.gen ? 'g' + c.id : key(x), all = { ...getX('miss', {}) }, had = all[k];
  if (!right) { delete all[k]; all[k] = [0, today()]; }
  else if (had && had[1] !== today()) { if (had[0] >= 1) delete all[k]; else all[k] = [had[0] + 1, today()]; }
  else return;
  const keys = Object.keys(all);
  keys.slice(0, Math.max(0, keys.length - 150)).forEach(old => delete all[old]);
  setX('miss', all);
}

// The saved keys, turned back into questions.
function missed() {
  const known = new Map();
  TEST.forEach(x => known.set(key(x), { x, area: App.AREAS[x.a], link: App.AREA_CLASS[x.a] }));
  CLASSES.forEach(c => {
    if (c.gen) known.set('g' + c.id, { gen: c, area: c.name, link: c.id });
    else c.qs.forEach(x => known.set(key(x), { x, area: c.name, link: c.id }));
  });
  return Object.entries(getX('miss', {})).filter(([k]) => known.has(k)).map(([k, v]) => ({ k, streak: v[0], ...known.get(k) }));
}

function begin() {
  const picked = mix(missed()).sort((a, b) => a.streak - b.streak).slice(0, 10);
  if (!picked.length) return pages.weak();
  const qs = picked.map(m => ({ ...(m.gen ? MAKERS[m.gen.gen[Math.floor(Math.random() * m.gen.gen.length)]]() : m.x), seen: false, judged: false, from: m.gen ? m.gen.id : null }));
  App.startRun({ page: 'weak', title: 'Weak-spot review', qs: mix(qs), learn: true, act: 'weak-back', next: 'Back to my weak spots',
    mark: (x, right) => { if (!x.judged) { x.judged = true; note(x, right, x.from); } },
    word: () => 'A question leaves your list after you get it right on two different days.' });
  App.drawRun(); top();
}
acts['weak-go'] = begin;
acts['weak-back'] = () => { pages.weak(); top(); };

pages.weak = () => {
  if (App.needAccount('Weak-spot review')) return;
  if (App.running('weak')) return App.drawRun();
  const list = missed(), areas = {};
  list.forEach(m => (areas[m.area] = areas[m.area] || { n: 0, link: m.link }).n++);
  const ranked = Object.entries(areas).sort((a, b) => b[1].n - a[1].n);
  render(felt(`${back('game', 'My game')}<h1>My weak spots</h1><p class="big">${list.length ? `${list.length} to work on. Most need work in “${esc(ranked[0][0])}.”` : 'Nothing to review right now.'}</p>${list.length ? `<div class="nav"><button class="btn go" data-act="weak-go">Review ${Math.min(10, list.length)} now</button></div>` : ''}`) +
    `<section class="in pad list">${list.length ? `<h2>Where you’re missing</h2>${ranked.map(([name, a]) => row('class-' + a.link, name, 'Go over the class again.', `${a.n} to review`)).join('')}<p class="soft" style="margin-top:16px">A question leaves your list after you get it right on two different days.</p>` : '<p class="big">Questions you miss in classes and the level test will show up here.</p><div class="nav"><a class="btn go" href="#classes">Go to the classes</a></div>'}</section>`, 'My weak spots');
};
App.note = note;
App.weakCount = () => missed().length;
}
