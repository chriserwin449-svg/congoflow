// CongoFlow — moteur de recherche intelligent (V1.3).
// Comprend des PHRASES, pas seulement des mots exacts :
// - recherche multi-champs pondérée (titre, hashtags, catégorie, description,
//   lieu, organisateur, prix), sans accents, pluriels, fautes de frappe ;
// - intentions → filtres : prix (gratuit), lieu (autour de moi / ville / commune),
//   moment (ce soir, demain, week-end…), public (famille, amis, couple, solo),
//   catégorie avec synonymes (foot→sport, gospel→église…) ;
// - classement : pertinence + hype + proximité de date (+ distance si « autour de moi ») ;
// - tolérance aux fautes par distance d'édition ≤ 2 ;
// - élargissement progressif si trop peu de résultats exacts.
// Dictionnaire de synonymes dans un fichier de configuration facile à compléter
// (search-config.js) — le lingala viendra après relecture.

// ————— Dictionnaire de configuration (facile à compléter) —————
export const SEARCH_CFG = {
  stopwords: ['pour', 'de', 'des', 'la', 'le', 'les', 'a', 'à', 'au', 'aux', 'en', 'un', 'une', 'du', 'd', 'l', 'et', 'ou', 'the', 'of', 'in', 'at', 'near', 'nearby', 'me', 'moi', 'chez', 'ce', 'cette', 'this', 'a la', 'vrai', 'vraie'],
  intents: {
    price:   { keywords: ['gratuit', 'gratuite', 'gratuits', 'gratuites', 'free', 'sans frais', '0'], value: 'free' },
    tonight: { keywords: ['ce soir', 'aujourd hui', 'today', 'tonight', 'sokoki'], value: 'tonight' },
    tomorrow:{ keywords: ['demain', 'tomorrow', 'lobi'], value: 'tomorrow' },
    weekend: { keywords: ['week end', 'weekend', 'week-end', 'ce week end', 'samedi', 'dimanche'], value: 'weekend' },
    week:    { keywords: ['cette semaine', 'this week'], value: 'week' },
    family:  { keywords: ['famille', 'enfant', 'family', 'kids', 'en famille'], value: 'family' },
    friends: { keywords: ['amis', 'amies', 'friends', 'entre amis', 'copains'], value: 'friends' },
    couple:  { keywords: ['couple', 'amoureux', 'date', 'en amoureux', 'romantique'], value: 'couple' },
    solo:    { keywords: ['seul', 'solo', 'en solo', 'tout seul'], value: 'solo' },
    nearby:  { keywords: ['autour de moi', 'près de moi', 'pres de moi', 'près de chez moi', 'nearby', 'near me', 'autour'], value: 'nearby' },
  },
  // catégories avec synonymes (fr/en courants ; lingala après relecture)
  categories: {
    party:      ['soirée', 'soiree', 'fete', 'fête', 'party', 'nightlife', 'club', 'boum'],
    concert:    ['concert', 'live', 'spectacle', 'musique', 'music', 'rumba', 'show'],
    conference: ['conference', 'conférence', 'seminaire', 'séminaire', 'atelier', 'formation', 'talk', 'meetup', 'networking'],
    sport:      ['foot', 'football', 'match', 'tournoi', 'sport', 'course', 'run', 'randonnee', 'randonnée'],
    culture:    ['culture', 'expo', 'exposition', 'musee', 'musée', 'theatre', 'théâtre', 'slam', 'poesie', 'poésie', 'conte', 'contes'],
    _vague:     ['bonne', 'ambiance', 'vibe', 'fun', 'chaleureuse'],  // jamais une catégorie : classement hype
    gastronomy: ['resto', 'restaurant', 'manger', 'gastronomie', 'food', 'foodfest', 'cuisine', 'brunch'],
    fair:       ['foire', 'foire', 'mode', 'defile', 'défilé', 'marche', 'marché', 'fashion', 'wax', 'pagne'],
    church:     ['eglise', 'église', 'culte', 'gospel', 'louange', 'chorale', 'church', 'messe', 'adoration'],
    solidarity: ['solidaire', 'charite', 'charité', 'solidarite', 'solidarité', 'don', 'donnation'],
  },
};

// ————— Utilitaires —————
const norm = str => (str || '').toString().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // sans accents
  .replace(/[''-]/g, ' ').replace(/\s+/g, ' ').trim();

// distance d'édition bornée (tolérance fautes de frappe)
function editDistance(a, b, max = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array(b.length + 1), cur = Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [cur, prev].forEach(() => {}); // swap
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}
// mot proche ? (faute de frappe ≤ 2, mot ≥ 4 lettres pour éviter le bruit)
function fuzzyMatch(word, target) {
  if (word.length < 4 || target.length < 4) return word === target;
  return editDistance(word, target) <= 2;
}

