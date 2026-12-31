# Outils

Scripts en ligne de commande, lancés à la main depuis la racine du dépôt.

| Outil                    | Sprint | Rôle                                                                                                  |
| ------------------------ | ------ | ----------------------------------------------------------------------------------------------------- |
| import des notes         | S5     | lit l'export JSON du prototype et l'envoie à `POST /api/v1/import`                                    |
| jeu de test des dépenses | S1     | `pnpm jeu-de-test` : prépare, depuis l'Excel, le jeu local des vraies dépenses pour les tests du cœur |

Aucun de ces outils n'écrit de donnée personnelle dans le dépôt : ce qu'ils produisent va dans `donnees/`, qui est ignoré par Git.

## Jeu de test des vraies dépenses

```bash
pnpm jeu-de-test --excel "<dossier>/Analyse dépenses 2022-2026.xlsx" --note "<dossier>/Dépenses 2026.txt" --annee 2026
```

Il écrit `donnees/jeu-de-test/depenses.json` : les lignes de l'onglet « Lignes », les totaux de l'onglet « Par mois » et, si on la donne, la note brute d'une année. Ensuite, `pnpm test` confronte le cœur à ces données (`packages/core/src/donnees-reelles.test.ts`). Sans ce fichier, en CI par exemple, ces tests sont mis de côté. L'outil n'a aucune dépendance : il lit le .xlsx avec zlib.
