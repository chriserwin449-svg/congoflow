// CongoFlow Waitlist — GET /api/admin/export  (CSV)
// Le code admin (header X-Admin-Code) est requis. Neutralise les formules (=, +, -, @) contre l'injection CSV.
const store = require('../../lib/store');
const { adminCodeOk, securityHeaders } = require('../../lib/security');

function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  // Neutralisation injection de formules (Excel/LibreOffice) :
  const first = s.trim()[0];
  if (['=', '+', '-', '@', '\t', '\r'].includes(first)) s = "'" + s;
  // guillemets doublés + retours à la ligne supprimés
  s = s.replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

module.exports = async function handler(req, res) {
  Object.entries(securityHeaders({
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  })).forEach(([k, v]) => res.setHeader(k, v));

  if (!adminCodeOk(req)) {
    return res.status(401).json({ ok: false, error: 'badCode' });
  }
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false }); }

  try {
    const rows = await store.allSignups();
    const head = ['id', 'nom', 'email', 'telephone', 'whatsapp', 'ville', 'langue', 'source', 'contacte', 'date'];
    const lines = [head.join(',')];
    for (const r of rows) {
      lines.push([
        csvCell(r.id), csvCell(r.name), csvCell(r.email), csvCell(r.phone), csvCell(r.whatsapp),
        csvCell(r.city), csvCell(r.lang), csvCell(r.source), csvCell(r.contacted ? 'oui' : 'non'),
        csvCell(new Date(r.created_at).toISOString()),
      ].join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="congoflow-waitlist.csv"');
    return res.status(200).send('\uFEFF' + lines.join('\r\n')); // BOM pour Excel
  } catch (e) {
    console.error('[admin/export]', e && e.message);
    return res.status(500).json({ ok: false, error: 'serverError' });
  }
};
