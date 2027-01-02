<?php

namespace App\Sauvegardes;

use App\Models\CompteGoogle;
use App\Models\User;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * L'envoi des sauvegardes dans Google Drive (ADR-09), par l'API REST de Google, sans bibliothèque :
 * une autorisation une fois (OAuth, accès « drive.file » : MemoMe ne voit que les fichiers qu'il a
 * créés), puis chaque nuit un fichier dans le dossier « MemoMe », dont on garde les 30 derniers.
 */
final class GoogleDrive
{
    private const AUTORISATION = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const JETON = 'https://oauth2.googleapis.com/token';

    private const REVOCATION = 'https://oauth2.googleapis.com/revoke';

    private const API = 'https://www.googleapis.com/drive/v3';

    private const ENVOI = 'https://www.googleapis.com/upload/drive/v3/files';

    public const PORTEE = 'https://www.googleapis.com/auth/drive.file';

    private const DOSSIER = 'application/vnd.google-apps.folder';

    /** Le projet Google Cloud est déclaré dans le .env du serveur. */
    public function estConfigure(): bool
    {
        return config('memome.google.client_id') !== '' && config('memome.google.client_secret') !== '';
    }

    /**
     * L'adresse de la page de Google où le propriétaire donne son accord. `state` dit à qui revient
     * l'accord et expire en 15 minutes : un retour de Google ne peut pas être rejoué ni détourné.
     */
    public function adresseAutorisation(User $user): string
    {
        $etat = Crypt::encryptString((string) json_encode([
            'compte' => $user->id,
            'expire' => now()->addMinutes(15)->getTimestamp(),
            'nonce' => Str::random(16),
        ]));

        return self::AUTORISATION.'?'.http_build_query([
            'client_id' => config('memome.google.client_id'),
            'redirect_uri' => config('memome.google.retour'),
            'response_type' => 'code',
            'scope' => self::PORTEE,
            // « offline » et « consent » : Google donne un jeton de renouvellement, pour envoyer
            // chaque nuit sans que personne ne soit là.
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $etat,
        ]);
    }

    /**
     * Le retour de Google : le code contre un jeton durable, puis le dossier « MemoMe » créé dans
     * le Drive. Relier à nouveau remplace le lien précédent.
     */
    public function relier(string $code, string $etat): CompteGoogle
    {
        $user = $this->lireEtat($etat);
        $reponse = Http::asForm()->post(self::JETON, [
            'code' => $code,
            'client_id' => config('memome.google.client_id'),
            'client_secret' => config('memome.google.client_secret'),
            'redirect_uri' => config('memome.google.retour'),
            'grant_type' => 'authorization_code',
        ]);
        if ($reponse->failed() || ! is_string($reponse->json('access_token'))) {
            throw new LienGoogleRefuse('echec', 'Google a refusé l’autorisation ('.($reponse->json('error') ?? $reponse->status()).').');
        }
        // Sur l'écran de Google, l'accès au Drive est une case : décochée, MemoMe ne peut rien envoyer.
        if (! in_array(self::PORTEE, explode(' ', (string) $reponse->json('scope')), true)) {
            throw new LienGoogleRefuse('portee');
        }
        $renouvellement = $reponse->json('refresh_token');
        if (! is_string($renouvellement) || $renouvellement === '') {
            throw new LienGoogleRefuse('echec', 'Google n’a pas donné d’accès durable.');
        }
        $acces = (string) $reponse->json('access_token');
        $email = $this->api($acces)->get(self::API.'/about', ['fields' => 'user(emailAddress)'])->json('user.emailAddress');

        return CompteGoogle::query()->updateOrCreate(['user_id' => $user->id], [
            'email' => is_string($email) ? $email : null,
            'jeton' => $renouvellement,
            'dossier_id' => $this->creerDossier($acces),
            'erreur' => null,
        ]);
    }

    /** Délie Google Drive : l'accès est retiré chez Google aussi. Les fichiers déjà envoyés restent. */
    public function delier(User $user): void
    {
        $compte = $user->compteGoogle;
        if ($compte === null) {
            return;
        }
        try {
            Http::asForm()->timeout(10)->post(self::REVOCATION, ['token' => $compte->jeton]);
        } catch (Throwable) {
            // Google injoignable : le jeton est oublié ici, il expirera seul chez Google.
        }
        $compte->delete();
    }

