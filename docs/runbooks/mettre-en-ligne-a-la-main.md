# Mettre MemoMe en ligne à la main (IONOS)

Pas de déploiement automatique pour l'instant (ADR-10) : à chaque version, `scripts/mise-en-ligne.sh` prépare un paquet sur le PC, et la mise en ligne se fait en SSH en suivant cette page. Compter 10 minutes, dont quelques secondes de page de maintenance.

## Ce qu'on relève une fois (tâche s0-9)

Les commandes ci-dessous utilisent ces noms entre `<…>`. Une fois relevés, les noter en tête de ce fichier.

| Nom                                               | Où le trouver                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `<serveur>`, `<utilisateur>`                      | espace client IONOS, Hébergement → SFTP & SSH                                  |
| `<php8.3-cli>`                                    | en SSH : `ls /usr/bin/php*`, puis `<binaire> -v` doit afficher 8.3 ou plus     |
| `<ton-domaine>`                                   | le domaine IONOS qui portera le sous-domaine `memome.`                         |
| `<hôte-base>`, `<nom-base>`, `<utilisateur-base>` | espace client IONOS, Hébergement → Bases de données, après création de la base |
| rsync présent ?                                   | en SSH : `rsync --version` (sinon, variante sans rsync plus bas)               |

Le mot de passe de la base et celui de la boîte e-mail ne sont écrits que dans le `.env` du serveur, par toi.

## Organisation sur le serveur

```
~/                              racine de l'espace web IONOS (dossier d'arrivée en SSH)
├── memome/apps/api/            l'appli Laravel : jamais remplacée en entier
│   ├── .env                    propre au serveur, jamais dans un paquet
│   ├── storage/                journaux, sessions, caches : propre au serveur
│   └── public/                 racine du sous-domaine memome.<ton-domaine>
├── memome-versions/vX.Y.Z/     chaque paquet décompressé, gardé pour revenir en arrière
└── memome-sauvegardes/         base et .env, avant chaque mise en ligne
```

Si un domaine pointe sur la racine de l'espace web, tout ce qui s'y trouve est lisible depuis le web. Le paquet contient donc `apps/api/.htaccess` (« tout fermer ») et `public/.htaccess` (« rouvrir public/ ») : `.env`, `vendor/` et `storage/` ne sont jamais servis. Les deux dossiers `memome-versions/` et `memome-sauvegardes/` reçoivent le même verrou à la première installation.

## Première installation (une seule fois)

### 1. Dans l'espace client IONOS

1. **PHP du site** : Hébergement → PHP, version 8.3 ou plus pour l'espace web.
2. **Base de données** : Hébergement → Bases de données → Créer, MySQL. Noter l'hôte, le nom et l'utilisateur ; choisir le mot de passe.
3. **Sous-domaine** : Domaines & SSL → `<ton-domaine>` → Sous-domaines → Ajouter `memome`. Le relier à l'espace web, dossier **`memome/apps/api/public`**.
4. **Certificat HTTPS** : activer le certificat SSL du sous-domaine, et la redirection de HTTP vers HTTPS.

### 2. En SSH : dossiers et premier paquet

Sur le PC, préparer le paquet de la version (voir « À chaque version », étape 1), puis :

```bash
# Sur le PC, depuis mise-en-ligne/memome-vX.Y.Z/
scp memome-vX.Y.Z.tar.gz memome-vX.Y.Z.tar.gz.sha256 <utilisateur>@<serveur>:
```

```bash
# En SSH
mkdir -p ~/memome/apps ~/memome-versions ~/memome-sauvegardes
for d in ~/memome-versions ~/memome-sauvegardes; do echo 'Require all denied' > "$d/.htaccess"; done
chmod 700 ~/memome-sauvegardes

sha256sum -c memome-vX.Y.Z.tar.gz.sha256
mkdir ~/memome-versions/vX.Y.Z && tar -xzf memome-vX.Y.Z.tar.gz -C ~/memome-versions/vX.Y.Z
rm memome-vX.Y.Z.tar.gz memome-vX.Y.Z.tar.gz.sha256

# La première fois seulement, storage/ est copié avec le reste
rsync -a ~/memome-versions/vX.Y.Z/apps/api/ ~/memome/apps/api/
```

### 3. En SSH : le `.env` de production

```bash
cd ~/memome/apps/api
cp .env.production.example .env && chmod 600 .env
nano .env        # APP_URL, DB_*, MAIL_*, MEMOME_EMAIL : remplacer les valeurs entre <…>, remplir les mots de passe vides
PHP=<php8.3-cli>
$PHP artisan key:generate --force
$PHP artisan memome:cles        # clé des sauvegardes et clés des notifications (sprint 6)
$PHP artisan migrate --force
$PHP artisan optimize
```

