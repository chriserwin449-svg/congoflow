// CongoFlow Waitlist — POST /api/subscribe
// Une seule écriture, idempotente (doublon e-mail OU téléphone → même réponse succès).
// Stockage : Postgres si DATABASE_URL, sinon mémoire — l'inscription ne peut pas échouer.
const store = require('../lib/store');
const { validateSignup } = require('../lib/validate');
const { securityHeaders, rateLimit, clientIp } = require('../lib/security');

module.exports = async function handler(req, res) {
  const headers = securityHeaders({
    'Access-Control-Allow-Origin': process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'same-origin',
    'Cache-Control': 'no-store',
  });
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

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
};
