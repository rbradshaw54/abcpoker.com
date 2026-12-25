// Session and results tracker (#results, private to each member), WSOP news (#wsop) and Where to learn more (#learn).
{
const { $, esc, api, render, top, toast, felt, back, pills, acts, pages } = App;
const today = () => new Date().toLocaleDateString('en-CA');
const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const money = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const signed = n => (n > 0 ? '+' : '') + money(n);
const net = x => x.cashOut - x.buyIn;
const sum = (list, f) => Math.round(list.reduce((t, x) => t + f(x), 0) * 100) / 100;

// ---------- results ----------
let list = null, show = 'all', kind = 'cash', edit = null;
function chart(rows) {
  if (rows.length < 2) return '';
  let t = 0; const pts = [0, ...rows.slice().reverse().map(x => t += net(x))];
  const hi = Math.max(...pts, 0), lo = Math.min(...pts, 0), y = v => 10 + (hi - v) / (hi - lo || 1) * 180, x = i => 10 + i / (pts.length - 1) * 580;
  return `<figure class="graph"><figcaption>Running total, oldest to newest. High ${money(Math.round(hi))}, low ${money(Math.round(lo))}.</figcaption><svg viewBox="0 0 600 200" role="img" aria-label="Running total now ${signed(Math.round(t))}"><line x1="10" x2="590" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)" stroke-width="2" stroke-dasharray="6 6"/><polyline fill="none" stroke="var(--felt)" stroke-width="3" stroke-linejoin="round" points="${pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/></svg></figure>`;
}
function summary(rows) {
  const total = sum(rows, net), hours = sum(rows, x => x.hours), timed = rows.filter(x => x.hours > 0), ins = sum(rows, x => x.buyIn);
  const tiles = [[signed(total), 'Won or lost'], [rows.length, show === 'tournament' ? 'Tournaments' : 'Sessions'], [rows.filter(x => net(x) > 0).length, 'Finished ahead'], [hours, 'Hours']];
  if (timed.length) tiles.push([signed(Math.round(sum(timed, net) / sum(timed, x => x.hours) * 100) / 100), 'Per hour']);
  if (show === 'cash') tiles.push([signed(Math.round(total / rows.length)), 'Average session']);
  if (show === 'tournament') tiles.push([rows.filter(x => x.cashOut > 0).length, 'Times paid'], [money(ins), 'Total buy-ins'], [ins ? money(Math.round(sum(rows, x => x.cashOut) / ins * 100)) : '$0', 'Back per $100 in']);
  return `<div class="tiles">${tiles.map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('')}</div>${chart(rows)}`;
}
const row = x => `<div class="a own"><div><h3><span class="${net(x) > 0 ? 'ok' : net(x) < 0 ? 'no' : ''}">${signed(net(x))}</span> ${esc(x.place || (x.kind === 'cash' ? 'Cash game' : 'Tournament'))}</h3><p class="soft">${date(x.date)}. ${x.kind === 'cash' ? 'Cash game' : 'Tournament'}${x.stakes ? `, ${esc(x.stakes)}` : ''}. In ${money(x.buyIn)}, out ${money(x.cashOut)}${x.hours ? `, ${x.hours} hours` : ''}${x.finish ? `. Finished ${x.finish}${x.entrants ? ` of ${x.entrants}` : ''}` : ''}.</p>${x.note ? `<p class="pre">${esc(x.note)}</p>` : ''}</div><div class="nav"><button class="btn" data-act="s-edit" data-v="${x.id}">Change</button><button class="btn" data-act="s-del" data-v="${x.id}">Delete</button></div></div>`;
function form() {
  const x = edit || {}, t = kind === 'tournament', val = k => x[k] ?? '';
  const num = (id, label, v, extra) => `<label>${label}<input id="${id}" type="number" inputmode="decimal" min="0" value="${v}" ${extra}></label>`;
  return `<form id="sform" class="wide"><h2>${edit ? 'Change this one' : 'Add a session'}</h2>${pills('s-kind', [['cash', 'Cash game'], ['tournament', 'Tournament']], kind, 'Cash game or tournament')}
    <label style="margin-top:14px">Date<input id="sd" type="date" value="${val('date') || today()}" max="${today()}" required></label>
    <label>${t ? 'Card room' : 'Where did you play?'}<input id="sp" maxlength="80" value="${esc(val('place'))}"></label>
    <label>${t ? 'Event' : 'Stakes'}<input id="ss" maxlength="80" value="${esc(val('stakes'))}" placeholder="${t ? 'Friday $200' : '$1/$3'}"></label>
    ${num('si', t ? 'Total buy-in, with re-entries and fees ($)' : 'Total you bought in for ($)', val('buyIn'), 'step="0.01" required')}
    ${num('so', t ? 'Prize money, 0 if none ($)' : 'What you cashed out ($)', val('cashOut'), 'step="0.01" required')}
    ${num('sh', 'Hours played', x.hours || '', 'step="0.25" max="999"')}
    ${t ? num('sf', 'Where you finished', val('finish') || '', 'step="1"') + num('se', 'How many entered', val('entrants') || '', 'step="1"') : ''}
    <label>Notes<textarea id="sn" rows="2" maxlength="500">${esc(val('note'))}</textarea></label>
    <p class="err" role="alert"></p><button class="btn go">${edit ? 'Save changes' : 'Save'}</button>${edit ? ' <button type="button" class="btn" data-act="s-cancel">Cancel</button>' : ''}</form>`;
}
function draw() {
  const rows = list.filter(x => show === 'all' || x.kind === show);
  render(felt(`${back('game', 'My game')}<h1>My results</h1><p class="big">Cash games and tournaments. Only you can see these.</p>${pills('s-show', [['all', 'Everything'], ['cash', 'Cash games'], ['tournament', 'Tournaments']], show, 'Which results')}`) +
    `<section class="in pad">${rows.length ? summary(rows) : '<p class="big">Nothing here yet. Add your first session below.</p>'}<div id="sbox" style="margin-top:28px">${form()}</div>${rows.length ? `<h2 style="margin-top:32px">History</h2>${rows.map(row).join('')}` : ''}<p class="soft" style="margin-top:20px">If gambling stops being fun, free and private help is available: 1-800-MY-RESET or 1-800-GAMBLER.</p></section>`, 'My results');
}
pages.results = async () => {
  if (App.needAccount('My results')) return;
  if (!list) {
    render(felt('<h1>My results</h1><p class="big">Loading…</p>'));
    const r = await api('GET', 'results');
    if (location.hash !== '#results') return;
    if (r.error) return render(felt(`<h1>My results</h1><p class="big">${esc(r.error)}</p>`));
    list = r.results;
  }
  draw();
};
const redraw = () => { $('sbox').innerHTML = form(); };
// Keep what's been typed when switching between cash game and tournament.
acts['s-kind'] = v => {
  const typed = [...document.querySelectorAll('#sform input, #sform textarea')].map(i => [i.id, i.value]);
  kind = v; redraw();
  typed.forEach(([id, value]) => { if ($(id)) $(id).value = value; });
};
acts['s-show'] = v => { show = v; draw(); };
acts['s-edit'] = v => { edit = list.find(x => String(x.id) === v); kind = edit.kind; redraw(); $('sbox').scrollIntoView(); };
acts['s-cancel'] = () => { edit = null; redraw(); };
acts['s-del'] = async (v, b) => {
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; }
  const r = await api('DELETE', 'results/' + v, {});
  if (r.error) return toast(r.error);
  list = list.filter(x => String(x.id) !== v); if (edit && String(edit.id) === v) edit = null; draw();
};
acts['form-sform'] = async f => {
  const v = id => $(id) ? $(id).value : '', b = f.querySelector('.btn.go');
  b.disabled = true;
  const r = await api(edit ? 'PUT' : 'POST', edit ? 'results/' + edit.id : 'results', { kind, date: v('sd'), place: v('sp'), stakes: v('ss'), buyIn: v('si'), cashOut: v('so'), hours: v('sh'), finish: v('sf'), entrants: v('se'), note: v('sn') });
  b.disabled = false;
  if (r.error) return f.querySelector('.err').textContent = r.error;
  list = [r.result, ...list.filter(x => x.id !== r.result.id)].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  edit = null; draw(); toast('Saved.'); top();
};
const forget = App.forget;
App.forget = () => { list = null; edit = null; if (forget) forget(); };

