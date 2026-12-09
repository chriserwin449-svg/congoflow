// CongoFlow Waitlist — GET /api/admin/signups  (liste paginée, stats)
// POST /api/admin/signups?action=toggle   (marquer contacté / non contacté)
// POST /api/admin/signups?action=delete   (suppression sur demande RGPD — saisie du nom requise)
// Chaque requête doit porter le code admin (header X-Admin-Code) : sans lui, RIEN n'est accessible.
const store = require('../../lib/store');
const { adminCodeOk, securityHeaders } = require('../../lib/security');

function cleanStr(v, max = 60) {
  return typeof v === 'string' ? v.replace(/[%_\\]/g, ' ').trim().slice(0, max) : '';
}

module.exports = async function handler(req, res) {
  Object.entries(securityHeaders({
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  })).forEach(([k, v]) => res.setHeader(k, v));

  if (!adminCodeOk(req)) return res.status(401).json({ ok: false, error: 'badCode' });
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false }); }

  try {
    if (req.method === 'POST') {
      const action = req.body && req.body.action;
      const id = parseInt(req.body && req.body.id, 10);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ ok: false });
      if (action === 'toggle') {
        await store.toggleContacted(id);
        return res.status(200).json({ ok: true });
      }
      if (action === 'delete') {
        // suppression volontaire : exiger le nom exact (double confirmation)
        const name = cleanStr(req.body.name, 80);
        if (!name) return res.status(400).json({ ok: false, error: 'nameRequired' });
        const deleted = await store.deleteSignup(id, name);
        return res.status(200).json({ ok: true, deleted });
      }
      return res.status(400).json({ ok: false, error: 'badAction' });
    }

    // ——— GET : filtres, recherche, tri, pagination ———
    const q = req.query || {};
    const contacted = q.contacted === 'yes' ? true : q.contacted === 'no' ? false : null;
    const page = Math.max(1, parseInt(q.page, 10) || 1);
    const { rows, total } = await store.listSignups({
      search: cleanStr(q.q, 60),
      city: cleanStr(q.city, 40),
      contacted,
      sort: q.sort,
      page,
      perPage: 50,
    });
    const grandTotal = await store.grandTotal();
    const byLang = await store.statsByLang();
    const byDay = await store.statsByDay(30);

    return res.status(200).json({
      ok: true, page, perPage: 50, total, grandTotal,
      rows, byLang, byDay,
      storage: store.mode(), // 'postgres' (persistant) | 'memory' (temporaire, zéro config)
    });
  } catch (e) {
    console.error('[admin/signups]', e && e.message);
    return res.status(500).json({ ok: false, error: 'serverError' });
  }
};
