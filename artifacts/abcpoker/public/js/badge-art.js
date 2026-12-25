// The picture in the middle of each class's chip. Original line drawings on a 24 x 24 grid,
// one for each class id. A class without a picture shows its number instead.
{
const dot = (x, y, r = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const p = d => `<path d="${d}"/>`;
const c = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
globalThis.BADGE_ART = {
  hands: p('M9 6 3.5 7.5l3 12L9 19') + box(9, 3.5, 11, 16) + p('M14.5 8.5 17 11.5l-2.5 3-2.5-3Z'), // two cards
  blinds: c(8.5, 9, 5.5) + c(15.5, 15, 5.5) + dot(8.5, 9) + dot(15.5, 15), // two blind chips
  room: p('M5 21V3h14v18M2.5 21h19') + dot(15, 12.5), // a door
  position: c(12, 12, 9.5) + p('M9 7.5h2.5a4.5 4.5 0 0 1 0 9H9Z'), // the dealer button
  start: p('M6 3h12M6 21h12M7.5 3c0 5 4.500 6 4.5 9s-4.500 4-4.500 9M16.500 3c0 5-4.500 6-4.500 9s4.500 4 4.500 9'), // hourglass
  firstmtt: p('M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4ZM14 7v10'), // an entry ticket
  blockers: c(12, 12, 9.5) + p('M5.3 5.3l13.4 13.4'), // blocked
  deep: box(4, 15, 16, 4) + box(4, 10, 16, 4) + box(9, 5, 6, 4), // stacks of chips
  plan: c(5, 18, 2.5) + c(19, 6, 2.5) + p('M7.5 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6.500'), // a route
  flop: box(2, 6, 5.5, 12) + box(9.25, 6, 5.5, 12) + box(16.5, 6, 5.5, 12), // three board cards
  talk: p('M3 4h18v12H11l-5 4.500V16H3Z') + dot(8, 10) + dot(12, 10) + dot(16, 10), // speech bubble
  before: p('M4 12a8 8 0 1 0 2.500-5.800M4 3v4.500h4.500M12 8v4.500l3 2'), // looking back
  defend: p('M12 3 20 6v6c0 5-4 8-8 9.500C8 20 4 17 4 12V6Z'), // shield
  size: p('M3 21h18M5 21v-5h3v5M10.500 21V11h3v10M16 21V5h3v16'), // bet sizes
  outs: p('M5 5v14M9.500 5v14M14 5v14M18.500 5v14M2.500 16 21.500 7'), // tally marks
  price: p('M3 3h8.500l9.500 9.500-8.500 8.500L3 11.500Z') + dot(7.5, 7.5), // price tag
  value: p('M16.500 7c-1-2-8.500-2.500-8.500 1.500s9 2.500 9 7-8 4-10 1.500M12 2.500v19'), // dollar sign
  many: c(12, 7, 3) + c(4.5, 10, 2.3) + c(19.5, 10, 2.3) + p('M7 20c0-8 10-8 10 0M1.500 19c0-4 2.500-5 5-4M22.500 19c0-4-2.500-5-5-4'), // a crowd
  fold: box(6, 3, 12, 8) + p('M12 13.500v7M8.500 17.500 12 21l3.500-3.500'), // cards going down
  ranges: c(10, 10, 6.5) + p('M15 15l6 6'), // magnifying glass
  bluff: p('M4 4c5 2 11 2 16 0v7c0 6-4 9.500-8 10-4-.5-8-4-8-10ZM8.500 15.500c2 2 5 2 7 0') + dot(8.5, 10.5) + dot(15.5, 10.5), // a mask
  tells: p('M2 12c5-8.500 15-8.500 20 0-5 8.500-15 8.500-20 0Z') + c(12, 12, 3), // an eye
  players: c(9, 7.5, 3.5) + p('M3 20c0-9 12-9 12 0M16 6.500c0-3.500 5.500-3 5 0-.3 1.800-2.500 1.800-2.500 4') + dot(18.5, 14, 1.2), // who is this?
  short: p('M14 2 5 13.500h6L10 22l9-11.500h-6Z'), // all in
  tourney: p('M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3.500c0 4 1.500 5.500 4 5.500M17 5h3.500c0 4-1.500 5.500-4 5.500M12 14v6M8 21h8'), // trophy
  screen: box(2.5, 4, 19, 13) + p('M8 21h8M12 17v4M9 8l-2.500 2.500L9 13M15 8l2.500 2.500L15 13'), // a code screen
  wsopstart: p('M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4ZM15 8.500v1M15 11.500v1M15 14.500v1'), // entry ticket
  wsopmiddle: box(3, 5, 18, 16) + p('M3 10h18M8 2.500v5M16 2.500v5M10 13.500c1-1.500 4-1.200 4 .5 0 1.200-4 2.500-4 4h4'), // day two
  wsopdeep: p('M2 21 10 9l4 6 2.500-3L22 21ZM10 9V2.500l5 1.800-5 1.800'), // flag on the summit
};
}
