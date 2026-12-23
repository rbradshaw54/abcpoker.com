// Admin page: user management and the activity log. Also the screen that makes
// someone replace a temporary password.
{
const { $, esc, api, render, toast, acts } = App;
const PLAN = { free: 'Free', monthly: 'Paid monthly', annual: 'Paid yearly' };
const ROLE = { member: 'Member', admin: 'Admin' };
const STATUS = { active: 'Active', disabled: 'Disabled (left or paused)', banned: 'Banned' };
const when = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Never';
const options = (list, now) => Object.entries(list).map(([k, n]) => `<option value="${k}" ${k === now ? 'selected' : ''}>${n}</option>`).join('');

// ---------- users ----------
let users = [], more = false, q = '', temp = null;
const tempBox = () => temp ? `<div class="temp" role="status"><p>Temporary password for <b>${esc(temp.email)}</b>. It’s shown only now, so copy it and give it to them privately. They’ll choose their own when they log in.</p><p><code>${esc(temp.password)}</code></p><button class="btn" data-act="u-done">I’ve copied it</button></div>` : '';
const row = u => {
  const me = u.email === App.user.email;
  return `<div class="a" id="u${u.id}"><h3>${esc(u.name)}${me ? ' (you)' : ''}</h3><p>${esc(u.email)}</p><p class="soft">Joined ${when(u.at)}. Last log in: ${when(u.lastLogin)}.${u.mustChange ? ' Has a temporary password.' : ''}</p>
  <div class="picks"><label>Role<select data-f="role" ${me ? 'disabled' : ''}>${options(ROLE, u.role)}</select></label><label>Plan<select data-f="plan">${options(PLAN, u.plan)}</select></label><label>Access<select data-f="status" ${me ? 'disabled' : ''}>${options(STATUS, u.status)}</select></label></div>
  <div class="nav"><button class="btn" data-act="u-save" data-v="${u.id}">Save changes</button>${me ? '' : `<button class="btn" data-act="u-reset" data-v="${u.id}">Reset password</button>`}</div></div>`;
};
function list() {
  if (!$('ulist')) return;
  $('utemp').innerHTML = tempBox();
  $('ulist').innerHTML = (users.length ? users.map(row).join('') : '<p class="big">No accounts match.</p>') + (more ? '<p class="soft">Showing the newest 100. Search to find others.</p>' : '');
}
async function load() {
  const r = await api('GET', 'admin/users?q=' + encodeURIComponent(q));
  if (r.error) return toast(r.error);
  users = r.users; more = r.more; list();
}
App.drawUsers = () => {
  $('obody').innerHTML = `<div id="utemp"></div><details><summary><b>Create an account</b></summary><form id="unew" class="wide" style="margin-top:12px"><label>First name<input id="un" maxlength="60" required></label><label>Email<input id="ue" type="email" maxlength="200" required></label><div class="picks"><label>Role<select id="ur">${options(ROLE, 'member')}</select></label><label>Plan<select id="up">${options(PLAN, 'free')}</select></label></div><p class="err" role="alert"></p><button class="btn go">Create account</button></form></details>
  <form id="ufind" class="wide" style="margin-top:22px"><label>Find a user by name or email<input id="uq" type="search" maxlength="100" value="${esc(q)}"></label><button class="btn">Search</button></form><div id="ulist" style="margin-top:12px"><p>Loading…</p></div>`;
  load();
};
acts['form-unew'] = async f => {
  const r = await api('POST', 'admin/users', { name: $('un').value, email: $('ue').value, role: $('ur').value, plan: $('up').value });
  if (r.error) return f.querySelector('.err').textContent = r.error;
  temp = { email: r.user.email, password: r.password }; q = ''; App.drawUsers(); scrollTo(0, 0);
};
acts['form-ufind'] = () => { q = $('uq').value.trim(); load(); };
acts['u-done'] = () => { temp = null; list(); };
acts['u-save'] = async v => {
  const d = {}; $('u' + v).querySelectorAll('select').forEach(s => { if (!s.disabled) d[s.dataset.f] = s.value; });
  const r = await api('PUT', 'admin/users/' + v, d);
  if (r.error) { toast(r.error); return load(); }
  users = users.map(u => u.id === r.user.id ? r.user : u); list(); toast('Saved.'); scrollTo(0, 0);
};
acts['u-reset'] = async (v, b) => {
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to reset'; return; }
  const r = await api('POST', 'admin/users/' + v + '/password', {});
  if (r.error) return toast(r.error);
  temp = { email: r.user.email, password: r.password }; users = users.map(u => u.id === r.user.id ? r.user : u); list(); $('utemp').scrollIntoView();
};

// ---------- activity log ----------
let entries = [], older = false, lq = '';
const table = () => entries.length ? `<div class="scroll"><table class="six log"><thead><tr><th>When</th><th>Who</th><th>What happened</th><th>Affected account</th><th>Details</th></tr></thead><tbody>${entries.map(e => `<tr><td>${when(e.at)}</td><td>${esc(e.actor || '—')}</td><td>${esc(e.action)}</td><td>${esc(e.target)}</td><td>${esc(e.detail)}</td></tr>`).join('')}</tbody></table></div>${older ? '<div class="nav"><button class="btn" data-act="l-older">Show older</button></div>' : ''}` : '<p class="big">Nothing to show.</p>';
async function loadLog(before) {
  const r = await api('GET', `admin/log?q=${encodeURIComponent(lq)}${before ? '&before=' + before : ''}`);
  if (r.error) return toast(r.error);
  entries = before ? entries.concat(r.entries) : r.entries; older = r.more;
  if ($('llist')) $('llist').innerHTML = table();
}
App.drawLog = () => {
  $('obody').innerHTML = `<form id="lfind" class="wide"><label>Search by email or action<input id="lq" type="search" maxlength="100" value="${esc(lq)}"></label><button class="btn">Search</button></form><div id="llist" style="margin-top:16px"><p>Loading…</p></div>`;
  loadLog();
};
acts['form-lfind'] = () => { lq = $('lq').value.trim(); loadLog(); };
acts['l-older'] = () => loadLog(entries[entries.length - 1].id);

// ---------- problem reports from members ----------
let reports = [];
const report = x => `<div class="a own"><div><h3>${esc(x.note)}</h3><p class="soft">${x.status === 'fixed' ? '<b>Fixed.</b> ' : ''}${when(x.at)}, from ${esc(x.email || 'a visitor')}, on page “${esc(x.page)}”</p><p>${esc(x.context)}</p></div><div class="nav"><button class="btn" data-act="r-mark" data-v="${x.id}">${x.status === 'fixed' ? 'Reopen' : 'Mark fixed'}</button><button class="btn" data-act="r-del" data-v="${x.id}">Delete</button></div></div>`;
const listReports = () => { if ($('rlist')) $('rlist').innerHTML = reports.length ? reports.map(report).join('') : '<p class="big">No reports. Members can send one from the link under an answer.</p>'; };
App.drawReports = async () => {
  $('obody').innerHTML = '<div id="rlist"><p>Loading…</p></div>';
  const r = await api('GET', 'admin/reports');
  if (r.error) return toast(r.error);
  reports = r.reports; listReports();
};
acts['r-mark'] = async v => {
  const x = reports.find(x => String(x.id) === v), status = x.status === 'fixed' ? 'open' : 'fixed';
  const r = await api('PUT', 'admin/reports/' + v, { status });
  if (r.error) return toast(r.error);
  x.status = status; listReports();
};
acts['r-del'] = async (v, b) => {
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; }
  const r = await api('DELETE', 'admin/reports/' + v, {});
  if (r.error) return toast(r.error);
  reports = reports.filter(x => String(x.id) !== v); listReports();
};

// ---------- replace a temporary password ----------
App.mustChange = () => render(`<section class="felt"><div class="in stack"><h1>Choose your own password</h1><p class="big">You logged in with a temporary one. Pick a new password to continue.</p></div></section><section class="in pad"><form id="newpw"><label>New password (at least 8 characters)<input id="np" type="password" autocomplete="new-password" minlength="8" maxlength="200" required></label><p class="err" role="alert"></p><button class="btn go">Save password</button></form></section>`, 'Choose your own password');
acts['form-newpw'] = async f => {
  const r = await api('POST', 'password', { password: $('np').value });
  if (r.error) return f.querySelector('.err').textContent = r.error;
  App.user = r.user; App.go('home'); App.nav();
};

// Forget what was on screen when someone logs out.
const forget = App.forget;
App.forget = () => { users = []; entries = []; reports = []; temp = null; q = lq = ''; if (forget) forget(); };
}
