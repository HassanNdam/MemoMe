<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Une sauvegarde du compte : son fichier chiffré sur le serveur, et ce qu'elle est devenue.
 *
 * @property int $id
 * @property int $user_id
 * @property string $declenchee nuit, manuelle ou restauration
 * @property string|null $fichier
 * @property int|null $taille
 * @property int|null $elements
 * @property string $serveur ok ou echec
 * @property string|null $google ok, echec, ou null si Google Drive n'est pas relié
 * @property string|null $erreur
 * @property Carbon $created_at
 */
class Backup extends Model
{
    protected $guarded = [];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'taille' => 'integer',
            'elements' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function estSurLeServeur(): bool
    {
        return $this->serveur === 'ok' && $this->fichier !== null;
    }
}
