<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Google Drive relié au compte. Le jeton de renouvellement est chiffré avec la clé de l'appli.
 *
 * @property int $id
 * @property int $user_id
 * @property string|null $email
 * @property string $jeton
 * @property string|null $dossier_id
 * @property string|null $erreur
 * @property Carbon $created_at
 */
class CompteGoogle extends Model
{
    protected $table = 'google_accounts';

    protected $guarded = [];

    protected $hidden = ['jeton'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'jeton' => 'encrypted',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
