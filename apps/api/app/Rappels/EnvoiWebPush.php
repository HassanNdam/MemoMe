<?php

namespace App\Rappels;

use App\Models\AbonnementNotifications;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

/**
 * Les notifications web (Web Push, RFC 8030 et 8291), signées avec la paire de clés VAPID du .env.
 * L'iPhone les reçoit quand MemoMe est installé sur l'écran d'accueil (iOS 16.4 et plus).
 */
final class EnvoiWebPush implements EnvoiNotifications
{
    private ?WebPush $webPush = null;

    public function envoyer(AbonnementNotifications $abonnement, array $message): string
    {
        try {
            return $this->envoyerA($abonnement, $message);
        } catch (Throwable $e) {
            // Sous Windows (Laragon), OpenSSL demande OPENSSL_CONF pour chiffrer le message.
            Log::warning('Notification non envoyée : '.$e->getMessage());

            return 'echec';
        }
    }

    /** @param  array{titre: string, corps: string, adresse: string}  $message */
    private function envoyerA(AbonnementNotifications $abonnement, array $message): string
    {
        $rapport = $this->client()->sendOneNotification(
            Subscription::create([
                'endpoint' => $abonnement->endpoint,
                'keys' => ['p256dh' => $abonnement->p256dh, 'auth' => $abonnement->auth],
                'contentEncoding' => 'aes128gcm',
            ]),
            (string) json_encode($message, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        );
        if ($rapport->isSuccess()) {
            return 'ok';
        }
        if ($rapport->isSubscriptionExpired()) {
            return 'expire';
        }
        Log::warning('Notification non envoyée : '.$rapport->getReason());

        return 'echec';
    }

    private function client(): WebPush
    {
        if ($this->webPush === null) {
            $this->webPush = new WebPush([
                'VAPID' => [
                    'subject' => rtrim((string) config('app.url'), '/'),
                    'publicKey' => config('memome.notifications.publique'),
                    'privateKey' => config('memome.notifications.privee'),
                ],
            ], [
                // Un appareil éteint la reçoit en se rallumant, jusqu'à 12 heures après.
                'TTL' => 12 * 3600,
                'urgency' => 'normal',
            ]);
        }

        return $this->webPush;
    }
}
