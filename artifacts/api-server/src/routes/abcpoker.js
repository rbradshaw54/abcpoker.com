// abcPoker: accounts, saved progress, notes, owner's page and photos.
// Ported from the original server.js; the behavior is unchanged.
import express from 'express';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { pool as db } from '@workspace/db';
import { logger } from '../lib/logger';

const scrypt = promisify(crypto.scrypt);
const PROD = process.env.NODE_ENV === 'production' || !!process.env.REPLIT_DEPLOYMENT;
db.on('error', (err) => logger.error({ err }, 'Database connection problem'));

export const router = express.Router();
router.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' });
  // Changes must come from our own pages: other sites can't send JSON here with the visitor's cookie.
  if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'Send JSON.' });
  next();
});
router.use('/extras', express.json({ limit: '1mb' })); // room for one photo
router.use(express.json({ limit: '80kb' }));

// ---------- helpers ----------
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const SCRYPT = { N: 16384, r: 8, p: 5 };
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + (await scrypt(pw, salt, 64, SCRYPT)).toString('hex');
}
async function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(await scrypt(pw, Buffer.from(salt, 'hex'), 64, SCRYPT), Buffer.from(hash, 'hex'));
}
let DUMMY; // keeps the reply time the same when an email has no account

const hits = new Map();
function tooMany(key, max, minutes) {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < minutes * 60000);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
setInterval(() => { const cut = Date.now() - 3600000; for (const [k, v] of hits) if (v[v.length - 1] < cut) hits.delete(k); }, 600000).unref();

const wrap = fn => (req, res) => fn(req, res).catch(e => { logger.error({ err: e }, 'Request failed'); if (!res.headersSent) res.status(500).json({ error: 'Something went wrong. Please try again.' }); });
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const emailOf = v => { const e = str(v, 200).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };
const badPassword = p => typeof p !== 'string' || p.length < 8 ? 'Use a password with at least 8 characters.' : p.length > 200 ? 'That password is too long.' : '';

const COOKIE = 'sid', DAYS = 60;
const sidOf = req => ((req.headers.cookie || '').match(/(?:^|;\s*)sid=([a-f0-9]{64})/) || [])[1];
async function startSession(res, userId) {
  const t = token();
  await db.query(`INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, now() + interval '${DAYS} days')`, [sha(t), userId]);
  res.cookie(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: DAYS * 86400000, path: '/' });
}
async function userOf(req) {
  const sid = sidOf(req);
  if (!sid) return null;
  const r = await db.query('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.expires_at > now() AND u.status = \'active\'', [sha(sid)]);
  return r.rows[0] || null;
}
const view = u => ({ user: { name: u.name, email: u.email, owner: u.owner, mustChange: u.must_change }, progress: u.progress });

// Joins two sets of progress so nothing earned is ever lost (two devices, or guest then account).
function merge(a, b) {
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  a = obj(a); b = obj(b);
  const out = { passed: {}, stories: {}, tests: [], x: {} };
  for (const src of [a, b]) {
    for (const [k, v] of Object.entries(obj(src.passed))) if (/^[a-z]{2,20}$/.test(k) && v > 0) out.passed[k] = Math.min(out.passed[k] || Infinity, Number(v));
    for (const [k, v] of Object.entries(obj(src.stories))) if (/^[a-z]{2,20}$/.test(k) && v > 0) out.stories[k] = Math.min(out.stories[k] || Infinity, Number(v));
  }
  // "x" holds small extras (weekly goal, game plan, drill level...). The newest version of each one wins.
  for (const src of [a, b]) for (const [k, v] of Object.entries(obj(src.x))) {
    if (!/^[a-z0-9]{2,12}$/.test(k) || !v || !(v.at > 0) || JSON.stringify(v).length > 6000) continue;
    if (!out.x[k] ? Object.keys(out.x).length < 24 : v.at > out.x[k].at) out.x[k] = { at: Number(v.at), v: v.v };
  }
  const seen = new Set();
  for (const t of [...(Array.isArray(a.tests) ? a.tests : []), ...(Array.isArray(b.tests) ? b.tests : [])]) {
    if (!t || !(t.at > 0) || !(t.n >= 0 && t.n <= 20) || !Array.isArray(t.ar) || seen.has(t.at)) continue;
    seen.add(t.at);
    out.tests.push({ at: Number(t.at), n: Number(t.n), ar: t.ar.slice(0, 4).map(Number), yrs: Number(t.yrs) || 0 });
  }
  out.tests.sort((x, y) => x.at - y.at);
  out.tests = out.tests.slice(-50);
  return out;
}