Copie aussitôt `MEMOME_CLE_SAUVEGARDES` dans ton gestionnaire de mots de passe : sans elle, aucune sauvegarde ne se relit ([sauvegardes-et-rappels.md](sauvegardes-et-rappels.md)).

### 4. Tâche cron, chaque minute

Le planificateur de Laravel lance la sauvegarde de nuit et le rappel du matin. Avec le chemin absolu donné par `cd ~/memome/apps/api && pwd` :

```
* * * * * cd <chemin-absolu>/memome/apps/api && <php8.3-cli> artisan schedule:run >> /dev/null 2>&1
```

À créer dans l'espace client IONOS (Hébergement → Tâches cron) ou avec `crontab -e` en SSH si l'offre le permet. Si l'offre n'accepte pas « chaque minute », toutes les 5 ou 15 minutes marchent aussi : chaque tâche regarde elle-même si c'est l'heure et rattrape un passage manqué. `$PHP artisan schedule:list` montre les deux tâches.

### 5. Vérifier

- `https://memome.<ton-domaine>/` affiche l’écran de connexion de MemoMe, et `/argent` y mène aussi (adresse servie par Laravel, appli verrouillée).
- Connexion : ton adresse (celle de `MEMOME_EMAIL`), le code reçu par e-mail, puis l'accueil. Si l'e-mail n'arrive pas, vérifier `MAIL_*` et `MEMOME_EMAIL`, puis `$PHP artisan config:clear && $PHP artisan optimize`. Le lien de l'e-mail ouvre `APP_URL` : il doit être l'adresse exacte de l'appli, en `https://`.
- `curl -fsS https://memome.<ton-domaine>/api/v1/health` renvoie `"status":"ok"` et la bonne version.
- `https://memome.<ton-domaine>/.env` affiche l'appli, jamais le fichier ; `https://memome.<ton-domaine>/robots.txt` contient `Disallow: /`.
- Page de maintenance : `$PHP artisan down --render="errors::503"`, recharger la page (code 503, page MemoMe), puis `$PHP artisan up`.
- Sauvegardes : **Réglages → Sauvegardes → Sauvegarder maintenant** affiche « Sauvegardé aujourd'hui à… ». Puis Google Drive ([google-drive.md](google-drive.md)) et le raccourci iPhone ([sauvegardes-et-rappels.md](sauvegardes-et-rappels.md)), une fois.

## À chaque version

### 1. Sur le PC : le paquet

La version est fusionnée dans `main` et taguée (voir `CONTRIBUTING.md`, « Livrer une version ») :

```bash
git switch main && git pull && git tag vX.Y.Z && git push origin vX.Y.Z
pnpm mise-en-ligne
```

Le script refuse de tourner si des modifications ne sont pas commitées. Il crée `mise-en-ligne/memome-vX.Y.Z/` avec l'archive, son empreinte et `NOTICE.md`. **Lire la notice**, en particulier la ligne « Migrations nouvelles » : elle décide du retour arrière.

### 2. Envoyer et décompresser

```bash
# Sur le PC, depuis mise-en-ligne/memome-vX.Y.Z/
scp memome-vX.Y.Z.tar.gz memome-vX.Y.Z.tar.gz.sha256 <utilisateur>@<serveur>:memome-versions/
```

```bash
# En SSH
PHP=<php8.3-cli>
cd ~/memome-versions && sha256sum -c memome-vX.Y.Z.tar.gz.sha256
mkdir vX.Y.Z && tar -xzf memome-vX.Y.Z.tar.gz -C vX.Y.Z && rm memome-vX.Y.Z.tar.gz memome-vX.Y.Z.tar.gz.sha256
```

### 3. Sauvegarder la base et le `.env`

```bash
cd ~/memome/apps/api
mysqldump --no-tablespaces --single-transaction -h <hôte-base> -u <utilisateur-base> -p <nom-base> \
  | gzip > ~/memome-sauvegardes/base-$(date +%Y%m%d-%H%M)-avant-vX.Y.Z.sql.gz
cp .env ~/memome-sauvegardes/env-$(date +%Y%m%d-%H%M)
ls -lh ~/memome-sauvegardes | tail -3      # la sauvegarde ne doit pas peser 0 octet
```

`mysqldump` demande le mot de passe de la base : tu le tapes, il ne s'affiche pas.

### 4. Page de maintenance

```bash
$PHP artisan down --render="errors::503" --retry=15 --refresh=15
```

La page est rendue d'avance : elle reste servie pendant le remplacement de `vendor/`. Elle se recharge seule toutes les 15 secondes.

### 5. Envoyer les fichiers, sans toucher au `.env` ni à `storage/`

```bash
rsync -a --delete --exclude='/.env' --exclude='/storage/' \
  ~/memome-versions/vX.Y.Z/apps/api/ ~/memome/apps/api/
```