    /**
     * Envoie un fichier dans le dossier « MemoMe », puis ne garde que les 30 derniers. Un dossier
     * supprimé entre-temps est recréé. L'erreur est gardée pour l'écran des réglages.
     */
    public function envoyer(CompteGoogle $compte, string $nom, string $contenu): void
    {
        try {
            $acces = $this->acces($compte);
            $dossier = $compte->dossier_id ?? $this->creerDossier($acces);
            if (! $this->televerser($acces, $dossier, $nom, $contenu)) {
                $dossier = $this->creerDossier($acces);
                if (! $this->televerser($acces, $dossier, $nom, $contenu)) {
                    throw new SauvegardeImpossible('Le dossier MemoMe est introuvable dans ton Drive.');
                }
            }
            $compte->forceFill(['dossier_id' => $dossier, 'erreur' => null])->save();
            $this->elaguer($acces, $dossier);
        } catch (Throwable $e) {
            if (! $e instanceof SauvegardeImpossible) {
                report($e);
            }
            $message = $e instanceof SauvegardeImpossible ? $e->getMessage() : 'Google Drive ne répond pas.';
            $compte->forceFill(['erreur' => $message])->save();
            throw new SauvegardeImpossible($message, 0, $e);
        }
    }

    /** Un jeton d'accès d'une heure, à partir du jeton durable. */
    private function acces(CompteGoogle $compte): string
    {
        $reponse = Http::asForm()->timeout(20)->post(self::JETON, [
            'client_id' => config('memome.google.client_id'),
            'client_secret' => config('memome.google.client_secret'),
            'refresh_token' => $compte->jeton,
            'grant_type' => 'refresh_token',
        ]);
        if ($reponse->json('error') === 'invalid_grant') {
            throw new SauvegardeImpossible('Google a retiré l’accès de MemoMe à ton Drive (accès retiré, ou appli Google encore « en test ») : relie-le à nouveau dans Réglages, Sauvegardes.');
        }
        if ($reponse->failed() || ! is_string($reponse->json('access_token'))) {
            throw new SauvegardeImpossible('Google ne donne pas d’accès au Drive (erreur '.$reponse->status().').');
        }

        return (string) $reponse->json('access_token');
    }

    /** false si le dossier n'existe plus (supprimé dans le Drive). */
    private function televerser(string $acces, string $dossier, string $nom, string $contenu): bool
    {
        $limite = 'memome-'.Str::random(24);
        $description = (string) json_encode(['name' => $nom, 'parents' => [$dossier], 'mimeType' => 'application/octet-stream']);
        $corps = "--{$limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{$description}\r\n"
            ."--{$limite}\r\nContent-Type: application/octet-stream\r\n\r\n{$contenu}\r\n--{$limite}--";
        $reponse = $this->api($acces)
            ->withBody($corps, "multipart/related; boundary={$limite}")
            ->post(self::ENVOI.'?uploadType=multipart&fields=id');
        if ($reponse->status() === 404) {
            return false;
        }
        $this->verifier($reponse, 'L’envoi dans Google Drive a échoué');

        return true;
    }

    private function creerDossier(string $acces): string
    {
        $reponse = $this->api($acces)->post(self::API.'/files?fields=id', [
            'name' => config('memome.google.dossier'),
            'mimeType' => self::DOSSIER,
        ]);
        $this->verifier($reponse, 'Le dossier MemoMe n’a pas pu être créé dans ton Drive');

        return (string) $reponse->json('id');
    }

    /**
     * Les fichiers du dossier au-delà des 30 plus récents partent à la corbeille du Drive. Un échec
     * ici n'annule pas l'envoi : le ménage se refera la nuit suivante.
     */
    private function elaguer(string $acces, string $dossier): void
    {
        try {
            $this->trier($acces, $dossier);
        } catch (Throwable $e) {
            Log::warning('Ménage du dossier MemoMe dans Google Drive impossible : '.$e->getMessage());
        }
    }

    private function trier(string $acces, string $dossier): void
    {
        $fichiers = $this->api($acces)->get(self::API.'/files', [
            'q' => "'{$dossier}' in parents and trashed = false and mimeType != '".self::DOSSIER."'",
            'orderBy' => 'createdTime desc',
            'fields' => 'files(id)',
            'pageSize' => 100,
        ])->json('files');
        if (! is_array($fichiers)) {
            return;
        }
        foreach (array_slice($fichiers, (int) config('memome.google.copies')) as $fichier) {
            $this->api($acces)->patch(self::API.'/files/'.$fichier['id'], ['trashed' => true]);
        }
    }

    private function verifier(Response $reponse, string $quoi): void
    {
        if ($reponse->failed()) {
            $raison = $reponse->json('error.message');
            throw new SauvegardeImpossible($quoi.(is_string($raison) ? " : {$raison}" : " (erreur {$reponse->status()})").'.');
        }
    }

    private function api(string $acces): PendingRequest
    {
        return Http::withToken($acces)->acceptJson()->timeout(60);
    }

    private function lireEtat(string $etat): User
    {
        try {
            $lu = json_decode(Crypt::decryptString($etat), true, flags: JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            throw new LienGoogleRefuse('expire');
        }
        $user = is_array($lu) && ($lu['expire'] ?? 0) > now()->getTimestamp()
            ? User::query()->find($lu['compte'] ?? 0)
            : null;
        if (! $user instanceof User) {
            throw new LienGoogleRefuse('expire');
        }

        return $user;
    }
}