// ---------- activity log: who logged in, what changed, when. Never put passwords in it. ----------
async function record(actor, action, target = '', detail = '') {
  try {
    await db.query('INSERT INTO audit_log (actor_id, actor, action, target_id, target, detail) VALUES ($1, $2, $3, $4, $5, $6)',
      [actor ? actor.id : null, actor ? actor.email : '', action, target ? target.id || null : null, target ? target.email || '' : '', String(detail).slice(0, 300)]);
  } catch (err) { logger.error({ err }, 'Could not write the activity log'); }
}
const OFF = 'This account has been turned off. Contact the site admin.';
const NEW_FIRST = 'Choose a new password first.';

// ---------- accounts ----------
router.get('/me', wrap(async (req, res) => {
  const u = await userOf(req);
  res.json(u ? view(u) : { user: null });
}));

router.post('/signup', wrap(async (req, res) => {
  if (tooMany('up:' + req.ip, 10, 60)) return res.status(429).json({ error: 'Too many tries. Please wait an hour.' });
  const name = str(req.body.name, 60), email = emailOf(req.body.email), bad = badPassword(req.body.password);
  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (!email) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (bad) return res.status(400).json({ error: bad });
  const r = await db.query('INSERT INTO users (name, email, password) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING *', [name, email, await hashPassword(req.body.password)]);
  if (!r.rows[0]) return res.status(409).json({ error: 'That email already has an account. Try logging in.' });
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [r.rows[0].id]);
  await record(r.rows[0], 'Signed up');
  await startSession(res, r.rows[0].id);
  res.json(view(r.rows[0]));
}));

router.post('/login', wrap(async (req, res) => {
  const email = emailOf(req.body.email), pw = str(req.body.password, 1000) && req.body.password.slice(0, 200);
  if (tooMany('in:' + req.ip, 30, 15) || tooMany('in:' + email, 10, 15)) return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes.' });
  const u = email && (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0];
  DUMMY = DUMMY || await hashPassword(token());
  const ok = await checkPassword(pw || '', u ? u.password : DUMMY);
  if (!u || !ok) {
    await record(null, 'Failed log in', { id: u ? u.id : null, email });
    return res.status(401).json({ error: 'That email and password don’t match.' });
  }
  if (u.status !== 'active') {
    await record(u, 'Blocked log in (account ' + u.status + ')');
    return res.status(403).json({ error: OFF });
  }
  hits.delete('in:' + email);
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [u.id]);
  await record(u, 'Logged in');
  await startSession(res, u.id);
  res.json(view(u));
}));

router.post('/logout', wrap(async (req, res) => {
  const sid = sidOf(req), u = await userOf(req);
  if (u) await record(u, 'Logged out');
  if (sid) await db.query('DELETE FROM sessions WHERE id = $1', [sha(sid)]);
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
}));

router.put('/progress', wrap(async (req, res) => {
  const u = await userOf(req);
  if (!u) return res.status(401).json({ error: 'Please log in.' });
  if (u.must_change) return res.status(403).json({ error: NEW_FIRST });
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const cur = (await c.query('SELECT progress FROM users WHERE id = $1 FOR UPDATE', [u.id])).rows[0];
    const next = merge(cur && cur.progress, req.body.progress);
    await c.query('UPDATE users SET progress = $1 WHERE id = $2', [next, u.id]);
    await c.query('COMMIT');
    res.json({ progress: next });
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}));

router.delete('/me', wrap(async (req, res) => {
  const u = await userOf(req);
  if (!u) return res.status(401).json({ error: 'Please log in.' });
  if (tooMany('del:' + u.id, 10, 15)) return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes.' });
  if (!await checkPassword(String(req.body.password || '').slice(0, 200), u.password)) return res.status(401).json({ error: 'That password isn’t right.' });
  await db.query('DELETE FROM users WHERE id = $1', [u.id]);
  // They asked to be erased, so take their email out of the log too.
  await db.query("UPDATE audit_log SET actor = 'deleted account' WHERE actor_id = $1", [u.id]);
  await db.query("UPDATE audit_log SET target = 'deleted account', detail = '' WHERE target_id = $1 OR lower(target) = $2", [u.id, u.email]);
  await db.query("UPDATE reports SET user_id = NULL, email = '' WHERE user_id = $1", [u.id]);
  await record(null, 'A member deleted their own account');
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
}));

