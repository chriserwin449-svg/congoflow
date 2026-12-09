// CongoFlow Waitlist — POST /api/analytics
// Mesure d'audience SANS cookies : 3 événements anonymes (visit / start / success).
// Aucune IP stockée, aucun identifiant publicitaire, aucun profilage.
const store = require('../lib/store');
const { securityHeaders, rateLimit, clientIp } = require('../lib/security');

const KINDS = ['visit', 'start', 'success'];

module.exports = async function handler(req, res) {
  Object.entries(securityHeaders({ 'Cache-Control': 'no-store' })).forEach(([k, v]) => res.setHeader(k, v));
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }

  const ip = clientIp(req);
  const rl = rateLimit(`an:${ip}`, 30, 60_000);
  if (!rl.allowed) return res.status(429).json({ ok: false });

  const kind = req.body && req.body.kind;
  const lang = ['fr', 'en', 'ln'].includes(req.body && req.body.lang) ? req.body.lang : null;
  if (!KINDS.includes(kind)) return res.status(200).json({ ok: true });

  try {
    await store.insertAnalytics(kind, lang);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[analytics]', e && e.message);
    return res.status(200).json({ ok: false }); // l'audience ne doit jamais bloquer la page
  }
};
