#!/bin/bash
# CongoFlow — push VERS LE DÉPÔT RÉELLEMENT LIÉ À VERCEL : congofloww
# (congoflow-on.vercel.app ← github.com/chriserwin449-svg/congofloww)
# Usage : bash /home/z/my-project/scripts/push-vercel.sh "message"
set -euo pipefail
cd /home/z/my-project

MSG="${1:-Mise à jour CongoFlow}"
TOKEN=$(git -C scripts/congoflow-waitlist remote get-url origin | sed -E 's#.*:([^@]+)@.*#\1#')

# 1) reconstruire la dernière version
if [ -f scripts/congoflow/build.mjs ]; then
  (cd scripts/congoflow && node build.mjs >/dev/null)
fi
cp download/congoflow.html index.html
cp download/congoflow.html congoflow.html

# 2) commit local (dans le dépôt git de travail)
git add index.html congoflow.html download/congoflow.html
if ! git diff --cached --quiet; then
  git -c user.name="chriserwin449-svg" -c user.email="264239483+chriserwin449-svg@users.noreply.github.com" \
    commit -m "$MSG"
fi

# 3) pousser l'arbre du dépôt local VERS congofloww en écrasant sa main
#    (fast-forward impossible : historiques différents → force)
git push https://x-access-token:${TOKEN}@github.com/chriserwin449-svg/congofloww.git +main 2>&1 \
  | sed -E 's/ghp_[A-Za-z0-9]+/ghp_[REDACTÉ]/g'
echo "✓ Poussé sur congofloww (dépôt lié à congoflow-on.vercel.app) — Vercel redéploie."
