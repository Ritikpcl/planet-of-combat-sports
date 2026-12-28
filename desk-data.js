/* Owner's desk: the members Excel file (download and upload) and the receipts PDF.
   Loaded only when the desk needs it, so visitors never fetch it. No page code in here,
   so it can also be tested on its own in Node. */
(function (root) {
'use strict';

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const nice = (s) => (isDay(s) ? Number(s.slice(8)) + ' ' + MONTHS[s.slice(5, 7) - 1].replace(/^./, (c) => c.toUpperCase()) + ' ' + s.slice(0, 4) : s || 'none');
const rupee = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN');
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
// Text as it is stored: no control characters (they also break Excel files), single spaces, trimmed.
const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff\ufffe\uffff]/g, ' ').replace(/\s+/g, ' ').trim();
const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)); return new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), Math.min(d, last.getUTCDate()))).toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// A cell that can't be used. The message is written for the owner.
class Bad extends Error {}

/* ---------- reading one cell ---------- */
function text(max, what) { return (v) => { const s = clean(v); if (s.length > max) throw new Bad(`${what} is too long. Keep it under ${max} letters.`); return s; }; }

function day(what) {
  return (v, ctx) => {
    let out = '';
    if (v instanceof Date) out = isNaN(v) ? '' : new Date(v.getTime() + 30000).toISOString().slice(0, 10);
    else if (typeof v === 'number') { if (v > 20000 && v < 80000) out = new Date(Date.UTC(1899, 11, 30) + (Math.floor(v) + (ctx.date1904 ? 1462 : 0)) * 864e5).toISOString().slice(0, 10); }
    else {
      const s = clean(v).toLowerCase().replace(/,/g, ' ').replace(/(\d)(st|nd|rd|th)\b/, '$1');
      let m, y, mo, d;
      if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ t].*)?$/.exec(s))) [, y, mo, d] = m;
      else if ((m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/.exec(s))) [, d, mo, y] = m; // day first, as in India
      else if ((m = /^(\d{1,2})[-/. ]*([a-z]{3,9})[-/. ]*(\d{4}|\d{2})$/.exec(s))) { [, d, mo, y] = m; mo = MONTHS.indexOf(mo.slice(0, 3)) + 1; }
      if (y) { if (String(y).length === 2) y = '20' + y; out = y + '-' + pad(mo) + '-' + pad(d); }
    }
    if (!isDay(out) || out < '1990-01-01' || out > '2100-12-31') throw new Bad(`${what} is not a date I can read. Write it like 28-Dec-2026.`);
    return out;
  };
}

