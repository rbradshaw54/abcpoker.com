// The owner's page: add new hands, tips and terms any time, without touching code. Also shows what visitors see under "New."
{
const { $, esc, card, cards, render, top, acts, pages, felt, back, pills, row, api } = App;
const { sp } = Poker;
const LOCAL = 'poker-extras';
let items = [], loadedAll = false;
const BASE = { terms: [...TERMS], qs: new Map(CLASSES.filter(c => c.qs).map(c => [c.id, [...c.qs]])) };
const FRESH = { id: 'new', name: 'New from the table', about: 'The newest hands we’ve added.', qs: [] };
const clean = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '”').replace(/'/g, '’');
const day = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

// Mix what the owner has published into the classes, the quizzes and the word list
function apply() {
  const live = items.filter(x => x.live);
  TERMS.length = 0; TERMS.push(...BASE.terms, ...live.filter(x => x.kind === 'term').map(x => [clean(x.name), clean(x.mean).replace(/\.$/, ''), clean(x.ex) || clean(x.name), clean(x.also).split(',').map(w => w.trim()).filter(Boolean).join('|'), 'bcptmx'.includes(x.group) && x.group ? x.group : 'x', '']));
  TERMS.sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }));
  for (const [id, q] of BASE.qs) { const c = CLASSES.find(c => c.id === id); c.qs.length = 0; c.qs.push(...q); }
  FRESH.qs = [];
  for (const x of live.filter(x => x.kind === 'hand')) {
    const q = { v: clean(x.v), q: clean(x.q), o: x.o.map(clean), e: clean(x.e), ...(x.me ? { me: x.me } : {}), ...(x.opp ? { opp: x.opp } : {}), ...(x.bd ? { bd: x.bd } : {}), ...(x.photo ? { photo: x.photo } : {}) };
    FRESH.qs.push(q); const c = CLASSES.find(c => c.id === x.to); if (c && c.qs) c.qs.push(q);
  }
  const i = QUIZZES.indexOf(FRESH); if (i >= 0) QUIZZES.splice(i, 1); if (FRESH.qs.length) QUIZZES.unshift(FRESH);
  App.stamp = (App.stamp || 0) + 1;
}
const readL = () => { try { return JSON.parse(localStorage.getItem(LOCAL)) || []; } catch { return []; } };
App.loadExtras = async all => {
  if (!App.server) items = readL(); else { const r = await api('GET', 'extras' + (all ? '?all=1' : '')); if (r.items) { items = r.items; loadedAll = !!all; } else return false; }
  apply(); return true;
};
async function saveItem(d, id) {
  if (App.server) { const r = await api(id ? 'PUT' : 'POST', id ? 'extras/' + id : 'extras', d); if (r.error) return r.error; items = id ? items.map(x => x.id === id ? r.item : x) : [r.item, ...items]; }
  else { const old = items.find(x => x.id === id), x = { ...d, id: id || Date.now(), at: old ? old.at : Date.now(), live: d.kind !== 'idea' && !!d.live }; if (d.photo === undefined && old) x.photo = old.photo; if (!x.photo) delete x.photo; const next = id ? items.map(y => y.id === id ? x : y) : [x, ...items]; try { localStorage.setItem(LOCAL, JSON.stringify(next)); } catch { return 'This browser is out of room. Try a smaller photo or delete something.'; } items = next; }
  apply(); return '';
}

