# Relier Google Drive (une fois)

Chaque nuit, MemoMe envoie une copie chiffrée de la sauvegarde dans un dossier « MemoMe » de ton Google Drive (ADR-0009). Il lui faut un projet Google Cloud à toi, qui ne lui donne accès **qu'aux fichiers qu'il crée** (accès `drive.file`) : il ne voit ni ne lit rien d'autre dans ton Drive.

Compter une dizaine de minutes. Tout se fait dans le navigateur, avec ton compte Google.

## 1. Le projet Google Cloud

1. Ouvre [console.cloud.google.com](https://console.cloud.google.com/) et crée un projet : **MemoMe**.
2. **API et services → Bibliothèque** : cherche **Google Drive API**, puis **Activer**.

## 2. L'écran d'accord (Google Auth Platform)

1. **Google Auth Platform → Premiers pas** : nom de l'appli **MemoMe**, ton adresse comme adresse d'assistance, audience **Externe**, ton adresse comme contact, accepte le règlement, **Créer**.
2. **Accès aux données → Ajouter ou supprimer des niveaux d'accès** : coche `.../auth/drive.file` (« Voir, modifier, créer et supprimer uniquement les fichiers Google Drive que vous utilisez avec cette application »), **Mettre à jour**, puis **Enregistrer**.
3. **Audience → Publier l'application** (statut « En production »).

> Pourquoi publier : tant que l'appli reste « En test », Google retire l'accès au bout de 7 jours et les envois s'arrêtent (MemoMe te prévient alors par e-mail). `drive.file` est un accès « non sensible » : la publication ne demande aucune validation par Google.

## 3. L'identifiant OAuth

1. **Google Auth Platform → Clients → Créer un client** : type **Application Web**, nom **MemoMe serveur**.
2. **URI de redirection autorisés** : `https://memome.<ton-domaine>/api/v1/google/retour` (l'adresse exacte de l'appli, en `https://`).
3. **Créer**, puis copie l'**ID client** et le **Code secret du client**.

## 4. Le `.env` du serveur

En SSH :

```bash
cd ~/memome/apps/api
nano .env
# MEMOME_GOOGLE_CLIENT_ID=<id>.apps.googleusercontent.com
# MEMOME_GOOGLE_CLIENT_SECRET=<code secret>
$PHP artisan optimize
```

Le code secret ne va jamais dans le dépôt.

## 5. Relier, dans l'appli

1. **Réglages → Sauvegardes → Relier Google Drive**.
2. Sur la page de Google : choisis ton compte, **laisse la case d'accès au Drive cochée**, puis **Continuer**.
3. De retour dans MemoMe : « Google Drive est relié ». **Sauvegarder maintenant** : un fichier `memome-AAAA-MM-JJ-HHMMSS.memome` arrive dans le dossier **MemoMe** de ton Drive.

Les 30 derniers fichiers restent dans le dossier ; les plus anciens partent dans la corbeille du Drive, que Google vide au bout de 30 jours.

## L'essayer en local

Google n'accepte en `http` que `localhost` : `http://memome.localhost` ne passe pas comme adresse de retour. Pour un essai sur le PC :

1. Ajoute au client l'URI `http://localhost:8000/api/v1/google/retour`.
2. Dans `apps/api/.env` : les deux `MEMOME_GOOGLE_…`, et `MEMOME_GOOGLE_RETOUR=http://localhost:8000/api/v1/google/retour`.
3. `php artisan serve --port=8000` dans `apps/api`, pendant l'essai seulement.
4. Relie depuis `http://memome.localhost/reglages/sauvegardes` : Google revient sur `localhost:8000`, qui enregistre l'accès dans la même base et te renvoie sur memome.localhost.

## En cas de souci

| Ce qu'on voit                                                                            | Quoi faire                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Google Drive n'est pas encore réglé sur le serveur »                                   | les deux `MEMOME_GOOGLE_…` du `.env`, puis `$PHP artisan optimize`                                                                                                                                      |
| Google affiche `redirect_uri_mismatch`                                                   | l'URI du client (étape 3) doit être exactement `APP_URL/api/v1/google/retour`, ou `MEMOME_GOOGLE_RETOUR`                                                                                                |
| « La case d'accès à Google Drive était décochée »                                        | relie à nouveau en laissant la case cochée                                                                                                                                                              |
| E-mail « Sauvegarde de cette nuit : pas dans Google Drive », « Google a retiré l'accès » | appli encore « En test » (étape 2.3), mot de passe Google changé, ou accès retiré dans [myaccount.google.com/permissions](https://myaccount.google.com/permissions) : **Relier à nouveau** dans l'appli |
