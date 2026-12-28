// Owner's desk data API. Every call needs the token from /api/check-pin.
const { readBody, tokenOk, dbConfigured, db } = require('./_lib/server');
const { SITE_ID, Check, readForDesk, saveSection } = require('./_lib/site');
const { saveUpload, BadUpload } = require('./_lib/upload');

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
      const rows = await db('members?select=id,status,data,created_at&id=neq.' + encodeURIComponent(SITE_ID) + '&order=created_at.asc');
      res.status(200).json({ ok: true, rows: rows.filter((r) => r.id !== SITE_ID) });
    } else if (b.action === 'save') {
      const m = cleanMember(b.member);
      if (!m) { res.status(400).json({ ok: false, error: 'member' }); return; }
      await db('members?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { id: m.id, status: 'active', data: m, updated_at: now } });
      res.status(200).json({ ok: true });
    } else if (b.action === 'delete') {
      // Only a sign-up that was never approved can be deleted. Members are deactivated instead, and kept.
      if (!idOk(b.id)) { res.status(400).json({ ok: false, error: 'id' }); return; }
      await db('members?status=eq.pending&id=eq.' + encodeURIComponent(b.id), { method: 'DELETE' });
      res.status(200).json({ ok: true });
    } else if (b.action === 'upload') {
      res.status(200).json({ ok: true, ...(await saveUpload(b.items)) });
    } else if (b.action === 'import') {
      const list = Array.isArray(b.members) ? b.members.slice(0, 2000).map(cleanMember).filter(Boolean) : [];
      for (let i = 0; i < list.length; i += 200) {
        const chunk = list.slice(i, i + 200).map((m) => ({ id: m.id, status: 'active', data: m, updated_at: now }));
        await db('members?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: chunk });
      }
      res.status(200).json({ ok: true, count: list.length });
    } else if (b.action === 'site') {
      res.status(200).json({ ok: true, ...(await readForDesk()) });
    } else if (b.action === 'site-save') {
      const saved = await saveSection(b.section, b.value, b.base);
      if (saved) res.status(200).json({ ok: true, ...saved });
      else res.status(409).json({ ok: false, error: 'changed' });
    } else {
      res.status(400).json({ ok: false, error: 'action' });
    }
  } catch (e) {
    if (e instanceof Check) { res.status(400).json({ ok: false, error: 'check', message: e.message }); return; }
    if (e instanceof BadUpload) { res.status(400).json({ ok: false, error: 'upload' }); return; }
    console.error('desk failed', b.action, e.message, e.detail);
    res.status(500).json({ ok: false, error: 'server' });
  }
};
