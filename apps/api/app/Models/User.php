<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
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

    /** @return HasMany<Backup, $this> */
    public function backups(): HasMany
    {
        return $this->hasMany(Backup::class);
    }

    /** @return HasOne<CompteGoogle, $this> */
    public function compteGoogle(): HasOne
    {
        return $this->hasOne(CompteGoogle::class);
    }

    /** @return HasMany<AbonnementNotifications, $this> */
    public function abonnements(): HasMany
    {
        return $this->hasMany(AbonnementNotifications::class);
    }

    /**
     * Les rappels du matin : e-mail oui ou non, heure (HH:MM, heure du compte) et dernier jour
     * traité, pour n'envoyer qu'une fois par jour.
     *
     * @return array{email: bool, heure: string, traiteLe: string|null}
     */
    public function rappels(): array
    {
        $r = $this->reglages['rappels'] ?? [];

        return [
            'email' => (bool) ($r['email'] ?? true),
            'heure' => is_string($r['heure'] ?? null) ? $r['heure'] : (string) config('memome.rappels.heure'),
            'traiteLe' => is_string($r['traiteLe'] ?? null) ? $r['traiteLe'] : null,
        ];
    }

    /** @param  array{email?: bool, heure?: string, traiteLe?: string|null}  $changes */
    public function changerRappels(array $changes): void
    {
        $reglages = $this->reglages ?? [];
        $reglages['rappels'] = array_merge($this->rappels(), $changes);
        $this->reglages = $reglages;
        $this->save();
    }
}