// ---------- where to learn more. Check a channel before adding it: no poker-room or casino sponsors on the channel. ----------
const CHANNELS = [
  ['SplitSuit', 'James Sweeney', 'Hands after the flop: when to bluff, when you have a hand worth betting, and how the pot grows.', 'https://www.youtube.com/@splitsuit'],
  ['BlackRain79', 'Nathan Williams', 'Basics for beginners and small-stakes players: which hands to play, betting, bluffing and folding. Much of it is about online games.', 'https://www.youtube.com/@BlackRain79Poker'],
  ['PokerCoaching', 'Jonathan Little', 'Lessons for both cash games and tournaments. Some go well past beginner.', 'https://www.youtube.com/@PokerCoaching'],
];
pages.learn = () => {
  render(felt('<h1>Where to learn more</h1><p class="big">Free video channels, if you like to watch someone play a hand through.</p>') +
    `<section class="in pad">${CHANNELS.map(([name, who, what, link]) => `<div class="a"><h3>${name}</h3><p class="soft">${who}</p><p>${what}</p><p><a href="${link}" target="_blank" rel="noopener noreferrer nofollow">Watch on YouTube</a></p></div>`).join('')}<p class="soft" style="margin-top:20px">These aren’t part of abcPoker and we don’t control what they show. They sell their own courses, some teachers also work with online poker sites, and videos can carry ads. You don’t need to buy or sign up for anything. If gambling stops being fun, free and private help is available: 1-800-MY-RESET or 1-800-GAMBLER.</p></section>`, 'Where to learn more');
};

