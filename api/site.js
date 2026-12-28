// Public site details saved in the desk: contact, fee amounts, schedule and one-day changes. Never member data.
const { dbConfigured } = require('./_lib/server');
const { readSite } = require('./_lib/site');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.status(405).json({ ok: false }); return; }
  if (!dbConfigured()) { res.status(503).json({ ok: false }); return; }
  try {
    res.status(200).json({ ok: true, site: await readSite() });
  } catch (e) {
    console.error('site failed', e.message, e.detail);
    res.status(503).json({ ok: false });
  }
};
