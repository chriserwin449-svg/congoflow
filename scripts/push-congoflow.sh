#!/bin/bash
# CongoFlow — push vers GitHub (dépôt Vercel) : github.com/chriserwin449-svg/congoflow
# Usage : bash /home/z/my-project/scripts/push-congoflow.sh "message du commit"
# Le token est celui du sous-module congoflow-waitlist (scope repo) ; il n'est
# jamais affiché ni écrit dans un fichier par ce script.
set -euo pipefail
cd /home/z/my-project

MSG="${1:-Mise à jour CongoFlow}"
TOKEN=$(git -C scripts/congoflow-waitlist remote get-url origin | sed -E 's#.*:([^@]+)@.*#\1#')

# 0) construire la dernière version (le build écrit download/congoflow.html)
if [ -f scripts/congoflow/build.mjs ]; then
  (cd scripts/congoflow && node build.mjs >/dev/null)
  cp download/congoflow.html index.html
  cp download/congoflow.html congoflow.html
fi

git add -A
# rien à pousser si le tree est propre (hors sous-module dirty cosmétique)
if git diff --cached --quiet && [ -z "$(git status --short | grep -v 'congoflow-waitlist')" ]; then
  echo "Rien à committer — push du tip actuel uniquement."
else
  git -c user.name="chriserwin449-svg" -c user.email="264239483+chriserwin449-svg@users.noreply.github.com" \
    commit -m "$MSG"
fi

git push https://x-access-token:${TOKEN}@github.com/chriserwin449-svg/congoflow.git main 2>&1 \
  | sed -E 's/ghp_[A-Za-z0-9]+/ghp_[REDACTÉ]/g'
echo "✓ Poussé sur github.com/chriserwin449-svg/congoflow (main) — Vercel redéploie automatiquement."
