<?php

use App\Sauvegardes\Coffre;

beforeEach(function () {
    config(['app.url' => 'https://memome.exemple.fr', 'memome.sauvegardes.cle' => Coffre::nouvelleCle()]);
});

it('donne un jeton qui ne sert qu’à récupérer la sauvegarde chiffrée pour iCloud Drive', function () {
    [, $pc] = appareil();
    $this->withToken($pc)->postJson('/api/v1/sync', ['notes' => [element('notes', ['titre' => 'Payer le loyer'])]])->assertOk();

    $raccourci = $this->withToken($pc)->postJson('/api/v1/raccourci')
        ->assertCreated()
        ->assertJsonPath('adresse', 'https://memome.exemple.fr/api/v1/export/ios')
        ->json('jeton');
    $this->app['auth']->forgetGuards();

    $reponse = $this->withToken($raccourci)->get('/api/v1/export/ios')->assertOk();
    expect($reponse->headers->get('Content-Type'))->toBe('application/octet-stream')
        ->and($reponse->headers->get('Content-Disposition'))->toMatch('/^attachment; filename="memome-\d{4}-\d{2}-\d{2}\.memome"$/')
        ->and($reponse->getContent())->not->toContain('loyer')
        ->and(json_decode(Coffre::depuisConfig()->dechiffrer($reponse->getContent()), true)['notes'][0]['titre'])->toBe('Payer le loyer');

    // Le reste lui est fermé.
    $this->app['auth']->forgetGuards();
    $this->withToken($raccourci)->getJson('/api/v1/sync')->assertForbidden()
        ->assertJsonPath('message', 'Ce jeton ne sert qu’au raccourci iPhone : il ne donne pas accès au reste.');
    $this->withToken($raccourci)->getJson('/api/v1/export')->assertForbidden();
    $this->withToken($raccourci)->postJson('/api/v1/raccourci')->assertForbidden();
});

it('range le raccourci à part des appareils, et le remplace ou le révoque', function () {
    [$user, $pc] = appareil();
    $premier = $this->withToken($pc)->postJson('/api/v1/raccourci')->json('jeton');
    $second = $this->withToken($pc)->postJson('/api/v1/raccourci')->json('jeton');

    $this->withToken($pc)->getJson('/api/v1/me/devices')->assertJsonCount(1, 'appareils');
    $this->withToken($pc)->getJson('/api/v1/backups')->assertJsonPath('raccourci.actif', true);
    $this->app['auth']->forgetGuards();
    $this->withToken($premier)->get('/api/v1/export/ios')->assertUnauthorized();
    $this->app['auth']->forgetGuards();
    $this->withToken($second)->get('/api/v1/export/ios')->assertOk();

    $this->app['auth']->forgetGuards();
    $this->withToken($pc)->deleteJson('/api/v1/raccourci')->assertNoContent();
    $this->app['auth']->forgetGuards();
    $this->withToken($second)->get('/api/v1/export/ios')->assertUnauthorized();
    expect($user->tokens()->count())->toBe(1);
});

it('dit au raccourci que la clé des sauvegardes manque', function () {
    config(['memome.sauvegardes.cle' => '']);
    [, $pc] = appareil();
    $raccourci = $this->withToken($pc)->postJson('/api/v1/raccourci')->json('jeton');
    $this->app['auth']->forgetGuards();

    $this->withToken($raccourci)->getJson('/api/v1/export/ios')->assertStatus(503)
        ->assertJsonPath('message', fn ($m) => str_contains($m, 'MEMOME_CLE_SAUVEGARDES'));
});

it('un appareil connecté peut aussi récupérer la sauvegarde chiffrée', function () {
    [, $pc] = appareil();

    $this->withToken($pc)->get('/api/v1/export/ios')->assertOk();
});
