// CongoFlow Waitlist — LE serveur unique.
// TOUT passe par cette fonction (inscription, audience, admin) : chaque fichier
// api/*.js séparé tournait dans un serveur Vercel distinct — l'inscription
// atterrissait dans un serveur et la page admin en lisait un autre (toujours
// vide). Regrouper tout ici = les données envoyées sont directement visibles
// dans la page d'administration.
const store = require('./store');
const { validateSignup } = require('./validate');
const {
  securityHeaders, rateLimit, clientIp, adminCodeOk, verifyAdminCode, adminAttempt,
} = require('./security');

const BASE_HEADERS = { 'Cache-Control': 'no-store' };
const ADMIN_HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function setHeaders(res, extra) {
  Object.entries(securityHeaders(extra)).forEach(([k, v]) => res.setHeader(k, v));
}

// ——— POST /api/subscribe ———
// Une seule écriture, idempotente (doublon e-mail OU téléphone → même réponse succès).
async function subscribe(req, res) {
  setHeaders(res, {
    'Access-Control-Allow-Origin': process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'same-origin',
  });

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'methodNotAllowed' });
  }

  // Taille max du corps : 8 Ko suffit largement, rejette les payloads abusifs
  const raw = req.body;
  if (typeof raw === 'string' ? raw.length > 8192 : JSON.stringify(raw || {}).length > 8192) {
    return res.status(413).json({ ok: false, error: 'tooLarge' });
  }

  const ip = clientIp(req);

  // Anti-abus : 5 envois / minute / IP (+ un identifiant appareil optionnel)
  const device = (raw && typeof raw.device === 'string') ? raw.device.slice(0, 64) : '';
  const rlIp = rateLimit(`ip:${ip}`, 5, 60_000);
  if (!rlIp.allowed) {
    res.setHeader('Retry-After', String(rlIp.retryAfter));
    return res.status(429).json({ ok: false, error: 'tooFast' });
  }
  if (device) {
    const rlDev = rateLimit(`dev:${device}`, 5, 60_000);
    if (!rlDev.allowed) {
      res.setHeader('Retry-After', String(rlDev.retryAfter));
      return res.status(429).json({ ok: false, error: 'tooFast' });
    }
  }

  const v = validateSignup(raw);
  // Champ piège rempli → faire croire au robot que c'est parti (aucune écriture)
  if (!v.ok && v.honeypot) return res.status(200).json({ ok: true, duplicate: false });

  // Vérification Turnstile UNIQUEMENT si configurée (test anti-robot déclenché
  // côté client en cas de comportement suspect) — sans clé, on laisse passer :
  // le honeypot + rate-limit protègent déjà le niveau gratuit.
  const tsSecret = process.env.TURNSTILE_SECRET_KEY;
  const tsToken = raw && typeof raw['cf-turnstile-response'] === 'string' ? raw['cf-turnstile-response'] : '';
  if (tsSecret && tsToken) {
    try {
      const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: tsSecret, response: tsToken, remoteip: ip }),
      });
      const j = await check.json();
      if (!j.success) return res.status(400).json({ ok: false, error: 'robot' });
    } catch {
      // Si Cloudflare est injoignable, on n'empêche pas une vraie inscription
      console.warn('[turnstile] vérification injoignable, inscription acceptée');
    }
  }

  if (!v.ok) {
    const status = v.key === 'badRequest' ? 400 : 422;
    return res.status(status).json({ ok: false, field: v.field || null, error: v.key });
  }

  try {
    const { duplicate } = await store.insertSignup(v.data);
    return res.status(200).json({ ok: true, duplicate });
  } catch (e) {
    // Erreur générique côté client ; détails uniquement dans les logs serveur
    console.error('[subscribe]', e && e.message);
    return res.status(503).json({ ok: false, error: 'serverBusy' });
  }
}

// ——— POST /api/analytics ———
// Mesure d'audience SANS cookies : 3 événements anonymes (visit / start / success).
async function analytics(req, res) {
  setHeaders(res, BASE_HEADERS);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }

  const ip = clientIp(req);
  const rl = rateLimit(`an:${ip}`, 30, 60_000);
  if (!rl.allowed) return res.status(429).json({ ok: false });

  const kind = req.body && req.body.kind;
  const lang = ['fr', 'en', 'ln'].includes(req.body && req.body.lang) ? req.body.lang : null;
  if (!['visit', 'start', 'success'].includes(kind)) return res.status(200).json({ ok: true });

  try {
    await store.insertAnalytics(kind, lang);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[analytics]', e && e.message);
    return res.status(200).json({ ok: false }); // l'audience ne doit jamais bloquer la page
  }
}

