// Reports whether the desk passcode and database are configured and reachable. Returns no member data.
const { dbConfigured, db } = require('../lib/server');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const out = { passcode_set: !!process.env.DESK_PIN, db_configured: dbConfigured(), db_reachable: false, table_ok: false };
  const k = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (k) {
    if (k.startsWith('sb_secret_')) out.key_kind = 'secret';
    else if (k.startsWith('sb_publishable_')) out.key_kind = 'publishable (wrong key)';
    else if (k.startsWith('eyJ')) { try { out.key_kind = 'jwt:' + JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role; } catch { out.key_kind = 'jwt:unreadable'; } }
    else out.key_kind = 'unknown';
  }
  if (out.db_configured) {
    try { await db('members?select=id&limit=1'); out.db_reachable = true; out.table_ok = true; }
    catch (e) { out.db_reachable = !/fetch failed|ENOTFOUND/i.test(String(e.message)); out.error = String(e.message).slice(0, 40); out.detail = String(e.detail || '').replace(/[\w.-]+@[\w.-]+/g, '').slice(0, 160);
      if (/ 404$/.test(e.message)) out.hint = 'members table not found: run supabase/schema.sql in the SQL Editor';
      if (/ 403$/.test(e.message)) out.hint = 'secret key lacks access: run the grant line in supabase/schema.sql';
      if (/ 401$/.test(e.message)) out.hint = 'key rejected: check SUPABASE_SERVICE_ROLE_KEY';
      out.host_ok = /^https:\/\/[a-z0-9]+\.supabase\.co\/?(rest\/v1\/?)?$/i.test(String(process.env.SUPABASE_URL || '').trim()); }
  }
  res.status(200).json(out);
};