function number(lo, hi, what, unit) {
  return (v) => {
    const m = /^(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(?:cm|kg|\/-)?$/i.exec(clean(v));
    const n = m ? Number(m[1].replace(/,/g, '')) : NaN;
    if (!(n >= lo && n <= hi)) throw new Bad(`${what} should be a number from ${lo} to ${hi}${unit || ''}.`);
    return n;
  };
}

function phone(v) {
  // A number typed in Excel arrives as 9876543210. A 0 it dropped from the front is harmless for mobiles.
  const s = typeof v === 'number' ? String(Math.round(v)) : clean(v).replace(/\.0$/, ''), d = s.replace(/\D/g, '');
  if (!/^\+?[\d ()-]+$/.test(s) || d.length < 10 || d.length > 13) throw new Bad('Phone needs 10 digits.');
  return s;
}

function blood(v) {
  const s = clean(v).toUpperCase().replace(/[\s()]/g, '').replace(/(POSITIVE|POS|\+VE)$/, '+').replace(/(NEGATIVE|NEG|-VE|[−–])$/, '-');
  if (!/^(A|B|AB|O)[+-]$/.test(s)) throw new Bad('Blood group should be one of A+, A-, B+, B-, AB+, AB-, O+ or O-.');
  return s;
}

function discipline(v, ctx) { const s = text(40, 'Discipline')(v); return ctx.disc.find((d) => d.toLowerCase() === s.toLowerCase()) || s; }

function statusCell(v) {
  const s = clean(v).toLowerCase();
  if (s === 'active') return 'Active';
  if (s === 'inactive' || s === 'deactivated') return 'Inactive';
  throw new Bad('Status should be Active or Inactive.');
}

function mode(v) { const s = clean(v).toLowerCase(), m = ['Cash', 'UPI', 'Card', 'Other'].find((x) => x.toLowerCase() === s); if (!m) throw new Bad('Paid by should be Cash, UPI, Card or Other.'); return m; }

// "1", 1, "pcs 1" and "PCS-0001" are the same member. Any other ID counts only if a member already has it.
function memberCode(v, known) {
  const s = clean(v).toUpperCase(), m = /^(?:PCS[\s:-]*)?(\d{1,6})(?:\.0)?$/.exec(s);
  if (known && known.has(s)) return s;
  return m && Number(m[1]) > 0 ? 'PCS-' + String(Number(m[1])).padStart(4, '0') : null;
}
function receiptNo(v, known) {
  const s = clean(v), m = /^(?:R[\s-]*)?(\d{1,7})(?:\.0)?$/i.exec(s);
  if (known.has(s)) return s;
  return m && Number(m[1]) > 0 ? 'R-' + String(Number(m[1])).padStart(4, '0') : null;
}

/* ---------- the sheets ---------- */
// k = field in the member record, h = heading, t = how Excel shows it, w = width
const MEMBER = [
  { k: 'code', h: 'Member ID', w: 12, t: '@', also: ['id', 'memberid'] },
  { k: 'name', h: 'Name', w: 26, t: '@', also: ['full name', 'member'], read: text(80, 'Name') },
  { k: 'status', h: 'Status', w: 10, t: '@', read: statusCell },
  { k: 'phone', h: 'Phone', w: 18, t: '@', also: ['mobile', 'phone number', 'mobile number'], read: phone },
  { k: 'disc', h: 'Discipline', w: 16, t: '@', read: discipline },
  { k: 'height', h: 'Height (cm)', w: 12, also: ['height'], read: number(50, 250, 'Height', ' cm') },
  { k: 'weight', h: 'Weight (kg)', w: 12, also: ['weight'], read: number(10, 250, 'Weight', ' kg') },
  { k: 'blood', h: 'Blood group', w: 13, t: '@', also: ['blood'], read: blood },
  { k: 'join', h: 'Joined on', w: 14, t: 'd', also: ['joined', 'join date'], read: day('Joined on') },
  { k: 'fee', h: 'Monthly fee (₹)', w: 16, also: ['monthly fee', 'fee'], read: number(0, 100000, 'Monthly fee') },
  { k: 'due', h: 'Plan ends on', w: 14, t: 'd', also: ['plan ends', 'plan end date'], read: day('Plan ends on') },
  { k: 'frozen', h: 'Paused since', w: 14, t: 'd', read: day('Paused since') },
  { k: 'note', h: 'Note', w: 34, t: '@', also: ['notes'], read: text(300, 'Note') },
];
const WHO = [{ k: 'code', h: 'Member ID', w: 12, t: '@', also: ['id', 'memberid'] }, { k: 'name', h: 'Name', w: 26, t: '@' }];
const PAYMENT = [
  { k: 'no', h: 'Receipt no.', w: 12, t: '@', also: ['receipt no', 'receipt', 'receipt number'] }, ...WHO,
  { k: 'date', h: 'Paid on', w: 14, t: 'd', also: ['date'], read: day('Paid on') },
  { k: 'amount', h: 'Amount (₹)', w: 12, also: ['amount'], read: number(0, 1000000, 'Amount') },
  { k: 'mode', h: 'Paid by', w: 10, t: '@', also: ['mode'], read: mode },
  { k: 'months', h: 'Months', w: 9, read: (v) => { const n = number(1, 60, 'Months')(v); if (!Number.isInteger(n)) throw new Bad('Months should be a whole number.'); return n; } },
  { k: 'from', h: 'Plan from', w: 14, t: 'd', read: day('Plan from') },
  { k: 'till', h: 'Plan till', w: 14, t: 'd', also: ['valid till'], read: day('Plan till') },
];
const VISIT = [...WHO, { k: 'date', h: 'Date', w: 14, t: 'd', read: day('Date') }];
const PAUSE = [...WHO, { k: 'from', h: 'Paused from', w: 14, t: 'd', also: ['from'], read: day('Paused from') }, { k: 'to', h: 'Paused to', w: 14, t: 'd', also: ['to'], read: day('Paused to') }];
const SHEETS = { members: ['Members', MEMBER], payments: ['Payments', PAYMENT], visits: ['Attendance', VISIT], pauses: ['Pauses', PAUSE] };

const NOTES = [
  'How to use this file',
  'Change what you need, save the file, then pick it under Upload data in the desk. You see every change before anything is saved.',
  'Members are matched by Member ID. Keep the IDs as they are.',
  'To add a member, use a new Member ID, like PCS-0050, and fill in the name.',
  'An empty box keeps what is saved. To clear a detail, use Edit in the desk.',
  'Members who are not in the file stay as they are. Removing a row deletes nothing.',
  'To deactivate a member, write Inactive under Status. Write Active to bring them back.',
  'Payments are matched by receipt number, and new ones are added. A payment added here does not move the plan end date, so change that in Members too.',
  'New attendance dates and pauses are added. Saved ones stay.',
  'Photos are not in this file. Members keep the photo they have.',
];

/* ---------- download ---------- */
const cellOut = (v, t) => {
  if (v === undefined || v === null || v === '') return null;
  if (t === 'd') return isDay(v) ? new Date(v + 'T00:00:00Z') : clean(v);
  if (t === '@') return clean(v).slice(0, 32000) || null; // always a text cell, so "=..." stays text
  return typeof v === 'number' ? v : clean(v) !== '' && isFinite(clean(v)) ? Number(v) : clean(v);
};
async function build(ExcelJS, members, now = new Date()) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Planet of Combat Sports'; wb.created = now;
  const sorted = [...members].sort((a, b) => String(a.code).localeCompare(String(b.code)));
  const rows = {
    members: sorted.map((m) => ({ ...m, status: m.inactive ? 'Inactive' : 'Active' })),
    payments: sorted.flatMap((m) => (m.payments || []).map((p) => ({ ...p, code: m.code, name: m.name }))).sort((a, b) => String(a.no).localeCompare(String(b.no), 'en', { numeric: true })),
    visits: sorted.flatMap((m) => [...(m.visits || [])].sort().map((date) => ({ code: m.code, name: m.name, date }))),
    pauses: sorted.flatMap((m) => (m.freezes || []).map((f) => ({ code: m.code, name: m.name, from: f.from, to: f.to }))),
  };
  for (const [key, [title, cols]] of Object.entries(SHEETS)) {
    const ws = wb.addWorksheet(title, { views: [{ state: 'frozen', ySplit: 1, xSplit: key === 'members' ? 2 : 0 }] });
    ws.columns = cols.map((c) => ({ header: c.h, width: c.w, style: { numFmt: c.t === 'd' ? 'dd-mmm-yyyy' : c.t || 'General' } }));
    for (const r of rows[key]) ws.addRow(cols.map((c) => cellOut(r[c.k], c.t)));
    ws.getRow(1).eachCell((c) => { c.numFmt = 'General'; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA80F1E' } }; c.alignment = { vertical: 'middle' }; });
    ws.getRow(1).height = 22;
  }
  const ws = wb.addWorksheet('Read me');
  ws.columns = [{ width: 100 }];
  NOTES.forEach((t, i) => { const c = ws.addRow([t]).getCell(1); c.alignment = { wrapText: true, vertical: 'top' }; if (!i) c.font = { bold: true, size: 14 }; });
  const ist = new Date(now.getTime() + 5.5 * 3600e3).toISOString();
  ws.addRow([]); ws.addRow(['Downloaded on ' + ist.slice(0, 10) + ' ' + ist.slice(11, 16)]);
  return wb.xlsx.writeBuffer();
}

/* ---------- reading an uploaded file ---------- */
function plain(v) { // ExcelJS cell value -> text, number, Date or null
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v === 'number') return v;
  if (typeof v === 'object') {
    if (v.richText) return plain(v.richText.map((r) => r.text).join(''));
    if (v.error) return '#error';
    if ('formula' in v || 'sharedFormula' in v) return v.result === undefined ? '#formula' : plain(v.result);
    if ('text' in v) return plain(v.text);
    return null;
  }
  const s = clean(v);
  return s === '' ? null : typeof v === 'string' ? s : v;
}
const headKey = (v) => clean(plain(v)).toLowerCase().replace(/[.*:]+$/, '').trim();
function findHeads(ws, cols) {
  for (let n = 1; n <= Math.min(10, ws.rowCount); n++) {
    const at = {};
    ws.getRow(n).eachCell((c, i) => { const h = headKey(c.value); if (!h) return; const col = cols.find((x) => headKey(x.h) === h || (x.also || []).includes(h)); if (col && !at[col.k]) at[col.k] = i; });
    if (at.code && Object.keys(at).length > 1) return { n, at };
  }
  return null;
}
const MAX_ROWS = { members: 3000, payments: 60000, visits: 300000, pauses: 20000 };
async function read(ExcelJS, buffer) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer); } catch { throw new Bad('That file could not be read. Save it as an Excel Workbook (.xlsx) and try again.'); }
  const out = { date1904: !!wb.properties?.date1904, saved: '' };
  for (const [key, [title, cols]] of Object.entries(SHEETS)) {
    out[key] = [];
    let ws = wb.worksheets.find((s) => clean(s.name).toLowerCase() === title.toLowerCase()), heads = ws && findHeads(ws, cols);
    if (!heads && key === 'members') for (const s of wb.worksheets) { if (Object.values(SHEETS).some(([t]) => t.toLowerCase() === clean(s.name).toLowerCase())) continue; if ((heads = findHeads(s, cols)) && heads.at.name) { ws = s; break; } heads = null; }
    if (!heads) { if (key === 'members') throw new Bad('This file has no Members sheet with a Member ID column. Use Download data to get a file in the right form.'); continue; }
    ws.eachRow((row, n) => {
      if (n <= heads.n) return;
      const r = { row: n, sheet: ws.name }; let any = false;
      for (const c of cols) { if (!heads.at[c.k]) continue; const v = plain(row.getCell(heads.at[c.k]).value); if (v !== null) { r[c.k] = v; any = true; } }
      if (any) out[key].push(r);
      if (out[key].length > MAX_ROWS[key]) throw new Bad(`The ${title} sheet has too many rows.`);
    });
  }
  const info = wb.worksheets.find((s) => clean(s.name).toLowerCase() === 'read me');
  info?.eachRow((row) => { const m = /^Downloaded on (\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(clean(plain(row.getCell(1).value))); if (m) out.saved = nice(m[1]) + ', ' + (m[2].slice(0, 2) % 12 || 12) + m[2].slice(2) + (m[2] < '12' ? ' AM' : ' PM'); });
  return out;
}

