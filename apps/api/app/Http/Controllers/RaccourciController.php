<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Sauvegardes\SauvegardeImpossible;
use App\Sauvegardes\Sauvegardes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * @tags Sauvegardes
 */
final class RaccourciController
{
    /**
     * Créer le jeton du raccourci iPhone.
     *
     * Un jeton qui ne sert qu'à GET /export/ios, pour l'appli Raccourcis de l'iPhone qui enregistre
     * chaque soir une sauvegarde dans iCloud Drive. Il n'est montré qu'une fois ; en créer un
     * nouveau remplace l'ancien.
     */
    public function creer(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        SauvegardesController::raccourci($user)?->delete();
        $jeton = $user->createToken('Raccourci iPhone (iCloud Drive)', [SauvegardesController::CAPACITE_RACCOURCI]);

        return response()->json([
            'jeton' => $jeton->plainTextToken,
            'adresse' => rtrim((string) config('app.url'), '/').'/api/v1/export/ios',
        ], 201);
    }

    /**
     * Révoquer le jeton du raccourci.
     *
     * Le raccourci ne récupère plus rien ; les copies déjà dans iCloud Drive restent.
     */
    public function revoquer(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        SauvegardesController::raccourci($user)?->delete();

        return response()->noContent();
    }

    /**
     * Sauvegarde pour iCloud Drive.
     *
     * Une sauvegarde chiffrée toute fraîche, en fichier (.memome), pour le raccourci iPhone. Le
     * jeton du raccourci va dans l'en-tête Authorization (« Bearer … »), jamais dans l'adresse.
     */
    public function export(Request $request, Sauvegardes $sauvegardes): Response|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        try {
            ['contenu' => $contenu] = $sauvegardes->chiffrer($user);
        } catch (SauvegardeImpossible $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }
        $jour = now($user->fuseau)->format('Y-m-d');

        return response($contenu, 200, [
            'Content-Type' => 'application/octet-stream',
            'Content-Disposition' => "attachment; filename=\"memome-{$jour}.memome\"",
            'Cache-Control' => 'no-store',
        ]);
    }
}
