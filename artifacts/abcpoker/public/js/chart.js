// The starting-hand chart. This is the ONE list the chart, the printout and the "Play or fold?" drill all read from.
// To change what a seat plays, change it here. AKs = same suit, AKo = different suits, QQ = a pair.
(function (G) {
  const SEAT = [['UTG', 'First seat', 'early'], ['U1', 'Second seat', 'early'], ['U2', 'Third seat', 'early'], ['LJ', 'Lojack', 'middle'], ['HJ', 'Hijack', 'middle'], ['CO', 'Cutoff', 'late'], ['BTN', 'Button', 'late'], ['SB', 'Small blind', 'blind'], ['BB', 'Big blind', 'blind']];
  const SIT = [['open', 'Everyone folded'], ['limp', 'Someone just called'], ['early', 'Raise, early seat'], ['late', 'Raise, late seat'], ['crowd', 'Raise and callers'], ['three', 'Raise and re-raise'], ['back', 'I got re-raised']];
  const L = s => s.split(' '), RK = Poker.R;

  // Everyone folded to you: each line ADDS hands to the lines before it. "say" is the sentence members learn.
  const STEPS = [
    { seats: ['UTG'], name: 'Any seat', say: '8-8 and up, A-K, A-Q, and A-J or A-10 suited', add: L('AA KK QQ JJ TT 99 88 AKs AKo AQs AQo AJs ATs') },
    { seats: ['U1', 'U2'], name: 'Second seat on', say: '5-5 to 7-7, any A-J, and K-Q suited', add: L('77 66 55 AJo KQs') },
    { seats: ['LJ'], name: 'Lojack on', say: 'Every other pair, and any K-Q', add: L('44 33 22 KQo') },
    { seats: ['HJ'], name: 'Hijack on', say: 'A-10, K-J and Q-J', add: L('ATo KJs KJo QJs QJo') },
    { seats: ['CO', 'SB'], name: 'Cutoff on', say: 'Any two cards 10 or higher, any suited ace, and suited neighbors down to 7-6', add: L('KTs KTo QTs QTo JTs JTo A9s A8s A7s A6s A5s A4s A3s A2s T9s 98s 87s 76s') },
    { seats: ['BTN'], name: 'Button', say: 'Suited cards with one gap, like 9-7, down to 7-5', add: L('J9s T8s 97s 86s 75s') }];
  const OPEN = {}; let sum = [];
  STEPS.forEach(t => { sum = [...sum, ...t.add]; t.seats.forEach(k => OPEN[k] = new Set(sum)); });

  // Other situations: R = raise, C = call. Anything not listed is a fold.
  const SMALL = '99 88 77 66 55 44 33 22', ACES = 'A9s A8s A7s A6s A5s A4s A3s A2s', NEAR = 'T9s 98s 87s 76s 65s', GAP = 'J9s T8s 97s 86s 75s';
  const rule = (r, c) => ({ R: new Set(L(r)), C: new Set(L(c)) });
  const LIMP = { early: rule('AA KK QQ JJ TT AKs AKo AQs AQo AJs KQs', SMALL + ' ATs AJo'),
    middle: rule('AA KK QQ JJ TT AKs AKo AQs AQo AJs AJo KQs', SMALL + ' ATs KQo KJs QJs JTs'),
    late: rule('AA KK QQ JJ TT 99 AKs AKo AQs AQo AJs AJo ATs KQs KQo', `88 77 66 55 44 33 22 ${ACES} KJs KTs QJs QTs JTs ${NEAR} ${GAP}`) };
  const RAISED = {
    early: { seat: rule('AA KK QQ AKs AKo', 'JJ TT ' + SMALL + ' AQs AJs'), SB: rule('AA KK QQ AKs AKo', 'JJ TT 99 88 77 AQs'), BB: rule('AA KK QQ AKs AKo', `JJ TT ${SMALL} AQs AQo AJs ATs KQs KJs QJs JTs T9s 98s`) },
    late: { seat: rule('AA KK QQ JJ AKs AKo AQs', `TT ${SMALL} AQo AJs AJo ATs ATo KQs KQo KJs QJs JTs`), SB: rule('AA KK QQ JJ AKs AKo AQs', 'TT 99 88 77 AQo AJs KQs'), BB: rule('AA KK QQ JJ TT AKs AKo AQs', `${SMALL} AQo AJs AJo ATs ATo ${ACES} KQs KQo KJs KJo KTs QJs QTs JTs ${NEAR}`) },
    crowd: { seat: rule('AA KK QQ AKs AKo', 'JJ TT ' + SMALL + ' AQs AJs KQs'), late: rule('AA KK QQ AKs AKo', `JJ TT ${SMALL} AQs AJs ATs KQs KJs QJs JTs T9s 98s 87s`), SB: rule('AA KK QQ AKs AKo', 'JJ TT ' + SMALL + ' AQs'), BB: rule('AA KK QQ AKs AKo', `JJ TT ${SMALL} AQs AJs ATs KQs KJs QJs JTs T9s 98s 87s`) } };
  const THREE = rule('AA KK', 'QQ AKs AKo'), BACK = rule('AA KK', 'QQ JJ AKs AKo');

  const tier = k => ({ early: 'early', middle: 'middle', late: 'late', blind: 'late' })[SEAT.find(s => s[0] === k)[2]];
  // Can this happen in this seat?
  function possible(seat, sit) {
    const i = SEAT.findIndex(s => s[0] === seat);
    if (sit === 'open') return seat !== 'BB';
    if (sit === 'limp' || sit === 'early') return i >= 1;
    if (sit === 'late') return i >= 5;
    if (sit === 'crowd' || sit === 'three') return i >= 2;
    return seat !== 'BB';
  }
  function act(seat, sit, hand) {
    const pick = r => r.R.has(hand) ? 'R' : r.C.has(hand) ? 'C' : 'F';
    if (sit === 'open') return OPEN[seat].has(hand) ? 'R' : 'F';
    if (sit === 'limp') { const a = pick(LIMP[tier(seat)]); return seat === 'BB' && a !== 'R' ? 'K' : a; }
    if (sit === 'three') return pick(THREE);
    if (sit === 'back') return pick(BACK);
    const t = RAISED[sit];
    return pick(t[seat] || (sit === 'crowd' && tier(seat) === 'late' ? t.late : t.seat));
  }
  const WORD = { R: 'Raise', C: 'Call', F: 'Fold', K: 'Check' };
  const ALL = []; for (let i = 12; i >= 0; i--) for (let j = 12; j >= 0; j--) ALL.push(i === j ? RK[i] + RK[i] : i > j ? RK[i] + RK[j] + 's' : RK[j] + RK[i] + 'o');
  const count = h => h.length === 2 ? 6 : h[2] === 's' ? 4 : 12;
  const percent = (seat, sit, a) => ALL.reduce((n, h) => n + (act(seat, sit, h) === a ? count(h) : 0), 0) / 13.26;

  const up = s => s[0].toUpperCase() + s.slice(1);
  const words = h => h.length === 2 ? `A pair of ${Poker.many(RK.indexOf(h[0]))}` : `${up(Poker.one(RK.indexOf(h[0])))}-${Poker.one(RK.indexOf(h[1]))}, ${h[2] === 's' ? 'same suit' : 'different suits'}`;
  function why(seat, sit, h) {
    const a = act(seat, sit, h), f = Poker.family(h), hi = RK.indexOf(h[0]), lo = RK.indexOf(h[1]);
    if (sit === 'back') return a === 'R' ? 'Only one hand beats kings, and none beats aces. Raise again.' : a === 'C' ? 'It’s strong, but a re-raise means strength too. Call and see the flop.' : 'He heard your raise and raised anyway. Against a careful player, let it go. You lose only your first raise.';
    if (sit === 'three') return a === 'R' ? 'Two people like their hands and yours is still better. Raise again.' : a === 'C' ? 'It’s good enough to continue, but don’t get carried away.' : 'Two people already showed strength. This isn’t the hand to join them with.';
    if (a === 'K') return 'You already paid $3, so the flop is free. Never fold when you can check.';
    if (a === 'R') return f === 'big' ? 'It’s probably the best hand right now. Raise and get paid for it.' : f === 'small' ? 'Raise. You might win right away, and a third one on the flop is well hidden.' : f === 'high' ? 'Two high cards that work together. Raise and take charge of the hand.' : 'In this seat few players are left. You may win right now, and it can still make a big hand.';
    if (a === 'C') return f === 'small' ? 'Call, hoping for a third one on the flop. You want at least ten times the call in front of both of you.' : f === 'near' || f === 'ace' || f === 'junk' ? 'Call and see a flop. You want a straight, a flush or a strong draw, not one pair.' : f === 'big' ? 'Too good to fold, but a raise here mostly gets action from better hands.' : 'Good enough to call, not good enough to raise.';
    if (sit === 'open' && lo >= 8) return 'It looks pretty, but too many players are still behind you. Play it from a later seat.';
    if (hi === 12 && h[2] !== 's') return 'An ace with a weaker side card. When you hit your ace, a better ace takes your money.';
    if (hi === 11 && lo < 8) return 'King with a small card. If you hit your king, someone often has a better one.';
    if (f === 'small') return 'Small pairs miss the flop most of the time. Here it costs too much to find out.';
    if (h[2] === 's') return 'Same suit adds only a few percent. From here, that isn’t enough.';
    return 'It rarely makes a strong hand, and when it does, it often makes the second-best one.';
  }
  G.Chart = { SEAT, SIT, STEPS, OPEN, act, possible, percent, count, ALL, WORD, words, why };
})(globalThis);
