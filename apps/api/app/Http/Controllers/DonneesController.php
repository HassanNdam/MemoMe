<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Synchro\Listes;
use App\Synchro\Synchronisation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @tags Données
 */
final class DonneesController
{
    public function __construct(private readonly Synchronisation $synchro) {}

    /**
     * Tout exporter.
     *
     * Toutes les données du compte en un fichier JSON, corbeille comprise, au format des
     * sauvegardes de l'appli (le même que « Télécharger une sauvegarde »).
     */
    public function export(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $jour = now($user->fuseau)->format('Y-m-d');

        return response()->json([
            'format' => 'memome',
            'version' => 1,
            'exporteLe' => now()->utc()->format('Y-m-d\TH:i:s.v\Z'),
            ...$this->synchro->tout($user),
        ], 200, [
            'Content-Disposition' => "attachment; filename=\"memome-{$jour}.json\"",
        ], JSON_UNESCAPED_UNICODE);
    }

    /**
     * Importer une sauvegarde.
     *
     * Une sauvegarde de l'appli (format « memome », version 1). Chaque élément est fusionné comme
     * à la synchronisation : rien n'est doublé, la version la plus récente gagne.
     */
    public function import(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'format' => ['required', 'in:memome'],
            'version' => ['required', 'integer', 'in:1'],
            'categories' => ['sometimes', 'array'],
            'notes' => ['sometimes', 'array'],
            'budgets' => ['sometimes', 'array'],
            'lignes' => ['sometimes', 'array'],
            'dictionnaire' => ['sometimes', 'array'],
        ]);
        /** @var User $user */
        $user = $request->user();
        $resultat = $this->synchro->recevoir($user, array_intersect_key($donnees, array_flip(Listes::NOMS)));

        return response()->json([
            'acceptes' => $resultat['acceptes'],
            'gardes' => array_sum(array_map('count', $resultat['refuses'])),
            'invalides' => $resultat['invalides'],
        ]);
    }

    /**
     * Tout effacer.
     *
     * Efface toutes les notes, catégories, budgets et lignes du compte, sur le serveur puis sur
     * chaque appareil à sa prochaine synchronisation. Le compte et les appareils connectés restent.
     */
    public function effacer(Request $request): JsonResponse
    {
        $request->validate([
            /** Doit valoir true : l'effacement ne part pas par erreur. */
            'confirmer' => ['required', 'accepted'],
        ]);
        /** @var User $user */
        $user = $request->user();

        return response()->json(['generation' => $this->synchro->effacer($user)]);
    }
}
