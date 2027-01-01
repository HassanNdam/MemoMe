<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Un code de connexion et son lien, envoyés dans le même e-mail.
 *
 * @property int $id
 * @property int $user_id
 * @property string $code_hash
 * @property string $lien_hash
 * @property int $essais
 * @property Carbon $expire_le
 */
class LoginCode extends Model
{
    protected $guarded = [];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'essais' => 'integer',
            'expire_le' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function estExpire(): bool
    {
        return $this->expire_le->isPast();
    }
}