// ---------- forgotten passwords (needs RESEND_API_KEY, MAIL_FROM and APP_URL) ----------
const mailReady = () => process.env.RESEND_API_KEY && process.env.MAIL_FROM && process.env.APP_URL;
router.post('/forgot', wrap(async (req, res) => {
  if (!mailReady()) return res.status(503).json({ error: 'Password emails aren’t turned on yet. Please contact the site admin.' });
  const email = emailOf(req.body.email);
  if (tooMany('fg:' + req.ip, 10, 60) || tooMany('fg:' + email, 3, 60)) return res.status(429).json({ error: 'Too many tries. Please wait an hour.' });
  res.json({ ok: true }); // same reply whether or not the account exists
  const u = email && (await db.query('SELECT id FROM users WHERE email = $1 AND status = \'active\'', [email])).rows[0];
  if (!u) return;
  const t = token();
  await db.query("INSERT INTO resets (id, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [sha(t), u.id]);
  const link = process.env.APP_URL.replace(/\/$/, '') + '/#reset-' + t;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: email, subject: 'Reset your password', text: `Use this link to choose a new password. It works for one hour.\n\n${link}\n\nIf you didn’t ask for this, you can ignore this email.` }) });
  if (!r.ok) logger.error({ status: r.status, body: await r.text() }, 'Password email failed');
}));
router.post('/reset', wrap(async (req, res) => {
  if (tooMany('rs:' + req.ip, 20, 60)) return res.status(429).json({ error: 'Too many tries. Please wait an hour.' });
  const bad = badPassword(req.body.password);
  if (bad) return res.status(400).json({ error: bad });
  const r = await db.query('DELETE FROM resets WHERE id = $1 AND expires_at > now() RETURNING user_id', [sha(String(req.body.token || ''))]);
  if (!r.rows[0]) return res.status(400).json({ error: 'That link has expired or was already used. Please ask for a new one.' });
  const id = r.rows[0].user_id;
  const u = (await db.query('UPDATE users SET password = $1, must_change = false WHERE id = $2 RETURNING *', [await hashPassword(req.body.password), id])).rows[0];
  await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
  await db.query('DELETE FROM resets WHERE user_id = $1', [id]);
  if (u.status !== 'active') return res.status(403).json({ error: OFF });
  await record(u, 'Reset password by email');
  await startSession(res, id);
  res.json(view(u));
}));

// ---------- My Hands: each member's private notebook ----------
const LINES = { kind: 10, me: 4, bd: 10, text: 3000, res: 10, luck: 10 };
const noteOf = b => { const d = {}; for (const [k, n] of Object.entries(LINES)) d[k] = str(b[k], n); return d; };
const member = fn => wrap(async (req, res) => { const u = await userOf(req); if (!u) return res.status(401).json({ error: 'Please log in.' }); return u.must_change ? res.status(403).json({ error: NEW_FIRST }) : fn(req, res, u); });
const idOf = req => /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : 0;
router.get('/notes', member(async (req, res, u) => {
  const r = await db.query('SELECT id, data, created_at FROM notes WHERE user_id = $1 ORDER BY id DESC LIMIT 1000', [u.id]);
  res.json({ notes: r.rows.map(n => ({ id: n.id, at: +n.created_at, ...n.data })) });
}));
router.post('/notes', member(async (req, res, u) => {
  if (tooMany('nt:' + u.id, 120, 60)) return res.status(429).json({ error: 'That’s a lot of notes. Please wait a little.' });
  if ((await db.query('SELECT count(*)::int n FROM notes WHERE user_id = $1', [u.id])).rows[0].n >= 1000) return res.status(400).json({ error: 'Your notebook is full. Delete a few old notes first.' });
  const r = await db.query('INSERT INTO notes (user_id, data) VALUES ($1, $2) RETURNING id, data, created_at', [u.id, noteOf(req.body)]), n = r.rows[0];
  res.json({ note: { id: n.id, at: +n.created_at, ...n.data } });
}));
router.delete('/notes/:id', member(async (req, res, u) => { await db.query('DELETE FROM notes WHERE id = $1 AND user_id = $2', [idOf(req), u.id]); res.json({ ok: true }); }));

