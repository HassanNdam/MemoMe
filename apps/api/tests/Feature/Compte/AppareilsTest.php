<?php

use App\Models\User;

it('liste les appareils connectés, celui-ci en premier', function () {
    [$user, $pc] = appareil(nom: 'PC · Edge');
    [, $iphone] = appareil($user, 'iPhone · Safari');
    $user->createToken('Ancien', ['*'], now()->subDay());

    $this->withToken($iphone)->getJson('/api/v1/me')->assertOk();
    $this->app['auth']->forgetGuards();
    $reponse = $this->withToken($pc)->getJson('/api/v1/me/devices')->assertOk();

    expect(collect($reponse->json('appareils'))->map(fn ($a) => [$a['nom'], $a['actuel']])->all())
        ->toBe([['PC · Edge', true], ['iPhone · Safari', false]]);
    expect($reponse->json('appareils.0.expireLe'))->toMatch('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/');
});

it('déconnecte à distance un téléphone perdu', function () {
    [$user, $pc] = appareil();
    [, $iphone] = appareil($user, 'iPhone · Safari');
    $id = $user->tokens()->where('name', 'iPhone · Safari')->value('id');

    $this->withToken($pc)->deleteJson("/api/v1/me/devices/{$id}")->assertNoContent();

    $this->app['auth']->forgetGuards();
    $this->withToken($iphone)->getJson('/api/v1/sync')->assertUnauthorized();
    expect($user->tokens()->count())->toBe(1);
});

it('ne touche pas aux appareils d’un autre compte', function () {
    [, $pc] = appareil();
    [$autre] = appareil(User::factory()->create(), 'Inconnu');
    $id = $autre->tokens()->value('id');

    $this->withToken($pc)->deleteJson("/api/v1/me/devices/{$id}")->assertNotFound();
    expect($autre->tokens()->count())->toBe(1);
});
