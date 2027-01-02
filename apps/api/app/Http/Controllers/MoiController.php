<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @tags Compte
 */
final class MoiController
{
    /**
     * Mon compte.
     */
    public function moi(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'email' => $user->email,
            'prenom' => $user->prenom,
            'fuseau' => $user->fuseau,
            'generation' => $user->generation,
            'appareil' => $user->currentAccessToken()->getKey(),
        ]);
    }

    /**
     * Appareils connectés.
     *
     * Un jeton par appareil : celui-ci d'abord, puis du plus récemment utilisé au plus ancien.
     */
    public function appareils(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $actuelId = $user->currentAccessToken()->getKey();

        $appareils = $user->tokens()
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByDesc('last_used_at')
            ->orderByDesc('id')
            ->get()
            // Le jeton du raccourci iPhone n'est pas un appareil : il a sa place dans les sauvegardes.
            ->filter(fn (PersonalAccessToken $t) => $t->can('appareil'))
            ->sortByDesc(fn (PersonalAccessToken $t) => $t->getKey() === $actuelId)
            ->values()
            ->map(fn (PersonalAccessToken $t) => [
                'id' => $t->getKey(),
                'nom' => $t->name,
                'creeLe' => $t->created_at?->toIso8601ZuluString('millisecond'),
                'dernierUsage' => $t->last_used_at?->toIso8601ZuluString('millisecond'),
                'expireLe' => $t->expires_at?->toIso8601ZuluString('millisecond'),
                'actuel' => $t->getKey() === $actuelId,
            ]);

        return response()->json(['appareils' => $appareils]);
    }

    /**
     * Déconnecter un appareil.
     *
     * Pour un téléphone perdu : son jeton ne sert plus, il ne reçoit ni n'envoie plus rien.
     */
    public function deconnecterAppareil(Request $request, int $appareil): Response
    {
        /** @var User $user */
        $user = $request->user();
        $user->tokens()->whereKey($appareil)->firstOrFail()->delete();

        return response()->noContent();
    }
}
