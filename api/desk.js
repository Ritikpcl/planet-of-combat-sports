// Owner's desk data API. Every call needs the token from /api/check-pin.
const { readBody, tokenOk, dbConfigured, db } = require('./_lib/server');

const idOk = (v) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v);
const cleanMember = (m) => {
  if (!m || typeof m !== 'object' || !idOk(m.id)) return null;
  const s = JSON.stringify(m);
  if (s.length > 400000) return null;
  return JSON.parse(s);
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  if (!tokenOk(req)) { res.status(401).json({ ok: false, error: 'locked' }); return; }
  if (!dbConfigured()) { res.status(503).json({ ok: false, error: 'unavailable' }); return; }
  const b = readBody(req);
  const now = new Date().toISOString();
  try {
    if (b.action === 'list') {
      const rows = await db('members?select=id,status,data,created_at&order=created_at.asc');
      res.status(200).json({ ok: true, rows });
    } else if (b.action === 'save') {
      const m = cleanMember(b.member);
      if (!m) { res.status(400).json({ ok: false, error: 'member' }); return; }
      await db('members?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { id: m.id, status: 'active', data: m, updated_at: now } });
      res.status(200).json({ ok: true });
    } else if (b.action === 'delete') {
      if (!idOk(b.id)) { res.status(400).json({ ok: false, error: 'id' }); return; }
      await db('members?id=eq.' + encodeURIComponent(b.id), { method: 'DELETE' });
      res.status(200).json({ ok: true });
    } else if (b.action === 'import') {
      const list = Array.isArray(b.members) ? b.members.slice(0, 2000).map(cleanMember).filter(Boolean) : [];
      for (let i = 0; i < list.length; i += 200) {
        const chunk = list.slice(i, i + 200).map((m) => ({ id: m.id, status: 'active', data: m, updated_at: now }));
        await db('members?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: chunk });
      }
      res.status(200).json({ ok: true, count: list.length });
    } else {
      res.status(400).json({ ok: false, error: 'action' });
    }
  } catch (e) {
    console.error('desk failed', b.action, e.message, e.detail);
    res.status(500).json({ ok: false, error: 'server' });
  }
};
