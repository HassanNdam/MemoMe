#!/usr/bin/env bash
# Prépare le paquet de mise en ligne de MemoMe dans mise-en-ligne/memome-vX.Y.Z/ (dossier hors Git).
#
#   pnpm mise-en-ligne                       version = le tag posé sur le commit courant (ex. v0.1.0)
#   bash scripts/mise-en-ligne.sh v0.1.0     version imposée (paquet d'essai si ce tag n'est pas sur le commit)
#
# Le paquet contient :
#   apps/api/                 Laravel, vendor/ sans les outils de dev, l'appli web compilée dans public/
#   memome-vX.Y.Z.tar.gz      les mêmes fichiers en une archive, plus rapide à envoyer
#   NOTICE.md                 ce qu'il y a dedans et les commandes à taper
# Rien à installer chez IONOS. La suite se fait à la main : docs/runbooks/mettre-en-ligne-a-la-main.md
set -euo pipefail
cd "$(dirname "$0")/.."
RACINE="$(pwd)"

erreur() { echo "Erreur : $*" >&2; exit 1; }
for outil in git pnpm composer php tar sha256sum; do
  command -v "$outil" >/dev/null || erreur "$outil introuvable"
done

# 1. Version : le tag du commit courant, ou celle donnée en argument.
TAG_COURANT="$(git describe --tags --exact-match --match 'v[0-9]*' 2>/dev/null || true)"
VERSION="${1:-$TAG_COURANT}"
[ -n "$VERSION" ] || erreur "aucun tag vX.Y.Z sur ce commit. Pose-le (git tag v0.1.0) ou donne la version : bash scripts/mise-en-ligne.sh v0.1.0"
[[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$ ]] || erreur "version invalide : $VERSION (attendu vX.Y.Z)"
if [ "$VERSION" = "$TAG_COURANT" ]; then ORIGINE="tag $VERSION"; else ORIGINE="paquet d'essai : le tag $VERSION n'est pas sur ce commit"; fi

# 2. Le paquet doit correspondre exactement à un commit.
if [ -n "$(git status --porcelain)" ]; then
  git status --short >&2
  erreur "des modifications ne sont pas commitées. Commite-les ou mets-les de côté, puis relance."
fi
COMMIT="$(git rev-parse --short HEAD)"

NOM="memome-$VERSION"
SORTIE="$RACINE/mise-en-ligne"
PAQUET="$SORTIE/$NOM"
TRAVAIL="$SORTIE/.en-cours-$NOM"
[ ! -e "$PAQUET" ] || erreur "$PAQUET existe déjà. Supprime-le pour le refaire."
rm -rf "$TRAVAIL"
mkdir -p "$TRAVAIL"
FINI=""
# En cas d'échec, rien de partiel ne reste dans mise-en-ligne/.
trap 'rm -rf "$TRAVAIL"; [ -n "$FINI" ] || rm -rf "$PAQUET"' EXIT

echo "1/5 Appli web"
pnpm install --frozen-lockfile
pnpm --filter @memome/web build

echo "2/5 API au commit $COMMIT"
# git archive ne prend que ce qui est commité : ni .env, ni vendor/, ni journaux.
git archive --format=tar HEAD apps/api | tar -x -C "$TRAVAIL"
API="$TRAVAIL/apps/api"
rm -rf "$API/tests" "$API/phpunit.xml" "$API/phpstan.neon" "$API/.env.example" \
       "$API/.editorconfig" "$API/.gitattributes" "$API/.gitignore" "$API/public/.gitignore"

echo "3/5 Dépendances PHP de production"
( cd "$API" && composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist --no-progress )

echo "4/5 Appli web dans public/"
# index.html devient app.html, servi par la route de repli de Laravel :
# la page de maintenance (php artisan down) couvre ainsi aussi l'appli.
cp -R apps/web/dist/. "$API/public/"
mv "$API/public/index.html" "$API/public/app.html"
echo "$VERSION" > "$API/VERSION"

echo "5/5 Archive et notice"
mkdir -p "$PAQUET"
mv "$TRAVAIL/apps" "$PAQUET/apps"
tar -czf "$PAQUET/$NOM.tar.gz" -C "$PAQUET" apps
EMPREINTE="$(cd "$PAQUET" && sha256sum "$NOM.tar.gz")"
echo "$EMPREINTE" > "$PAQUET/$NOM.tar.gz.sha256"

# Migrations nouvelles depuis le paquet précédent (par ordre de version) gardé dans mise-en-ligne/.
PRECEDENT="$( (find "$SORTIE" -mindepth 1 -maxdepth 1 -type d -name 'memome-v*' -printf '%f\n'; echo "$NOM") \
  | sort -uV | grep -B1 -x "$NOM" | grep -vx "$NOM" || true)"
