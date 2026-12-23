// "My game": the private notebook, tonight's counter, the weekly goal, the game plan and the bad-night page.
{
const { $, esc, card, cards, render, top, getX, setX, acts, pages, felt, back, pills, row, api } = App;
const { sp, mix } = Poker;
const home = () => back('game', 'My game');
const day = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const needAccount = (what) => App.server && !App.user ? (render(felt(`<h1>${what}</h1><p class="big">Create a free account so this is saved and only you can see it.</p><div class="nav"><a class="btn go" href="#signup">Create an account</a><a class="btn" href="#signin">Log in</a></div>`), what), true) : false;

// ---------- hub ----------
App.needAccount = title => needAccount(title);
pages.game = () => {
  if (needAccount('My game')) return;
  const [n, of] = App.classCount(), t = App.P.tests, g = goalNow();
  render(felt(`<h1>My game</h1><p class="big">${n} of ${of} classes passed.${t.length ? ` Your level: ${App.LEVELS[App.levelOf(t[t.length - 1].n)][0]}.` : ''}${g ? ` This week: ${g.name.toLowerCase()}.` : ''}</p>`) + `<section class="in pad list">
  ${row('results', 'My results', 'Track cash games and tournaments: what went in, what came out.')}${row('weak', 'My weak spots', 'Review what you’ve missed in classes and the level test.', App.weakCount && App.weakCount() ? `${App.weakCount()} to review` : '')}${row('goal', 'My one thing this week', 'Pick one skill, practice it here, then try it at the table.', g ? 'Set' : '')}${row('tonight', 'Tonight', 'Tap once for every hand you play. Most people are surprised.')}${row('notes', 'My hands', 'A private notebook for hands, players and lessons.')}${row('plan', 'My game plan', 'Write it before you sit down. It’s hard to think clearly ten hours in.')}${row('badnight', 'After a bad night', 'Read this before you play again.')}${row('progress', 'My badges and scores', App.user ? 'Your badges, test scores and account.' : 'Your badges and test scores.')}</section>`, 'My game');
};

// ---------- one thing this week ----------
const GOALS = [['early', 'Fold more from early seats', 'position', 'drill', 'For one hour, fold every weak hand from the first three seats.'], ['limp', 'Raise or fold, never limp first', 'start', 'chart', 'Don’t be the first to just call. Not once, all night.'], ['size', 'Bet the right amount', 'size', 'quiz-pot', 'Before each bet, say the size of the pot to yourself.'], ['price', 'Know the price before I call', 'price', 'ahead', 'Before each call, ask how often you need to win.'], ['stop', 'One bluff, then stop', 'bluff', 'bluff', 'Bet the flop once when you missed. If he calls, you’re done.'], ['fold', 'Fold one pair to a big raise', 'fold', 'could', 'When a quiet player raises big, let one pair go.'], ['watch', 'Watch the hands I’m not in', 'tells', 'watch', 'Learn one true thing about two different players.'], ['same', 'Take the same time on every hand', 'tells', 'cards', 'Look at your cards, count to three, then act. Every hand.'], ['blinds', 'Stop protecting my blinds', 'defend', 'chart', 'Fold every blind you wouldn’t have paid full price for.'], ['paid', 'Bet my good hands bigger', 'value', 'flop', 'Find one player who calls too much and charge him.']];
const goalNow = () => { const g = getX('goal'); const f = g && GOALS.find(x => x[0] === g.id); return f && { ...g, name: f[1], cls: f[2], tool: f[3], tryit: f[4] }; };
pages.goal = () => {
  if (needAccount('My one thing this week')) return;
  const g = goalNow(), done = getX('tries', {});
  const c = g && CLASSES.find(x => x.id === g.cls);
  render(felt(home() + (g ? `<h1>${g.name}</h1><p class="big">Do these three things this week.</p><ol class="big steps3"><li><a href="#class-${g.cls}">Take the class: ${c.name}</a></li><li><a href="#${g.tool}">Practice it here for five minutes</a></li><li>At the table: ${g.tryit}</li></ol><p>You’ve tried it ${done[g.id] || 0} of 3 times.</p><div class="nav"><button class="btn go" data-act="goal-did">I tried it at the table</button><button class="btn" data-act="goal-new">Pick a different one</button></div>` : '<h1>Pick one thing for this week</h1><p class="big">Choose something you control, like folding more. Never a dollar amount. You can’t control that.</p>')) + `<section class="in pad list"><h2>${g ? 'All ten' : 'Which one would help you most?'}</h2>${GOALS.map(x => `<button class="item" data-act="goal-pick" data-v="${x[0]}"><h3>${x[1]}</h3><span class="st8">${(done[x[0]] || 0) >= 3 ? 'Done' : done[x[0]] ? `${done[x[0]]} of 3` : ''}</span><span class="soft">${x[4]}</span></button>`).join('')}</section>`, 'My one thing this week');
};
acts['goal-pick'] = v => { setX('goal', { id: v, from: Date.now() }); pages.goal(); top(); };
acts['goal-new'] = () => { setX('goal', { id: '' }); pages.goal(); top(); };
acts['goal-did'] = () => { const g = goalNow(), t = { ...getX('tries', {}) }; t[g.id] = (t[g.id] || 0) + 1; setX('tries', t); pages.goal(); App.toast(t[g.id] === 3 ? 'That’s three times. It’s starting to be a habit. Pick another when you’re ready.' : ''); };

// ---------- tonight ----------
const T0 = { hands: 0, laps: 0, won: 0, lost: 0 };
pages.tonight = () => {
  if (needAccount('Tonight')) return;
  const t = { ...T0, ...getX('tonight', {}) }, avg = t.laps ? t.hands / t.laps : 0, g = goalNow();
  render(felt(home() + `<h1>Tonight</h1><p class="big">Tap once each time you choose to put chips in, and once each time the button goes all the way around. Do it between hands.</p>${g ? `<p><b>Your one thing:</b> ${g.tryit}</p>` : ''}`) + `<section class="in pad"><div class="count">${[['hands', 'Hands I played'], ['laps', 'Trips around the table'], ['won', 'Showed my cards and won'], ['lost', 'Showed my cards and lost']].map(([k, n]) => `<div><button data-act="tap" data-v="${k}"><b>${t[k]}</b><span>${n}</span></button><button class="linkish" data-act="untap" data-v="${k}" ${t[k] ? '' : 'disabled'} aria-label="Take one off ${n}">Take one off</button></div>`).join('')}</div>
  <div class="result" aria-live="polite">${t.laps ? `<p class="big">You’re playing about <b>${avg.toFixed(1)} hands</b> per trip around the table. ${avg > 3 ? 'That’s a lot. The chart plays about one or two.' : avg >= .5 ? 'That’s about what the chart plays.' : 'That’s very tight. Fine if the cards are bad.'}</p>` : '<p class="big">With the starting-hand chart, you’d play only one or two hands per trip around the table.</p>'}${t.won + t.lost > 4 ? `<p class="big">When you showed your cards, you won <b>${Math.round(t.won / (t.won + t.lost) * 100)}%</b>. Around half is healthy. Much lower usually means calling with second best.</p>` : ''}</div>
  <h2 style="margin-top:26px">Before you go home</h2><form id="fn" style="margin-top:12px"><label>If you could tell yourself one thing at the start of tonight, what would it be?<textarea id="nt" rows="3" maxlength="1000" required></textarea></label><p class="err" role="alert"></p><button class="btn go">Save it and start fresh</button></form></section>`, 'Tonight');
};
acts.tap = v => { const t = { ...T0, ...getX('tonight', {}) }; t[v]++; setX('tonight', t); pages.tonight(); document.querySelector(`[data-act="tap"][data-v="${v}"]`).focus({ preventScroll: true }); };
acts.untap = v => { const t = { ...T0, ...getX('tonight', {}) }; t[v] = Math.max(0, t[v] - 1); setX('tonight', t); pages.tonight(); };
acts['form-fn'] = async f => { const t = { ...T0, ...getX('tonight', {}) }; const line = t.hands || t.laps ? `\n\nHands played: ${t.hands}. Trips around: ${t.laps}. Showed and won: ${t.won}. Showed and lost: ${t.lost}.` : ''; const err = await addNote({ kind: 'night', text: $('nt').value.trim() + line }); if (err) return f.querySelector('.err').textContent = err; setX('tonight', T0); App.go('notes'); };

// ---------- notebook ----------
let N = null, tab = 'all', draft = { kind: 'hand' };
const LOCAL = 'poker-notes';
const readN = () => { try { return JSON.parse(localStorage.getItem(LOCAL)) || []; } catch { return []; } };
const writeN = v => { try { localStorage.setItem(LOCAL, JSON.stringify(v)); } catch {} };
async function loadNotes() { if (N) return; if (!App.server) { N = readN(); return; } const r = await api('GET', 'notes'); if (r.error) throw r.error; N = r.notes; }
async function addNote(n) {
  if (!App.server) { N = N || readN(); N.unshift({ id: Date.now(), at: Date.now(), ...n }); writeN(N); return ''; }
  const r = await api('POST', 'notes', n); if (r.error) return r.error; if (N) N.unshift(r.note); return '';
}
App.forget = () => { N = null; };
const KINDS = { hand: 'A hand', player: 'A player', night: 'A lesson' }, LUCK = { gg: 'Played well, got lucky', gb: 'Played well, got unlucky', bg: 'Made a mistake, got lucky', bb: 'Made a mistake and paid for it' };
pages.notes = async () => {
  if (needAccount('My hands')) return;
  try { await loadNotes(); } catch (e) { return render(felt(home() + '<h1>My hands</h1><p class="big">Your notes didn’t load. Check your connection and try again.</p>'), 'My hands'); }
  if (!/^#notes/.test(location.hash)) return;
  const d = draft; if (d.kind === 'hand') App.pad([{ k: 'me', n: 2, label: 'My cards' }, { k: 'bd', n: 5, label: 'Board' }], () => {});
  const list = N.filter(n => tab === 'all' || n.kind === tab), sh = N.filter(n => n.res === 'won' || n.res === 'lost'), w = sh.filter(n => n.res === 'won').length, bad = N.filter(n => (n.luck || '')[0] === 'b').length;
  render(felt(home() + `<h1>My hands</h1><p class="big">Only you can see this. One hand a week is plenty.</p>${sh.length > 4 ? `<p>When you showed your cards, you won ${Math.round(w / sh.length * 100)}% of ${sh.length} hands. Around half is healthy.</p>` : ''}${bad > 2 ? `<p>You’ve marked ${bad} hands as mistakes. Read those again and look for the one you keep making.</p>` : ''}`) + `<section class="in pad"><h2>Write one down</h2>${pills('note-kind', Object.entries(KINDS), d.kind, 'Kind of note')}<form id="fnote" class="wide" style="margin-top:16px">${d.kind === 'hand' ? App.padHtml() : ''}<label>${{ hand: 'What happened?', player: 'What did you see him do?', night: 'What did you learn?' }[d.kind]}<textarea id="ntext" rows="4" maxlength="3000" required placeholder="${{ hand: 'I was on the button. He raised to $15 from the first seat and I called...', player: 'Seat 4, blue hat: called $60 with third pair', night: 'I should have gone home when I got tired' }[d.kind]}"></textarea></label>
  ${d.kind === 'player' ? '<p class="soft">Write what he did, not how you felt. “Called $60 with third pair” helps you next time. “Terrible player” doesn’t.</p>' : ''}
  ${d.kind === 'hand' ? `<div><b>Did you show your cards at the end?</b>${pills('note-res', [['won', 'Yes, and won'], ['lost', 'Yes, and lost'], ['', 'No']], d.res ?? '', 'Showdown')}</div><div><b>Looking back, how did it go?</b>${pills('note-luck', Object.entries(LUCK), d.luck || '', 'Looking back')}</div>` : ''}<p class="err" role="alert"></p><button class="btn go">Save it</button></form>
  <h2 style="margin-top:36px">My notes</h2>${N.length ? pills('note-tab', [['all', 'All'], ...Object.entries(KINDS)], tab, 'Show') : ''}<div>${list.length ? list.map(n => `<div class="a note1"><p class="soft">${day(n.at)}. ${KINDS[n.kind] || 'A note'}${n.res ? `. Showed and ${n.res}` : ''}${n.luck ? `. ${LUCK[n.luck] || ''}` : ''}</p>${n.me || n.bd ? `<div class="hands mini">${n.me ? `<div>${cards(n.me)}</div>` : ''}${n.bd ? `<div>${cards(n.bd)}</div>` : ''}</div>` : ''}<p class="pre">${esc(n.text)}</p><button class="linkish" data-act="note-del" data-v="${n.id}">Delete</button></div>`).join('') : `<p style="margin-top:12px">${N.length ? 'Nothing here yet.' : 'Your first note will show up here.'}</p>`}</div></section>`, 'My hands');
};
const keep = f => { const t = $('ntext') ? $('ntext').value : ''; f(); pages.notes().then(() => { if ($('ntext')) $('ntext').value = t; }); };
acts['note-kind'] = v => keep(() => draft = { kind: v });
acts['note-res'] = (v, b) => { draft.res = v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
acts['note-luck'] = (v, b) => { draft.luck = draft.luck === v ? '' : v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b && !!draft.luck)); };
acts['note-tab'] = v => keep(() => tab = v);
acts['form-fnote'] = async f => { const b = f.querySelector('.btn.go'), n = { kind: draft.kind, text: $('ntext').value.trim(), ...(draft.kind === 'hand' ? { me: App.padCards('me'), bd: App.padCards('bd'), res: draft.res || '', luck: draft.luck || '' } : {}) }; b.disabled = true; const err = await addNote(n); b.disabled = false; if (err) return f.querySelector('.err').textContent = err; draft = { kind: draft.kind }; pages.notes(); };
acts['note-del'] = async (v, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; } if (App.server) { const r = await api('DELETE', 'notes/' + v, {}); if (r.error) return App.toast(r.error); } N = N.filter(n => String(n.id) !== v); if (!App.server) writeN(N); pages.notes(); };

