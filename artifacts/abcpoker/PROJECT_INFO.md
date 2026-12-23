# PROJECT_INFO: abcPoker

Read this before changing anything. Setup steps are in `README.md`. Planned work is in `abcPoker_Features_and_Roadmap.pdf`.

## Instructions for Replit Agent

1. **The site is finished. Your first job is only to get it running**: database, secrets, publish.
2. Do not redesign it, switch frameworks, or rewrite the poker content. Every hand and number was checked by calculation.
3. Do not build anything from the roadmap or parking lot until the owner asks for that specific item.
4. **Do not build a mode where people play poker against the computer.** It is on hold for legal reasons.
5. Do not add real-money play, casino or betting links, or promises of winnings.
6. Keep the wording plain. If a poker term is needed, explain it where it appears.

## What it is

A No Limit Hold'em learning site for people who learn by doing, not reading, and who don't follow poker jargon. It is mostly about live $1/$3 cash games, plus tournaments. No real money is played.

## How it is built

| Part | Details |
|---|---|
| Front end | Plain HTML, CSS and JavaScript. No framework and no build step. Pages switch by the part of the address after `#`. |
| Server | Node.js 20+, Express 4 (`server.js`) |
| Database | PostgreSQL. Tables are created on first start. |
| Email | Resend, for password resets only (optional) |
| Start command | `npm start` |

## Files

```
server.js                      Accounts, saved progress, notes, owner's page, photos
package.json, package-lock.json, .replit
public/index.html              The one page; loads the scripts in order
public/css/site.css            All styles, including print
public/js/poker.js             Ranks hands, calculates odds, deals practice hands
public/js/chart.js             The starting-hand chart (the only copy of those hands)
public/js/app.js               Navigation, sign-in, classes, level test, stories, terms, badges
public/js/admin.js                 Users, activity log, forced password change
public/js/badge-art.js             The picture on each class badge
public/js/results.js               Session and results tracker, WSOP news page
public/js/weak.js                  Weak-spot review
public/js/help.js                  Quick help, tap-a-word, report a problem
public/js/ui.js                    Show/hide password and the fixed top menu
public/js/practice.js          Practice games and table tools
public/js/mygame.js            Notebook, tonight's counter, weekly goal, game plan, about page
public/js/owner.js             Owner's page, "New on the site," answer review
public/js/content-*.js         All words and questions
```

The script order in `index.html` matters. Content files load before `app.js`, and `app.js` loads before `practice.js`, `mygame.js` and `owner.js`.

## Secrets

| Name | Needed? | What it is |
|---|---|---|
| `DATABASE_URL` | Yes | Set by Replit when a PostgreSQL database is added |
| `OWNER_CODE` | Yes, to use the owner's page | At least 10 characters. Entered once at `/#owner`. |
| `RESEND_API_KEY` | For password resets | From resend.com |
| `MAIL_FROM` | For password resets | Such as `abcPoker <hello@yourdomain.com>` |
| `APP_URL` | For password resets | The site's address, starting with https:// |

Never put secrets in the code. `PORT` is optional and defaults to 3000.

## Database tables

| Table | Holds |
|---|---|
| `users` | Name, email, scrambled password, progress, and whether they are an owner |
| `sessions` | Who is signed in (60 days) |
| `resets` | Password reset links (one hour, one use) |
| `notes` | Each member's private notebook |
| `extras` | What the owner adds: hands, tips, terms, private ideas, and photos |

`users.progress` is JSON: `passed` (classes), `stories`, `tests`, and `x` (small saved items such as the weekly goal, game plan and drill level). The server merges progress from two devices so nothing earned is lost. Don't replace that merge with a simple overwrite.

## Server addresses

| Address | Who can use it |
|---|---|
| `GET /api/me`, `POST /api/signup`, `/api/login`, `/api/logout`, `/api/forgot`, `/api/reset` | Anyone |
| `PUT /api/progress`, `DELETE /api/me`, `GET` and `POST /api/notes`, `DELETE /api/notes/:id` | Signed-in members, their own data only |
| `POST /api/owner` | Signed-in members with the owner code |
| `GET /api/extras`, `GET /api/photo/:id` | Anyone, for live items. Owners also see drafts and private ideas. |
| `POST /api/extras`, `PUT` and `DELETE /api/extras/:id`, `GET /api/stats` | Owners only |

## Question format

```js
{ v: 'The situation, in big type', q: 'The question',
  o: ['Right answer', 'Wrong', 'Wrong', 'Wrong'],   // the FIRST answer is right; the site shuffles them
  e: 'Why, in one or two sentences',
  me: 'AsKd', opp: 'QhQc', bd: 'Kh7c2d',            // optional cards; ten is T
  s: { y: 'BTN', a: { UTG: 'Raises to $15' } } }    // optional table; y is your seat, a is what others did
```

Seats: `UTG, U1, U2, LJ, HJ, CO, BTN, SB, BB`. Add `t: 1` inside `s` for a tournament. A class needs at least 10 questions unless it deals its own hands.

## Content rules

- Poker content must be original. Don't copy charts, text or problems from other sites or books.
- Calculate every percentage before it goes on the site. `poker.js` has the tools: `Poker.equity(['AsKd', 'QhQc'], 'Kh7c2d')`.
- Raise sizes at $1/$3 are $15, plus $5 for each player who already called. In tournaments, a little over two big blinds.
- If the chart changes, check the class questions against it.
- Never insult players. No "fish," "donkey" or "sucker" as our own words.
- Don't tell members how much to gamble. Keep the help lines in the footer: 1-800-MY-RESET and 1-800-GAMBLER.
- WSOP Prep must keep its line saying the class isn't connected with the World Series of Poker.

## Check these after publishing

1. Create an account, pass a class, sign out, sign in on another device. The badge is still there.
2. Enter the owner code at `/#owner`. Add a test term, find it under Poker terms, then delete it.
3. Save a note under My game. A second account can't see it.
4. Tap through the starting-hand chart on a phone.
5. Request a password reset and use the link, once Resend is set up.

## Known limits

- It has been tested with a local database and Chrome, not yet on Replit.
- New members aren't asked to confirm their email address.
- Sign-in attempt limits are kept in memory. If Replit runs several copies of the site, each keeps its own count.
- Owner photos are stored in the database. That's fine for hundreds, not many thousands.
- Class progress needs an account after the first class. There are no payments yet.
