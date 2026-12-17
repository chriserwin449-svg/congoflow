// CongoFlow — configuration de l'algorithme du fil (P1-5).
// Tous les poids et seuils du classement sont ICI : réglables sans toucher au code.
export const FEED_CFG = {
  // ——— affinités (personnalisation) ———
  affinities: {
    onboardingCat: 6,      // catégorie choisie à l'onboarding
    onboardingArea: 8,     // quartier choisi
    onboardingBudget: 4,    // gratuit/payant
    likeCat: 5, likeTag: 3, likeArea: 2,   // un événement aimé
    passCat: -2,           // un événement passé (moins cette catégorie)
    boostCat: 4, boostTag: 2,
    viewedTag: 2,          // hashtags vus (pages hashtag visitées)
    timeSpentCat: 3,       // temps passé sur la fiche (par 5 s, plafonné)
    shareCat: 4, saveCat: 5, // partages / enregistrements (actions rares = forts)
  },
  // ——— pondération globale du score ———
  weights: {
    catScore: 3,           // × score de catégorie
    tagScore: 2,           // × score de hashtag
    hypeLevel: 4,          // × niveau de hype (0-4)
    cityBonus: 60,         // événement dans TA ville
    otherCityHypeCap: 30,  // bonus max pour autre ville très hypée
    dateSoon: [10, 6, 3],  // < 3 j, < 7 j, < 14 j
    jitter: 3,             // variation aléatoire (diversité)
  },
  // ——— seuils ———
  thresholds: {
    otherCitiesTopPct: 0.1,   // % de hype max pour autres villes
    recycleDelay: 3,           // jours avant qu'un passé non aimé revienne
    recyclePenalty: 0.35,      // poids réduit des événements passés recyclés
    minRotationPool: 10,       // si moins de 10 dispo → tout tourner mélangé
    seenWindow: 8,             // ne pas répéter un événement dans les 8 cartes précédentes
  },
  // ——— cartes d'incitation intégrées au fil ———
  promo: {
    every: 12,               // une carte d'incitation toutes les N cartes
    kinds: ['organize', 'invite'],   // « Organise ton événement » / « Invite tes amis »
  },
  // ——— enregistrement du comportement (algo réel, pas statique) ———
  tracking: {
    views: 1, likes: 3, comments: 4, saves: 5, shares: 6, boosts: 8,   // poids hype
    recencyDays: 14,        // fenêtre de récence (décroissance)
    decayFloor: 0.35,       // plancher du facteur de récence
    proximityPeak: 1.8,     // bonus max proximité de date (J-1)
    timeSpentCap: 6,        // plafond du bonus temps passé (× timeSpentCat)
  },
};