// ---------- game plan ----------
const PLAN = [['money', 'The most I’ll bring tonight, and be fine losing'], ['time', 'I’ll stop at'], ['early', 'From early seats, I play'], ['raise', 'When someone raises before me, I'], ['one', 'My one thing to work on'], ['tilt', 'When I get upset, I’ll'], ['remind', 'What I want to remember']];
pages.plan = () => {
  if (needAccount('My game plan')) return;
  const p = getX('plan', {});
  render(`<div class="noprint">${felt(home() + '<h1>My game plan</h1><p class="big">Write it at home while your head is clear. Then read it before you sit down and on every break.</p>')}</div><section class="in pad"><form id="fplan" class="wide">${PLAN.map(([k, q]) => `<label>${q}<textarea id="pl-${k}" rows="2" maxlength="400">${esc(p[k] || '')}</textarea></label>`).join('')}<div class="nav noprint"><button class="btn go">Save my plan</button><button type="button" class="btn" data-act="print">Print it</button></div><p role="status" id="plok"></p></form></section>`, 'My game plan');
};
acts['form-fplan'] = () => { setX('plan', Object.fromEntries(PLAN.map(([k]) => [k, $('pl-' + k).value.trim()]))); $('plok').textContent = 'Saved.'; };

// ---------- after a bad night ----------
const MAD = [['He got lucky and beat me.', 'He called when he shouldn’t have. Players like that are why the game is worth playing. You want him to call again.'], ['I haven’t had a hand all night.', 'Three hours without aces, kings or queens happens about 3 times in 10. It’s normal, and it’s no reason to play bad cards.'], ['I want to get him back.', 'He’s just another player. Forget him and wait for a good hand.'], ['I played badly and I know it.', 'Good. That’s the only kind of loss you can fix. Write down the one hand that bothers you most.'], ['I need to win it back.', 'Nobody has to win it back tonight. That feeling is the sign to go home. If it’s hard to stop, free and private help is there any time at 1-800-MY-RESET.']];
let mad = null;
pages.badnight = () => { render(felt(home() + '<h1>After a bad night</h1><p class="big">Everyone has them, including the best players in the world. What’s bothering you most?</p>') + `<section class="in pad"><div class="ops">${MAD.map((m, i) => `<button data-act="mad" data-v="${i}" aria-pressed="${mad === i}">“${m[0]}”</button>`).join('')}</div><div class="result" aria-live="polite">${mad == null ? '' : `<p class="big">${MAD[mad][1]}</p>`}</div>
  <h2 style="margin-top:30px">Bad luck, or a bad habit?</h2><p class="big" style="margin-top:8px">Think of your biggest losing hand. If you switched cards with him, would he have lost as much as you did? If yes, it was luck. If no, there’s something to learn.</p><div class="nav"><a class="btn go" href="#notes">Write that hand down</a><a class="btn" href="#quiz-luck">Good play, or good luck?</a></div>
  <h2 style="margin-top:30px">Then leave it alone for a day</h2><p class="big" style="margin-top:8px">Read what you wrote tomorrow. It will make a lot more sense.</p></section>`, 'After a bad night'); };
