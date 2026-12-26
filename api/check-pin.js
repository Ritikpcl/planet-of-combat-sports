// Checks the owner's desk passcode against the DESK_PIN environment variable.
// The passcode itself is set in Vercel (Project Settings > Environment Variables), never in this repo.
const crypto = require('crypto');

const norm = (v) => String(v || '').trim().replace(/^#/, '').toLowerCase();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false });
    return;
  }
  const secret = process.env.DESK_PIN;
  if (!secret) {
    res.status(500).json({ ok: false, error: 'not_set' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const a = crypto.createHash('sha256').update(norm(body && body.pin)).digest();
  const b = crypto.createHash('sha256').update(norm(secret)).digest();
  const ok = crypto.timingSafeEqual(a, b);
  if (!ok) await new Promise((r) => setTimeout(r, 600)); // slow down guessing
  res.status(ok ? 200 : 401).json({ ok });
};