// ---------- WSOP news ----------
const story = x => `<div class="a"><p class="soft">${date(x.on)}</p><h3>${esc(x.title)}</h3>${String(x.text).split(/\n\s*\n/).map(p => `<p class="pre">${esc(p)}</p>`).join('')}${/^https?:\/\//i.test(x.link || '') ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener nofollow">Source: ${esc(new URL(x.link).hostname.replace(/^www\./, ''))}</a></p>` : ''}</div>`;
pages.wsop = () => {
  const added = App.posted ? App.posted('news').map(x => ({ on: x.on || today(), title: x.title, text: x.text, link: x.link, until: x.until })) : [];
  const all = [...added, ...NEWS].sort((a, b) => b.on.localeCompare(a.on));
  const coming = all.filter(x => x.until && x.until >= today()).sort((a, b) => a.until.localeCompare(b.until)), rest = all.filter(x => !coming.includes(x));
  render(felt(`<h1>WSOP news</h1><p class="big">The World Series of Poker in plain English: what’s coming and what just happened.</p><p>Last checked ${date(added.reduce((d, x) => x.on > d ? x.on : d, NEWS_CHECKED))}. Dates and prices can change, so check the source before you book anything.</p>`) +
    `<section class="in pad">${coming.length ? `<h2>Coming up</h2>${coming.map(story).join('')}` : ''}<h2 style="margin-top:28px">News</h2>${rest.map(story).join('')}<p class="soft" style="margin-top:20px">The 2027 summer series in Las Vegas had no announced dates when we last checked. This site isn’t connected with or endorsed by the World Series of Poker.</p></section>`, 'WSOP news');
};
}