// ——— POST /api/login ———
// Le code est vérifié UNIQUEMENT ici (côté serveur). Aucun code dans le navigateur.
async function login(req, res) {
  setHeaders(res, BASE_HEADERS);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }

  const ip = clientIp(req);
  const att = adminAttempt(ip);
  if (att.blocked) {
    res.setHeader('Retry-After', String(att.retryAfter));
    return res.status(429).json({ ok: false, error: 'locked', retryAfter: att.retryAfter });
  }

  const code = req.body && typeof req.body.code === 'string' ? req.body.code : '';
  // petit délai artificiel : rend le brute-force moins rentable
  await new Promise(r => setTimeout(r, 300));
  if (!verifyAdminCode(code)) {
    att.record();
    console.warn(`[admin] échec code IP=${ip}`);
    return res.status(401).json({ ok: false, error: 'badCode' });
  }
  // succès : la page garde le code et l'envoie (header X-Admin-Code) à chaque requête
  return res.status(200).json({ ok: true });
}

// ——— GET /api/signups  (liste paginée, stats) ———
// POST /api/signups?action=toggle   (marquer contacté / non contacté)
// POST /api/signups?action=delete   (suppression sur demande RGPD — saisie du nom requise)
// Chaque requête doit porter le code admin (header X-Admin-Code) : sans lui, RIEN n'est accessible.
async function signups(req, res) {
  setHeaders(res, ADMIN_HEADERS);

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
        const name = typeof (req.body && req.body.name) === 'string'
          ? req.body.name.replace(/[%_\\]/g, ' ').trim().slice(0, 80) : '';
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
    const perPage = Math.min(1000, Math.max(1, parseInt(q.perPage, 10) || 50)); // jusqu'à 1000 : l'admin peut tout récupérer en un appel
    const { rows, total } = await store.listSignups({
      search: typeof q.q === 'string' ? q.q.replace(/[%_\\]/g, ' ').trim().slice(0, 60) : '',
      city: typeof q.city === 'string' ? q.city.replace(/[%_\\]/g, ' ').trim().slice(0, 40) : '',
      contacted,
      sort: q.sort,
      page,
      perPage,
    });
    const grandTotal = await store.grandTotal();
    const byLang = await store.statsByLang();
    const byDay = await store.statsByDay(30);

    return res.status(200).json({
      ok: true, page, perPage, total, grandTotal,
      rows, byLang, byDay,
    });
  } catch (e) {
    console.error('[admin/signups]', e && e.message);
    return res.status(500).json({ ok: false, error: 'serverError' });
  }
}

// ——— GET /api/export  (CSV) ———
// Le code admin (header X-Admin-Code) est requis. Neutralise les formules (=, +, -, @) contre l'injection CSV.
async function exportCsv(req, res) {
  setHeaders(res, ADMIN_HEADERS);

  if (!adminCodeOk(req)) return res.status(401).json({ ok: false, error: 'badCode' });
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
}

function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  // Neutralisation injection de formules (Excel/LibreOffice) :
  const first = s.trim()[0];
  if (['=', '+', '-', '@', '\t', '\r'].includes(first)) s = "'" + s;
  // guillemets doublés + retours à la ligne supprimés
  s = s.replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

// ——— Aiguillage : UN seul serveur pour toutes les routes /api/* ———
// Chemins volontairement à UN SEUL niveau (/api/signups, pas /api/admin/signups) :
// le serveur unique api/[...route].js ne capture qu'un segment sur Vercel.
module.exports = async function handler(req, res) {
  // Chemin sans la query ; accepte « /api/subscribe » (Vercel) comme « /subscribe »
  let p = String(req.url || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (p.startsWith('/api/')) p = p.slice(4);

  if (p === '/subscribe') return subscribe(req, res);
  if (p === '/analytics') return analytics(req, res);
  if (p === '/login' || p === '/admin/login') return login(req, res);
  if (p === '/signups' || p === '/admin/signups') return signups(req, res);
  if (p === '/export' || p === '/admin/export') return exportCsv(req, res);

  return res.status(404).json({ ok: false, error: 'notFound' });
};
