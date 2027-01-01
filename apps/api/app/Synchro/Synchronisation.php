<?php

namespace App\Synchro;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * La synchronisation entre les appareils et le serveur (ADR-0005, ADR-0006), avec la même règle
 * que le cœur de l'appli (packages/core, synchro/fusion.ts) :
 *   - pour un même identifiant, la version la plus récente (modifieLe) gagne ;
 *   - à égalité, le serveur garde la sienne : tout le monde converge vers la même version ;
 *   - une suppression est une version comme une autre : elle se propage.
 *
 * Chaque écriture reçoit un numéro de révision, propre au compte et croissant. Un appareil demande
 * « tout ce qui a changé après la révision N » : il ne dépend pas de son horloge, qui peut avancer
 * ou retarder, et ne rate rien.
 */
final class Synchronisation
{
    /**
     * Enregistre ce qu'un appareil envoie.
     *
     * @param  array<string, mixed>  $listes  par liste, les éléments reçus
     * @return array{acceptes: int, refuses: array<string, list<array<string, mixed>>>, invalides: list<array{liste: string, id: string|null, raison: string}>}
     */
    public function recevoir(User $user, array $listes): array
    {
        return DB::transaction(function () use ($user, $listes) {
            // Une écriture à la fois par compte : les révisions se suivent sans se croiser, et une
            // lecture qui s'arrête à la révision N ne voit jamais N + 2 avant N + 1.
            $compte = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $revision = $compte->revision;
            $acceptes = 0;
            $refuses = [];
            $invalides = [];

            foreach (Listes::NOMS as $liste) {
                $elements = $listes[$liste] ?? [];
                if (! is_array($elements) || ! array_is_list($elements)) {
                    $invalides[] = ['liste' => $liste, 'id' => null, 'raison' => 'doit être une liste'];

                    continue;
                }
                $lignes = $this->lire($liste, $elements, $invalides);
                $table = Listes::table($liste);

                foreach (array_chunk($lignes, 500, true) as $lot) {
                    $presentes = DB::table($table)
                        ->where('user_id', $compte->id)
                        ->whereIn('id', array_map('strval', array_keys($lot)))
                        ->get()
                        ->keyBy('id');
                    $nouvelles = [];
                    foreach ($lot as $id => $ligne) {
                        $presente = $presentes->get((string) $id);
                        if ($presente === null) {
                            $nouvelles[] = $ligne + ['user_id' => $compte->id, 'revision' => ++$revision];
                            $acceptes++;

                            continue;
                        }
                        if ($ligne['modifie_le'] > Listes::instantBase((string) $presente->modifie_le)) {
                            DB::table($table)
                                ->where('user_id', $compte->id)
                                ->where('id', (string) $id)
                                ->update($ligne + ['revision' => ++$revision]);
                            $acceptes++;

                            continue;
                        }
                        // Le serveur a plus récent, ou la même date : l'appareil prendra sa version.
                        $serveur = Listes::versElement($liste, $presente);
                        if ($serveur != Listes::versElement($liste, $ligne)) {
                            $refuses[$liste][] = $serveur;
                        }
                    }
                    foreach (array_chunk($nouvelles, 100) as $paquet) {
                        DB::table($table)->insert($paquet);
                    }
                }
            }

            if ($revision !== $compte->revision) {
                $compte->revision = $revision;
                $compte->save();
            }

            return ['acceptes' => $acceptes, 'refuses' => $refuses, 'invalides' => $invalides];
        });
    }

    /**
     * Ce qui a changé après la révision `depuis`, une page à la fois, dans l'ordre des révisions.
     *
     * @return array{curseur: int, encore: bool, listes: array<string, list<array<string, mixed>>>}
     */
    public function envoyer(User $user, int $depuis, int $page): array
    {
        // Une seule lecture cohérente des cinq tables : une écriture validée entre la lecture de
        // deux tables ferait sauter le curseur par-dessus une révision.
        return DB::transaction(function () use ($user, $depuis, $page) {
            $trouvees = [];
            foreach (Listes::NOMS as $liste) {
                $lignes = DB::table(Listes::table($liste))
                    ->where('user_id', $user->id)
                    ->where('revision', '>', $depuis)
                    ->orderBy('revision')
                    ->limit($page + 1)
                    ->get();
                foreach ($lignes as $ligne) {
                    $trouvees[] = [$liste, $ligne];
                }
            }
            usort($trouvees, fn ($a, $b) => $a[1]->revision <=> $b[1]->revision);
            $encore = count($trouvees) > $page;
            $trouvees = array_slice($trouvees, 0, $page);

            $listes = array_fill_keys(Listes::NOMS, []);
            $curseur = $depuis;
            foreach ($trouvees as [$liste, $ligne]) {
                $listes[$liste][] = Listes::versElement($liste, $ligne);
                $curseur = (int) $ligne->revision;
            }

            return ['curseur' => $curseur, 'encore' => $encore, 'listes' => $listes];
        });
    }

    /**
     * Tout le compte, corbeille comprise : la sauvegarde (GET /export).
     *
     * @return array<string, list<array<string, mixed>>>
     */
    public function tout(User $user): array
    {
        return DB::transaction(function () use ($user) {
            $listes = [];
            foreach (Listes::NOMS as $liste) {
                $listes[$liste] = DB::table(Listes::table($liste))
                    ->where('user_id', $user->id)
                    ->orderBy('revision')
                    ->get()
                    ->map(fn (object $ligne) => Listes::versElement($liste, $ligne))
                    ->all();
            }

            return $listes;
        });
    }

    /**
     * Efface toutes les données du compte. La génération change : chaque appareil, à sa prochaine
     * synchronisation, efface aussi ce qu'il a, au lieu de tout renvoyer.
     */
    public function effacer(User $user): int
    {
        return DB::transaction(function () use ($user) {
            $compte = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            foreach (array_reverse(Listes::NOMS) as $liste) {
                DB::table(Listes::table($liste))->where('user_id', $compte->id)->delete();
            }
            $compte->generation++;
            $compte->save();

            return $compte->generation;
        });
    }

    /**
     * Les éléments valides d'une liste, rangés par identifiant. Deux versions du même élément dans
     * un même envoi : la plus récente compte (à égalité, la dernière).
     *
     * @param  list<mixed>  $elements
     * @param  list<array{liste: string, id: string|null, raison: string}>  $invalides
     * @return array<string, array<string, mixed>>
     */
    private function lire(string $liste, array $elements, array &$invalides): array
    {
        $lignes = [];
        foreach ($elements as $element) {
            try {
                $ligne = Listes::versLigne($liste, $element);
            } catch (ElementInvalide $e) {
                $id = is_array($element) && is_string($element['id'] ?? null) ? $element['id'] : null;
                $invalides[] = ['liste' => $liste, 'id' => $id, 'raison' => $e->getMessage()];

                continue;
            }
            $deja = $lignes[$ligne['id']] ?? null;
            if ($deja === null || $ligne['modifie_le'] >= $deja['modifie_le']) {
                $lignes[$ligne['id']] = $ligne;
            }
        }

        return $lignes;
    }
}
