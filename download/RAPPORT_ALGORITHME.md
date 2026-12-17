# Rapport — l'algorithme du fil CongoFlow (V1.4)

## Comment il fonctionne

Le fil est produit par `feedOrder()` (`src/core.js`), piloté par la configuration
`src/feed-config.js` (poids et seuils, réglables sans toucher au code).

1. **Signaux enregistrés (réels, pas statiques)** — à chaque interaction l'app
   enregistre : vues (`bumpStat`), likes, passes, partages, enregistrements,
   boosts, temps passé sur la fiche, hashtags consultés (`viewedTags`).
2. **Affinités** — onboarding (catégories ×6, quartier ×8, budget ×4) ;
   chaque like ajoute +5 à la catégorie, +3 aux hashtags, +2 au quartier ;
   chaque pass −2 à la catégorie ; boost +4/+2 ; partage +4 ; enregistrement +5.
3. **Score d'un événement** = affinités (catégorie ×3, hashtags ×2, quartier)
   + niveau de hype ×4 + bonus de date (< 3 j : +10, < 7 j : +6, < 14 j : +3)
   + **+60 si dans ta ville** (les autres villes ne passent que si très hypées,
   bonus plafonné à 30) + petite variation aléatoire ×3 (diversité).
4. **Hype** = vues×1 + likes×3 + commentaires×4 + enregistrements×5 +
   partages×6 + boosts×8, multipliée par la récence (décroissance sur 14 jours,
   plancher 0,35) et la proximité de la date (max ×1,8 à J-1).
5. **Fil infini** — quand la file s'épuise : recyclage. Les événements passés
   non aimés reviennent après 3 jours, mélangés, avec un poids réduit (−21) ;
   si moins de 10 candidats, TOUS les non aimés tournent. Au re-remplissage,
   les non-vus-récemment passent d'abord ; les récents reviennent triés par
   dernière vue la plus ancienne → **jamais de répétition dans les 8 cartes
   précédentes** (mesuré : 60 passes, 0 répétition).
6. **Cartes d'incitation** — une carte native (« Organise ton événement » /
   « Invite tes amis ») toutes les 12 cartes (FEED_CFG.promo.every).

## Comment le régler

Tout est dans `src/feed-config.js` :

| Effet recherché | Réglage |
|---|---|
| Plus de personnalisation | `affinities.likeCat` 5 → 8 |
| Les événements passés reviennent plus vite | `thresholds.recycleDelay` 3 → 1 |
| Moins d'autres villes | `weights.cityBonus` 60 → 90 |
| Cartes d'incitation plus fréquentes | `promo.every` 12 → 8 |
| Hype plus décisive | `weights.hypeLevel` 4 → 6 |

Après réglage : `node build.mjs` (reconstruction) puis test (60 passes sans
fin, aucune répétition < 8).

## Preuves (V1.4)

- 60 passes consécutives : 0 écran « tu as tout vu », 5 cartes d'incitation,
  12 titres uniques en rotation, 0 répétition dans les 8 précédentes, 0 erreur JS.
- Responsive 360→1440 px sur 6 pages : aucun débordement, 0 erreur JS.
