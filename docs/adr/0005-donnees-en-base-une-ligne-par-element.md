# ADR-0005 · Les données en base, une ligne par élément

- **Statut** : acceptée (2026-12-31)
- **Décideurs** : le propriétaire du projet, avec Claude

## Contexte

Les notes, catégories, budgets et lignes de budget sont modifiés depuis l'iPhone et le PC, parfois hors connexion. L'import depuis le prototype doit reprendre son format JSON.

## Décision

Une ligne MySQL par note, catégorie, budget et ligne de budget. Chaque ligne porte un identifiant UUID créé sur l'appareil et sa date de modification : deux appareils qui écrivent en même temps ne s'écrasent pas, et la synchronisation ne crée jamais de doublon. Tables : `users`, `login_codes`, `personal_access_tokens`, `categories`, `notes`, `budgets`, `budget_lines`, `label_dictionary`, `backups`.

## Options écartées

| Option                                  | Pourquoi                                                  |
| --------------------------------------- | --------------------------------------------------------- |
| Les notes en fichiers dans Git          | Fait pour du contenu public, pas pour des données privées |
| Un gros document par mois ou par compte | Source de conflits entre l'iPhone et le PC                |

## Conséquences

- La suppression est une corbeille de 30 jours (date de suppression), pas un effacement immédiat : la synchronisation doit propager les suppressions.
- Les tables arrivent avec leurs sprints (3, 4, 5) ; au sprint 0, seules les tables de Laravel et de Sanctum existent.

## Précisions (sprint 5, 2027-01-01)

- **Tables** : chaque table de données a pour clé le compte et l'identifiant créé sur l'appareil (`user_id`, `id`), comparé octet par octet sur MySQL (`utf8mb4_bin`) ; les champs de l'appli y sont rangés un par colonne (cases, sources et prévus en JSON), et reviennent exactement comme ils sont partis. Le texte des notes n'est ni rogné ni changé en `null` à l'arrivée.
- **Révisions** : chaque écriture reçue prend un numéro propre au compte, croissant (`users.revision`, `revision` sur chaque ligne). Un appareil demande « ce qui a changé après la révision N » (`GET /sync?depuis=N`) : il ne dépend pas de son horloge, qui peut avancer ou retarder, et ne rate rien. Les écritures d'un même compte passent une à une (verrou sur sa ligne `users`), et la lecture des cinq tables se fait d'un seul tenant : le curseur ne saute jamais une révision.
- **Règle de fusion** : la même que le cœur (`synchro/fusion.ts`). La version la plus récente gagne ; à égalité, le serveur garde la sienne et la renvoie à l'appareil (`refuses`). Un élément illisible est mis de côté (`invalides`) sans bloquer les autres.
- **Effacement** : « Tout effacer » supprime vraiment les lignes du compte et change sa génération (`users.generation`). Un appareil qui voit une autre génération efface aussi ce qu'il a au lieu de tout renvoyer ; le serveur refuse l'envoi d'un appareil resté sur l'ancienne (409).
- **Identifiants partagés** : le budget d'une année porte le même identifiant sur tous les appareils (`budget-2027`), comme les mots appris ; les catégories fixes sont datées d'avant tout (`2000-01-01`), pareilles partout, et ne partent pas au serveur tant qu'on ne les change pas.
- **Échange** : une sauvegarde est un fichier JSON au format `memome`, version 1, avec les cinq listes, corbeille comprise. L'appli la produit sur l'appareil (« Télécharger une sauvegarde »), l'API aussi (`GET /export`) et la reçoit (`POST /import`, fusionnée comme une synchronisation). La sauvegarde du prototype n'arrive jamais telle quelle au serveur : l'appli la lit avec le cœur (`echange/prototype.ts`), puis ce qu'elle en tire part par la synchronisation.
