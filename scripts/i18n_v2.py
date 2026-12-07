#!/usr/bin/env python3
# i18n v2 : thanks personnalisé (before/after) + libellé barre de progression
import json

BASE = '/home/z/my-project/scripts/congoflow-waitlist'
I18N = {
 'fr': {
  'eta': 'Bientôt à Kinshasa, Lubumbashi, Boma et partout au Congo',
  'titleA': 'CongoFlow arrive.', 'titleB': 'Sois le', 'titleAccent': 'premier', 'titleC': 'à le savoir.',
  'subtitle': "Les événements de ta ville, au même endroit. Laisse ton nom, ton e-mail et ton numéro WhatsApp : on te prévient dès l'ouverture. Zéro spam, que du concret.",
  'cta': "Me prévenir à l'ouverture", 'saving': 'Enregistrement en cours…',
  'nameLabel': 'Nom complet', 'namePh': 'Ex. Grace Kabila',
  'emailLabel': 'E-mail', 'emailPh': 'toi@exemple.com',
  'whatsappLabel': 'Numéro WhatsApp', 'whatsappPh': '+243 81 234 5678',
  'privacyNote': "On n'utilise tes coordonnées que pour te prévenir du lancement.",
  'privacy': 'Confidentialité',
  'errors': {
   'nameRequired': 'Entre ton nom', 'emailInvalid': "Cet e-mail ne semble pas valide",
   'phoneInvalid': 'Ce numéro ne semble pas valide',
   'offline': 'Oups, la connexion a coupé. On réessaie…', 'slow': 'La connexion est lente, patience…',
   'failed': "On n'a pas pu enregistrer ton inscription. Réessaie dans un instant.",
   'tooFast': "Trop d'envois d'un coup. Attends un instant puis réessaie."
  },
  'thanks': {
   'titleBefore': 'Merci, ', 'titleAfter': ' !',
   'text': "C'est officiel — tu fais partie des tout premiers sur la liste.",
   'line2': "Garde ton WhatsApp à portée de main : c'est là qu'on t'écrira dès l'ouverture."
  },
  'admin': 'Administration',
 },
 'en': {
  'eta': 'Coming soon to Kinshasa, Lubumbashi, Boma and all over Congo',
  'titleA': 'CongoFlow is coming.', 'titleB': 'Be the', 'titleAccent': 'first', 'titleC': 'to know.',
  'subtitle': "Your city's events, all in one place. Leave your name, email and WhatsApp number — we'll tell you the moment we open. No spam, ever.",
  'cta': 'Notify me at launch', 'saving': 'Saving…',
  'nameLabel': 'Full name', 'namePh': 'e.g. Grace Kabila',
  'emailLabel': 'Email', 'emailPh': 'you@example.com',
  'whatsappLabel': 'WhatsApp number', 'whatsappPh': '+243 81 234 5678',
  'privacyNote': "We only use your details to tell you about the launch.",
  'privacy': 'Privacy',
  'errors': {
   'nameRequired': 'Enter your name', 'emailInvalid': "This email doesn't look valid",
   'phoneInvalid': "This number doesn't look valid",
   'offline': 'Oops, connection dropped. Retrying…', 'slow': 'Slow connection, hang on…',
   'failed': "We couldn't save your signup. Please try again shortly.",
   'tooFast': 'Too many submissions. Wait a moment and try again.'
  },
  'thanks': {
   'titleBefore': 'Thank you, ', 'titleAfter': ' !',
   'text': "It's official — you're one of the very first on the list.",
   'line2': "Keep your WhatsApp close: that's where we'll write to you the moment we open."
  },
  'admin': 'Administration',
 },
 'ln': {
  # ⚠️ TRADUCTION DE TRAVAIL — à faire relire par un locuteur natif de lingala
  'eta': 'Ekelaki na Kinshasa, Lubumbashi, Boma mpe na Congo mobimba',
  'titleA': 'CongoFlow euti.', 'titleB': 'Kala', 'titleAccent': 'ya liboso', 'titleC': 'oyeba yango.',
  'subtitle': 'Makambo ya ville na yo, na esika moko. Tika nkombo na yo, e-mail na yo mpe numéro ya WhatsApp : tobenga yo na ouverture. Ezali na spam te.',
  'cta': 'Benga ngai na ouverture', 'saving': 'Bobombami…',
  'nameLabel': 'Nkombo na yo mobimba', 'namePh': 'Ndakisa: Grace Kabila',
  'emailLabel': 'E-mail', 'emailPh': 'yo@ndakisa.com',
  'whatsappLabel': 'Numéro ya WhatsApp', 'whatsappPh': '+243 81 234 5678',
  'privacyNote': 'Tozali kosalela yo mpo na koyebisa yo ouverture nde.',
  'privacy': 'Bobombami',
  'errors': {
   'nameRequired': 'Kotisa nkombo na yo', 'emailInvalid': 'E-mail oyo ekoki kozala malamu te',
   'phoneInvalid': 'Numero oyo ekoki kozala malamu te',
   'offline': 'Aïe, connexion ekataki. Tozali komeka lisusu…', 'slow': 'Connexion malembu, zela moke…',
   'failed': 'Tokoki kobomba inscription na yo te. Meka lisusu na seko moke.',
   'tooFast': 'Bitindi ebele penza. Zela moke, meka lisusu.'
  },
  'thanks': {
   'titleBefore': 'Merci, ', 'titleAfter': ' !',
   'text': 'Oyo ya solo — ozali na kati ya baye ya liboso na liste.',
   'line2': 'Garde WhatsApp na yo pene : nde na yango tokokoma yo ntango efungwami.'
  },
  'admin': 'Administration',
 }
}
body = json.dumps(I18N, ensure_ascii=False, indent=2)
open(f'{BASE}/lib/i18n.js', 'w', encoding='utf-8').write(
  '// CongoFlow Waitlist — traductions. Le lingala (ln) est une traduction de travail :\n'
  '// ⚠️ À FAIRE RELIRE PAR UN LOCUTEUR NATIF avant mise en ligne.\nmodule.exports = ' + body + ';\n')
