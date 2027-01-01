<?php

namespace App\Http\Controllers;

use App\Connexion\CodesDeConnexion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @tags Connexion
 */
final class ConnexionController
{
    public function __construct(private readonly CodesDeConnexion $codes) {}

    /**
     * Recevoir un code.
     *
     * Envoie un e-mail avec un code à 6 chiffres et un lien, valables 10 minutes, seulement à
     * l'adresse du propriétaire. La réponse est la même pour toute adresse. 5 demandes par 15 minutes.
     *
     * @unauthenticated
     */
    public function code(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'email' => ['required', 'string', 'email', 'max:191'],
        ]);
        $this->codes->envoyer($donnees['email']);

        return response()->json([
            'message' => 'Si cette adresse est la tienne, un e-mail vient de partir.',
        ], 202);
    }

    /**
     * Se connecter.
     *
     * Avec le code reçu (et l'adresse) ou avec le lien de l'e-mail. Ouvre la session de l'appareil
     * pour un an et renvoie son jeton, à passer ensuite en « Authorization: Bearer … ».
     *
     * @unauthenticated
     */
    public function verifier(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'lien' => ['required_without:code', 'nullable', 'string', 'max:100'],
            'email' => ['required_with:code', 'nullable', 'string', 'max:191'],
            'code' => ['required_without:lien', 'nullable', 'string', 'regex:/^\d{6}$/'],
            /** Le nom de l'appareil, affiché dans « Appareils connectés ». */
            'appareil' => ['nullable', 'string', 'max:60'],
        ]);
        $jeton = $this->codes->verifier(
            $donnees['email'] ?? null,
            $donnees['code'] ?? null,
            $donnees['lien'] ?? null,
            trim((string) ($donnees['appareil'] ?? '')) ?: 'Appareil',
        );
        $user = $jeton->accessToken->tokenable;

        return response()->json([
            'jeton' => $jeton->plainTextToken,
            'appareil' => [
                'id' => $jeton->accessToken->getKey(),
                'nom' => $jeton->accessToken->name,
            ],
            'compte' => [
                'email' => $user?->getAttribute('email'),
                'prenom' => $user?->getAttribute('prenom'),
            ],
        ]);
    }

    /**
     * Se déconnecter.
     *
     * Ferme la session de cet appareil : son jeton ne sert plus.
     */
    public function deconnecter(Request $request): Response
    {
        $jeton = $request->user()?->currentAccessToken();
        if ($jeton instanceof PersonalAccessToken) {
            $jeton->delete();
        }

        return response()->noContent();
    }

    /**
     * Ouvrir la documentation de l'API.
     *
     * Renvoie une adresse valable 5 minutes qui ouvre la documentation dans le navigateur, pour
     * deux heures. La documentation reste ainsi réservée à ta session.
     */
    public function documentation(): JsonResponse
    {
        return response()->json([
            'adresse' => URL::temporarySignedRoute('docs.ouvrir', now()->addMinutes(5)),
        ]);
    }
}
