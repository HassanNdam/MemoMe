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
- Construit au sprint 6. En attendant, chaque mise en ligne commence par un `mysqldump` (procédure de mise en ligne).