// ---------- the owner's page: new hands, tips and terms, added without touching code ----------
const owner = fn => member(async (req, res, u) => u.owner ? fn(req, res, u) : res.status(403).json({ error: 'Only the site admin can do that.' }));
router.post('/owner', member(async (req, res, u) => {
  const code = process.env.OWNER_CODE || '';
  if (code.length < 10) return res.status(503).json({ error: 'Set a secret called OWNER_CODE (at least 10 characters) in Replit first.' });
  if (tooMany('ow:' + u.id, 5, 60) || tooMany('ow:' + req.ip, 10, 60)) return res.status(429).json({ error: 'Too many tries. Please wait an hour.' });
  if (!crypto.timingSafeEqual(Buffer.from(sha(String(req.body.code || ''))), Buffer.from(sha(code)))) {
    await record(u, 'Tried a wrong admin code');
    return res.status(401).json({ error: 'That code isn’t right.' });
  }
  const r = await db.query('UPDATE users SET owner = true WHERE id = $1 RETURNING *', [u.id]);
  await record(u, 'Became admin with the admin code');
  res.json(view(r.rows[0]));
}));
const EXTRA = { v: 300, q: 300, e: 1200, me: 4, opp: 4, bd: 10, to: 20, title: 160, text: 6000, link: 500, name: 60, mean: 300, ex: 300, also: 300, group: 1, on: 10, until: 10 };
function extraOf(b) {
  const kind = ['hand', 'tip', 'term', 'idea', 'news'].includes(b.kind) ? b.kind : '', d = {};
  if (!kind) return { error: 'Pick what you’re adding.' };
  for (const [k, n] of Object.entries(EXTRA)) if (b[k] != null) d[k] = str(b[k], n);
  for (const k of ['me', 'opp', 'bd']) if (d[k] && !/^([2-9TJQKA][shdc]){1,5}$/.test(d[k])) return { error: 'One of the cards isn’t right.' };
  if (d.link && !/^https?:\/\//i.test(d.link)) return { error: 'The link should start with https://' };
  if (kind === 'hand') {
    d.o = (Array.isArray(b.o) ? b.o : []).slice(0, 4).map(x => str(x, 160)).filter(Boolean);
    if (!d.v || !d.q || !d.e || d.o.length < 2) return { error: 'A hand needs the situation, the question, at least two answers, and the reason.' };
    if (new Set(d.o).size !== d.o.length) return { error: 'Two of the answers are the same.' };
  }
  if (kind === 'tip' && (!d.title || !d.text)) return { error: 'Add a title and what you learned.' };
  if (kind === 'term' && (!d.name || !d.mean)) return { error: 'Add the word and what it means.' };
  if (kind === 'idea' && !d.text && !d.link && !b.photo) return { error: 'Add a few words, a link or a photo.' };
  if (kind === 'news' && (!d.title || !d.text || !d.link)) return { error: 'News needs a headline, what happened, and a link to the source.' };
  for (const k of ['on', 'until']) if (d[k] && !/^\d{4}-\d{2}-\d{2}$/.test(d[k])) return { error: 'One of the dates isn’t right.' };
  let photo;
  if (b.photo === null) photo = null;
  else if (b.photo) { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b.photo); if (!m || m[1].length > 900000) return { error: 'That photo is too big or isn’t a photo.' }; photo = Buffer.from(m[1], 'base64'); }
  return { kind, d, photo, live: kind !== 'idea' && b.live === true };
}
const extraView = r => ({ id: r.id, kind: r.kind, live: r.live, at: +r.created_at, ...r.data, ...(r.has_photo ? { photo: 'api/photo/' + r.id } : {}) });
const EXTRA_COLS = 'id, kind, data, live, created_at, photo IS NOT NULL AS has_photo';
const what = x => `${{ hand: 'Hand', tip: 'Post', term: 'Term', news: 'WSOP news', idea: 'Private idea' }[x.kind]}${x.d.title || x.d.name || x.d.v ? ': ' + (x.d.title || x.d.name || x.d.v).slice(0, 80) : ''} (${x.live ? 'on the site' : 'draft'})`;
router.get('/extras', wrap(async (req, res) => {
  const all = req.query.all ? await userOf(req) : null;
  const r = await db.query(`SELECT ${EXTRA_COLS} FROM extras ${all && all.owner && !all.must_change ? '' : 'WHERE live'} ORDER BY id DESC LIMIT 2000`);
  res.json({ items: r.rows.map(extraView) });
}));
router.post('/extras', owner(async (req, res, u) => {
  const x = extraOf(req.body); if (x.error) return res.status(400).json({ error: x.error });
  const r = await db.query(`INSERT INTO extras (kind, data, live, photo) VALUES ($1, $2, $3, $4) RETURNING ${EXTRA_COLS}`, [x.kind, x.d, x.live, x.photo || null]);
  await record(u, 'Added content', null, what(x));
  res.json({ item: extraView(r.rows[0]) });
}));
router.put('/extras/:id', owner(async (req, res, u) => {
  const x = extraOf(req.body); if (x.error) return res.status(400).json({ error: x.error });
  const r = await db.query(`UPDATE extras SET kind = $1, data = $2, live = $3${x.photo === undefined ? '' : ', photo = $5'} WHERE id = $4 RETURNING ${EXTRA_COLS}`, [x.kind, x.d, x.live, idOf(req), ...(x.photo === undefined ? [] : [x.photo])]);
  if (r.rows[0]) await record(u, 'Changed content', null, what(x));
  r.rows[0] ? res.json({ item: extraView(r.rows[0]) }) : res.status(404).json({ error: 'That one is gone.' });
}));
router.delete('/extras/:id', owner(async (req, res, u) => {
  const r = await db.query('DELETE FROM extras WHERE id = $1 RETURNING kind, data AS d, live', [idOf(req)]);
  if (r.rows[0]) await record(u, 'Deleted content', null, what(r.rows[0]));
  res.json({ ok: true });
}));
router.get('/photo/:id', wrap(async (req, res) => {
  const r = (await db.query('SELECT photo, live FROM extras WHERE id = $1 AND photo IS NOT NULL', [idOf(req)])).rows[0];
  if (!r || (!r.live && !((await userOf(req)) || {}).owner)) return res.status(404).end();
  res.type('image/jpeg').send(r.photo);
}));
router.get('/stats', owner(async (req, res) => {
  const n = (await db.query("SELECT count(*)::int members, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int week FROM users")).rows[0];
  const accounts = (await db.query(`SELECT
      count(*) FILTER (WHERE owner)::int admins,
      count(*) FILTER (WHERE NOT owner AND status = 'active' AND plan = 'free')::int free,
      count(*) FILTER (WHERE NOT owner AND status = 'active' AND plan = 'monthly')::int monthly,
      count(*) FILTER (WHERE NOT owner AND status = 'active' AND plan = 'annual')::int annual,
      count(*) FILTER (WHERE status = 'disabled')::int disabled,
      count(*) FILTER (WHERE status = 'banned')::int banned,
      count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month,
      count(*) FILTER (WHERE last_login_at > now() - interval '7 days')::int active_week
    FROM users`)).rows[0];
  const passed = (await db.query("SELECT k, count(*)::int n FROM users, jsonb_object_keys(CASE WHEN jsonb_typeof(progress->'passed') = 'object' THEN progress->'passed' ELSE '{}' END) k GROUP BY k")).rows;
  const rate = (await db.query("SELECT e.key k, e.value v, count(*)::int n FROM users, jsonb_each_text(CASE WHEN jsonb_typeof(progress->'x'->'rate'->'v') = 'object' THEN progress->'x'->'rate'->'v' ELSE '{}' END) e GROUP BY 1, 2")).rows;
  res.json({ ...n, ...accounts, passed: Object.fromEntries(passed.map(r => [r.k, r.n])), rate });
}));