/* ---------- working out what an upload changes ---------- */
// ctx: { members, disc: [names], feeFor(name), today }
// Nothing is saved here. Rows that can't be used are listed in "problems" and the rest still count.
function plan(file, ctx) {
  const problems = [], bad = (r, why) => { const p = problems.find((x) => x.sheet === r.sheet && x.why === why); if (p) p.rows.push(r.row); else problems.push({ sheet: r.sheet, rows: [r.row], why }); };
  const cx = { disc: ctx.disc || [], date1904: file.date1904 };
  const byCode = new Map(), twice = new Set(), receipts = new Map();
  for (const m of ctx.members) {
    const c = clean(m.code).toUpperCase(); if (c && byCode.has(c)) twice.add(c); if (c) byCode.set(c, m);
    for (const p of m.payments || []) if (!receipts.has(p.no)) receipts.set(p.no, m);
  }
  const items = new Map(); // code -> what changes for that member
  const refused = new Set();
  const item = (code) => {
    if (!items.has(code)) { const m = byCode.get(code); items.set(code, { code, id: m?.id, isNew: !m, name: m?.name || '', set: {}, changes: [], payments: [], visits: [], freezes: [], newPays: 0 }); }
    return items.get(code);
  };
  // Reads the listed columns of a row. Boxes that already match what is saved are left out, even odd old values.
  const cells = (r, cols, saved, t = {}) => {
    const v = {}; const wrong = [];
    for (const c of cols) {
      if (!c.read || r[c.k] === undefined || c.k in t) continue;
      const was = saved ? saved[c.k] ?? '' : '';
      if (saved && !(r[c.k] instanceof Date) && clean(r[c.k]) === clean(was)) continue;
      try { const x = c.read(r[c.k], cx); if (saved && (x === was || clean(x) === clean(was))) continue; v[c.k] = x; } catch (e) { if (!(e instanceof Bad)) throw e; wrong.push(e.message); }
    }
    if (wrong.length) throw new Bad(wrong.join(' '));
    return v;
  };

  const seen = new Map();
  for (const r of file.members) { const c = memberCode(r.code, byCode); if (c) seen.set(c, [...(seen.get(c) || []), r.row]); }
  for (const r of file.members) {
    if (r.code === undefined) { bad(r, 'No Member ID. Add one to say who this is.'); continue; }
    const code = memberCode(r.code, byCode);
    if (!code) { bad(r, `"${clean(r.code).slice(0, 30)}" is not a Member ID. It should look like PCS-0001.`); continue; }
    const stop = (why) => { bad(r, why); refused.add(code); };
    if (seen.get(code).length > 1) { stop(`${code} is in the sheet ${seen.get(code).length} times (rows ${seen.get(code).join(', ')}). Keep one row for each member.`); continue; }
    if (twice.has(code)) { stop(`Two members in the desk have the ID ${code}, so this row can't be matched. Change their details in the desk instead.`); continue; }
    const m = byCode.get(code);
    let v;
    try { v = cells(r, MEMBER, m ? { ...m, status: m.inactive ? 'Inactive' : 'Active' } : null); } catch (e) { if (!(e instanceof Bad)) throw e; stop(`${code}: ${e.message}`); continue; }
    if (!m && !v.name) { stop(`${code} is a new member, so it needs a name.`); continue; }
    // Excel drops the 0 in front of a landline number. That is not a new number.
    if (m && v.phone && v.phone.replace(/\D/g, '').replace(/^0+/, '') === clean(m.phone).replace(/\D/g, '').replace(/^0+/, '')) delete v.phone;
    const status = v.status; delete v.status;
    const it = item(code);
    if (m) {
      for (const [k, x] of Object.entries(v)) { const c = MEMBER.find((y) => y.k === k), say = (z) => (z === '' || z == null ? 'empty' : c.t === 'd' ? nice(z) : k === 'fee' ? rupee(z) : String(z)); it.changes.push([c.h.replace(/ \(.*\)/, ''), say(m[k]), say(x)]); }
      if (status) it.changes.push(['Status', m.inactive ? 'Inactive' : 'Active', status]);
      if (v.name) it.renamed = [m.name, v.name];
      it.set = v; if (status) it.set.inactive = status === 'Inactive' ? ctx.today : null;
    } else {
      it.name = v.name;
      it.set = { disc: '', phone: '', height: '', weight: '', blood: '', join: '', due: '', note: '', ...v, fee: v.fee ?? ctx.feeFor?.(v.disc) ?? '', inactive: status === 'Inactive' ? ctx.today : null };
    }
  }

  // Which member a row in the other sheets belongs to, or null after noting the problem.
  const owner = (r) => {
    if (r.code === undefined) { bad(r, 'No Member ID.'); return null; }
    const code = memberCode(r.code, byCode);
    if (!code) { bad(r, `"${clean(r.code).slice(0, 30)}" is not a Member ID. It should look like PCS-0001.`); return null; }
    if (twice.has(code) || (refused.has(code) && !byCode.has(code))) { bad(r, `Left out because the row for ${code} in Members has a problem.`); return null; }
    if (!byCode.has(code) && !items.has(code)) { bad(r, `${code} is not in the desk or in the Members sheet.`); return null; }
    return code;
  };

  const nos = new Map();
  for (const r of file.payments) { const n = r.no === undefined ? null : receiptNo(r.no, receipts); if (n) nos.set(n, (nos.get(n) || 0) + 1); }
  for (const r of file.payments) {
    const code = owner(r); if (!code) continue;
    if (r.no === undefined) { bad(r, 'No receipt number. Give each new payment its own, like R-0100.'); continue; }
    const no = receiptNo(r.no, receipts);
    if (!no) { bad(r, `"${clean(r.no).slice(0, 30)}" is not a receipt number. It should look like R-0001.`); continue; }
    if (nos.get(no) > 1) { bad(r, `Receipt ${no} is in the sheet more than once. Each payment needs its own number.`); continue; }
    const m = byCode.get(code), holder = receipts.get(no);
    if (holder && holder !== m) { bad(r, `Receipt ${no} already belongs to ${holder.name} (${holder.code}).`); continue; }
    const old = m && (m.payments || []).find((p) => p.no === no);
    try {
      const v = cells(r, PAYMENT, old);
      if (old) {
        if (!Object.keys(v).length) continue;
        const it = item(code); it.payments.push({ no, ...v });
        for (const [k, x] of Object.entries(v)) { const c = PAYMENT.find((y) => y.k === k), say = (z) => (z === '' || z == null ? 'empty' : c.t === 'd' ? nice(z) : k === 'amount' ? rupee(z) : String(z)); it.changes.push([`Receipt ${no}, ${c.h.replace(/ \(.*\)/, '').toLowerCase()}`, say(old[k]), say(x)]); }
      } else {
        if (!v.date) throw new Bad('Add the date it was paid on.');
        if (v.amount === undefined) throw new Bad('Add the amount.');
        const months = v.months || 1, from = v.from || v.date, it = item(code);
        it.payments.push({ no, date: v.date, amount: v.amount, mode: v.mode || 'Other', months, from, till: v.till || addMonths(from, months) }); it.newPays++;
      }
    } catch (e) { if (!(e instanceof Bad)) throw e; bad(r, `Receipt ${no}: ${e.message}`); }
  }

  const had = new Map(); // code -> dates already saved or already taken from this file
  for (const r of file.visits) {
    const code = owner(r); if (!code) continue;
    if (r.date === undefined) { bad(r, 'No date.'); continue; }
    try {
      const { date } = cells(r, VISIT, null);
      if (date > ctx.today) throw new Bad('The date is in the future.');
      if (!had.has(code)) had.set(code, new Set(byCode.get(code)?.visits || []));
      if (!had.get(code).has(date)) { had.get(code).add(date); item(code).visits.push(date); }
    } catch (e) { if (!(e instanceof Bad)) throw e; bad(r, e.message); }
  }
  for (const r of file.pauses) {
    const code = owner(r); if (!code) continue;
    try {
      const { from, to } = cells(r, PAUSE, null);
      if (!from || !to) throw new Bad('Add both dates of the pause.');
      if (to < from) throw new Bad('The pause ends before it starts.');
      const it = item(code);
      if (![...(byCode.get(code)?.freezes || []), ...it.freezes].some((f) => f.from === from && f.to === to)) it.freezes.push({ from, to, days: daysBetween(from, to) });
    } catch (e) { if (!(e instanceof Bad)) throw e; bad(r, e.message); }
  }

  const all = [...items.values()].sort((a, b) => a.code.localeCompare(b.code));
  const touched = (i) => i.isNew || Object.keys(i.set).length || i.payments.length || i.visits.length || i.freezes.length;
  return { saved: file.saved, problems, updates: all.filter((i) => !i.isNew && touched(i)), adds: all.filter((i) => i.isNew), same: all.filter((i) => !touched(i)).length };
}
// What the server gets for one member.
const toSend = ({ id, isNew, code, set, payments, visits, freezes }) => ({ id, isNew, code, set, payments, visits, freezes });

/* ---------- receipts PDF: one JPEG on each page ---------- */
function pdf(pages) { // [{ jpeg: Uint8Array, w, h }] -> Uint8Array
  const enc = new TextEncoder(), parts = [], at = []; let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, body) => { at[n] = size; put(n + ' 0 obj\n'); body.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n');
  obj(1, ['<</Type/Catalog/Pages 2 0 R>>']);
  obj(2, [`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`]);
  pages.forEach(({ jpeg, w, h }, i) => {
    const n = 3 + i * 3, W = 595, H = Math.round((W * h) / w), draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(n, [`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`]);
    obj(n + 1, [`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`]);
    obj(n + 2, [`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`, jpeg, '\nendstream']);
  });
  const start = size, count = at.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n` + at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  put(`trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(size); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; }
  return out;
}

const api = { build, read, plan, toSend, pdf, Bad };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DeskData = api;
})(typeof window !== 'undefined' ? window : globalThis);