// ---------- what visitors see ----------
const KIND = { news: 'WSOP news', hand: 'New hand', tip: 'Something learned', term: 'New poker term', idea: 'Idea' };
const headline = x => esc(x.kind === 'hand' ? x.v : x.kind === 'tip' || x.kind === 'news' ? x.title : x.kind === 'term' ? x.name : (x.text || x.link || 'Photo').slice(0, 90));
App.newest = n => items.filter(x => x.live && x.kind !== 'news').slice(0, n);
App.posted = kind => items.filter(x => x.live && x.kind === kind);
App.newsRow = x => row(x.kind === 'hand' ? 'quiz-new' : x.kind === 'tip' ? 'new-' + x.id : 'terms', headline(x), `${KIND[x.kind]}, ${day(x.at)}`);
pages.new = id => {
  const live = items.filter(x => x.live && x.kind !== 'news'), x = id && live.find(x => String(x.id) === id);
  if (x && x.kind === 'tip') return render(felt(back('new', 'Everything new') + `<h1>${esc(x.title)}</h1><p>${day(x.at)}</p>`) + `<section class="in pad stack">${x.photo ? `<img class="photo" src="${esc(x.photo)}" alt="">` : ''}${esc(x.text).split(/\n\s*\n/).map(p => `<p class="big pre">${p}</p>`).join('')}${/^https?:\/\//i.test(x.link || '') ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener nofollow">Where this came from</a></p>` : ''}</section>`, x.title);
  render(felt('<h1>New on the site</h1><p class="big">Hands, tips and words we’ve picked up lately.</p>') + `<section class="in pad list">${live.length ? live.map(App.newsRow).join('') : '<p class="big">Nothing new just yet. Try a <a href="#practice">practice game</a>.</p>'}</section>`, 'New on the site');
};

// ---------- the owner's desk ----------
let D = { kind: 'hand' }, otab = 'add', editing = 0, photo, said = '';
const HELP = { hand: 'A hand becomes a question. It shows up under “New from the table,” and in a class if you pick one.', tip: 'A short post in your own words. It goes on the home page under “New on the site.”', news: 'WSOP news in your own words, with a link to where you got it. It goes on the WSOP news page. Don’t paste another site’s text.', term: 'A word or saying you heard. It goes right into the word list.', idea: 'A private place to park something you want to use later: a note, a link or a photo. Nobody else can see it.' };
pages.owner = async () => {
  if (App.server && !App.user) return render(felt('<h1>Admin page</h1><p class="big">Log in first. Then enter your admin code once.</p><div class="nav"><a class="btn go" href="#signin">Log in</a><a class="btn" href="#signup">Create an account</a></div>'), 'Admin');
  if (App.server && !App.user.owner) return render(felt('<h1>Admin page</h1><p class="big">Enter the admin code. You only have to do this once for each account.</p>') + '<section class="in pad"><form id="fcode"><label>Admin code<input id="oc" type="password" autocomplete="off" required></label><p class="err" role="alert"></p><button class="btn go">Unlock</button></form><p class="soft" style="margin-top:16px">The admin code is the secret named OWNER_CODE in Replit.</p></section>', 'Admin');
  if (App.server && !loadedAll) await App.loadExtras(true);
  if (!/^#(admin|owner)/.test(location.hash)) return;
  const tabs = [['add', editing ? 'Change this one' : 'Add something new'], ['list', `Everything I’ve added (${items.length})`], ...(App.server ? [['users', 'Users'], ['reports', 'Reports'], ['log', 'Activity log'], ['stats', 'Analytics']] : []), ['review', 'Check every answer']];
  render(felt(`<h1>Admin page</h1><p class="big">Learned something at the table or saw something good online? Add it here.</p>${App.server ? '' : '<p>This is the preview, so what you add stays in this browser only. On the real site it goes live for everyone.</p>'}${pills('o-tab', tabs, otab, 'Admin pages')}`) + `<section class="in pad">${said ? `<p class="said" role="status">${said}</p>` : ''}<div id="obody"></div></section>`, 'Admin');
  said = '';
  if (otab === 'list') drawList(); else if (otab === 'stats') drawStats(); else if (otab === 'users') App.drawUsers(); else if (otab === 'reports') App.drawReports(); else if (otab === 'log') App.drawLog(); else drawAdd();
};
pages.admin = pages.owner; // "#owner" still works too
acts['o-tab'] = v => { if (v === 'review') return App.go('review'); App.toast(''); otab = v; if (v === 'add' && !editing) { D = { kind: D.kind }; photo = undefined; } pages.owner(); };
acts['form-fcode'] = async f => { const r = await api('POST', 'owner', { code: $('oc').value }); if (r.error) return f.querySelector('.err').textContent = r.error; App.user = r.user; App.nav(); pages.owner(); };

const field = (id, label, rows, max, ph = '', req = '') => `<label>${label}${rows ? `<textarea id="${id}" rows="${rows}" maxlength="${max}" placeholder="${esc(ph)}" ${req}>${esc(D[id.slice(2)] || '')}</textarea>` : `<input id="${id}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(D[id.slice(2)] || '')}" ${req}>`}</label>`;
function drawAdd() {
  const k = D.kind, el = $('obody');
  if (k === 'hand') App.pad([{ k: 'me', n: 2, label: 'My cards', start: D.me }, { k: 'opp', n: 2, label: 'His cards (if shown)', start: D.opp }, { k: 'bd', n: 5, label: 'Board', start: D.bd }], checkCards);
  el.innerHTML = `${editing ? '' : pills('o-kind', [['hand', 'A hand'], ['tip', 'Something I learned'], ['term', 'A poker term'], ['news', 'WSOP news'], ['idea', 'Save for later']], k, 'What are you adding?')}<p class="soft" style="margin:12px 0 18px">${HELP[k]}</p><form id="fx" class="wide">
  ${k === 'hand' ? `${App.padHtml()}<div id="xc" class="result" aria-live="polite"></div>${field('x-v', 'What’s the situation?', 2, 300, 'River. The pot is $90. A quiet player bets $70.', 'required')}${field('x-q', 'The question', 0, 300, 'What is the best play?', 'required')}<label>The right answer<input id="x-o0" maxlength="160" value="${esc((D.o || [])[0] || '')}" placeholder="Fold" required></label><label>Wrong answers (one to three)<input id="x-o1" maxlength="160" value="${esc((D.o || [])[1] || '')}" placeholder="Call" required><input id="x-o2" maxlength="160" value="${esc((D.o || [])[2] || '')}" placeholder="Raise" aria-label="Second wrong answer"><input id="x-o3" maxlength="160" value="${esc((D.o || [])[3] || '')}" aria-label="Third wrong answer"></label>${field('x-e', 'Why?', 3, 1200, 'One or two plain sentences.', 'required')}<label>Also add it to a class<select id="x-to"><option value="">No, just “New from the table”</option>${CLASSES.filter(c => c.qs).map(c => `<option value="${c.id}" ${D.to === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>` : ''}
  ${k === 'tip' ? `${field('x-title', 'Title', 0, 160, 'The guy who always looks away', 'required')}${field('x-text', 'What did you learn?', 8, 6000, 'Tell it like you’d tell a friend. Leave a blank line between paragraphs.', 'required')}${field('x-link', 'Link, if it came from somewhere', 0, 500, 'https://')}<p class="soft">If you got it from a website, book or video, write it in your own words and add the link. Don’t paste their text, charts or pictures.</p>` : ''}
  ${k === 'news' ? `${field('x-title', 'Headline', 0, 160, '', 'required')}${field('x-text', 'What happened?', 5, 6000, 'A few plain sentences in your own words.', 'required')}${field('x-link', 'Link to the source', 0, 500, 'https://', 'required')}<label>Date of the news<input id="x-on" type="date" value="${esc(D.on || new Date().toLocaleDateString('en-CA'))}" required></label><label>For an event: its last day (optional)<input id="x-until" type="date" value="${esc(D.until || '')}"></label>` : ''}
  ${k === 'term' ? `${field('x-name', 'The word or saying', 0, 60, 'Nit', 'required')}${field('x-mean', 'What it means, in plain English', 2, 300, 'A player who waits for only the very best hands', 'required')}${field('x-ex', 'How someone would say it', 0, 300, 'If that nit raises, I’m folding.')}${field('x-also', 'Other ways people say it, with commas between', 0, 300, 'nitty, rock')}<label>Group<select id="x-group">${Object.entries(TERM_GROUPS).map(([g, n]) => `<option value="${g}" ${(D.group || 'x') === g ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
  ${k === 'idea' ? `${field('x-text', 'Your note', 6, 6000, 'Hand from Tuesday. I had... Ask someone about this.')}${field('x-link', 'Link', 0, 500, 'https://')}` : ''}
  ${k === 'term' ? '' : `<div><b>Photo${k === 'idea' ? '' : ' (optional)'}</b><div class="nav" style="margin-top:6px"><label class="btn file">Choose a photo<input type="file" id="xp" accept="image/*"></label><button type="button" class="btn" data-act="o-nophoto" id="xpn" ${photo || (editing && D.photo && photo !== null) ? '' : 'hidden'}>Take it off</button></div><div id="xpv">${photo || (D.photo && photo !== null) ? `<img class="photo" src="${esc(photo || D.photo)}" alt="Your photo">` : ''}</div>${k === 'idea' ? '' : '<p class="soft">Use only photos you took, and get an okay from anyone whose face shows. The location hidden in the photo is removed automatically.</p>'}</div>`}
  <p class="err" role="alert"></p><div class="nav">${k === 'idea' ? '<button class="btn go" data-live="0">Save it</button>' : `<button class="btn go" data-live="1">${editing && D.live ? 'Save changes' : 'Put it on the site'}</button><button class="btn" data-live="0">${editing && D.live ? 'Take it off the site' : 'Save as a draft'}</button>`}${editing ? '<button type="button" class="btn" data-act="o-cancel">Cancel</button>' : ''}</div></form>`;
  if (k === 'hand') checkCards();
}
function checkCards() {
  const me = App.padCards('me'), opp = App.padCards('opp'), bd = App.padCards('bd'), n = bd.length / 2, el = $('xc'); if (!el) return;
  if (n === 1 || n === 2) return el.innerHTML = '<p>The flop is three cards. Add the rest.</p>';
  const say = c => Poker.describe(Poker.best(c + bd));
  let t = '';
  if (me.length === 4 && n >= 3) t += `You have ${say(me)}. `;
  if (opp.length === 4 && n >= 3) t += `He has ${say(opp)}. `;
  if (me.length === 4 && opp.length === 4) { const w = Poker.equity([me, opp], bd); t += n === 5 ? (w[0] > 99 ? 'You win.' : w[0] < 1 ? 'He wins.' : 'You split the pot.') : `You win about ${Math.round(w[0])}% of the time from here.`; }
  el.innerHTML = t ? `<p><b>Checked for you:</b> ${t}</p>` : '';
}
const grab = () => { const v = i => $(i) ? $(i).value.trim() : undefined, d = { kind: D.kind }; for (const f of ['v', 'q', 'e', 'to', 'title', 'text', 'link', 'name', 'mean', 'ex', 'also', 'group', 'on', 'until']) if (v('x-' + f) != null) d[f] = v('x-' + f); if (D.kind === 'hand') { d.o = [0, 1, 2, 3].map(i => v('x-o' + i)).filter(Boolean); for (const k of ['me', 'opp', 'bd']) d[k] = App.padCards(k); } return d; };
acts['o-kind'] = v => { D = { kind: v }; photo = undefined; drawAdd(); };
acts['o-cancel'] = () => { editing = 0; D = { kind: 'hand' }; photo = undefined; otab = 'list'; pages.owner(); top(); };
acts['o-nophoto'] = () => { photo = null; $('xpv').innerHTML = ''; $('xpn').hidden = true; };
let live = true;
$('app').addEventListener('click', e => { const b = e.target.closest('#fx [data-live]'); if (b) live = b.dataset.live === '1'; }, true);
acts['form-fx'] = async f => {
  const err = f.querySelector('.err'), d = { ...grab(), live }; err.textContent = '';
  if (d.kind === 'hand') { const n = d.bd.length / 2; if (d.me.length === 2 || d.opp.length === 2 || n === 1 || n === 2) return err.textContent = 'Finish the cards or clear them. A hand is two cards and a flop is three.'; if (new Set(d.o).size !== d.o.length) return err.textContent = 'Two of the answers are the same.'; }
  if (d.kind === 'idea' && !d.text && !d.link && !photo && !(editing && D.photo)) return err.textContent = 'Add a few words, a link or a photo.';
  if (d.link && !/^https?:\/\//i.test(d.link)) return err.textContent = 'The link should start with https://';
  if (photo !== undefined) d.photo = photo;
  const bs = f.querySelectorAll('.btn'); bs.forEach(b => b.disabled = true);
  const bad = await saveItem(d, editing); bs.forEach(b => b.disabled = false);
  if (bad) return err.textContent = bad;
  said = d.kind === 'idea' ? 'Saved. Only you can see it.' : live ? `It’s on the site. <a href="#${d.kind === 'hand' ? 'quiz-new' : d.kind === 'tip' ? 'new' : d.kind === 'news' ? 'wsop' : 'terms'}">See it</a>` : 'Saved as a draft. Nobody else can see it.';
  editing = 0; D = { kind: d.kind }; photo = undefined; otab = 'list'; pages.owner(); top();
};
document.addEventListener('change', async e => {
  if (e.target.id !== 'xp' || !e.target.files[0]) return;
  const err = document.querySelector('#fx .err'); err.textContent = '';
  try { // redraw it smaller, which also drops the hidden location data
    const im = await createImageBitmap(e.target.files[0], { imageOrientation: 'from-image' }), k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    let q = .82; photo = c.toDataURL('image/jpeg', q); while (photo.length > 850000 && q > .3) photo = c.toDataURL('image/jpeg', q -= .12);
    $('xpv').innerHTML = `<img class="photo" src="${photo}" alt="Your photo">`; $('xpn').hidden = false;
  } catch { photo = undefined; err.textContent = 'That photo couldn’t be opened. Try a JPG or PNG.'; }
});
function drawList() {
  $('obody').innerHTML = items.length ? items.map(x => `<div class="a own"><div><h3>${headline(x)}</h3><p class="soft">${KIND[x.kind]}, ${day(x.at)}. ${x.kind === 'idea' ? 'Private' : x.live ? '<b>On the site</b>' : 'Draft'}${x.to ? `. Also in “${(CLASSES.find(c => c.id === x.to) || {}).name || ''}”` : ''}</p>${x.kind === 'idea' && x.text ? `<p class="pre">${esc(x.text)}</p>` : ''}${x.kind === 'idea' && /^https?:\/\//i.test(x.link || '') ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.link)}</a></p>` : ''}${x.kind === 'idea' && x.photo ? `<img class="photo" src="${esc(x.photo)}" alt="">` : ''}</div><div class="nav"><button class="btn" data-act="o-edit" data-v="${x.id}">Change</button><button class="btn" data-act="o-del" data-v="${x.id}">Delete</button></div></div>`).join('') : '<p class="big">Nothing yet. The next time you learn something at the table, put it here.</p>';
}
acts['o-edit'] = v => { const x = items.find(x => String(x.id) === v); D = { ...x }; editing = x.id; photo = undefined; otab = 'add'; pages.owner(); top(); };
acts['o-del'] = async (v, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; } if (App.server) { const r = await api('DELETE', 'extras/' + v, {}); if (r.error) return App.toast(r.error); } items = items.filter(x => String(x.id) !== v); if (!App.server) try { localStorage.setItem(LOCAL, JSON.stringify(items)); } catch {} apply(); if (String(editing) === v) editing = 0; pages.owner(); };
async function drawStats() {
  $('obody').innerHTML = '<p>Loading…</p>'; const r = await api('GET', 'stats'); if (!$('obody') || otab !== 'stats') return;
  if (r.error) return $('obody').innerHTML = `<p>${esc(r.error)}</p>`;
  const rate = (id, v) => (r.rate.find(x => x.k === id && x.v === v) || { n: 0 }).n;
  const tiles = list => `<div class="tiles">${list.map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('')}</div>`;
  $('obody').innerHTML = `<h2>Members by plan</h2><p class="soft">Active members, not counting admins. The site doesn’t take payments yet: plans are what you set under Users.</p>${tiles([[r.free, 'Free'], [r.monthly + r.annual, 'Paid'], [r.monthly, 'Paid monthly'], [r.annual, 'Paid yearly']])}
  <h2 style="margin-top:28px">Accounts</h2>${tiles([[r.members, 'All accounts'], [r.week, 'New in 7 days'], [r.month, 'New in 30 days'], [r.active_week, 'Logged in, last 7 days'], [r.admins, 'Admins'], [r.disabled, 'Disabled'], [r.banned, 'Banned']])}
  <h2 style="margin-top:28px">Classes</h2><p class="soft" style="margin-top:6px">After each class, members can say if it was too easy, about right or too hard.</p><div class="scroll"><table class="six"><thead><tr><th>Class</th><th>Passed</th><th>Too easy</th><th>About right</th><th>Too hard</th></tr></thead><tbody>${CLASSES.map(c => `<tr><th scope="row">${c.name}</th><td>${r.passed[c.id] || 0}</td><td>${rate(c.id, '-1')}</td><td>${rate(c.id, '0')}</td><td>${rate(c.id, '1')}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- every question with its answer, for whoever checks the poker ----------
pages.review = () => {
  if (App.server && !(App.user && App.user.owner)) return App.go('admin');
  const show = c => sp(c).map(Poker.show).join(' '), Q = (x, i) => `<div class="a"><p><b>${i + 1}. ${x.v}</b> ${x.g || ''} ${x.s && x.s.y !== 'watch' ? `[${(Chart.SEAT.find(s => s[0] === x.s.y) || [])[1]}${Object.entries(x.s.a).map(([k, v]) => `; ${(Chart.SEAT.find(s => s[0] === k) || [])[1].toLowerCase()}: ${v.toLowerCase()}`).join('')}]` : ''} ${x.me ? `Hand: ${show(x.me)}.` : ''} ${x.opp ? `His: ${show(x.opp)}.` : ''} ${x.bd ? `Board: ${show(x.bd)}.` : ''} ${x.q}</p><p class="ok">${x.o[0]}</p><p class="soft">Not: ${x.o.slice(1).join(' / ')}</p><p>${x.e}</p></div>`;
  const seats = Chart.SEAT, S = (k, s, a) => Chart.ALL.filter(h => Chart.act(k, s, h) === a).join(' ');
  render(`<div class="noprint">${felt(back('admin', 'Admin page') + '<h1>Check every answer</h1><p class="big">Everything in one place for the strong player who’s checking the poker. Print it, or read it together on the screen.</p><div class="nav"><button class="btn" data-act="print">Print all of it</button></div>')}</div><section class="in pad"><h2>Level test</h2>${TEST.map(Q).join('')}${CLASSES.filter(c => c.qs).map(c => `<h2 style="margin-top:32px">${c.name}</h2><p>${c.idea}</p>${c.qs.map(Q).join('')}`).join('')}${QUIZZES.map(z => `<h2 style="margin-top:32px">${z.name}</h2>${z.qs.map(Q).join('')}`).join('')}
  <h2 style="margin-top:32px">The starting-hand chart</h2>${seats.map(([k, n]) => `<h3 style="margin-top:18px">${n}</h3>${Chart.SIT.filter(([s]) => Chart.possible(k, s)).map(([s, t]) => `<p><b>${t}:</b> raise ${S(k, s, 'R') || 'nothing'}${S(k, s, 'C') ? `; call ${S(k, s, 'C')}` : ''}</p>`).join('')}`).join('')}</section>`, 'Check every answer');
};
}