acts.mad = v => { mad = +v; pages.badnight(); document.querySelector(`[data-act="mad"][data-v="${v}"]`).focus({ preventScroll: true }); };

// ---------- about ----------
pages.about = () => render(felt('<h1>About this site</h1><p class="big">Built by a player who has cashed three times at the World Series of Poker, and who got tired of not understanding what everyone was talking about.</p>') + '<section class="in pad stack"><h2>Who it’s for</h2><p class="big">People who learn by doing. You may be brand new, or you may have played for 20 years and still nod along when someone tells you about a hand.</p><h2>What it isn’t</h2><p class="big">There’s no real money here, no promise that you’ll win, and no computer to beat. It teaches one game, No Limit Hold’em, mostly at the stakes people really play.</p><h2>How to use it</h2><p class="big">Take the level test, start the class it gives you, and pick one thing to try the next time you play.</p><div class="nav"><a class="btn go" href="#test">Find my level</a></div></section>', 'About');

// ---------- four-color cards ----------
const KEY4 = 'poker-four'; let four = false; try { four = localStorage.getItem(KEY4) === '1'; } catch {}
const show4 = () => { document.body.classList.toggle('four', four); $('four').textContent = four ? 'Use two-color cards' : 'Use four-color cards'; }; show4();
$('four').addEventListener('click', () => { four = !four; try { localStorage.setItem(KEY4, four ? '1' : '0'); } catch {} show4(); });
}