// ---------- password set by an admin: the member picks their own at next log in ----------
router.post('/password', wrap(async (req, res) => {
  const u = await userOf(req);
  if (!u) return res.status(401).json({ error: 'Please log in.' });
  if (!u.must_change) return res.status(400).json({ error: 'Your password doesn’t need changing.' });
  const bad = badPassword(req.body.password);
  if (bad) return res.status(400).json({ error: bad });
  if (await checkPassword(req.body.password, u.password)) return res.status(400).json({ error: 'Pick a different password from the temporary one.' });
  const n = (await db.query('UPDATE users SET password = $1, must_change = false WHERE id = $2 RETURNING *', [await hashPassword(req.body.password), u.id])).rows[0];
  await db.query('DELETE FROM sessions WHERE user_id = $1', [u.id]);
  await record(n, 'Changed their temporary password');
  await startSession(res, n.id);
  res.json(view(n));
}));

// ---------- each member's own results: cash games and tournaments. Nobody else can see them. ----------
const RESULT_COLS = "id, to_char(played_on, 'YYYY-MM-DD') AS date, kind, place, stakes, hours::float8 AS hours, buy_in::float8 AS \"buyIn\", cash_out::float8 AS \"cashOut\", finish, entrants, note";
function resultOf(b) {
  const kind = ['cash', 'tournament'].includes(b.kind) ? b.kind : '';
  if (!kind) return { error: 'Pick cash game or tournament.' };
  const date = str(b.date, 10), when = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(when) || when.toISOString().slice(0, 10) !== date || date < '1970-01-01' || when > Date.now() + 86400000) return { error: 'Pick the day you played.' };
  const num = (v, max) => { if (v === '' || v == null) return null; const n = Number(v); return n >= 0 && n <= max ? Math.round(n * 100) / 100 : NaN; };
  const buyIn = num(b.buyIn, 10000000), cashOut = num(b.cashOut, 100000000), hours = num(b.hours, 999);
  const place = kind === 'tournament' ? num(b.finish, 100000) : null, field = kind === 'tournament' ? num(b.entrants, 100000) : null;
  if (buyIn === null || cashOut === null) return { error: 'Add what you put in and what you got back. Use 0 if nothing.' };
  if ([buyIn, cashOut, hours, place, field].some(Number.isNaN) || [place, field].some(n => n !== null && !Number.isInteger(n))) return { error: 'One of the numbers isn’t right.' };
  if (place && field && place > field) return { error: 'Your finish can’t be higher than the number who entered.' };
  return { values: [date, kind, str(b.place, 80), str(b.stakes, 80), hours || 0, buyIn, cashOut, place || null, field || null, str(b.note, 500)] };
}
router.get('/results', member(async (req, res, u) => {
  const r = await db.query(`SELECT ${RESULT_COLS} FROM results WHERE user_id = $1 ORDER BY played_on DESC, id DESC LIMIT 5000`, [u.id]);
  res.json({ results: r.rows });
}));
router.post('/results', member(async (req, res, u) => {
  if (tooMany('res:' + u.id, 200, 60)) return res.status(429).json({ error: 'That’s a lot at once. Please wait a little.' });
  const x = resultOf(req.body); if (x.error) return res.status(400).json({ error: x.error });
  if ((await db.query('SELECT count(*)::int n FROM results WHERE user_id = $1', [u.id])).rows[0].n >= 5000) return res.status(400).json({ error: 'Your history is full.' });
  const r = await db.query(`INSERT INTO results (played_on, kind, place, stakes, hours, buy_in, cash_out, finish, entrants, note, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${RESULT_COLS}`, [...x.values, u.id]);
  res.json({ result: r.rows[0] });
}));
router.put('/results/:id', member(async (req, res, u) => {
  const x = resultOf(req.body); if (x.error) return res.status(400).json({ error: x.error });
  const r = await db.query(`UPDATE results SET played_on = $1, kind = $2, place = $3, stakes = $4, hours = $5, buy_in = $6, cash_out = $7, finish = $8, entrants = $9, note = $10 WHERE user_id = $11 AND id = $12 RETURNING ${RESULT_COLS}`, [...x.values, u.id, idOf(req)]);
  r.rows[0] ? res.json({ result: r.rows[0] }) : res.status(404).json({ error: 'That one is gone.' });
}));
router.delete('/results/:id', member(async (req, res, u) => { await db.query('DELETE FROM results WHERE id = $1 AND user_id = $2', [idOf(req), u.id]); res.json({ ok: true }); }));

