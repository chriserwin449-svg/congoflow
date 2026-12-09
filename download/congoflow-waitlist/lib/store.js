// CongoFlow Waitlist — stockage des inscriptions (mémoire, zéro configuration)
// Quand quelqu'un envoie le formulaire, ses données sont directement visibles
// dans la page d'administration. Aucune base de données, rien à configurer.
const state = { signups: [] };
const counters = {}; // audience anonyme (visit / start / success)

// id unique même après un redémarrage du serveur (l'heure en ms) : la copie
// gardée par le navigateur de l'admin ne confond jamais deux personnes.
let lastId = 0;

// ——— inscription (doublon e-mail OU téléphone → même réponse succès) ———
function insertSignup(d) {
  const dup = state.signups.some(s => s.email === d.email || s.phone === d.phone);
  if (dup) return { duplicate: true };
  const id = Math.max(Date.now(), lastId + 1); // unique même après redémarrage
  lastId = id;
  state.signups.push({
    id, name: d.name, email: d.email, phone: d.phone, whatsapp: d.whatsapp,
    city: d.city, lang: d.lang, source: d.source, contacted: false,
    created_at: new Date().toISOString(),
  });
  return { duplicate: false };
}

// ——— liste filtrée / triée / paginée + total ———
const SORTS = {
  newest: (a, b) => (a.created_at < b.created_at ? 1 : -1),
  oldest: (a, b) => (a.created_at < b.created_at ? -1 : 1),
  name: (a, b) => a.name.localeCompare(b.name, 'fr'),
  city: (a, b) => a.city.localeCompare(b.city, 'fr'),
};

function listSignups({ search = '', city = '', contacted = null, sort = 'newest', page = 1, perPage = 50 } = {}) {
  page = Math.max(1, parseInt(page, 10) || 1);
  const q = (search || '').toLowerCase();
  const items = state.signups
    .filter(s =>
      (!q || (s.name + ' ' + s.email + ' ' + s.phone).toLowerCase().includes(q)) &&
      (!city || s.city === city) &&
      (contacted === null || s.contacted === contacted))
    .sort(SORTS[sort] || SORTS.newest);
  return { rows: items.slice((page - 1) * perPage, page * perPage), total: items.length };
}

function grandTotal() {
  return state.signups.length;
}

// ——— statistiques (graphiques admin) ———
function statsByLang() {
  const by = {};
  for (const s of state.signups) by[s.lang] = (by[s.lang] || 0) + 1;
  return Object.entries(by).map(([lang, n]) => ({ lang, n })).sort((a, b) => b.n - a.n);
}

function statsByDay(limit = 30) {
  const by = {};
  for (const s of state.signups) {
    const day = s.created_at.slice(0, 10);
    by[day] = (by[day] || 0) + 1;
  }
  return Object.entries(by)
    .map(([day, n]) => ({ day, n }))
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, limit);
}

// ——— actions admin ———
function toggleContacted(id) {
  const s = state.signups.find(x => x.id === id);
  if (s) s.contacted = !s.contacted;
  return true;
}

// suppression volontaire : exige le nom exact (double confirmation RGPD)
function deleteSignup(id, name) {
  const before = state.signups.length;
  state.signups = state.signups.filter(s => !(s.id === id && s.name.toLowerCase() === name.toLowerCase()));
  return before - state.signups.length;
}

// ——— export CSV : tout, du plus récent au plus ancien ———
function allSignups() {
  return state.signups.slice().sort(SORTS.oldest).reverse();
}

// ——— audience sans cookies (compteurs anonymes) ———
function insertAnalytics(kind) {
  counters[kind] = (counters[kind] || 0) + 1;
}

module.exports = { insertSignup, listSignups, grandTotal, statsByLang, statsByDay, toggleContacted, deleteSignup, allSignups, insertAnalytics };
