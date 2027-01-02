# Sauvegardes et rappels

Ce que le sprint 6 ajoute, et comment s'en servir (ADR-0009). Tout se règle une fois ; ensuite, rien à faire.

## Où sont les sauvegardes

| Où                                                   | Quand                                     | Combien                 | Réglage                            |
| ---------------------------------------------------- | ----------------------------------------- | ----------------------- | ---------------------------------- |
| Serveur, `apps/api/storage/app/private/sauvegardes/` | chaque nuit après 3 h (heure du compte)   | les 30 dernières        | la clé, ci-dessous                 |
| Google Drive, dossier « MemoMe »                     | chaque nuit, avec celle du serveur        | les 30 dernières        | [google-drive.md](google-drive.md) |
| iCloud Drive, dossier « MemoMe »                     | chaque soir, par le raccourci de l'iPhone | autant que tu en gardes | ci-dessous                         |

Chaque fichier `.memome` est tout MemoMe (notes, corbeille comprise, catégories, budgets, lignes, mots appris) en JSON compressé puis chiffré (AES-256-GCM). Sans la clé, il ne se lit pas. La mise en ligne ne touche jamais à `storage/` : les sauvegardes du serveur survivent aux nouvelles versions.

Si la sauvegarde de la nuit échoue (clé absente, disque plein, Google injoignable), un e-mail part à `MEMOME_EMAIL` avec la raison.

## La clé, une fois

En SSH, au premier déploiement du sprint 6 :

```bash
cd ~/memome/apps/api
$PHP artisan memome:cles     # crée MEMOME_CLE_SAUVEGARDES et les clés des notifications dans le .env
$PHP artisan optimize
```

**Copie aussitôt `MEMOME_CLE_SAUVEGARDES` dans ton gestionnaire de mots de passe.** Si le serveur disparaît, c'est elle qui rend lisibles les copies de Google Drive et d'iCloud Drive. La commande ne remplace jamais une clé déjà réglée.

## Le planificateur

La tâche cron de la procédure de mise en ligne (`schedule:run`, chaque minute) lance la sauvegarde de nuit et le rappel du matin. Chaque tâche regarde elle-même si c'est l'heure et ne se fait qu'une fois par jour : un cron toutes les 5 ou 15 minutes marche aussi, et un passage manqué est rattrapé au suivant.

En local : `php artisan schedule:work` dans `apps/api`, ou `php artisan memome:sauvegarder` pour une sauvegarde tout de suite.

## Le raccourci iPhone (iCloud Drive)

Apple ne laisse pas un serveur écrire dans iCloud Drive : c'est l'iPhone qui va chercher la sauvegarde chaque soir.

1. Dans MemoMe : **Réglages → Sauvegardes → Créer le jeton du raccourci**. L'écran donne l'adresse et la valeur à recopier, avec un bouton « Copier » (le jeton n'est montré qu'une fois).
2. Sur l'iPhone, appli **Raccourcis**, **+**, nom « Sauvegarde MemoMe » :
   - action **Obtenir le contenu de l'URL** : l'adresse (`https://memome.<ton-domaine>/api/v1/export/ios`) ; **Afficher plus**, **En-têtes** : clé `Authorization`, valeur `Bearer <jeton>` ;
   - action **Enregistrer le fichier** : **Demander où enregistrer** désactivé, dossier **iCloud Drive › MemoMe**.
3. ▶ pour l'essayer : un fichier `memome-AAAA-MM-JJ.memome` apparaît dans le dossier.
4. Onglet **Automatisation**, **+**, **Heure de la journée** : 21:00, chaque jour, **Exécuter immédiatement**, raccourci « Sauvegarde MemoMe ».

Le jeton ne sert qu'à cette adresse : il n'ouvre ni les notes ni la synchro. L'écran des sauvegardes dit quand le raccourci est passé pour la dernière fois ; **Révoquer** le coupe, **Nouveau jeton** le remplace.

## Restaurer

Dans **Réglages → Sauvegardes** :

- une sauvegarde du serveur : **Restaurer** sur sa ligne ;
- un fichier (`.memome` de Google Drive ou d'iCloud Drive, ou `.json` de « Télécharger une sauvegarde ») : **Choisir un fichier**.

L'appli montre d'abord ce que la sauvegarde contient face à aujourd'hui. En confirmant, le serveur sauvegarde l'état actuel (ligne « avant une restauration », restaurable à son tour), puis remplace tout ; chaque appareil reçoit la sauvegarde à sa prochaine synchronisation. Rien ne change si le fichier est abîmé ou chiffré avec une autre clé.

**Serveur perdu** : nouveau serveur (procédure de mise en ligne), `MEMOME_CLE_SAUVEGARDES` recopiée depuis le gestionnaire de mots de passe **avant** `memome:cles`, connexion, puis restaurer le dernier fichier de Google Drive ou d'iCloud Drive.

**Sans l'appli** : `$PHP artisan memome:dechiffrer memome-….memome` écrit le JSON à côté (même clé).

## Les rappels du matin

**Réglages → Rappels** : l'heure (7 h 30 au départ, à l'heure de l'appareil), l'e-mail oui ou non, et les notifications de cet appareil. Chaque matin, un e-mail et une notification sur chaque appareil abonné listent les échéances du jour et celles en retard, avec un lien vers chaque note. Rien ne part les jours sans échéance.

Notifications sur l'iPhone (iOS 16.4 et plus) : MemoMe doit être installé sur l'écran d'accueil (Safari, **Partager**, **Sur l'écran d'accueil**), puis ouvert depuis son icône ; **Activer les notifications** demande l'accord d'iOS. **Envoyer un essai** vérifie tout de suite.

Sous Windows (Laragon), OpenSSL demande `OPENSSL_CONF` pour chiffrer une notification : en local, l'essai depuis l'appli échoue sans lui. Pour essayer sur le PC : `OPENSSL_CONF=<dossier de php>/extras/ssl/openssl.cnf php artisan memome:rappels --essai`. Le serveur (Linux) n'a pas ce souci.

## En cas de souci

| Ce qu'on voit                                          | Quoi faire                                                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| « Aucune sauvegarde ne se fait » dans l'appli          | `$PHP artisan memome:cles`, puis `$PHP artisan optimize`                                                                                     |
| Aucune sauvegarde la nuit, aucun e-mail                | la tâche cron (`schedule:run`) ; `$PHP artisan schedule:list` montre les deux tâches                                                         |
| « Cette sauvegarde a été chiffrée avec une autre clé » | remettre dans le `.env` la clé d'origine (gestionnaire de mots de passe)                                                                     |
| Le raccourci enregistre un fichier de 100 octets       | ouvre-le : un message d'erreur (jeton révoqué, clé absente) ; recrée le jeton si besoin                                                      |
| Pas de notification sur l'iPhone                       | MemoMe ouvert depuis l'icône de l'écran d'accueil, notifications autorisées (Réglages iOS, Notifications, MemoMe), puis **Envoyer un essai** |