// ---------- problem reports ----------
router.post('/reports', wrap(async (req, res) => {
  if (tooMany('rep:' + req.ip, 10, 60)) return res.status(429).json({ error: 'That’s a lot of reports. Please wait an hour.' });
  const note = str(req.body.note, 1000);
  if (!note) return res.status(400).json({ error: 'Add a few words first.' });
  const u = await userOf(req);
  await db.query('INSERT INTO reports (user_id, email, page, context, note) VALUES ($1, $2, $3, $4, $5)', [u ? u.id : null, u ? u.email : '', str(req.body.page, 60), str(req.body.context, 1000), note]);
  res.json({ ok: true });
}));
router.get('/admin/reports', owner(async (req, res) => {
  const r = await db.query("SELECT id, at, email, page, context, note, status FROM reports ORDER BY (status = 'fixed'), id DESC LIMIT 200");
  res.json({ reports: r.rows.map(x => ({ ...x, at: +x.at })) });
}));
router.put('/admin/reports/:id', owner(async (req, res, admin) => {
  if (!['open', 'fixed'].includes(req.body.status)) return res.status(400).json({ error: 'That choice isn’t available.' });
  const r = await db.query('UPDATE reports SET status = $1 WHERE id = $2 RETURNING note', [req.body.status, idOf(req)]);
  if (!r.rows[0]) return res.status(404).json({ error: 'That one is gone.' });
  await record(admin, req.body.status === 'fixed' ? 'Marked a report fixed' : 'Reopened a report', null, r.rows[0].note.slice(0, 80));
  res.json({ ok: true });
}));
router.delete('/admin/reports/:id', owner(async (req, res, admin) => {
  const r = await db.query('DELETE FROM reports WHERE id = $1 RETURNING note', [idOf(req)]);
  if (r.rows[0]) await record(admin, 'Deleted a report', null, r.rows[0].note.slice(0, 80));
  res.json({ ok: true });
}));

