<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * L'abonnement d'un appareil aux notifications web : l'adresse où les envoyer et ses deux clés,
 * donnés par le navigateur (PushSubscription).
 *
 * @property int $id
 * @property int $user_id
 * @property int|null $personal_access_token_id
 * @property string $empreinte
 * @property string $endpoint
 * @property string $p256dh
 * @property string $auth
 */
class AbonnementNotifications extends Model
{
    protected $table = 'push_subscriptions';

    protected $guarded = [];

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