MIGRATIONS_ICI="$(ls "$PAQUET/apps/api/database/migrations")"
if [ -n "$PRECEDENT" ] && [ -d "$SORTIE/$PRECEDENT/apps/api/database/migrations" ]; then
  NOUVELLES="$(comm -13 <(ls "$SORTIE/$PRECEDENT/apps/api/database/migrations") <(echo "$MIGRATIONS_ICI"))"
  DEPUIS="depuis ${PRECEDENT#memome-}"
else
  NOUVELLES="$MIGRATIONS_ICI"
  DEPUIS="(aucun paquet précédent dans mise-en-ligne/ : toutes sont listées)"
fi
if [ -n "$NOUVELLES" ]; then
  NB_MIGRATIONS="$(echo "$NOUVELLES" | wc -l | tr -d ' ')"
  LISTE_MIGRATIONS="$(echo "$NOUVELLES" | sed 's/^/  - /')"
else
  NB_MIGRATIONS=0
  LISTE_MIGRATIONS="  - aucune : le retour arrière n'a pas à toucher la base"
fi
TAILLE="$(du -sh "$PAQUET/$NOM.tar.gz" | cut -f1)"

cat > "$PAQUET/NOTICE.md" <<EOF
# MemoMe $VERSION · paquet de mise en ligne

- Préparé le $(date '+%d/%m/%Y à %H:%M') depuis le commit \`$COMMIT\` ($ORIGINE).
- PHP 8.3 ou plus sur le serveur. Rien à installer chez IONOS : \`vendor/\` est déjà dedans.
- Archive : \`$NOM.tar.gz\`, $TAILLE, empreinte SHA-256 dans \`$NOM.tar.gz.sha256\`.
- Migrations nouvelles $DEPUIS : $NB_MIGRATIONS
$LISTE_MIGRATIONS

Ni \`.env\` ni le contenu de \`storage/\` ne sont dans ce paquet : ceux du serveur restent en place.

## Les commandes, dans l'ordre

Procédure complète, avec la première installation et le retour arrière :
\`docs/runbooks/mettre-en-ligne-a-la-main.md\`. Les noms entre <…> sont relevés une fois pour toutes (s0-9).

Depuis ce dossier, sur ton PC :

    scp $NOM.tar.gz $NOM.tar.gz.sha256 <utilisateur>@<serveur>:memome-versions/

Puis en SSH sur le serveur :

    PHP=<php8.3-cli>
    cd ~/memome-versions && sha256sum -c $NOM.tar.gz.sha256
    mkdir $VERSION && tar -xzf $NOM.tar.gz -C $VERSION && rm $NOM.tar.gz $NOM.tar.gz.sha256

    # 1. Sauvegarde de la base et du .env (mysqldump te demande le mot de passe de la base)
    cd ~/memome/apps/api
    mysqldump --no-tablespaces --single-transaction -h <hôte-base> -u <utilisateur-base> -p <nom-base> \\
      | gzip > ~/memome-sauvegardes/base-\$(date +%Y%m%d-%H%M)-avant-$VERSION.sql.gz
    cp .env ~/memome-sauvegardes/env-\$(date +%Y%m%d-%H%M)

    # 2. Page de maintenance
    \$PHP artisan down --render="errors::503" --retry=15 --refresh=15

    # 3. Envoi des fichiers, sans toucher au .env ni à storage/
    rsync -a --delete --exclude='/.env' --exclude='/storage/' ~/memome-versions/$VERSION/apps/api/ ~/memome/apps/api/

    # 4. Base et caches, puis réouverture
    \$PHP artisan migrate --force
    \$PHP artisan optimize
    \$PHP artisan up

    # 5. Vérification : doit afficher "status":"ok" et "version":"$VERSION"
    curl -fsS https://memome.<ton-domaine>/api/v1/health

Sans SSH pour l'envoi : dépose le contenu de \`apps/api/\` de ce dossier dans \`memome/apps/api/\`
par SFTP (FileZilla ou WinSCP), **sans** \`storage/\`, entre les étapes 2 et 4.

En cas de problème : retour arrière avec le paquet précédent${PRECEDENT:+ (\`$PRECEDENT\`)}, section
« Revenir en arrière » de la procédure. Bloqué en maintenance : \`\$PHP artisan up\`.
EOF

FINI="oui"
echo
echo "Paquet prêt : mise-en-ligne/$NOM/ ($TAILLE)"
echo "Notice : mise-en-ligne/$NOM/NOTICE.md"
