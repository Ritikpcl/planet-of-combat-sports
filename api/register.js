// Public member sign-up. Saves the form as a "pending" member for the owner to approve.
const crypto = require('crypto');
const { readBody, dbConfigured, db } = require('./_lib/server');

const str = (v, max) => String(v ?? '').trim().slice(0, max);
const num = (v, lo, hi) => { if (v === '' || v == null) return ''; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  if (!dbConfigured()) { res.status(503).json({ ok: false, error: 'unavailable' }); return; }
  const b = readBody(req);
  if (b.website) { res.status(200).json({ ok: true }); return; } // hidden field: bots fill it
  const name = str(b.name, 80), phone = str(b.phone, 20).replace(/[^\d+ ]/g, '');
  const digits = phone.replace(/\D/g, '');
  const height = num(b.height, 50, 250), weight = num(b.weight, 10, 250);
  const photo = typeof b.photo === 'string' ? b.photo : '';
  if (name.length < 2) { res.status(400).json({ ok: false, error: 'name' }); return; }
  if (digits.length < 10 || digits.length > 13) { res.status(400).json({ ok: false, error: 'phone' }); return; }
  if (height === null || weight === null) { res.status(400).json({ ok: false, error: 'numbers' }); return; }
  if (photo && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) || photo.length > 120000)) { res.status(400).json({ ok: false, error: 'photo' }); return; }
  const data = {
    name, phone, disc: str(b.disc, 40), height, weight, blood: str(b.blood, 3),
    photo, note: str(b.note, 300), registered: new Date().toISOString(),
  };
  try {
    await db('members', { method: 'POST', body: { id: 'r' + crypto.randomUUID(), status: 'pending', data } });
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('register failed', e.message, e.detail);
    res.status(500).json({ ok: false, error: 'server' });
  }
};
