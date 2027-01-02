<?php

namespace App\Http\Controllers;

use App\Models\AbonnementNotifications;
use App\Models\User;
use App\Rappels\Notifications;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * @tags Rappels
 */
final class RappelsController
{
    /**
     * Les services de notification des navigateurs : Chrome et Android (Google), Safari et iPhone
     * (Apple), Firefox (Mozilla), Edge (Microsoft). Le serveur n'envoie nulle part ailleurs.
     */
    private const SERVICES = '/^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|android\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)(:443)?\//i';

    public function __construct(private readonly Notifications $notifications) {}

    /**
     * Les rappels.
     *
     * L'e-mail du matin (oui ou non, et l'heure), et les notifications : la clé publique à donner
     * au navigateur, et si cet appareil est abonné.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json($this->etat($user, self::jeton($request)));
    }

    /**
     * Changer les rappels.
     *
     * L'e-mail du matin oui ou non, son heure (HH:MM) et le fuseau de l'appareil, pour que le matin
     * soit bien le tien.
     */
    public function modifier(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'email' => ['sometimes', 'boolean'],
            'heure' => ['sometimes', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'fuseau' => ['sometimes', 'string', Rule::in(timezone_identifiers_list())],
        ]);
        /** @var User $user */
        $user = $request->user();
        if (isset($donnees['fuseau'])) {
            $user->fuseau = $donnees['fuseau'];
        }
        $changes = array_intersect_key($donnees, array_flip(['email', 'heure']));
        if (isset($changes['heure']) && $changes['heure'] > now($user->fuseau)->format('H:i')) {
            // Une heure encore à venir aujourd'hui : le rappel du jour partira à cette heure-là.
            $changes['traiteLe'] = null;
        }
        $user->changerRappels($changes);

        return response()->json($this->etat($user, self::jeton($request)));
    }

    /**
     * Abonner cet appareil.
     *
     * L'abonnement donné par le navigateur (PushSubscription.toJSON()) : l'adresse du service de
     * notification et ses deux clés.
     */
    public function abonner(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'endpoint' => ['required', 'string', 'max:2000', 'regex:'.self::SERVICES],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
        ], [
            'endpoint.regex' => 'Ce service de notification n’est pas reconnu.',
        ]);
        /** @var User $user */
        $user = $request->user();
        AbonnementNotifications::query()->updateOrCreate(
            ['empreinte' => hash('sha256', $donnees['endpoint'])],
            [
                'user_id' => $user->id,
                'personal_access_token_id' => self::jeton($request),
                'endpoint' => $donnees['endpoint'],
                'p256dh' => $donnees['keys']['p256dh'],
                'auth' => $donnees['keys']['auth'],
            ],
        );

        return response()->json($this->etat($user, self::jeton($request)), 201);
    }

    /**
     * Désabonner cet appareil.
     */
    public function desabonner(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $endpoint = $request->input('endpoint');
        $user->abonnements()
            ->where(fn ($q) => is_string($endpoint)
                ? $q->where('empreinte', hash('sha256', $endpoint))
                : $q->where('personal_access_token_id', self::jeton($request)))
            ->delete();

        return response()->noContent();
    }

    /**
     * Notification d'essai.
     *
     * Une notification tout de suite, sur cet appareil seulement.
     */
    public function essai(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $abonnements = $user->abonnements()->where('personal_access_token_id', self::jeton($request))->get();
        $recues = $this->notifications->envoyer($user, [
            'titre' => 'Les notifications marchent',
            'corps' => 'Tu recevras ici les échéances du jour, chaque matin.',
            'adresse' => '/reglages/rappels',
        ], $abonnements);
        if ($recues === 0) {
            return response()->json(['message' => 'La notification n’est pas partie. Réactive les notifications sur cet appareil.'], 422);
        }

        return response()->json(['recues' => $recues]);
    }

    /** @return array<string, mixed> */
    private function etat(User $user, int $jeton): array
    {
        $rappels = $user->rappels();

        return [
            'email' => $rappels['email'],
            'heure' => $rappels['heure'],
            'fuseau' => $user->fuseau,
            'adresse' => $user->email,
            'notifications' => [
                'configurees' => Notifications::sontConfigurees(),
                'cle' => Notifications::sontConfigurees() ? config('memome.notifications.publique') : null,
                'abonne' => $user->abonnements()->where('personal_access_token_id', $jeton)->exists(),
                'appareils' => $user->abonnements()->count(),
            ],
        ];
    }

    /** L'appareil qui appelle : son jeton, auquel son abonnement est attaché. */
    private static function jeton(Request $request): int
    {
        /** @var User $user */
        $user = $request->user();

        return (int) $user->currentAccessToken()->getKey();
    }
}
