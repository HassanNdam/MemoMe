<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Synchro\Listes;
use App\Synchro\Synchronisation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @tags Synchronisation
 */
final class SyncController
{
    public function __construct(private readonly Synchronisation $synchro) {}

    /**
     * Recevoir les changements.
     *
     * Tout ce qui a changé sur le serveur après la révision `depuis` (0 la première fois), par pages
     * de 1 000 éléments. Garder `curseur` pour la fois suivante ; redemander tant que `encore` est
     * vrai. Si `generation` a changé depuis la dernière fois, tout a été effacé : l'appareil efface
     * aussi ce qu'il a, puis repart de 0.
     */
    public function index(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'depuis' => ['sometimes', 'integer', 'min:0'],
        ]);
        /** @var User $user */
        $user = $request->user();
        $page = $this->synchro->envoyer($user, (int) ($donnees['depuis'] ?? 0), (int) config('memome.synchro.page'));

        return response()->json([
            'generation' => $user->generation,
            'curseur' => $page['curseur'],
            'encore' => $page['encore'],
            ...$page['listes'],
        ]);
    }

    /**
     * Envoyer les changements.
     *
     * Ce que l'appareil a changé, 500 éléments au plus par envoi, rangés par liste. Pour chaque
     * élément, la version la plus récente gagne ; à égalité, le serveur garde la sienne. `refuses`
     * rend les versions du serveur qui ont gagné, à enregistrer sur l'appareil ; `invalides` liste
     * ce qui n'a pas pu être lu.
     */
    public function store(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            /** La génération connue de l'appareil, ou null la première fois. */
            'generation' => ['nullable', 'integer'],
            'categories' => ['sometimes', 'array'],
            'notes' => ['sometimes', 'array'],
            'budgets' => ['sometimes', 'array'],
            'lignes' => ['sometimes', 'array'],
            'dictionnaire' => ['sometimes', 'array'],
        ]);
        /** @var User $user */
        $user = $request->user();

        if (isset($donnees['generation']) && $donnees['generation'] !== $user->generation) {
            return response()->json([
                'message' => 'Tout a été effacé depuis un autre appareil : efface cet appareil, puis recommence.',
                'generation' => $user->generation,
            ], 409);
        }
        $nombre = array_sum(array_map(fn (string $l) => count($donnees[$l] ?? []), Listes::NOMS));
        $lot = (int) config('memome.synchro.lot');
        if ($nombre > $lot) {
            return response()->json([
                'message' => "Trop d’éléments en une fois : {$lot} au plus.",
            ], 413);
        }

        $resultat = $this->synchro->recevoir($user, array_intersect_key($donnees, array_flip(Listes::NOMS)));

        return response()->json([
            'generation' => $user->generation,
            'acceptes' => $resultat['acceptes'],
            'refuses' => (object) $resultat['refuses'],
            'invalides' => $resultat['invalides'],
        ]);
    }
}
