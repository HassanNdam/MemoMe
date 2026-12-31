#!/usr/bin/env bash
# Compile l'appli web et la place dans apps/api/public/, comme dans le paquet de mise en ligne :
# http://memome.localhost (Laragon) sert alors l'appli et l'API ensemble.
#
#   pnpm local        (ou : bash scripts/appli-locale.sh)
#
# Pour travailler sur les écrans avec rechargement instantané, préférer « pnpm dev »
# (http://localhost:5173, qui passe les appels /api à memome.localhost).
set -euo pipefail
cd "$(dirname "$0")/.."

PUBLIC="apps/api/public"

pnpm --filter @memome/web build

# Retire la compilation précédente (fichiers listés dans apps/api/public/.gitignore),
# sans jamais toucher à index.php, .htaccess ni robots.txt.
rm -rf "$PUBLIC/assets" "$PUBLIC"/workbox-*.js

cp -R apps/web/dist/. "$PUBLIC/"
mv "$PUBLIC/index.html" "$PUBLIC/app.html"

echo "Appli copiée dans $PUBLIC : http://memome.localhost"
