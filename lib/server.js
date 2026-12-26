// Shared helpers for the Vercel serverless functions. Secrets come only from environment variables.
const crypto = require('crypto');

const norm = (v) => String(v || '').trim().replace(/^#/, '').toLowerCase();

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}

function pinMatches(typed) {
  const secret = process.env.DESK_PIN;
  if (!secret) return null;
  const a = crypto.createHash('sha256').update(norm(typed)).digest();
  const b = crypto.createHash('sha256').update(norm(secret)).digest();
  return crypto.timingSafeEqual(a, b);
}

// Desk session token: "<expiry ms>.<hmac>", signed with DESK_PIN, valid 12 hours.
const sign = (exp) => crypto.createHmac('sha256', 'desk:' + norm(process.env.DESK_PIN)).update(String(exp)).digest('hex');
function makeToken() { const exp = Date.now() + 12 * 3600 * 1000; return exp + '.' + sign(exp); }
function tokenOk(req) {
  if (!process.env.DESK_PIN) return false;
  const h = String(req.headers.authorization || '');
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const want = Buffer.from(sign(exp)), got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

function dbConfigured() { return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY); }

async function db(path, { method = 'GET', body, prefer } = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key; // older JWT-style keys
  if (prefer) headers.Prefer = prefer;
  const base = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const url = base + '/rest/v1/' + path;
  const r = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) { const e = new Error('db ' + r.status); e.detail = text.slice(0, 300); throw e; }
  return text ? JSON.parse(text) : null;
}

module.exports = { readBody, pinMatches, makeToken, tokenOk, dbConfigured, db };