// ————— Analyse de la requête —————
// Renvoie : { terms:[{w,weight}], filters:{ price, when, public, category, city, area, nearby } }
export function parseQuery(raw, CITIES, userCity) {
  const q = norm(raw);
  const out = { terms: [], filters: {} };
  if (!q) return out;

  // 1) intentions (phrases clés remplacées avant la découpe)
  let rest = ' ' + q + ' ';
  for (const [key, cfg] of Object.entries(SEARCH_CFG.intents)) {
    for (const kw of cfg.keywords) {
      const nk = norm(kw);
      if (rest.includes(' ' + nk + ' ') || (nk.includes(' ') && rest.includes(nk))) {
        out.filters[key === 'price' ? 'price' : key] = cfg.value;
        rest = rest.replace(nk, ' ');
      }
    }
  }
  // 2) villes et communes (RDC)
  for (const c of CITIES) {
    if (rest.includes(norm(c.name))) { out.filters.city = c.name; rest = rest.replace(norm(c.name), ' '); }
    for (const com of (c.communes || [])) {
      if (rest.includes(norm(com))) { out.filters.area = com; rest = rest.replace(norm(com), ' '); }
    }
  }
  // 3) catégories + synonymes (fuzzy sur chaque mot)
  const words = rest.split(' ').filter(w => w && !SEARCH_CFG.stopwords.includes(w));
  // mots d'ambiance génériques : pas une catégorie (requête vague → classement hype)
  const vague = SEARCH_CFG.categories._vague || [];
  for (const w of words) {
    if (vague.includes(w)) continue;   // « bonne ambiance » = requête vague, pas catégorie
    let matchedCat = false;
    for (const [cat, syns] of Object.entries(SEARCH_CFG.categories)) {
      if (cat.startsWith('_')) continue;
      if ([cat, ...syns].some(syn => fuzzyMatch(w, norm(syn)))) {
        out.filters.category = cat; matchedCat = true; break;
      }
    }
    if (!matchedCat) out.terms.push(w);
  }
  // 4) « événements »/« events » seuls : pas un terme de recherche
  out.terms = out.terms.filter(w => !['evenement', 'evenements', 'event', 'events', 'trucs', 'choses'].includes(w));
  return out;
}

// ————— Score d'un événement pour la requête —————
// poids : titre 10, hashtags 8, catégorie 5, description 3, lieu 4, organisateur 2, prix 1
export function scoreEvent(e, parsed) {
  if (!parsed.terms.length) return 1;   // requête purement intentionnelle
  const title = norm(tx(e.title)), desc = norm(tx(e.desc)), area = norm(e.area + ' ' + e.commune + ' ' + e.city);
  const tags = (e.hashtags || []).map(norm).join(' ');
  const cat = norm(e.category);
  const org = norm((e.organizer || '') + ' ' + e.organizerName);
  let score = 0;
  for (const w of parsed.terms) {
    if (title.includes(w)) score += 10;
    else if (fuzzyMatch(w, title.split(' ').find(t2 => t2.startsWith(w[0])) || '')) score += 6;
    if (tags.includes(w)) score += 8;
    if (cat.includes(w)) score += 5;
    if (desc.includes(w)) score += 3;
    if (area.includes(w)) score += 4;
    if (org.includes(w)) score += 2;
  }
  return score;
}

// ————— Filtres durs (contraintes) —————
export function applyFilters(events, filters, s, myPos, CITIES) {
  let list = events.filter(e => e.status === 'ok');
  const now = Date.now();

  if (filters.price === 'free') list = list.filter(e => !e.price?.on || !e.price?.amount);
  if (filters.category) list = list.filter(e => e.category === filters.category);
  if (filters.city) list = list.filter(e => e.city === filters.city);
  if (filters.area) list = list.filter(e => norm(e.commune) === norm(filters.area) || norm(e.area) === norm(filters.area));
  // public (« Pour qui ? ») : champ audience réel de l'événement (multi-choix),
  // complété par mots-clés pour les événements sans audience renseignée
  const want = filters.family || filters.friends || filters.couple || filters.solo;
  if (want) {
    const kw = { family: ['famille', 'family', 'enfant'], friends: ['amis', 'friends', 'groupe'],
                 couple: ['couple', 'amoureux', 'romantique'], solo: ['solo', 'seul'] }[want] || [];
    list = list.filter(e => {
      if (Array.isArray(e.audience) && e.audience.length) return e.audience.includes(want);
      const txt = norm(tx(e.desc) + ' ' + (e.hashtags || []).join(' '));
      return kw.some(k => txt.includes(k));
    });
  }
  // moment
  const day = (d, k) => { const a = new Date(d), b = new Date(); b.setDate(b.getDate() + k);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
  const weekend = d => [6, 0].includes(new Date(d).getDay());
  if (filters.tonight) list = list.filter(e => day(e.date, 0));
  if (filters.tomorrow) list = list.filter(e => day(e.date, 1));
  if (filters.weekend) list = list.filter(e => weekend(e.date));
  if (filters.week) list = list.filter(e => (new Date(e.date) - now) / 864e5 <= 7);

  // « autour de moi » : distance croissante (5 → 10 → 25 km → ville)
  let radiusNote = '';
  if (filters.nearby && myPos) {
    const dist = (e) => {
      const R = 6371, dLat = (e.lat - myPos.lat) * Math.PI / 180, dLng = (e.lng - myPos.lng) * Math.PI / 180;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(myPos.lat * Math.PI / 180) * Math.cos(e.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(a));
    };
    list = list.filter(e => e.lat != null);
    let R = 5;
    while (R <= 25 && list.filter(e => dist(e) <= R).length < 3) R = R === 5 ? 10 : 25;
    if (list.filter(e => dist(e) <= R).length >= 3) list = list.filter(e => dist(e) <= R);
    list = list.map(e => ({ ...e, _dist: dist(e) }));
  }

  // passés exclus par défaut
  list = list.filter(e => new Date(e.date) > now);
  return list;
}

// ————— Classement : pertinence + hype + date (+ distance) —————
export function rankEvents(list, parsed, hypeScore) {
  return list.sort((a, b) => {
    const sa = scoreEvent(a, parsed) + Math.min(hypeScore(b ? a : b, undefined) || 0, 0) * 0; // cf. bas
    const relA = scoreEvent(a, parsed), relB = scoreEvent(b, parsed);
    if (relB !== relA) return relB - relA;                       // pertinence d'abord
    const hyp = hypeScore(b) - hypeScore(a);
    if (hyp !== 0) return -hyp;                                   // hype ensuite
    if (a._dist != null && b._dist != null) return a._dist - b._dist; // « autour de moi »
    return new Date(a.date) - new Date(b.date);                   // proximité de date
  });
}
