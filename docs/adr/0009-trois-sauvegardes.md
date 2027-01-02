# ADR-0009 · Trois sauvegardes, dont deux hors de chez IONOS

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

MemoMe remplace Notes iPhone, Trello et Excel : perdre les données serait grave. Le propriétaire veut une copie dans iCloud et dans Google Drive.

## Décision

1. **Serveur** : chaque nuit, export complet en JSON chiffré, 30 copies gardées.
2. **Google Drive** : chaque nuit, une copie envoyée dans un dossier « MemoMe » par l'API Google Drive.
3. **iCloud Drive** : chaque soir, un raccourci de l'appli Raccourcis de l'iPhone récupère l'export (route à jeton dédié) et l'enregistre dans iCloud Drive. Plus tard, l'appli iOS écrira directement dans iCloud.

## Options écartées

| Option                                     | Pourquoi                                         |
| ------------------------------------------ | ------------------------------------------------ |
| Écrire dans iCloud Drive depuis le serveur | Apple ne le permet pas                           |
| CloudKit en web                            | Exige le compte développeur Apple dès maintenant |

## Conséquences

- Demande la tâche cron chaque minute chez IONOS (planificateur Laravel), posée dès le sprint 0.
- La clé de chiffrement ne va jamais dans le dépôt.
- Chaque mise en ligne commence toujours par un `mysqldump` (procédure de mise en ligne) : il couvre aussi ce qui a changé depuis la nuit.

## Précisions (sprint 6, 2 janvier 2027)

- **Chiffrement** : le JSON de la sauvegarde (le format de `GET /export`) est compressé (gzip) puis chiffré en AES-256-GCM avec `MEMOME_CLE_SAUVEGARDES` (32 octets, créée par `php artisan memome:cles`, jamais remplacée par elle). Le fichier `.memome` reste un JSON lisible : format, version, date, empreinte de la clé (8 caractères), `iv`, `tag` et données en base64 ; l'en-tête est authentifié avec les données. La clé est copiée hors du serveur par le propriétaire : sans elle, les copies de Google Drive et d'iCloud Drive ne servent à rien.
- **Planificateur** : les tâches tournent chaque minute et décident seules (passé 3 h pour la sauvegarde, passé l'heure choisie pour le rappel, une fois par jour) : un cron moins fréquent ou irrégulier suffit. Échec de la nuit : un e-mail au propriétaire, une seule tentative par nuit.
- **Google Drive** : API REST appelée avec le client HTTP de Laravel, sans la bibliothèque Google (des centaines de Mo). Accès `drive.file` seulement, jeton de renouvellement chiffré en base (`google_accounts`), dossier recréé s'il disparaît, 30 fichiers gardés, les plus anciens mis à la corbeille du Drive. L'appli Google doit être « En production », sinon Google retire l'accès au bout de 7 jours.
- **iCloud Drive** : le jeton du raccourci est un jeton Sanctum à la seule capacité `export-ios`, envoyé dans l'en-tête `Authorization` plutôt que dans l'adresse (`?jeton=` aurait fini dans les journaux du serveur). Les routes des appareils exigent la capacité `appareil`, que seul un jeton d'appareil (`*`) a.
- **Restauration** : depuis une sauvegarde du serveur ou un fichier (chiffré ou en clair), avec aperçu. Tout est vérifié avant d'effacer ; l'état d'avant est sauvegardé sur le serveur ; effacement et réécriture dans une même transaction, génération nouvelle : chaque appareil efface et reçoit la sauvegarde, comme après « Tout effacer ».
- **Contrôle hebdomadaire** : la vérification de la dernière copie Google Drive, prévue dans `maintenance.yml`, rejoint la surveillance du sprint 7 (s7-4) : sans serveur en ligne, GitHub n'a rien à vérifier, et l'e-mail d'échec couvre déjà chaque nuit.
