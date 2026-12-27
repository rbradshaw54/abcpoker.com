// The starting-hand chart. This is the ONE list the chart, the printout and the "Play or fold?" drill all read from.
// To change what a seat plays, change it here. AKs = same suit, AKo = different suits, QQ = a pair.
(function (G) {
  const SEAT = [['UTG', 'First seat', 'early'], ['U1', 'Second seat', 'early'], ['U2', 'Third seat', 'early'], ['LJ', 'Lojack', 'middle'], ['HJ', 'Hijack', 'middle'], ['CO', 'Cutoff', 'late'], ['BTN', 'Button', 'late'], ['SB', 'Small blind', 'blind'], ['BB', 'Big blind', 'blind']];
  const SIT = [['open', 'Everyone folded'], ['limp', 'Someone just called'], ['early', 'Raise, early seat'], ['late', 'Raise, late seat'], ['crowd', 'Raise and callers'], ['three', 'Raise and re-raise'], ['back', 'I got re-raised']];
  const L = s => s.split(' '), RK = Poker.R;

  // How this chart was made (rebuilt December 2026 from calculation, not copied from any published chart):
  // 1. Every starting hand was ranked by how often it wins against one and against four random hands.
  // 2. A seat opens the hands it is more likely than not to be ahead with: with more players still to act, fewer hands.
  //    The small blind is kept at the cutoff's list, because it acts first after the flop.
  // 3. Small pairs and suited neighbors are added in late seats, since the ranking undervalues what they can win.
  // Facing a raise, hands were compared with the hands the raiser would have.

  // Everyone folded to you: each line ADDS hands to the lines before it. "say" is the sentence members learn.
  const STEPS = [
    { seats: ['UTG'], name: 'Any seat', say: '8-8 and up, A-K, A-Q, K-Q, and suited A-J, A-10, K-J, K-10 or Q-J', add: L('AA KK QQ JJ TT 99 88 AKs AKo AQs AQo KQs KQo AJs ATs KJs KTs QJs') },
    { seats: ['U1', 'U2'], name: 'Second seat on', say: '7-7, any A-J, and suited A-9 or Q-10', add: L('77 AJo A9s QTs') },
    { seats: ['LJ'], name: 'Lojack on', say: 'Any A-10 or K-J, and suited J-10 or A-8', add: L('ATo KJo JTs A8s') },
    { seats: ['HJ'], name: 'Hijack on', say: '6-6 and 5-5, any Q-J or K-10, suited K-9, and suited A-5 to A-7', add: L('66 55 QJo KTo K9s A7s A6s A5s') },
    { seats: ['CO', 'SB'], name: 'Cutoff on', say: 'Every pair, any two cards 10 or higher, every suited ace, any A-9, and suited K-8, Q-9, J-9, 10-9 or 9-8', add: L('44 33 22 QTo JTo A9o A4s A3s A2s K8s Q9s J9s T9s 98s') },
    { seats: ['BTN'], name: 'Button', say: 'A-8, A-7, K-9, Q-9, suited K-4 to K-7, suited Q-8, J-8 or 10-8, and suited neighbors down to 6-5', add: L('A8o A7o K9o Q9o K7s K6s K5s K4s Q8s J8s T8s 87s 76s 65s') }];
  const OPEN = {}; let sum = [];
  STEPS.forEach(t => { sum = [...sum, ...t.add]; t.seats.forEach(k => OPEN[k] = new Set(sum)); });

  // Other situations: R = raise, C = call. Anything not listed is a fold.
  const SMALL = '99 88 77 66 55 44 33 22', ACES = 'A9s A8s A7s A6s A5s A4s A3s A2s', NEAR = 'T9s 98s 87s 76s 65s';
  const rule = (r, c) => ({ R: new Set(L(r)), C: new Set(L(c)) });
  // Someone just called: raise what you would open from an earlier seat, call along with hands that can hit big.
  const LIMP = { early: rule('AA KK QQ JJ TT 99 AKs AKo AQs AQo KQs KQo AJs', `88 77 66 55 44 33 22 ATs KJs KTs QJs`),
    middle: rule('AA KK QQ JJ TT 99 88 AKs AKo AQs AQo AJs AJo KQs KQo ATs KJs', `77 66 55 44 33 22 KTs QJs QTs JTs A9s`),
    late: rule('AA KK QQ JJ TT 99 88 77 AKs AKo AQs AQo AJs AJo ATs ATo KQs KQo KJs KJo KTs QJs', `66 55 44 33 22 ${ACES} QTs JTs K9s QJo KTo ${NEAR}`) };
  // Someone raised. An early raise means strong hands, so continue with less. A late raise can be answered more often.
  const E3 = 'AA KK QQ AKs AKo', L3 = 'AA KK QQ JJ TT AKs AKo AQs', PAIRS = '88 77 66 55 44 33 22';
  const RAISED = {
    early: { seat: rule(E3, `JJ TT 99 ${PAIRS} AQs AQo AJs ATs KQs`), SB: rule(E3, 'JJ TT 99 AQs AQo'), BB: rule(E3, `JJ TT 99 ${PAIRS} AQs AQo AJs ATs KQs KJs KTs QJs JTs T9s 98s`) },
    late: { seat: rule(L3, `99 ${PAIRS} AQo AJs AJo ATs ATo A9s KQs KQo KJs KJo KTs`), SB: rule(L3, '99 88 77 66 AJs AJo ATs ATo KQs'), BB: rule(L3, `99 ${PAIRS} AQo AJs AJo ATo ${ACES} ATs KQs KQo KJs KJo KTs QJs QJo QTs JTs ${NEAR}`) },
    crowd: { seat: rule(E3, `JJ TT 99 ${PAIRS} AQs AJs KQs`), late: rule(E3, `JJ TT 99 ${PAIRS} AQs AJs ATs KQs KJs QJs JTs T9s 98s 87s`), SB: rule(E3, `JJ TT 99 ${PAIRS} AQs`), BB: rule(E3, `JJ TT 99 ${PAIRS} AQs AJs ATs KQs KJs QJs JTs T9s 98s 87s`) } };
  const THREE = rule('AA KK', 'QQ AKs'), BACK = rule('AA KK', 'QQ JJ AKs AKo');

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
