// Saves an Excel upload from the desk. Each item names one member and only what changes for them,
// which is put on top of the saved record. Photos, payments, visits and pauses that are already
// saved stay, and members who are not listed are never touched.
const { db } = require('./server');

const idOk = (v) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const text = (max) => (v) => typeof v === 'string' && v.length <= max;
const num = (lo, hi) => (v) => typeof v === 'number' && v >= lo && v <= hi;
const orEmpty = (f) => (v) => v === '' || f(v);

const FIELDS = {
  name: (v) => text(80)(v) && v.trim() !== '', phone: text(30), disc: text(40), blood: text(3), note: text(300),
  height: orEmpty(num(50, 250)), weight: orEmpty(num(10, 250)), fee: orEmpty(num(0, 100000)),
  join: orEmpty(isDate), due: orEmpty(isDate), frozen: isDate, inactive: (v) => v === null || isDate(v),
};
const PAY = { date: isDate, amount: num(0, 1000000), mode: (v) => ['Cash', 'UPI', 'Card', 'Other'].includes(v), months: (v) => Number.isInteger(v) && v > 0 && v <= 60, from: isDate, till: isDate };

class BadUpload extends Error {}
function pick(v, rules) {
  const out = {};
  for (const [k, x] of Object.entries(obj(v))) { if (!Object.hasOwn(rules, k) || !rules[k](x)) throw new BadUpload(k); out[k] = x; }
  return out;
}

function readItem(it) {
  it = obj(it);
  if (!idOk(it.id)) throw new BadUpload('id');
  const payments = arr(it.payments).map((p) => { const { no, ...rest } = obj(p); if (typeof no !== 'string' || !/^[\w-]{1,20}$/.test(no)) throw new BadUpload('receipt'); return { no, ...pick(rest, PAY) }; });
  const freezes = arr(it.freezes).map((f) => { f = obj(f); if (!isDate(f.from) || !isDate(f.to) || f.to < f.from) throw new BadUpload('pause'); return { from: f.from, to: f.to, days: Math.round((Date.parse(f.to) - Date.parse(f.from)) / 864e5) }; });
  const visits = arr(it.visits); if (!visits.every(isDate)) throw new BadUpload('visit');
  const set = pick(it.set, FIELDS), isNew = it.isNew === true;
  if (isNew && (!/^PCS-\d{4,6}$/.test(it.code) || !set.name)) throw new BadUpload('new member');
  return { id: it.id, isNew, code: it.code, set, payments, visits, freezes };
}

function merge(old, it) {
  const m = { ...old, ...it.set };
  if (it.payments.length) {
    const list = arr(old.payments).map((p) => ({ ...p }));
    for (const p of it.payments) { const i = list.findIndex((x) => x.no === p.no); if (i < 0) list.push(p); else list[i] = { ...list[i], ...p }; }
    // Oldest first, as the desk keeps them.
    m.payments = list.map((p, i) => [p, i]).sort(([a, i], [b, j]) => String(a.date).localeCompare(String(b.date)) || i - j).map(([p]) => p);
    m.lastPaid = m.payments[m.payments.length - 1].date;
  }
  if (it.visits.length) m.visits = [...new Set([...arr(old.visits), ...it.visits])].sort();
  if (it.freezes.length) m.freezes = [...arr(old.freezes), ...it.freezes.filter((f) => !arr(old.freezes).some((x) => x.from === f.from && x.to === f.to))].sort((a, b) => String(a.from).localeCompare(String(b.from)));
  return m;
}

// Returns how many were saved. Throws BadUpload, before writing anything, if an item isn't right.
async function saveUpload(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw new BadUpload('size');
  const list = items.map(readItem), now = new Date().toISOString();
  if (new Set(list.map((i) => i.id)).size !== list.length) throw new BadUpload('same member twice');
  const old = list.filter((i) => !i.isNew), fresh = list.filter((i) => i.isNew);
  const row = (it, data) => {
    const m = { ...data, id: it.id };
    if (JSON.stringify(m).length > 400000) throw new BadUpload('too much for one member');
    return { id: it.id, status: 'active', data: m, updated_at: now };
  };
  const saved = old.length ? await db('members?select=id,data&status=eq.active&id=in.(' + old.map((i) => i.id).join(',') + ')') : [];
  const by = new Map(saved.map((r) => [r.id, obj(r.data)]));
  const changed = old.filter((i) => by.has(i.id)).map((i) => row(i, merge(by.get(i.id), i)));
  const added = fresh.map((i) => row(i, merge({ code: i.code, created: now, photo: '', payments: [], visits: [], reminders: {}, frozen: null, freezes: [] }, i)));
  // New ones go in without overwriting, so an id that is somehow taken is refused by the database.
  if (added.length) await db('members', { method: 'POST', body: added });
  if (changed.length) await db('members?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: changed });
  return { updated: changed.length, added: added.length };
}

module.exports = { saveUpload, BadUpload };
