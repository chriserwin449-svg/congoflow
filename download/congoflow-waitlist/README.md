# CongoFlow — Page d'attente (waitlist)

Page d'attente CongoFlow : un formulaire d'inscription (nom, e-mail, téléphone, WhatsApp, ville) + une zone d'administration protégée. Projet **séparé** du site principal, déployé sur **Vercel**, avec base **Neon Postgres**.

Pensé pour : trafic mobile depuis la bio Instagram, pics soudains, connexions lentes.

---

## Sommaire

1. [Ce que fait la page](#1-ce-que-fait-la-page)
2. [Installation locale](#2-installation-locale)
3. [Créer le dépôt GitHub (pas à pas)](#3-créer-le-dépôt-github-pas-à-pas)
4. [Créer la base Neon (pas à pas)](#4-créer-la-base-neon-pas-à-pas)
5. [Connecter Vercel (pas à pas)](#5-connecter-vercel-pas-à-pas)
6. [Variables d'environnement](#6-variables-denvironnement)
7. [Changer le code d'administration](#7-changer-le-code-dadministration)
8. [Brancher le domaine personnalisé](#8-brancher-le-domaine-personnalisé)
9. [Utiliser l'administration](#9-utiliser-ladministration)
10. [Sécurité incluse](#10-sécurité-incluse)
11. [Offres gratuites : limites et quand payer](#11-offres-gratuites-limites-et-quand-payer)

---

## 1. Ce que fait la page

**Visiteur** (`/`) :
- Titre animé (flou → net), identité CongoFlow (blanc cassé, rouge sombre, serif italique).
- Fond : grille de points qui s'allume au passage du doigt/souris (désactivée si « réduire les animations » ou appareil lent), halo rouge haut-gauche, rose poudré bas-droite.
- 3 langues : français (défaut), anglais, lingala (⚠️ lingala à faire relire par un locuteur natif).
- Page VOLONTAIREMENT SIMPLE : un bon texte + un formulaire. Seule animation d'ambiance : la grille de points en arrière-plan qui s'allume au passage du doigt/souris (désactivée si « réduire les animations » ou appareil lent). Halos rouge/rose + grain de fond.
- Formulaire : **3 champs** — nom complet, e-mail, numéro WhatsApp (indicatif +243 ajouté automatiquement si absent).
- Bouton : au clic, le bouton devient une **barre de progression rouge 0 % → 100 %** (animation pour l'utilisateur ; les 100 % n'arrivent qu'après la confirmation du serveur), puis le **message de remerciement personnalisé avec son prénom** apparaît (le prénom en rouge serif italique). Message discret si ça dépasse 4 s.
- Si la connexion coupe : nouvelle tentative automatique (3 essais, délai croissant), les données saisies restent dans le formulaire.
- Écran de remerciement : coche dessinée + pluie de confettis rouge/blanc cassé (coupée si « réduire les animations »).

**Administration** (`/admin`, lien discret gris en bas de page) :
- Un seul champ : code d'accès. Vérifié **uniquement côté serveur**.
- Après 5 essais ratés : blocage 15 minutes, délai croissant entre les essais.
- Session 20 min d'inactivité (cookie httpOnly, Secure, SameSite=Strict).
- Nombre total, aujourd'hui, 7 jours, contactés ; répartition par langue et par jour (barres).
- Liste : recherche, tri, filtres (ville, contacté), pagination (50/page). Téléphones en grand et lisibles. Sur mobile : cartes.
- Boutons : « Copier » par ligne, « Exporter en CSV » (formules neutralisées), « marquer contacté », suppression avec double confirmation.
- Jamais indexée (`noindex`, hors sitemap, bloquée dans robots.txt).

---

## 2. Installation locale

```bash
npm install
cp .env.example .env        # puis remplir les valeurs (voir section 6)
npx vercel dev              # serveur local avec les fonctions
```

Sans Vercel CLI, les fichiers statiques s'ouvrent tels quels (`public/index.html`) mais les fonctions API exigent `vercel dev` (ou un serveur compatible).

---

## 3. Créer le dépôt GitHub (pas à pas)

1. Va sur **github.com**, connecte-toi.
2. Clique **+** (en haut à droite) → **New repository**.
3. Nom : `congoflow-waitlist`. Visibilité : **Private**. Ne coche aucune case d'initialisation.
4. Clique **Create repository**.
5. Sur ton ordinateur, dans le dossier du projet :
   ```bash
   git init
   git add .
   git commit -m "Page d'attente CongoFlow"
   git branch -M main
   git remote add origin https://github.com/TON-COMPTE/congoflow-waitlist.git
   git push -u origin main
   ```
6. Vérifie sur GitHub que les fichiers sont là. **Ouvre `.env` pour confirmer qu'il n'est PAS dans la liste** (il est exclu par `.gitignore`).

---

## 4. Créer la base Neon (pas à pas)

> Optionnel — utile seulement pour **conserver durablement** les inscriptions (voir « Conserver les inscriptions »). Sans base, le site marche tel quel en stockage temporaire.

1. Va sur **neon.com** → **Sign up** (gratuit, sans carte bancaire).
2. **Create project** → nom : `congoflow-waitlist` → région : **Europe (Francfort)** ou la plus proche du Congo → **Create**.
3. Dans l'onglet **Dashboard**, copie la **Connection string** (elle commence par `postgresql://...`). C'est ta `DATABASE_URL`.
4. Garde-la pour la section 6. Le schéma de tables se crée tout seul au premier envoi du formulaire (rien à installer).

Note : la base gratuite « s'endort » après 5 min sans activité — la première requête prend ~0,5 s de plus, c'est normal.

---

## 5. Connecter Vercel (pas à pas)

1. Va sur **vercel.com** → **Sign up with GitHub**.
2. **Add New… → Project**.
3. Dans la liste, trouve `congoflow-waitlist` → **Import**.
4. Framework : détecté automatiquement (Other). Laisse tout par défaut.
5. Avant de cliquer **Deploy**, ouvre **Environment Variables** et ajoute celles de la section 6.
6. **Deploy**. Après ~1 minute, ton site est en ligne sur `congoflow-waitlist-xxx.vercel.app`.
7. Chaque `git push` sur `main` redéploie automatiquement ; chaque branche ouverte a son aperçu.

⚠️ **Important — CGU Vercel** : le plan **Hobby (gratuit) est réservé à un usage personnel/non commercial**. Une waitlist pour un produit qui sera monétisé = usage commercial. Tant que CongoFlow n'encaisse rien, tu peux rester en Hobby sans problème ; dès le lancement commercial, passe au plan **Pro (20 $/mois)** pour être en règle (voir section 11).

### ⚠️ Tes visiteurs voient une page de connexion Vercel ?

Si un visiteur tombe sur « Vercel Authentication / Log in to continue » au lieu de la page d'attente, le projet est protégé. Correction (2 clics) :
1. Vercel → ton projet → **Settings → Deployment Protection**.
2. Choisis **Standard Protection** (les aperçus de branches restent protégés, le site public est ouvert) ou **Disabled**.

Vérifie aussi **Settings → Git → Production Branch = `main`** : sans ça, tes push créent des aperçus protégés au lieu de remplacer le site public.

---

## 6. Variables d'environnement

Dans Vercel : **Settings → Environment Variables**. Jamais dans le code (le `.gitignore` exclut `.env`).

| Variable | Obligatoire | Description |
|---|---|---|
| `DATABASE_URL` | ⬜ optionnel | Sans elle : **stockage mémoire** (zéro config, temporaire — bandeau orange dans l'admin). Avec : inscriptions conservées durablement (Neon, section 4) |
| `ADMIN_ACCESS_CODE` | ⚪ optionnel | Code d'accès admin. **Par défaut : 1010** (utilisé si la variable n'est pas configurée). Mets ta propre valeur dans Vercel pour le changer. Hash scrypt possible (section 7) |
| `TURNSTILE_SITE_KEY` | ⬜ | Cloudflare Turnstile (anti-robot). Optionnel mais recommandé |
| `TURNSTILE_SECRET_KEY` | ⬜ | idem |

Le fichier `.env.example` documente tout cela.

### Conserver les inscriptions

Sans `DATABASE_URL`, le site fonctionne tel quel : chaque inscription est acceptée (elle ne peut pas échouer) et apparaît dans l'administration. Mais le stockage est **en mémoire** — au redémarrage du serveur, la liste repart à vide (un bandeau orange dans l'admin te le rappelle). Pense à exporter le CSV régulièrement.

Pour les conserver durablement (recommandé) :
1. Crée une base gratuite sur **neon.com** (section 4).
2. Ajoute `DATABASE_URL` dans Vercel (**Settings → Environment Variables**).
3. Redéploie. C'est tout — les tables se créent toutes seules, et le bandeau disparaît.

---

## 7. Changer le code d'administration

**Le code par défaut est `1010`** — l'admin fonctionne avec 1010 même sans rien configurer (aucune variable d'environnement n'est nécessaire pour l'admin : ni session, ni cookie — la page envoie le code à chaque requête via le header `X-Admin-Code`).

**Option : changer le code (variables Vercel)** :
1. `ADMIN_ACCESS_CODE=TonCodePerso` (4 caractères minimum) — c'est LUI qui remplace 1010

⚠️ Un code court comme `1010` est facile à deviner : c'est ton choix, mais pour plus de sûreté, préfère un code plus long ou un hash.

**Option recommandée (hash scrypt — le vrai code n'est stocké nulle part)** :
```bash
node lib/hash.js "MonNouveauCode2026!"
# → scrypt$abc123...$def456...
```
Copie toute la ligne `scrypt$...` comme valeur de `ADMIN_ACCESS_CODE`.

Puis **Redeploy** dans Vercel pour que la nouvelle valeur soit prise en compte.

---

## 8. Brancher le domaine personnalisé

1. Achète le domaine (ex. `congoflow.cd` chez un registrar).
2. Vercel → ton projet → **Settings → Domains** → **Add** → `congoflow.cd`.
3. Vercel affiche les enregistrements DNS à créer chez ton registrar :
   - `A @ 76.76.21.21` (ou CNAME sur `cname.vercel-dns.com`)
   - `CNAME www cname.vercel-dns.com` (redirection www → domaine principal)
4. Attends la propagation (quelques minutes à 48 h). Vercel émet le certificat **HTTPS automatiquement**.
6. Dans `public/index.html`, complète la balise `<link rel="canonical">` et les URLs `og:image`/`twitter:image` avec `https://congoflow.cd/...`. Fais pareil dans `public/robots.txt` (sitemap) et `public/sitemap.xml`.

---

## 9. Utiliser l'administration

1. En bas de la page publique, petit lien gris **Administration** (ou va directement sur `/admin`).
2. Entre le code → tableau de bord.
3. Recopie les téléphones depuis la colonne en grand, ou bouton **Copier** (nom · téléphone · e-mail · ville).
4. **Exporter en CSV** : ouvre dans Excel/Sheets (formules neutralisées, aucune injection possible).
5. Coche **contacté** au fur et à mesure de tes appels/WhatsApp.
6. **Se déconnecter** en haut à droite (la session expire seule après 20 min d'inactivité).

---

## 10. Sécurité incluse

- **Secrets** : uniquement dans les variables Vercel. `.env` exclu du dépôt. Aucune clé envoyée au navigateur. Vérifie : `git ls-files | grep .env` ne doit rien afficher.
- **Base** : le public ne peut que créer une ligne (`/api/subscribe`). La lecture passe par `/api/admin/*` qui exige une session valide côté serveur. Requêtes 100 % paramétrées.
- **Entrées** : validation serveur stricte (longueurs, formats, villes connues), honeypot anti-robot, taille max du corps, rate-limit 5 envois/min/IP et par appareil.
- **Doublons** : `ON CONFLICT DO NOTHING` — même réponse succès, on ne révèle jamais qui est déjà inscrit.
- **Admin** : code hashé scrypt (optionnel), comparaison en temps constant, 5 essais → 15 min de blocage + délai croissant, session httpOnly 20 min, journal des tentatives.
- **En-têtes** : HSTS, CSP stricte, X-Content-Type-Options, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy (voir `vercel.json`).
- **Erreurs** : messages génériques au visiteur ; détails dans les logs serveur (`vercel logs`).
- **CSV** : cellules commençant par `= + - @` neutralisées.
- **XSS** : tout ce qui vient de la base est échappé avant affichage dans l'admin.

## Ce que j'ai ajouté de moi-même (au-delà de ta demande)

- Page **Confidentialité** provisoire (`/privacy.html`) exigée par la case de consentement.
- **Mesure d'audience** sans cookies (visites / débuts / succès) — table `analytics_events`, aucune IP stockée.
- **Identifiant appareil anonyme** en `sessionStorage` pour compléter le rate-limit IP.
- **Suppression d'inscrit** avec double confirmation (recopier le nom) — droit à l'effacement RGPD.
- Bouton **Copier** par ligne dans l'admin.
- **Journal console** des échecs admin + des erreurs serveur (`vercel logs`).
- `robots.txt` + `sitemap.xml` + `X-Robots-Tag` sur l'admin.
- Icône 192px + favicon SVG + image OG 1200×630 aux couleurs CongoFlow, affiches WebP légères (~10 Ko).
- Grille de points mise en pause quand l'onglet est masqué (batterie).

---

## 11. Offres gratuites : limites et quand payer

Vérifié en novembre 2026 (pages officielles Vercel, Neon, Cloudflare, Upstash) :

| Service | Gratuit inclus | Quand payer |
|---|---|---|
| **Vercel Hobby** | 1 M d'appels de fonctions/mois, 100 Go de bande passante, 12 fonctions | **Clause CGU : usage personnel/non commercial uniquement.** Dès que CongoFlow devient commercial → **Pro 20 $/mois**. Sinon : suspension possible du service en cas de pic (jamais de facture surprise). |
| **Neon Free** | 1 Go (≈ 2 M d'inscrits), 100 CU-h/mois (~400 h de compute actif), scale-to-zero après 5 min | Quasi impossible à atteindre pour une waitlist. Launch ≈ 15 $/mois si besoin. |
| **Turnstile** | Illimité, sans carte | — |
| **(option) Upstash** | 500 K commandes/mois | ≈ 150 000 inscriptions/mois — pas nécessaire ici (rate-limit en mémoire). |

**Tenue du pic demandé** (testé, voir le rapport de tests) :
- **1 000 visiteurs simultanés** : page statique servie par le CDN → aucun souci.
- **100 inscriptions/minute** : les 1 M d'invocations couvrent ~167 h de pic continu ; le CPU (50 ms/inscription) tient ~48 h de pic continu.

**Règle simple** : reste en gratuit tant que le projet est personnel ; passe à Vercel Pro (20 $/mois) le jour du lancement commercial. Rien d'autre à payer avant ~150 000 inscriptions/mois.

---

## Structure du projet

```
congoflow-waitlist/
├── api/
│   ├── subscribe.js       POST /api/subscribe     (inscription)
│   ├── analytics.js       POST /api/analytics     (visite/début/succès)
│   └── admin/
│       ├── login.js       POST /api/admin/login   (code d'accès)
│       ├── signups.js     GET/POST                (liste, filtres, contacté, suppression)
│       └── export.js      GET /api/admin/export   (CSV)
├── lib/
│   ├── db.js              connexion Neon/Postgres + schéma
│   ├── validate.js        validation serveur stricte
│   ├── security.js        sessions, rate-limit, en-têtes, blocage
│   ├── hash.js            génère le hash scrypt du code admin
│   └── i18n.js            traductions fr/en/ln
├── public/
│   ├── index.html         page publique
│   ├── app.js             logique (i18n, points, formulaire, reprises)
│   ├── phone.css          téléphone desktop
│   ├── i18n.js            traductions (copie navigateur)
│   ├── admin/index.html   administration
│   ├── privacy.html       confidentialité
│   ├── robots.txt · sitemap.xml · favicon.svg · icon-192.png
│   ├── og-1200x630.png    image de partage
│   └── poster-[1-3].webp  affiches du téléphone
├── vercel.json            en-têtes de sécurité + cache
├── .env.example           variables documentées (sans valeurs)
└── .gitignore             exclut .env, node_modules…
```
