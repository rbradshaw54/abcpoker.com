// Ask a question in your own words. No AI: it matches the words typed against the poker terms and the classes.
{
const { $, esc, render, api, acts, pages, chip } = App;
// Words people put in any question. They say nothing about the topic.
const SKIP = new Set('a about all am an and any are as ask at be because been being best but by can cant could did do does doing dont example examples explain for from get gets getting give good got had has have he help her him his how i if im in into is it its just know like me mean means meaning my need no not of on one or other our out play played player players playing please poker provide question say says she should show so some someone something somebody tell term terminology terms than that the their them then there they thing things this to understand up use used uses using very was way we what whats when where which who why will with word words would you your hand hands game card cards'.split(' '));
// Everyday words, and the poker words that go with them
const SAY = { pretend: 'bluff', pretending: 'bluff', fake: 'bluff', faking: 'bluff', lie: 'bluff', lying: 'bluff', everything: 'all in', quit: 'fold', quitting: 'fold', tiebreaker: 'kicker', split: 'chop', sneaky: 'slow play', trapping: 'slow play' };
const tidy = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const stem = w => w.length > 4 ? w.replace(/(ing|ers|er|ed|es|s)$/, '') : w.replace(/s$/, '');
const keys = s => tidy(s).split(' ').filter(w => w.length > 1 && !SKIP.has(w));
// True when two words are one typing slip apart
const near = (a, b) => {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
};
const names = t => [t[0], ...(t[3] ? t[3].split('|') : [])].map(tidy);

function findTerms(q) {
  const all = ` ${tidy(q)} `, words = keys(q), extra = words.map(w => SAY[w]).filter(Boolean);
  if (/ all (of )?((my|his|her|your|their) )?(chips|money|stack) /.test(all)) extra.push('all in');
  const hay = ` ${all} ${extra.join(' ')} `;
  return TERMS.map(t => {
    let score = 0;
    for (const n of names(t)) {
      // "way", "the big" and the like are also everyday words, so only the topic words count
      if (n !== 'all in' && n.split(' ').every(w => SKIP.has(w))) continue;
      if (hay.includes(` ${n} `)) score = Math.max(score, 100 + n.length);
      else if (!n.includes(' ') && words.some(w => stem(w) === stem(n) || near(w, n))) score = Math.max(score, 60);
    }
    // No poker word used: compare what was asked with what each term means
    const meaning = new Set(keys(t[1]).map(stem)), shared = new Set(words.map(stem).filter(w => meaning.has(w))).size;
    if (shared >= 2) score = Math.max(score, shared * 10);
    return { t, score };
  }).filter(x => x.score).sort((a, b) => b.score - a.score).slice(0, 4);
}
function findClasses(q, terms) {
  const topic = [...new Set([...keys(q), ...terms.filter(x => x.score >= 60).flatMap(x => keys(x.t[0]))].map(stem))].filter(w => w.length > 2);
  const has = (text, w) => keys(text).some(k => stem(k) === w);
  return CLASSES.map(c => ({ c, score: topic.reduce((n, w) => n + (has(c.name, w) ? 10 : 0) + (has(c.idea, w) ? 3 : 0), 0) })).filter(x => x.score).sort((a, b) => b.score - a.score).slice(0, 3).map(x => x.c);
}

let asked = '';
const answer = t => `<div class="stack"><h2>${t[0]}</h2><p class="big">${t[1]}.</p>${t[2] ? `<p><b>How a player might say it:</b> “${t[2]}”</p>` : ''}${t[5] ? `<p><a href="#story-${t[5]}">See it in a hand story: ${STORIES.find(s => s.id === t[5]).title}</a></p>` : ''}</div>`;
function results() {
  if (!asked) return '';
  const terms = findTerms(asked), classes = findClasses(asked, terms), [first, ...more] = terms;
  const sure = first && first.score >= 60;
  return `${first ? `${sure ? '' : '<p class="soft">I’m not certain what you meant. The closest poker word is:</p>'}${answer(first.t)}` : '<p class="big">I didn’t find a poker word for that. Try saying it another way, with what happened at the table.</p>'}
  ${more.length ? `<h2 style="margin-top:28px">You might also mean</h2>${more.map(x => `<div class="term"><h3>${x.t[0]}</h3><p>${x.t[1]}.</p></div>`).join('')}` : ''}
  ${classes.length ? `<h2 style="margin-top:28px">Classes that can help</h2><div class="cls">${classes.map(c => { const o = App.open(c.ph), inner = `${chip(c, App.P.passed[c.id])}<span><b>${c.name}</b></span><span class="soft">${o ? '' : 'Locked'}</span>`; return o ? `<a href="#class-${c.id}">${inner}</a>` : `<div>${inner}</div>`; }).join('')}</div>${classes.every(c => App.open(c.ph)) ? '' : '<p class="soft">Locked classes open as you earn badges, or when the <a href="#test">level test</a> places you there.</p>'}` : '<p class="big" style="margin-top:28px">We don’t have a class on this yet.</p>'}
  ${App.server ? `<div id="suggest" style="margin-top:24px"><p>${classes.length ? 'Not what you were looking for?' : 'Would you like one?'} Send your question to the Admin.</p><div class="nav"><button class="btn" data-act="ask-suggest">Suggest a class</button></div></div>` : ''}`;
}
pages.ask = () => render(`<section class="felt"><div class="in stack"><h1>Ask a question</h1><p class="big">Ask in your own words. You don’t need to know the poker terms.</p><form id="fask" class="stack"><textarea id="aq" rows="3" maxlength="300" aria-label="Your question" style="background:#fff;color:#141b2b;border-color:#fff" placeholder="What is it called when you pretend to have a good hand?" required>${esc(asked)}</textarea><div class="nav"><button class="btn go">Find an answer</button></div></form></div></section><section class="in pad" id="ar" aria-live="polite">${results()}</section>`, 'Ask a question');
acts['form-fask'] = () => { asked = $('aq').value.trim(); $('ar').innerHTML = results(); $('ar').scrollIntoView({ block: 'nearest' }); };
acts['ask-suggest'] = async (v, b) => {
  b.disabled = true;
  const r = await api('POST', 'reports', { page: 'ask', context: 'Class suggestion', note: asked });
  if (r.error) { b.disabled = false; return App.toast(r.error); }
  $('suggest').innerHTML = '<p role="status"><b>Thank you.</b> Your suggestion was sent to the Admin.</p>';
};
const forget = App.forget;
App.forget = () => { asked = ''; if (forget) forget(); };
}
