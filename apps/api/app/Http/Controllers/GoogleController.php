<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Sauvegardes\GoogleDrive;
use App\Sauvegardes\LienGoogleRefuse;
use App\Sauvegardes\SauvegardeImpossible;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

/**
 * @tags Sauvegardes
 */
final class GoogleController
{
    public function __construct(private readonly GoogleDrive $drive) {}

    /**
     * Relier Google Drive.
     *
     * L'adresse de la page de Google où donner son accord, valable 15 minutes. Google revient
     * ensuite sur GET /google/retour, puis sur l'écran des sauvegardes de l'appli.
     */
    public function autoriser(Request $request): JsonResponse
    {
        if (! $this->drive->estConfigure()) {
            return response()->json([
                'message' => 'Google Drive n’est pas encore réglé sur le serveur (MEMOME_GOOGLE_CLIENT_ID dans le .env).',
            ], 409);
        }
        /** @var User $user */
        $user = $request->user();

        return response()->json(['adresse' => $this->drive->adresseAutorisation($user)]);
    }

    /**
     * Retour de Google.
     *
     * Appelé par Google après l'accord, jamais par l'appli : enregistre l'accès, crée le dossier
     * « MemoMe » dans le Drive, puis renvoie vers l'écran des sauvegardes avec le résultat.
     *
     * @unauthenticated
     */
    public function retour(Request $request): RedirectResponse
    {
        $ecran = rtrim((string) config('app.url'), '/').'/reglages/sauvegardes';
        if ($request->query('error') !== null) {
            return redirect()->away("{$ecran}?google=refuse");
        }
        try {
            $this->drive->relier((string) $request->query('code', ''), (string) $request->query('state', ''));
        } catch (LienGoogleRefuse $e) {
            if ($e->raison === 'echec') {
                Log::warning('Google Drive non relié : '.$e->getMessage());
            }

            return redirect()->away("{$ecran}?google={$e->raison}");
        } catch (SauvegardeImpossible $e) {
            Log::warning('Google Drive non relié : '.$e->getMessage());

            return redirect()->away("{$ecran}?google=echec");
        }

        return redirect()->away("{$ecran}?google=relie");
    }

    /**
     * Délier Google Drive.
     *
     * Plus rien ne part dans le Drive, et l'accès est retiré chez Google. Les fichiers déjà
     * envoyés restent dans le dossier MemoMe.
     */
    public function delier(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $this->drive->delier($user);

        return response()->noContent();
    }
}