// ---------- user management ----------
const PLANS = ['free', 'monthly', 'annual'], STATUSES = ['active', 'disabled', 'banned'], ROLES = ['member', 'admin'];
const USER_COLS = 'id, name, email, owner, status, plan, must_change, created_at, last_login_at';
const userRow = r => ({ id: r.id, name: r.name, email: r.email, role: r.owner ? 'admin' : 'member', status: r.status, plan: r.plan, mustChange: r.must_change, at: +r.created_at, lastLogin: r.last_login_at ? +r.last_login_at : null });
const WORDS = ['river', 'button', 'flush', 'kicker', 'blind', 'turn', 'chip', 'dealer', 'pocket', 'straight', 'ante', 'board', 'stack', 'table', 'check', 'raise'];
const tempPassword = () => [0, 1, 2].map(() => WORDS[crypto.randomInt(WORDS.length)]).join('-') + '-' + crypto.randomInt(100000, 1000000);
const like = v => '%' + str(v, 100).replace(/[\\%_]/g, '\\$&') + '%';

router.get('/admin/users', owner(async (req, res) => {
  const r = await db.query(`SELECT ${USER_COLS} FROM users WHERE name ILIKE $1 OR email ILIKE $1 ORDER BY id DESC LIMIT 101`, [like(req.query.q)]);
  res.json({ users: r.rows.slice(0, 100).map(userRow), more: r.rows.length > 100 });
}));
router.post('/admin/users', owner(async (req, res, admin) => {
  const name = str(req.body.name, 60), email = emailOf(req.body.email), { role, plan } = req.body;
  if (!name) return res.status(400).json({ error: 'Please enter a name.' });
  if (!email) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (!ROLES.includes(role) || !PLANS.includes(plan)) return res.status(400).json({ error: 'Pick a role and a plan.' });
  const password = tempPassword();
  const r = await db.query(`INSERT INTO users (name, email, password, owner, plan, must_change) VALUES ($1, $2, $3, $4, $5, true) ON CONFLICT (email) DO NOTHING RETURNING ${USER_COLS}`, [name, email, await hashPassword(password), role === 'admin', plan]);
  if (!r.rows[0]) return res.status(409).json({ error: 'That email already has an account.' });
  await record(admin, 'Created an account', r.rows[0], `Role: ${role}. Plan: ${plan}.`);
  res.json({ user: userRow(r.rows[0]), password });
}));
router.put('/admin/users/:id', owner(async (req, res, admin) => {
  const id = idOf(req), old = (await db.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [id])).rows[0];
  if (!old) return res.status(404).json({ error: 'That account is gone.' });
  const was = userRow(old), next = { role: req.body.role || was.role, plan: req.body.plan || was.plan, status: req.body.status || was.status };
  if (!ROLES.includes(next.role) || !PLANS.includes(next.plan) || !STATUSES.includes(next.status)) return res.status(400).json({ error: 'That choice isn’t available.' });
  if (id === admin.id && (next.role !== was.role || next.status !== was.status)) return res.status(400).json({ error: 'You can’t change your own role or turn off your own account. Ask another admin.' });
  const r = await db.query(`UPDATE users SET owner = $1, plan = $2, status = $3 WHERE id = $4 RETURNING ${USER_COLS}`, [next.role === 'admin', next.plan, next.status, id]);
  if (next.status !== 'active') {
    await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
    await db.query('DELETE FROM resets WHERE user_id = $1', [id]);
  }
  for (const k of ['role', 'plan', 'status']) if (next[k] !== was[k]) await record(admin, `Changed ${k}`, old, `${was[k]} to ${next[k]}`);
  res.json({ user: userRow(r.rows[0]) });
}));
router.post('/admin/users/:id/password', owner(async (req, res, admin) => {
  const id = idOf(req);
  if (id === admin.id) return res.status(400).json({ error: 'You can’t reset your own password here.' });
  const password = tempPassword();
  const r = (await db.query(`UPDATE users SET password = $1, must_change = true WHERE id = $2 RETURNING ${USER_COLS}`, [await hashPassword(password), id])).rows[0];
  if (!r) return res.status(404).json({ error: 'That account is gone.' });
  await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
  await db.query('DELETE FROM resets WHERE user_id = $1', [id]);
  await record(admin, 'Reset a password', r);
  res.json({ user: userRow(r), password });
}));
router.get('/admin/log', owner(async (req, res) => {
  const before = /^\d{1,9}$/.test(req.query.before) ? Number(req.query.before) : 2147483647;
  const r = await db.query('SELECT id, at, actor, action, target, detail FROM audit_log WHERE id < $1 AND (actor ILIKE $2 OR action ILIKE $2 OR target ILIKE $2 OR detail ILIKE $2) ORDER BY id DESC LIMIT 101', [before, like(req.query.q)]);
  res.json({ entries: r.rows.slice(0, 100).map(e => ({ ...e, at: +e.at })), more: r.rows.length > 100 });
}));

