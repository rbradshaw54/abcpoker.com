// Three helpers for members: quick help at #help, tap-a-poker-word, and "Report a problem".
{
const { $, esc, api, render, felt, pills, acts, pages, ASK, advise } = App;
const C = Chart;

// ---------- quick help. All advice comes from the starting-hand chart and the flop guide. ----------
const RANKS = [['A', 'Ace'], ['K', 'King'], ['Q', 'Queen'], ['J', 'Jack'], ['T', '10'], ...[9, 8, 7, 6, 5, 4, 3, 2].map(n => [String(n), String(n)])];
const H = { stage: 'pre', seat: 'BTN', sit: 'open', a: 'A', b: 'K', suit: 'o', raise: 15, callers: 1, pot: 30, bet: 15, f: {} };
const money = n => '$' + Math.max(1, Math.round(n)).toLocaleString('en-US');
const five = n => money(Math.max(5, Math.round(n / 5) * 5));
const handKey = () => { if (H.a === H.b) return H.a + H.a; const i = Poker.R.indexOf(H.a), j = Poker.R.indexOf(H.b); return (i > j ? H.a + H.b : H.b + H.a) + H.suit; };
const options = (list, on) => list.map(([v, t]) => `<option value="${v}" ${v === on ? 'selected' : ''}>${t}</option>`).join('');
const number = (k, label) => `<label>${label}<input type="number" inputmode="numeric" min="1" max="100000" data-h="${k}" value="${H[k]}"></label>`;

function preAnswer() {
  const hand = handKey(), a = C.act(H.seat, H.sit, hand), raise = +H.raise || 15, n = +H.callers || 1;
  let head = C.WORD[a];
  if (a === 'R') head = H.sit === 'open' ? 'Raise to $15' : H.sit === 'limp' ? `Raise to ${money(15 + 5 * n)}` : H.sit === 'early' || H.sit === 'late' ? `Raise to about ${money(raise * 3)}` : H.sit === 'crowd' ? `Raise to about ${money(raise * (3 + n))}` : 'Raise again';
  if (a === 'C') {
    const posted = H.seat === 'BB' ? 3 : H.seat === 'SB' ? 1 : 0, to = H.sit === 'limp' ? 3 : H.sit === 'early' || H.sit === 'late' || H.sit === 'crowd' ? raise : 0;
    head = !to ? 'Call' : posted ? `Call ${money(to - posted)} more` : `Call ${money(to)}`;
  }
  return `<p class="soft">${C.words(hand)}</p><p class="verdict a${a}">${head}</p><p class="big">${C.why(H.seat, H.sit, hand)}</p>`;
}
function postAnswer() {
  if (!ASK.every(([k]) => H.f[k])) return '<p class="soft">Answer all six and your play shows up here.</p>';
  const [head, why] = advise(H.f), pot = +H.pot || 0, bet = +H.bet || 0;
  const size = /three times his bet/.test(head) ? (bet && `about ${five(bet * 3)}`) : !pot ? '' : /half to two-thirds/.test(head) ? `${five(pot / 2)} to ${five(pot * 2 / 3)}` : /two-thirds/.test(head) ? `about ${five(pot * 2 / 3)}` : /whole pot/.test(head) ? `close to ${five(pot)}` : /half the pot/.test(head) ? `about ${five(pot / 2)}` : '';
  const price = H.f.b === 'n' || !bet || !pot ? '' : `<p>To call ${money(bet)}, you need to win about <b>${Math.round(bet / (pot + bet * 2) * 100)}%</b> of the time.</p>`;
  return `<h2>${head}</h2>${size ? `<p class="verdict aK">${size}</p>` : ''}<p class="big">${why}</p>${price}`;
}
const answer = () => { const el = $('help-answer'); if (el) el.innerHTML = H.stage === 'pre' ? preAnswer() : postAnswer(); };

pages.help = () => {
  if (!C.possible(H.seat, H.sit)) H.sit = C.SIT.find(([k]) => C.possible(H.seat, k))[0];
  const pre = `<h3>Where are you sitting?</h3>${pills('h-seat', C.SEAT.map(s => [s[0], s[1]]), H.seat, 'Your seat')}
    <h3 style="margin-top:18px">What happened before you?</h3>${pills('h-sit', C.SIT.filter(([k]) => C.possible(H.seat, k)), H.sit, 'What happened')}
    <h3 style="margin-top:18px">Your two cards</h3><div class="picks"><label>First card<select data-h="a">${options(RANKS, H.a)}</select></label><label>Second card<select data-h="b">${options(RANKS, H.b)}</select></label>${H.a === H.b ? '' : `<label>Suits<select data-h="suit">${options([['o', 'Different suits'], ['s', 'Same suit']], H.suit)}</select></label>`}</div>
    <div class="picks">${['early', 'late', 'crowd'].includes(H.sit) ? number('raise', 'He raised to ($)') : ''}${H.sit === 'limp' || H.sit === 'crowd' ? `<label>How many just called?<select data-h="callers">${options(['1', '2', '3', '4', '5'].map(n => [n, n]), String(H.callers))}</select></label>` : ''}</div>`;
  const post = `${ASK.map(([k, q, o]) => `<h3 style="margin-top:18px">${q}</h3>${pills('h-f-' + k, o, H.f[k], q)}`).join('')}<div class="picks" style="margin-top:18px">${number('pot', 'Pot before any bet ($)')}${H.f.b && H.f.b !== 'n' ? number('bet', 'The bet you face ($)') : ''}</div>`;
  render(felt('<h1>What do I do here?</h1><p class="big">Tell us your spot. Get a plain answer and a bet size for a $1/$3 game.</p>' + pills('h-stage', [['pre', 'Before the flop'], ['post', 'After the flop']], H.stage, 'When')) +
    `<section class="in pad">${H.stage === 'pre' ? pre : post}<div class="result" id="help-answer" aria-live="polite"></div><p class="soft" style="margin-top:16px">For study between sessions and for going over hands later. Card rooms don’t allow help from a phone during a hand. In a short-stack tournament spot, use <a href="#gear">What gear am I in?</a></p></section>`, 'Quick help');
  answer();
};
const pick = (act, v, set) => { set(v); pages.help(); const b = document.querySelector(`[data-act="${act}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); };
acts['h-stage'] = v => pick('h-stage', v, v => H.stage = v);
acts['h-seat'] = v => pick('h-seat', v, v => H.seat = v);
acts['h-sit'] = v => pick('h-sit', v, v => H.sit = v);
ASK.forEach(([k]) => acts['h-f-' + k] = v => pick('h-f-' + k, v, v => H.f[k] = v));
$('app').addEventListener('input', e => {
  const k = e.target.dataset.h; if (!k) return;
  H[k] = e.target.value;
  if (k === 'a' || k === 'b') { pages.help(); document.querySelector(`[data-h="${k}"]`).focus({ preventScroll: true }); } else answer();
});

// ---------- tap any poker word ----------
// Everyday words that would be underlined all over the place without meaning the poker term.
const PLAIN = new Set(['open', 'level', 'cover', 'complete', 'walk', 'air', 'leak', 'flat', 'blank', 'spike', 'bag', 'turn', 'tell', 'set', 'tank', 'structure', 'swap', 'represent', 'steal', 'float', 'defend', 'limit hold’em']);
const EXACT = { turn: 'the turn', set: 'a set', tell: 'a tell' }; // these count only when written like this
// Other ways of saying a term that are safe to underline. (Many in the word list, like "dry" or "value", are not.)
const ALSO = new Set(['all-in', 'jam', 'jams', 'jammed', 'shove', 'shoves', 'shoved', 'antes', 'bad beats', 'blockers', 'bluffed', 'bluffing', 'on the bubble', 'on the button', 'continuation bet', 'c-bets', 'check-raises', 'check-raised', 'combos', 'suited connectors', 'donk', 'draws', 'flush draw', 'straight draw', 'exploitative', 'flopped', 'rivered', 'inside straight draw', 'limped', 'limps', 'limper', 'limpers', 'limping', 'overcard', 'ranges', 'three bet', '3-bet', '3-bets', 'tilted', 'in position', 'out of position', 'for value', 'split pot', 'utg']);
let pattern, lookup, count = 0;
function build() {
  if (count === TERMS.length) return;
  count = TERMS.length; lookup = new Map();
  for (const t of TERMS) for (const raw of [t[0], ...(t[3] ? t[3].split('|') : [])]) {
    const w = raw.toLowerCase();
    const isName = w === t[0].toLowerCase();
    if (EXACT[w]) lookup.set(EXACT[w], t); else if ((isName && w.length > 2 && !PLAIN.has(w)) || ALSO.has(w)) lookup.set(w, t);
  }
  const words = [...lookup.keys()].sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  pattern = new RegExp(`(?<![\\p{L}\\p{N}-])(${words.join('|')})(?![\\p{L}\\p{N}-])`, 'giu');
}
const NO_TAP = 'a,button,label,input,textarea,select,option,h1,summary,.tw,.verdict,.say,.tip,.pop,.rep,.repbox';
function tappable(node) {
  const page = location.hash.slice(1).split('-')[0], el = node.parentElement;
  if (!el || el.closest(NO_TAP) || ['terms', 'admin', 'owner', 'review', 'signin', 'signup'].includes(page)) return false;
  // Never give away an answer: tests and badge checks stay plain until the answer is showing.
  const quiz = page === 'test' && $('skip') || location.hash === '#class-talk' || /Badge check/.test($('app').textContent) || page === 'quiz' || page === 'weak';
  return !quiz || !!el.closest('.say-why');
}
function mark() {
  build();
  const seen = new Set([...$('app').querySelectorAll('.tw')].map(x => x.dataset.term));
  const walk = document.createTreeWalker($('app'), NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (let node of nodes) {
    if (!node.data.trim() || !tappable(node)) continue;
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(node.data))) {
      const t = lookup.get(m[1].toLowerCase());
      if (seen.has(t[0])) continue; // once per page is enough
      seen.add(t[0]);
      const word = node.splitText(m.index), rest = word.splitText(m[1].length), span = document.createElement('span');
      span.className = 'tw'; span.tabIndex = 0; span.setAttribute('role', 'button'); span.dataset.term = t[0];
      word.replaceWith(span); span.append(word);
      node = rest; pattern.lastIndex = 0;
    }
  }
}
const pop = document.createElement('div');
pop.className = 'pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'What this word means');
document.body.append(pop);
let from;
const closePop = () => { pop.hidden = true; };
function openPop(span) {
  const t = TERMS.find(x => x[0] === span.dataset.term); if (!t) return;
  from = span;
  pop.innerHTML = `<div class="in"><div><h3>${esc(t[0])}</h3><p class="big">${esc(t[1])}.</p>${t[2] ? `<p class="soft">“${esc(t[2])}”</p>` : ''}</div><button class="btn" type="button">Close</button></div>`;
  pop.hidden = false;
  pop.querySelector('button').focus({ preventScroll: true });
}
pop.addEventListener('click', e => { if (e.target.closest('button')) { closePop(); from?.focus({ preventScroll: true }); } });
document.addEventListener('click', e => { const s = e.target.closest('.tw'); if (s) openPop(s); else if (!e.target.closest('.pop')) closePop(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closePop();
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('tw')) { e.preventDefault(); openPop(e.target); }
});
addEventListener('hashchange', closePop);

// ---------- "Report a problem" under each answer ----------
function reportLinks() {
  if (!App.server || App.user?.owner) return;
  const page = location.hash.slice(1).split('-')[0];
  let sel = '.say-why, .c-tap, #help-answer, #fr';
  if (page === 'test' || page === 'story') sel += ', .a';
  if (page === 'privacy') sel += ', #privacy-contact';
  $('app').querySelectorAll(sel).forEach(el => {
    if (el.querySelector(':scope > .rep, :scope > .repbox') || el.querySelector(':scope > p.soft:only-child')) return;
    if (el.matches('.a') && page === 'story' && !el.querySelector('.yes, .no')) return;
    if (!el.textContent.trim()) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'linkish rep'; b.textContent = 'Report a problem';
    el.append(b);
  });
}
// What the member was looking at, so the admin can find it.
function context(el) {
  const text = x => (x?.innerText || '').replace(/Report a problem/g, '').replace(/\s*\n\s*/g, ' / ').trim();
  if (el.matches('.say-why')) { const s = el.closest('section'); return `${text(s.previousElementSibling).slice(0, 350)} | ${text(s.querySelector('h2'))} | ${text(el)}`; }
  if (el.id === 'help-answer') return `${H.stage === 'pre' ? `Seat ${H.seat}, ${H.sit}, ${handKey()}` : `After the flop ${JSON.stringify(H.f)}`} | ${text(el)}`;
  return text(el);
}
$('app').addEventListener('click', async e => {
  const link = e.target.closest('.rep');
  if (link) {
    const box = document.createElement('div');
    box.className = 'repbox';
    box.innerHTML = '<label>What looks wrong?<textarea rows="3" maxlength="1000"></textarea></label><p class="err" role="alert"></p><button type="button" class="btn repsend">Send report</button>';
    box.dataset.context = context(link.parentElement);
    link.replaceWith(box); box.querySelector('textarea').focus();
    return;
  }
  const send = e.target.closest('.repsend'); if (!send) return;
  const box = send.parentElement, note = box.querySelector('textarea').value.trim();
  if (!note) return box.querySelector('.err').textContent = 'Add a few words first.';
  send.disabled = true;
  const r = await api('POST', 'reports', { page: location.hash.slice(1) || 'home', context: box.dataset.context, note });
  if (r.error) { send.disabled = false; return box.querySelector('.err').textContent = r.error; }
  box.innerHTML = '<p role="status"><b>Thank you.</b> Your report was sent.</p>';
});

const watch = new MutationObserver(run);
function run() {
  watch.disconnect();
  try { reportLinks(); mark(); } finally { watch.observe($('app'), { childList: true, subtree: true }); }
}
run();
}
