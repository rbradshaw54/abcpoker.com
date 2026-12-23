// Poker engine: ranks hands and deals fresh practice hands, so those answers are always computed, never guessed.
(function (G) {
  const R = '23456789TJQKA', SUITS = 'shdc';
  const DECK = [...R].flatMap(r => [...SUITS].map(s => r + s));
  const sp = s => s ? s.match(/../g) : [];
  const RN = { T: '10', J: 'jack', Q: 'queen', K: 'king', A: 'ace', 6: 'six', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 7: 'seven', 8: 'eight', 9: 'nine' };
  const one = i => R[i] === 'T' ? 'ten' : RN[R[i]];
  const many = i => R[i] === '6' ? 'sixes' : one(i) + 's';
  const CAT = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'A straight', 'A flush', 'A full house', 'Four of a kind', 'A straight flush'];

  function five(c) {
    const r = c.map(x => R.indexOf(x[0])).sort((a, b) => b - a), cnt = {};
    r.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
    const g = Object.entries(cnt).map(([k, n]) => [+k, n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const k = g.map(x => x[0]), n = g.map(x => x[1]), flush = c.every(x => x[1] === c[0][1]);
    const wheel = r.join() === '12,3,2,1,0', str = g.length === 5 && (r[0] - r[4] === 4 || wheel), top = wheel ? 3 : r[0];
    const cat = str && flush ? 8 : n[0] === 4 ? 7 : n[0] === 3 && n[1] === 2 ? 6 : flush ? 5 : str ? 4 : n[0] === 3 ? 3 : n[0] === 2 && n[1] === 2 ? 2 : n[0] === 2 ? 1 : 0;
    return [cat, ...(str ? [top] : k)];
  }
  const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return Math.sign(d); } return 0; };
  function best(cards) {
    const c = typeof cards === 'string' ? sp(cards) : cards;
    let top = null;
    const pick = (s, a) => { if (a.length === 5) { const v = five(a); if (!top || cmp(v, top) > 0) top = v; return; } for (let i = s; i < c.length; i++) pick(i + 1, [...a, c[i]]); };
    pick(0, []);
    return top;
  }
  function describe(v) {
    const [c, a, b] = v;
    return [`${one(a)}-high`, `a pair of ${many(a)}`, `two pair, ${many(a)} and ${many(b)}`, `three ${many(a)}`, `a straight, ${one(a)}-high`, `a flush, ${one(a)}-high`, `a full house, ${many(a)} full of ${many(b)}`, `four ${many(a)}`, `a straight flush, ${one(a)}-high`][c];
  }
  const rnd = n => Math.floor(Math.random() * n), pickOne = a => a[rnd(a.length)];
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const deal = n => mix(DECK).slice(0, n);
  const show = c => (c[0] === 'T' ? '10' : c[0]) + { s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]];

  // "What is your best hand?"
  function genName() {
    const want = 1 + rnd(6);
    for (;;) {
      const d = deal(7), v = best(d);
      if (v[0] !== want) continue;
      const near = mix([0, 1, 2, 3, 4, 5, 6].filter(x => x !== want)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want)).slice(0, 3);
      return { v: 'What is your best hand?', me: d.slice(0, 2).join(''), bd: d.slice(2).join(''), q: 'Use the best five of these seven cards.', o: [CAT[want], ...near.map(x => CAT[x])], e: `You have ${describe(v)}.` };
    }
  }
  // "Who wins?"
  function genWho() {
    const want = [1, 1, -1, -1, 0][rnd(5)];
    for (;;) {
      const d = deal(9), bd = d.slice(4), a = best([...d.slice(0, 2), ...bd]), b = best([...d.slice(2, 4), ...bd]);
      if (cmp(a, b) !== want || Math.max(a[0], b[0]) < 1 || (Math.max(a[0], b[0]) < 2 && Math.random() < .6)) continue;
      const same = a[0] === b[0] && want;
      const o = ['You win', 'Your opponent wins', 'You split the pot'], right = want > 0 ? 0 : want < 0 ? 1 : 2;
      return { v: 'All the cards are out.', me: d.slice(0, 2).join(''), opp: d.slice(2, 4).join(''), bd: bd.join(''), q: 'Who wins?', o: [o[right], ...o.filter((_, i) => i !== right)],
        e: want === 0 ? `You both have ${describe(a)}, and the same best five cards.` : `You have ${describe(a)}. Your opponent has ${describe(b)}.${same && describe(a) === describe(b) ? ' The higher side card decides it.' : ''}` };
    }
  }
  // Outs: cards that make a straight or better on the next card
  function outsOf(me, flop) {
    const seen = [...me, ...flop];
    return DECK.filter(c => !seen.includes(c) && best([...seen, c])[0] >= 4);
  }
  function genOuts() {
    const want = pickOne([4, 8, 9, 9, 12, 15]);
    for (;;) {
      const d = deal(5), me = d.slice(0, 2), flop = d.slice(2);
      if (five(d)[0] !== 0) continue;
      const suited = me[0][1] === me[1][1], fl = flop.filter(c => c[1] === me[0][1]).length;
      if (want >= 9 ? !(suited && fl === 2) : [...SUITS].some(s => d.filter(c => c[1] === s).length === 4)) continue;
      const outs = outsOf(me, flop);
      if (outs.length !== want) continue;
      const base = { me: me.join(''), bd: flop.join(''), v: 'Flop. You’re drawing.' }, list = outs.map(show).join(' ');
      if (Math.random() < .6) return { ...base, q: 'How many cards make you a straight or a flush on the next card?', o: [String(want), ...mix([4, 6, 8, 9, 12, 15].filter(x => x !== want)).slice(0, 3).map(String)], e: `These ${want} cards do it: ${list}.` };
      const p = n => `About ${Math.round(n / 47 * 100)}%`;
      return { ...base, q: 'About how often will the very next card make you a straight or a flush?', o: [p(want), ...mix([4, 9, 12, 15, 20].filter(x => Math.abs(x - want) > 2)).slice(0, 3).map(p)], e: `You have ${want} outs: ${list}. Double your outs for a quick estimate: ${want * 2}%.` };
    }
  }
  // Price of a call
  function genPrice() {
    const pot = pickOne([60, 90, 120, 180, 240, 300]), bet = pot * pickOne([1 / 3, 1 / 2, 2 / 3, 1]), need = bet / (pot + 2 * bet) * 100, fin = pot + 2 * bet;
    if (Math.random() < .5) {
      const r = Math.round(need);
      return { v: `The pot is $${pot}. Your opponent bets $${bet}.`, q: 'How often must you win for a call to break even?', o: [`About ${r}%`, ...mix([10, 20, 25, 29, 33, 50, 66].filter(x => Math.abs(x - need) > 2.5)).slice(0, 3).map(x => `About ${x}%`)], e: `You pay $${bet} for a final pot of $${fin}. $${bet} divided by $${fin} is about ${r}%.` };
    }
    for (;;) {
      const [outs, name] = pickOne([[4, 'an inside straight draw (4 outs)'], [8, 'an open-ended straight draw (8 outs)'], [9, 'a flush draw (9 outs)'], [15, 'a flush draw and a straight draw together (15 outs)']]);
      const win = outs / 46 * 100;
      if (Math.abs(win - need) < 3) continue;
      const call = win > need;
      return { v: `Turn. The pot is $${pot}. Your opponent goes all in for $${bet}.`, q: `You have ${name}. You win only if you hit. Call or fold?`, o: call ? ['Call', 'Fold'] : ['Fold', 'Call'], e: `You’ll hit about ${Math.round(win)}% of the time. You need ${Math.round(need)}% at this price, so ${call ? 'calling makes money over time' : 'calling loses money over time'}.` };
    }
  }

  // ---------- fast scoring, for comparing thousands of hands ----------
  // Cards as numbers 0 to 51: rank * 4 + suit. A higher score is a better hand.
  const num = c => R.indexOf(c[0]) * 4 + SUITS.indexOf(c[1]);
  const straightTop = m => { const w = (m << 1) | (m >> 12 & 1); for (let h = 13; h >= 4; h--) if ((w >> (h - 4) & 31) === 31) return h; return 0; };
  const topBits = (m, k) => { let v = 0; for (let r = 12; r >= 0 && k; r--) if (m >> r & 1) { v = v * 13 + r; k--; } return v; };
  const N = new Uint8Array(13), SM = new Uint16Array(4), SC = new Uint8Array(4);
  function score(c) {
    N.fill(0); SM.fill(0); SC.fill(0); let m = 0;
    for (let i = 0; i < c.length; i++) { const r = c[i] >> 2, s = c[i] & 3; N[r]++; m |= 1 << r; SM[s] |= 1 << r; SC[s]++; }
    let f = -1; for (let s = 0; s < 4; s++) if (SC[s] >= 5) f = s;
    if (f >= 0) { const h = straightTop(SM[f]); if (h) return 8e6 + h; }
    let q = -1, t = -1, t2 = -1, p = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) { const n = N[r]; if (n === 4) { if (q < 0) q = r; } else if (n === 3) { if (t < 0) t = r; else if (t2 < 0) t2 = r; } else if (n === 2) { if (p < 0) p = r; else if (p2 < 0) p2 = r; } }
    if (q >= 0) return 7e6 + q * 13 + topBits(m & ~(1 << q), 1);
    if (t >= 0 && (t2 >= 0 || p >= 0)) return 6e6 + t * 13 + Math.max(t2, p);
    if (f >= 0) return 5e6 + topBits(SM[f], 5);
    const h = straightTop(m); if (h) return 4e6 + h;
    if (t >= 0) return 3e6 + t * 169 + topBits(m & ~(1 << t), 2);
    if (p2 >= 0) return 2e6 + (p * 13 + p2) * 13 + topBits(m & ~(1 << p) & ~(1 << p2), 1);
    if (p >= 0) return 1e6 + p * 2197 + topBits(m & ~(1 << p), 3);
    return topBits(m, 5);
  }
  // How often each hand wins (a split pot counts as half). Exact once the flop is out; a large sample before that.
  function equity(hands, board = '', tries = 60000) {
    const H = hands.map(h => sp(h).map(num)), b = sp(board).map(num), used = new Set([...H.flat(), ...b]);
    const left = []; for (let i = 0; i < 52; i++) if (!used.has(i)) left.push(i);
    const need = 5 - b.length, win = H.map(() => 0), sets = H.map(h => [...h, ...b, ...Array(need).fill(0)]), at = 2 + b.length; let n = 0;
    const tally = () => { let top = -1, k = 0; const v = sets.map(score); for (const x of v) if (x > top) { top = x; k = 1; } else if (x === top) k++; v.forEach((x, i) => { if (x === top) win[i] += 1 / k; }); n++; };
    if (need <= 2) {
      const go = (s, d) => { if (d === need) return tally(); for (let i = s; i < left.length; i++) { for (const x of sets) x[at + d] = left[i]; go(i + 1, d + 1); } };
      go(0, 0);
    } else for (let k = 0; k < tries; k++) {
      for (let d = 0; d < need; d++) { const j = d + rnd(left.length - d); [left[d], left[j]] = [left[j], left[d]]; for (const x of sets) x[at + d] = left[d]; }
      tally();
    }
    return win.map(w => w / n * 100);
  }
  // Every way to hold a hand like "AKs", "AKo" or "QQ" without using cards already seen
  function ways(name, dead = []) {
    const out = [], a = name[0], b = name[1];
    for (const x of SUITS) for (const y of SUITS) {
      if (a === b ? x >= y : (name[2] === 's') !== (x === y)) continue;
      const c = [a + x, b + y]; if (!dead.includes(c[0]) && !dead.includes(c[1])) out.push(c);
    }
    return out;
  }
  // "What's in the pot?"
  const NAMES = { UTG: 'The first player', LJ: 'The lojack', HJ: 'The hijack', CO: 'The cutoff', BTN: 'The button' };
  function genPot() {
    const who = pickOne(['UTG', 'LJ', 'HJ', 'CO']), later = ['LJ', 'HJ', 'CO', 'BTN'].filter(k => ['UTG', 'LJ', 'HJ', 'CO', 'BTN'].indexOf(k) > ['UTG', 'LJ', 'HJ', 'CO', 'BTN'].indexOf(who));
    const callers = mix(later).slice(0, rnd(Math.min(3, later.length + 1))), sb = Math.random() < .3, bb = Math.random() < .6 || !(callers.length || sb), size = pickOne([12, 15, 15, 20]);
    const a = { [who]: `Raises to $${size}`, SB: sb ? `Calls $${size}` : 'Folds', BB: bb ? `Calls $${size}` : 'Folds' }; callers.forEach(c => a[c] = `Calls $${size}`);
    const n = 1 + callers.length + sb + bb; let pot = n * size + (sb ? 0 : 1) + (bb ? 0 : 3), v = `$1/$3 game. Raise to $${size}. What’s in the pot?`;
    let e = `${n} players put in $${size}, which is $${n * size}.${sb ? '' : ' The small blind’s $1 stays in.'}${bb ? '' : ' The big blind’s $3 stays in.'}`, bet = 0;
    if (Math.random() < .5) { bet = pickOne([20, 25, 30, 40]); v = `Raise to $${size}. On the flop, one player bets $${bet} and one calls.`; e += ` The flop adds two more bets of $${bet}.`; pot += 2 * bet; }
    const base = n * size + 2 * bet, wrong = [base, base + 4, pot - size, pot + size, pot - bet || pot - 3, pot + 3].filter((x, i, l) => x !== pot && x > 0 && l.indexOf(x) === i);
    return { v, s: { y: 'watch', a }, q: 'How much is in the pot now?', o: ['$' + pot, ...mix(wrong).slice(0, 3).map(x => '$' + x)], e: `${e} Total: $${pot}.` };
  }
  // "What family is this hand in?"
  const FAMILY = { big: 'Big pair', small: 'Small or middle pair', high: 'High cards', near: 'Suited neighbors', ace: 'Suited ace', junk: 'Junk' };
  const JOB = { big: 'Raise it. It’s often the best hand before the flop.', small: 'It mostly wants a third one on the flop, about 1 time in 8½. If you miss and someone bets, let it go.', high: 'It wants to pair up. Then you usually have top pair with a good side card.', near: 'It wants straights and flushes, so it likes late seats and extra players.', ace: 'It can make the best possible flush. One pair of aces with a small side card is not what you came for.', junk: 'Fold it and wait. This is most of the hands you’ll ever be dealt.' };
  function family(name) {
    const a = R.indexOf(name[0]), b = R.indexOf(name[1]), s = name[2] === 's';
    if (a === b) return a >= 8 ? 'big' : 'small';
    if (b >= 8) return 'high';
    if (s && a === 12) return 'ace';
    if (s && a - b === 1 && b >= 3) return 'near';
    return 'junk';
  }
  const nameOf = (x, y) => { const [a, b] = R.indexOf(x[0]) >= R.indexOf(y[0]) ? [x, y] : [y, x]; return a[0] + b[0] + (a[0] === b[0] ? '' : a[1] === b[1] ? 's' : 'o'); };
  function genFamily() {
    const want = pickOne(['big', 'small', 'high', 'near', 'ace', 'junk']);
    for (;;) { const [x, y] = deal(2), f = family(nameOf(x, y)); if (f !== want) continue;
      return { v: 'What family is this hand in?', me: x + y, q: 'Pick the family it belongs to.', o: [FAMILY[f], ...mix(Object.keys(FAMILY).filter(k => k !== f)).slice(0, 3).map(k => FAMILY[k])], e: JOB[f] }; }
  }
  G.Poker = { R, SUITS, DECK, sp, best, cmp, describe, mix, show, outsOf, pickOne, rnd, num, score, equity, ways, nameOf, family, FAMILY, JOB, one, many, genName, genWho, genOuts, genPrice, genPot, genFamily };
})(globalThis);
