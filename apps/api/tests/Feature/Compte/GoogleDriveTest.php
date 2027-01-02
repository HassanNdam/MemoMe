<?php

use App\Mail\SauvegardeEchouee;
use App\Models\Backup;
use App\Models\CompteGoogle;
use App\Models\User;
use App\Sauvegardes\Coffre;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    config([
        'app.url' => 'https://memome.exemple.fr',
        'memome.sauvegardes.cle' => Coffre::nouvelleCle(),
        'memome.google.client_id' => 'id-client.apps.googleusercontent.com',
        'memome.google.client_secret' => 'secret-client',
        'memome.google.retour' => 'https://memome.exemple.fr/api/v1/google/retour',
    ]);
    Storage::fake('local');
    Mail::fake();
    Http::preventStrayRequests();
});

/** Google qui accepte tout : jetons, compte, dossier, envoi, liste vide. */
function googleQuiAccepte(array $autres = []): void
{
    Http::fake($autres + [
        'oauth2.googleapis.com/token' => Http::response([
            'access_token' => 'acces-1h', 'refresh_token' => 'renouvellement-durable',
            'scope' => 'https://www.googleapis.com/auth/drive.file', 'expires_in' => 3599,
        ]),
        'www.googleapis.com/drive/v3/about*' => Http::response(['user' => ['emailAddress' => 'moi@gmail.com']]),
        'www.googleapis.com/drive/v3/files?fields=id' => Http::response(['id' => 'dossier-memome']),
        'www.googleapis.com/upload/drive/v3/files*' => Http::response(['id' => 'fichier-1']),
        'www.googleapis.com/drive/v3/files?*' => Http::response(['files' => []]),
        'www.googleapis.com/drive/v3/files/*' => Http::response(['id' => 'fichier', 'trashed' => true]),
        'oauth2.googleapis.com/revoke' => Http::response(),
    ]);
}

/** L'état (state) que l'adresse d'autorisation donne à Google. */
function etatGoogle(string $jeton, $test): string
{
    $adresse = $test->withToken($jeton)->postJson('/api/v1/google')->assertOk()->json('adresse');
    parse_str((string) parse_url($adresse, PHP_URL_QUERY), $parametres);

    return $parametres['state'];
}

it('ne propose pas Google Drive tant que le serveur n’est pas réglé', function () {
    config(['memome.google.client_id' => '']);
    [, $pc] = appareil();

    $this->withToken($pc)->postJson('/api/v1/google')->assertStatus(409)
        ->assertJsonPath('message', fn ($m) => str_contains($m, 'MEMOME_GOOGLE_CLIENT_ID'));
    $this->withToken($pc)->getJson('/api/v1/backups')->assertJsonPath('google.configure', false);
});

it('demande à Google l’accès aux seuls fichiers de MemoMe, sans limite de durée', function () {
    [, $pc] = appareil();

    $adresse = $this->withToken($pc)->postJson('/api/v1/google')->assertOk()->json('adresse');
    parse_str((string) parse_url($adresse, PHP_URL_QUERY), $p);

    expect($adresse)->toStartWith('https://accounts.google.com/o/oauth2/v2/auth?')
        ->and($p)->toMatchArray([
            'client_id' => 'id-client.apps.googleusercontent.com',
            'redirect_uri' => 'https://memome.exemple.fr/api/v1/google/retour',
            'response_type' => 'code',
            'scope' => 'https://www.googleapis.com/auth/drive.file',
            'access_type' => 'offline',
            'prompt' => 'consent',
        ])
        ->and($p['state'])->not->toBeEmpty();
});

it('relie Google Drive au retour de Google et crée le dossier MemoMe', function () {
    googleQuiAccepte();
    [$user, $pc] = appareil();
    $etat = etatGoogle($pc, $this);

    $this->get('/api/v1/google/retour?code=code-google&state='.urlencode($etat))
        ->assertRedirect('https://memome.exemple.fr/reglages/sauvegardes?google=relie');

    $compte = CompteGoogle::sole();
    expect($compte->only(['user_id', 'email', 'dossier_id', 'jeton']))->toBe([
        'user_id' => $user->id, 'email' => 'moi@gmail.com', 'dossier_id' => 'dossier-memome', 'jeton' => 'renouvellement-durable',
    ])->and(DB::table('google_accounts')->value('jeton'))->not->toContain('renouvellement');
    Http::assertSent(fn (Request $r) => $r->url() === 'https://oauth2.googleapis.com/token'
        && $r['code'] === 'code-google' && $r['grant_type'] === 'authorization_code'
        && $r['redirect_uri'] === 'https://memome.exemple.fr/api/v1/google/retour');
    Http::assertSent(fn (Request $r) => str_contains($r->url(), 'drive/v3/files?fields=id')
        && $r['name'] === 'MemoMe' && $r['mimeType'] === 'application/vnd.google-apps.folder');
    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->getJson('/api/v1/backups')
        ->assertJsonPath('google', ['configure' => true, 'relie' => true, 'email' => 'moi@gmail.com', 'dossier' => 'MemoMe', 'erreur' => null]);
});