router.use((req, res) => res.status(404).json({ error: 'Not found.' }));
router.use((e, req, res, next) => res.status(e.status || 500).json({ error: 'That request couldn’t be read.' }));

export async function initDb() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL,
      progress JSONB NOT NULL DEFAULT '{"passed":{},"stories":{},"tests":[]}', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
    CREATE TABLE IF NOT EXISTS resets (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS owner BOOLEAN NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS notes (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, data JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS notes_user ON notes (user_id);
    CREATE TABLE IF NOT EXISTS extras (id SERIAL PRIMARY KEY, kind TEXT NOT NULL, data JSONB NOT NULL, live BOOLEAN NOT NULL DEFAULT false, photo BYTEA, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
    CREATE TABLE IF NOT EXISTS audit_log (id SERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), actor_id INTEGER, actor TEXT NOT NULL DEFAULT '', action TEXT NOT NULL, target_id INTEGER, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS reports (id SERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), user_id INTEGER, email TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '', context TEXT NOT NULL DEFAULT '', note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open');
    CREATE TABLE IF NOT EXISTS results (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, played_on DATE NOT NULL, kind TEXT NOT NULL, place TEXT NOT NULL DEFAULT '', stakes TEXT NOT NULL DEFAULT '', hours NUMERIC(5,2) NOT NULL DEFAULT 0, buy_in NUMERIC(12,2) NOT NULL, cash_out NUMERIC(12,2) NOT NULL, finish INTEGER, entrants INTEGER, note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS results_user ON results (user_id);
    DELETE FROM sessions WHERE expires_at < now(); DELETE FROM resets WHERE expires_at < now();`);
}
