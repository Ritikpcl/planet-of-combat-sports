// Simple status check: returns only whether the desk is ready. No setup details.
const { dbConfigured, db } = require('./_lib/server');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let ok = !!process.env.DESK_PIN && dbConfigured();
  if (ok) { try { await db('members?select=id&limit=1'); } catch { ok = false; } }
  res.status(200).json({ ok });
};
