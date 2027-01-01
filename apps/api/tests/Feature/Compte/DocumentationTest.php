<?php

use Illuminate\Support\Facades\URL;

it('ferme la documentation hors de ta session', function () {
    $this->app['env'] = 'production';

    $this->get('/docs/api')->assertForbidden();
    $this->get('/docs/api.json')->assertForbidden();
});

it('l’ouvre pour deux heures avec l’adresse signée donnée à ta session', function () {
    $this->app['env'] = 'production';
    [, $pc] = appareil();

    $adresse = $this->withToken($pc)->postJson('/api/v1/auth/docs')->assertOk()->json('adresse');
    expect($adresse)->toContain('/docs/ouvrir?')->toContain('signature=');

    $this->get($adresse)->assertRedirect('/docs/api');
    $this->get('/docs/api')->assertOk();
    $this->get('/docs/api.json')->assertOk()->assertJsonPath('info.title', 'API MemoMe');

    $this->travel(3)->hours();
    $this->get('/docs/api')->assertForbidden();
});

it('refuse une adresse signée modifiée ou expirée', function () {
    $adresse = URL::temporarySignedRoute('docs.ouvrir', now()->addMinutes(5));

    $this->get($adresse.'x')->assertForbidden();
    $this->travel(6)->minutes();
    $this->get($adresse)->assertForbidden();
});

it('documente chaque route, avec le jeton d’appareil', function () {
    $this->app['env'] = 'local';
    $doc = $this->get('/docs/api.json')->assertOk()->json();

    expect(array_keys($doc['paths']))->toContain('/auth/code', '/auth/verify', '/sync', '/export', '/import', '/donnees', '/me/devices')
        ->and($doc['components']['securitySchemes'] ?? [])->toHaveKey('http');
});
