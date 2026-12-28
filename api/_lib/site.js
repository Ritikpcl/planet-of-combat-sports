// Site details the owner edits in the desk: contact, fee amounts, weekly schedule and one-day class changes.
// They sit in one row of the members table. Its id has a colon, which member ids can't have, so
// saving, deleting or importing members can never touch it, and api/desk.js leaves it out of the member list.
const { db } = require('./server');

const SITE_ID = 'site:settings';
const ROW = 'members?id=eq.' + encodeURIComponent(SITE_ID);
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SECTIONS = ['contact', 'fees', 'schedule', 'day'];

// An error whose message is written for the owner.
class Check extends Error {}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
  .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
function text(v, max, what) {
  const s = str(v);
  if (s.length > max) throw new Check(`${what} is too long. Keep it under ${max} letters.`);
  return s;
}

function phone(v) {
  let s = str(v);
  if (!s) return '';
  const d = s.replace(/\D/g, '');
  if (!/^\+?[\d ()-]+$/.test(s) || d.length < 10 || d.length > 13) throw new Check(`Check the number ${s.slice(0, 20)}. It needs 10 digits.`);
  if (/^0[6-9]\d{9}$/.test(d)) s = d.slice(1); // a mobile typed with a leading 0
  return s;
}
function contact(v) {
  v = obj(v);
  const phones = [...new Set((Array.isArray(v.phones) ? v.phones.slice(0, 3) : []).map(phone).filter(Boolean))];
  if (!phones.length) throw new Check('Add at least one phone number.');
  const address = text(v.address, 200, 'The address');
  if (address.length < 5) throw new Check('Add the address.');
  return { phones, address, hours: text(v.hours, 120, 'Opening hours') };
}

function fees(v) {
  const list = Object.entries(obj(v)).slice(0, 20).map(([name, amount]) => {
    const n = Number(str(amount) || NaN);
    if (!Number.isInteger(n) || n < 1 || n > 100000) throw new Check(`Check the fee for ${str(name).slice(0, 40)}. Use whole rupees, from 1 to 100000.`);
    return [text(name, 40, 'The discipline'), n];
  }).filter(([name]) => name);
  if (!list.length) throw new Check('Add the fee amounts.');
  return Object.fromEntries(list);
}

const clock = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
function oneClass(c, day) {
  c = obj(c);
  const cls = text(c.cls, 40, 'A class name'), start = str(c.start), end = str(c.end);
  if (!cls) throw new Check(`${day}: add a name for every class.`);
  if (!clock(start) || !clock(end)) throw new Check(`${day}: add a start and end time for ${cls}.`);
  if (end <= start) throw new Check(`${day}: ${cls} has to end after it starts.`);
  return { start, end, cls, coach: text(c.coach, 40, "A coach's name") };
}
const byStart = (a, b) => a.start.localeCompare(b.start);
const MAX = 15;
const tooMany = (day) => new Check(`${day} has too many classes. Keep it to ${MAX}.`);

function schedule(v) {
  if (!Array.isArray(v) || v.length > 200) throw new Check('The schedule could not be read.');
  return DAYS.flatMap((day) => {
    const list = v.filter((c) => obj(c).day === day);
    if (list.length > MAX) throw tooMany(day);
    return list.map((c) => ({ day, ...oneClass(c, day) })).sort(byStart);
  });
}

// One date's classes. null means "same as the weekly schedule".
const todayIST = (shift = 0) => new Date(Date.now() + 5.5 * 3600e3 + shift * 864e5).toISOString().slice(0, 10);
const isDate = (s) => typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
function dayList(v, label) {
  if (v === null) return null;
  if (!Array.isArray(v)) throw new Check('The classes could not be read.');
  if (v.length > MAX) throw tooMany(label);
  return v.map((c) => ({ ...oneClass(c, label), ...(obj(c).off === true && { off: true }), ...(obj(c).extra === true && { extra: true }) })).sort(byStart);
}

// Keeps only known fields, whatever the stored row holds. A part that can't be read is left out.
function publicSite(data) {
  data = obj(data);
  const out = {};
  const keep = (k, fn) => { if (data[k] !== undefined) { try { out[k] = fn(data[k]); } catch { /* the page falls back to config.js */ } } };
  keep('contact', contact); keep('fees', fees); keep('schedule', schedule);
  keep('days', (v) => Object.fromEntries(Object.entries(obj(v)).filter(([d]) => isDate(d) && d >= todayIST(-1)).map(([d, l]) => [d, dayList(l, d)]).filter(([, l]) => l)));
  return out;
}

async function readRow() {
  const rows = await db(ROW + '&select=data,updated_at');
  return rows && rows[0] ? rows[0] : null;
}
async function readSite() { return publicSite((await readRow())?.data); }
async function readForDesk() { const data = obj((await readRow())?.data); return { site: publicSite(data), at: obj(data.at) }; }

// Saves one section. "base" is the save time the desk last saw for it, so a save from an
// out-of-date screen is refused (returns null) instead of undoing a newer one.
async function saveSection(section, value, base) {
  if (!SECTIONS.includes(section)) throw new Check('That could not be saved.');
  let key = section, clean, date;
  if (section === 'contact') clean = contact(value);
  else if (section === 'fees') clean = fees(value);
  else if (section === 'schedule') clean = schedule(value);
  else {
    date = obj(value).date;
    if (!isDate(date)) throw new Check('Pick a date.');
    if (date < todayIST()) throw new Check('That date has passed. Pick today or a later date.');
    if (date > todayIST(92)) throw new Check('Pick a date in the next three months.');
    clean = dayList(obj(value).list, 'This day');
    key = date;
  }
  for (let i = 0; i < 4; i++) {
    const row = await readRow();
    const cur = obj(row?.data), at = { ...obj(cur.at) };
    if ((at[key] || '') !== (typeof base === 'string' ? base : '')) return null;
    const now = new Date().toISOString();
    const next = { ...cur, at };
    at[key] = now;
    if (section === 'day') {
      const days = { ...obj(cur.days) };
      if (clean) days[date] = clean; else { delete days[date]; delete at[date]; }
      for (const d of Object.keys(days)) if (d < todayIST(-1)) delete days[d];
      for (const k of Object.keys(at)) if (isDate(k) && k < todayIST(-1)) delete at[k];
      next.days = days;
    } else next[section] = clean;
    // Write only if nobody saved in between; otherwise read again and retry.
    if (row) {
      const done = await db(ROW + '&updated_at=eq.' + encodeURIComponent(row.updated_at), { method: 'PATCH', prefer: 'return=representation', body: { data: next, updated_at: now } });
      if (done && done.length) return { site: publicSite(next), at };
    } else {
      try {
        await db('members', { method: 'POST', body: { id: SITE_ID, status: 'active', data: next, updated_at: now } });
        return { site: publicSite(next), at };
      } catch (e) { if (e.message !== 'db 409') throw e; }
    }
  }
  throw new Error('site save kept colliding');
}

module.exports = { SITE_ID, Check, readSite, readForDesk, saveSection };
