// CongoFlow Waitlist — stockage des inscriptions (2 modes, automatiques)
// • DATABASE_URL présent → Postgres/Neon : données conservées durablement.
// • Sinon → STOCKAGE MÉMOIRE : zéro configuration, l'inscription ne peut pas
//   échouer, les données apparaissent dans l'administration.
//   Limite du mode mémoire : les inscriptions vivent tant que le serveur
//   tourne (au redémarrage, la liste repart à vide). Pour tout conserver,
//   ajoute DATABASE_URL (Neon gratuit — voir README, 2 minutes).
const { init, ensureSchema } = require('./db');

const hasDb = () => !!process.env.DATABASE_URL;
const mode = () => (hasDb() ? 'postgres' : 'memory');

// ——— état mémoire (mode sans base) ———
let mem = null;
function memState() {
  if (!mem) mem = { signups: [], nextId: 1 };
  return mem;
}

// ——— inscription (idempotente : doublon e-mail OU téléphone → même succès) ———
async function insertSignup(d) {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    const rows = await db`
      INSERT INTO signups (name, email, phone, whatsapp, city, lang, source, consent_at)
      VALUES (${d.name}, ${d.email}, ${d.phone}, ${d.whatsapp}, ${d.city}, ${d.lang}, ${d.source}, now())
      ON CONFLICT DO NOTHING
      RETURNING id`;
    return { duplicate: rows.length === 0 };
  }
  const m = memState();
  const dup = m.signups.some(s => s.email === d.email || s.phone === d.phone);
  if (dup) return { duplicate: true };
  m.signups.push({
    id: m.nextId++, name: d.name, email: d.email, phone: d.phone, whatsapp: d.whatsapp,
    city: d.city, lang: d.lang, source: d.source, contacted: false,
    created_at: new Date().toISOString(),
  });
  return { duplicate: false };
}

// ——— liste filtrée / triée / paginée + total ———
const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  oldest: (a, b) => new Date(a.created_at) - new Date(b.created_at),
  name: (a, b) => a.name.localeCompare(b.name, 'fr'),
  city: (a, b) => a.city.localeCompare(b.city, 'fr'),
};

async function listSignups({ search = '', city = '', contacted = null, sort = 'newest', page = 1, perPage = 50 } = {}) {
  page = Math.max(1, parseInt(page, 10) || 1);
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    const where = [];
    const params = [];
    if (search) {
      where.push('(name ILIKE $' + (params.length + 1) + ' OR email ILIKE $' + (params.length + 1) + ' OR phone ILIKE $' + (params.length + 1) + ')');
      params.push('%' + search + '%');
    }
    if (city) { where.push('city = $' + (params.length + 1)); params.push(city); }
    if (contacted !== null) { where.push('contacted = $' + (params.length + 1)); params.push(contacted); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const order = { newest: 'created_at DESC', oldest: 'created_at ASC', name: 'name ASC', city: 'city ASC' }[sort] || 'created_at DESC';
    // requêtes séparées, toujours paramétrées
    const rows = await db.unsafe(`SELECT id, name, email, phone, whatsapp, city, lang, source, contacted, created_at
      FROM signups ${whereSql} ORDER BY ${order} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`, params);
    const [{ total }] = await db.unsafe(`SELECT count(*)::int AS total FROM signups ${whereSql}`, params);
    return { rows, total };
  }
  const m = memState();
  const q = (search || '').toLowerCase();
  let items = m.signups.filter(s =>
    (!q || (s.name + ' ' + s.email + ' ' + s.phone).toLowerCase().includes(q)) &&
    (!city || s.city === city) &&
    (contacted === null || s.contacted === contacted));
  items = items.slice().sort(SORTS[sort] || SORTS.newest);
  return { rows: items.slice((page - 1) * perPage, page * perPage), total: items.length };
}

async function grandTotal() {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    const [{ total }] = await db`SELECT count(*)::int AS total FROM signups`;
    return total;
  }
  return memState().signups.length;
}

// ——— statistiques (graphiques admin) ———
async function statsByLang() {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    return db`SELECT lang, count(*)::int AS n FROM signups GROUP BY lang ORDER BY n DESC`;
  }
  const by = {};
  for (const s of memState().signups) by[s.lang] = (by[s.lang] || 0) + 1;
  return Object.entries(by).map(([lang, n]) => ({ lang, n })).sort((a, b) => b.n - a.n);
}

async function statsByDay(limit = 30) {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    return db`SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, count(*)::int AS n
      FROM signups GROUP BY 1 ORDER BY 1 DESC LIMIT ${limit}`;
  }
  const by = {};
  for (const s of memState().signups) {
    const day = String(s.created_at).slice(0, 10);
    by[day] = (by[day] || 0) + 1;
  }
  return Object.entries(by).map(([day, n]) => ({ day, n })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, limit);
}

// ——— actions admin ———
async function toggleContacted(id) {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    await db`UPDATE signups SET contacted = NOT contacted WHERE id = ${id}`;
    return true;
  }
  const s = memState().signups.find(x => x.id === id);
  if (s) s.contacted = !s.contacted;
  return true;
}

// suppression volontaire : exige le nom exact (double confirmation RGPD)
async function deleteSignup(id, name) {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    const rows = await db`DELETE FROM signups WHERE id = ${id} AND lower(name) = lower(${name}) RETURNING id`;
    return rows.length;
  }
  const m = memState();
  const before = m.signups.length;
  m.signups = m.signups.filter(s => !(s.id === id && s.name.toLowerCase() === name.toLowerCase()));
  return before - m.signups.length;
}

// ——— export CSV : tout, du plus récent au plus ancien ———
async function allSignups() {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    return db`SELECT id, name, email, phone, whatsapp, city, lang, source, contacted, created_at
      FROM signups ORDER BY created_at DESC`;
  }
  return memState().signups.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

// ——— audience sans cookies (compteurs anonymes) ———
async function insertAnalytics(kind, lang) {
  if (hasDb()) {
    await ensureSchema();
    const db = init();
    await db`INSERT INTO analytics_events (kind, lang) VALUES (${kind}, ${lang})`;
    return;
  }
  memState()['an_' + kind] = (memState()['an_' + kind] || 0) + 1;
}

module.exports = { mode, insertSignup, listSignups, grandTotal, statsByLang, statsByDay, toggleContacted, deleteSignup, allSignups, insertAnalytics };