open(f'{BASE}/public/i18n.js', 'w', encoding='utf-8').write(
  '// CongoFlow Waitlist — traductions navigateur.\n'
  '// Le lingala (ln) est une traduction de travail : ⚠️ à faire relire par un locuteur natif.\n'
  'var I18N = ' + body + ';\n')
print('i18n v2 OK (thanks personnalisé + saving)')

# README : code par défaut 1010 (sans variable d'environnement)
r = open(f'{BASE}/README.md', encoding='utf-8').read()
r = r.replace("""| `ADMIN_ACCESS_CODE` | ✅ | Code d'accès admin — ton choix actuel : **1010** (mets-le dans Vercel). Hash scrypt possible (section 7) |""",
              """| `ADMIN_ACCESS_CODE` | ⚪ optionnel | Code d'accès admin. **Par défaut : 1010** (utilisé si la variable n'est pas configurée). Mets ta propre valeur dans Vercel pour le changer. Hash scrypt possible (section 7) |""")
r = r.replace("""**Option simple (code en clair dans les variables Vercel)** :
1. `ADMIN_ACCESS_CODE=1010` (ou n'importe quel code, 4 caractères minimum)

⚠️ Un code court comme `1010` est facile à deviner : c'est ton choix, mais pour plus de sûreté, préfère un code plus long ou un hash.""",
"""**Le code par défaut est `1010`** — l'admin fonctionne avec 1010 même sans rien configurer.

**Option : changer le code (variables Vercel)** :
1. `ADMIN_ACCESS_CODE=TonCodePerso` (4 caractères minimum) — c'est LUI qui remplace 1010

⚠️ Un code court comme `1010` est facile à deviner : c'est ton choix, mais pour plus de sûreté, préfère un code plus long ou un hash.""")
r = r.replace("""- Formulaire : **3 champs** — nom complet, e-mail, numéro WhatsApp (indicatif +243 ajouté automatiquement si absent).
- Bouton : texte → cercle qui tourne → coche. Désactivé pendant l'envoi. Message discret si ça dépasse 4 s.""",
"""- Formulaire : **3 champs** — nom complet, e-mail, numéro WhatsApp (indicatif +243 ajouté automatiquement si absent).
- Bouton : au clic, le bouton devient une **barre de progression rouge 0 % → 100 %** (animation pour l'utilisateur ; les 100 % n'arrivent qu'après la confirmation du serveur), puis le **message de remerciement personnalisé avec son prénom** apparaît (le prénom en rouge serif italique). Message discret si ça dépasse 4 s.""")
open(f'{BASE}/README.md', 'w', encoding='utf-8').write(r)
print('README OK')
