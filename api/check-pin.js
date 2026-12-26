// Checks the owner's desk passcode against the DESK_PIN environment variable and
// returns a short-lived token for the desk's database calls.
// The passcode is set in Vercel (Project Settings > Environment Variables), never in this repo.
const { readBody, pinMatches, makeToken } = require('./_lib/server');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const ok = pinMatches(readBody(req).pin);
  if (ok === null) { res.status(500).json({ ok: false, error: 'unavailable' }); return; }
  if (!ok) { await new Promise((r) => setTimeout(r, 600)); res.status(401).json({ ok: false }); return; }
  res.status(200).json({ ok: true, token: makeToken() });
};
