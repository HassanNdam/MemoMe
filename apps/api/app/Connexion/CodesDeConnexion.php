<?php

namespace App\Connexion;

use App\Mail\CodeDeConnexion;
use App\Models\LoginCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\NewAccessToken;

/**
 * La connexion sans mot de passe (ADR-0006) : un e-mail avec un code à 6 chiffres et un lien,
 * valables 10 minutes, puis un jeton par appareil, valable un an.
 *
 * L'inscription est fermée : seule l'adresse du propriétaire (MEMOME_EMAIL) reçoit un code.
 */
final class CodesDeConnexion
{
    /**
     * Envoie un code à l'adresse, si c'est celle du propriétaire. Ne dit jamais si elle l'est.
     */
    public function envoyer(string $email): void
    {
        $email = Str::lower(trim($email));
        $proprietaire = (string) config('memome.proprietaire');
        if ($proprietaire === '') {
            Log::warning('Connexion demandée, mais MEMOME_EMAIL n’est pas réglé dans le .env.');

            return;
        }
        if (! hash_equals($proprietaire, $email)) {
            // Rien ne part, et la réponse ne le dit pas. Le journal, lui, le dit (adresse masquée) :
            // de quoi comprendre une faute de frappe, ou un MEMOME_EMAIL resté sur une autre adresse.
            Log::info('Code demandé pour une adresse qui n’est pas celle du compte (MEMOME_EMAIL) : '.self::masquer($email));

            return;
        }

        $user = $this->compte($proprietaire);
        // Un seul code valable à la fois : le dernier demandé.
        $user->codes()->delete();

        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $lien = Str::random(48);
        $minutes = (int) config('memome.code.minutes');
        $user->codes()->create([
            'code_hash' => Hash::make($code),
            'lien_hash' => hash('sha256', $lien),
            'expire_le' => now()->addMinutes($minutes),
        ]);

        // L'adresse de l'appli vient de la configuration, jamais de la requête : un lien ne peut
        // pas être détourné vers un autre site.
        $adresse = rtrim((string) config('app.url'), '/').'/connexion?lien='.$lien;
        Mail::to($proprietaire)->send(new CodeDeConnexion($code, $adresse, $minutes));
    }

    /**
     * Le compte, unique (ADR-0006). Si l'adresse du propriétaire a changé dans le .env, le compte
     * existant la prend : ses notes, ses budgets et ses appareils restent, au lieu d'un second
     * compte vide. S'il y en a déjà plusieurs (ce qui n'arrive que dans les tests), on n'en touche
     * aucun.
     */
    private function compte(string $proprietaire): User
    {
        $user = User::where('email', $proprietaire)->first();
        if ($user !== null) {
            return $user;
        }
        $seul = User::query()->count() === 1 ? User::query()->first() : null;
        if ($seul === null) {
            return User::create(['email' => $proprietaire]);
        }
        $seul->email = $proprietaire;
        $seul->email_verified_at = null;
        $seul->save();
        Log::info('Le compte prend la nouvelle adresse de MEMOME_EMAIL : '.self::masquer($proprietaire));

        return $seul;
    }

    /** « n•••@gmail.com » : assez pour reconnaître une adresse dans le journal, pas pour la lire. */
    private static function masquer(string $email): string
    {
        [$nom, $domaine] = array_pad(explode('@', $email, 2), 2, '');

        return mb_substr($nom, 0, 1).'•••@'.$domaine;
    }

    /**
     * Vérifie le code tapé (avec l'adresse) ou le lien touché, et ouvre la session de l'appareil.
     *
     * @throws ValidationException
     */
    public function verifier(?string $email, ?string $code, ?string $lien, string $appareil): NewAccessToken
    {
        $demande = $lien !== null ? $this->parLien($lien) : $this->parCode((string) $email, (string) $code);
        $user = $demande->user;
        $user->codes()->delete();
        if ($user->email_verified_at === null) {
            $user->email_verified_at = now();
            $user->save();
        }

        return $user->createToken($appareil, ['*'], now()->addDays((int) config('memome.jeton_jours')));
    }

    private function parLien(string $lien): LoginCode
    {
        $demande = LoginCode::with('user')->where('lien_hash', hash('sha256', $lien))->first();
        if ($demande === null || $demande->estExpire()) {
            throw ValidationException::withMessages([
                'lien' => 'Ce lien n’est plus valable. Demande un nouveau code.',
            ]);
        }

        return $demande;
    }

    private function parCode(string $email, string $code): LoginCode
    {
        $email = Str::lower(trim($email));
        $proprietaire = (string) config('memome.proprietaire');
        $demande = $proprietaire !== '' && hash_equals($proprietaire, $email)
            ? LoginCode::with('user')->whereRelation('user', 'email', $proprietaire)->latest('id')->first()
            : null;
        if ($demande === null || $demande->estExpire()) {
            throw ValidationException::withMessages([
                'code' => 'Ce code n’est plus valable. Demande un nouveau code.',
            ]);
        }
        if (Hash::check($code, $demande->code_hash)) {
            return $demande;
        }

        $demande->essais++;
        $restants = (int) config('memome.code.essais') - $demande->essais;
        if ($restants <= 0) {
            $demande->delete();
            throw ValidationException::withMessages([
                'code' => 'Trop d’essais. Demande un nouveau code.',
            ]);
        }
        $demande->save();
        throw ValidationException::withMessages([
            'code' => $restants === 1
                ? 'Code incorrect. Plus qu’un essai.'
                : "Code incorrect. Encore {$restants} essais.",
        ]);
    }
}