`--delete` retire les fichiers disparus dans la nouvelle version ; les deux exclusions protègent ce qui appartient au serveur.

**Sans rsync sur le serveur** : à l'étape 2, garder l'archive (sans le `rm`), puis ici `tar -xzf ~/memome-versions/memome-vX.Y.Z.tar.gz -C ~/memome --exclude='apps/api/storage'`. Les fichiers supprimés d'une version à l'autre restent alors en place, sans gêne.

**Par SFTP** (FileZilla, WinSCP) : déposer le contenu de `mise-en-ligne/memome-vX.Y.Z/apps/api/` dans `memome/apps/api/`, **sauf le dossier `storage/`**. Avec WinSCP, « Synchroniser » avec le masque d'exclusion `.env; storage/` retire aussi les fichiers disparus.

### 6. Base, caches, réouverture

```bash
$PHP artisan migrate --force
$PHP artisan optimize
$PHP artisan up
```

### 7. Vérifier

```bash
curl -fsS https://memome.<ton-domaine>/api/v1/health
```

Attendu : `{"status":"ok","version":"vX.Y.Z","database":"ok"}`. Puis ouvrir l'appli sur le téléphone et sur le PC.

### 8. Ménage

Garder les trois dernières versions dans `~/memome-versions/`, et les sauvegardes d'un mois dans `~/memome-sauvegardes/`. Sur le PC, garder au moins le paquet précédent dans `mise-en-ligne/`.

## Revenir en arrière

La version `vX.Y.Z` pose problème, la précédente est `vA.B.C`.

**Si la notice de `vX.Y.Z` annonce « Migrations nouvelles : 0 »**, la base n'a pas changé :

```bash
cd ~/memome/apps/api
$PHP artisan down --render="errors::503" --retry=15 --refresh=15
rsync -a --delete --exclude='/.env' --exclude='/storage/' ~/memome-versions/vA.B.C/apps/api/ ~/memome/apps/api/
$PHP artisan optimize
$PHP artisan up
curl -fsS https://memome.<ton-domaine>/api/v1/health      # doit afficher vA.B.C
```

**Si elle annonce N migrations**, défaire la base **avant** de remettre les anciens fichiers, car ce sont les fichiers de `vX.Y.Z` qui savent défaire leurs migrations :

```bash
cd ~/memome/apps/api
$PHP artisan down --render="errors::503" --retry=15 --refresh=15
$PHP artisan migrate:rollback --step=N
# puis le rsync depuis vA.B.C, optimize, up et la vérification, comme ci-dessus
```

Si `migrate:rollback` échoue, restaurer la sauvegarde faite juste avant la mise en ligne (les changements faits depuis sont perdus côté serveur ; l'appli installée les renverra) :

```bash
gunzip < ~/memome-sauvegardes/base-AAAAMMJJ-HHMM-avant-vX.Y.Z.sql.gz | mysql -h <hôte-base> -u <utilisateur-base> -p <nom-base>
```

**Si `vA.B.C` n'est plus sur le serveur** : renvoyer `mise-en-ligne/memome-vA.B.C/memome-vA.B.C.tar.gz` depuis le PC et le décompresser comme à l'étape 2.

**Site bloqué en maintenance** : `cd ~/memome/apps/api && $PHP artisan up`.

## En cas de souci

| Ce qu'on voit                                     | Où regarder                                                                                                                                                                                         |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Erreur 500                                        | `tail -50 ~/memome/apps/api/storage/logs/laravel-$(date +%F).log`, puis `$PHP artisan optimize:clear`                                                                                               |
| Aucun e-mail de connexion                         | `MEMOME_EMAIL` (l'adresse qui reçoit le code) et `MAIL_*` du `.env`, puis `$PHP artisan config:clear` et `$PHP artisan optimize` ; le journal `storage/logs/` le signale si `MEMOME_EMAIL` est vide |
| `/health` répond `"database":"erreur"` (code 503) | les valeurs `DB_*` du `.env`, puis `$PHP artisan config:clear` et `$PHP artisan optimize`                                                                                                           |
| 404 sur l'adresse de l'appli                      | `public/app.html` manque : le paquet est incomplet, le refaire                                                                                                                                      |
| 403 sur tout le site                              | la racine du sous-domaine doit être `memome/apps/api/public`, pas `memome/` ni `memome/apps/api`                                                                                                    |
| Ancienne version affichée après la mise en ligne  | le service worker se met à jour au chargement suivant : fermer l'appli et la rouvrir                                                                                                                |
| Sauvegarde ou rappel qui ne part pas              | [sauvegardes-et-rappels.md](sauvegardes-et-rappels.md), « En cas de souci »                                                                                                                         |
