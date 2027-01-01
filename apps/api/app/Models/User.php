<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * Le compte, unique : celui du propriétaire (ADR-0006). Pas de mot de passe : un code par e-mail,
 * puis un jeton par appareil.
 *
 * @property int $id
 * @property string $email
 * @property string|null $prenom
 * @property string $fuseau
 * @property array<string, mixed>|null $reglages
 * @property int $revision La dernière écriture reçue, numérotée : le curseur de GET /sync.
 * @property int $generation Change quand tout est effacé : chaque appareil efface alors aussi.
 */
#[Fillable(['email', 'prenom', 'fuseau'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /** @var array<string, mixed> */
    protected $attributes = [
        'fuseau' => 'Europe/Paris',
        'revision' => 0,
        'generation' => 1,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'reglages' => 'array',
            'revision' => 'integer',
            'generation' => 'integer',
        ];
    }

    /** @return HasMany<LoginCode, $this> */
    public function codes(): HasMany
    {
        return $this->hasMany(LoginCode::class);
    }
}