it('revient dans l’appli avec la raison quand Google ne relie pas', function () {
    googleQuiAccepte([
        'oauth2.googleapis.com/token' => Http::response(['access_token' => 'a', 'refresh_token' => 'r', 'scope' => 'openid']),
    ]);
    [, $pc] = appareil();
    $etat = etatGoogle($pc, $this);
    $ecran = 'https://memome.exemple.fr/reglages/sauvegardes?google=';

    $this->get('/api/v1/google/retour?error=access_denied&state='.urlencode($etat))->assertRedirect($ecran.'refuse');
    $this->get('/api/v1/google/retour?code=c&state=faux')->assertRedirect($ecran.'expire');
    $this->get('/api/v1/google/retour?code=c&state='.urlencode($etat))->assertRedirect($ecran.'portee');
    $this->travel(16)->minutes();
    $this->get('/api/v1/google/retour?code=c&state='.urlencode($etat))->assertRedirect($ecran.'expire');

    expect(CompteGoogle::count())->toBe(0);
});

/** Google Drive relié au compte, sans passer par l'écran de Google. */
function driveRelie(User $user, string $dossier = 'dossier-memome'): CompteGoogle
{
    return CompteGoogle::create(['user_id' => $user->id, 'email' => 'moi@gmail.com', 'jeton' => 'renouvellement-durable', 'dossier_id' => $dossier]);
}

it('envoie la sauvegarde de nuit dans le dossier MemoMe et n’y garde que les 30 dernières', function () {
    $fichiers = array_map(fn ($i) => ['id' => "ancien-{$i}"], range(1, 32));
    googleQuiAccepte(['www.googleapis.com/drive/v3/files?*' => Http::response(['files' => $fichiers])]);
    [$user] = appareil();
    driveRelie($user);

    $this->travelTo(now('Europe/Paris')->setTime(3, 1));
    $this->artisan('memome:sauvegarder --si-besoin')->assertSuccessful();

    $backup = Backup::sole();
    expect($backup->only(['serveur', 'google', 'erreur']))->toBe(['serveur' => 'ok', 'google' => 'ok', 'erreur' => null]);
    Http::assertSent(fn (Request $r) => str_starts_with($r->url(), 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart')
        && $r->hasHeader('Authorization', 'Bearer acces-1h')
        && str_contains($r->body(), '"name":"'.$backup->fichier.'","parents":["dossier-memome"]')
        && str_contains($r->body(), '"format":"memome-chiffre"'));
    // Les deux plus anciennes partent à la corbeille du Drive.
    Http::assertSent(fn (Request $r) => $r->method() === 'PATCH' && str_ends_with($r->url(), '/files/ancien-31') && $r['trashed'] === true);
    Http::assertSent(fn (Request $r) => $r->method() === 'PATCH' && str_ends_with($r->url(), '/files/ancien-32'));
    Http::assertNotSent(fn (Request $r) => $r->method() === 'PATCH' && str_ends_with($r->url(), '/files/ancien-30'));
    Mail::assertNothingSent();
});

it('recrée le dossier MemoMe s’il a été supprimé du Drive', function () {
    Http::fake([
        'oauth2.googleapis.com/token' => Http::response(['access_token' => 'acces-1h']),
        'www.googleapis.com/upload/drive/v3/files*' => Http::sequence()->push(['error' => ['message' => 'File not found']], 404)->push(['id' => 'f']),
        'www.googleapis.com/drive/v3/files?fields=id' => Http::response(['id' => 'nouveau-dossier']),
        'www.googleapis.com/drive/v3/files?*' => Http::response(['files' => []]),
    ]);
    [$user, $pc] = appareil();
    driveRelie($user, 'dossier-supprime');

    $this->withToken($pc)->postJson('/api/v1/backups')->assertCreated()->assertJsonPath('google', 'ok');

    expect(CompteGoogle::sole()->dossier_id)->toBe('nouveau-dossier');
});

it('prévient quand Google a retiré l’accès, sans perdre la copie du serveur', function () {
    Http::fake(['oauth2.googleapis.com/token' => Http::response(['error' => 'invalid_grant'], 400)]);
    [$user, $pc] = appareil();
    driveRelie($user);

    $this->travelTo(now('Europe/Paris')->setTime(4, 0));
    $this->artisan('memome:sauvegarder --si-besoin')->assertFailed();

    $backup = Backup::sole();
    expect($backup->serveur)->toBe('ok')
        ->and($backup->google)->toBe('echec')
        ->and($backup->erreur)->toStartWith('Google Drive : Google a retiré l’accès')
        ->and(Storage::disk('local')->exists('sauvegardes/'.$backup->fichier))->toBeTrue();
    Mail::assertSent(SauvegardeEchouee::class, fn (SauvegardeEchouee $m) => $m->envelope()->subject === 'Sauvegarde de cette nuit : pas dans Google Drive');
    $this->withToken($pc)->getJson('/api/v1/backups')
        ->assertJsonPath('google.erreur', fn ($e) => str_contains($e, 'relie-le à nouveau'));
});

it('délie Google Drive et retire l’accès chez Google', function () {
    googleQuiAccepte();
    [$user, $pc] = appareil();
    driveRelie($user);

    $this->withToken($pc)->deleteJson('/api/v1/google')->assertNoContent();

    expect(CompteGoogle::count())->toBe(0);
    Http::assertSent(fn (Request $r) => $r->url() === 'https://oauth2.googleapis.com/revoke' && $r['token'] === 'renouvellement-durable');
    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->postJson('/api/v1/backups')->assertCreated()->assertJsonPath('google', null);
});
