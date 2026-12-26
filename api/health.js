// Reports whether the desk passcode and database are configured and reachable. Returns no member data.
const { dbConfigured, db } = require('../lib/server');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const out = { passcode_set: !!process.env.DESK_PIN, db_configured: dbConfigured(), db_reachable: false, table_ok: false };
  if (out.db_configured) {
    try { await db('members?select=id&limit=1'); out.db_reachable = true; out.table_ok = true; }
    catch (e) { out.db_reachable = !/fetch failed|ENOTFOUND/i.test(String(e.message)); out.error = String(e.message).slice(0, 40); }
  }
  res.status(200).json(out);
};
