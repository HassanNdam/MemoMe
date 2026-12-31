<?php

use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

beforeEach(function () {
    // Un dossier public/ temporaire : on ne touche jamais à l'appli compilée du développeur.
    $this->public = sys_get_temp_dir().'/memome-public-'.uniqid();
    File::ensureDirectoryExists($this->public);
    $this->app->usePublicPath($this->public);
});

afterEach(function () {
    File::deleteDirectory($this->public);
});

it("sert l'appli compilée sur toute adresse de l'appli", function (string $adresse) {
    File::put($this->public.'/app.html', '<!doctype html><title>MemoMe</title>');

    $reponse = $this->get($adresse)->assertOk();

    // Une BinaryFileResponse a un contenu vide en test : on vérifie le fichier servi.
    expect($reponse->baseResponse)->toBeInstanceOf(BinaryFileResponse::class)
        ->and($reponse->baseResponse->getFile()->getFilename())->toBe('app.html');
    expect($reponse->headers->get('Cache-Control'))->toContain('no-cache');
    $reponse->assertCookieMissing('memome-session')->assertCookieMissing('XSRF-TOKEN');
})->with(['/', '/notes', '/argent/2026/12']);

it("renvoie une 404 en JSON pour une adresse inconnue de l'API", function () {
    File::put($this->public.'/app.html', '<!doctype html>');

    $this->get('/api/v1/inconnu')
        ->assertNotFound()
        ->assertHeader('Content-Type', 'application/json');
});

it("renvoie une 404 tant que l'appli n'est pas compilée", function () {
    $this->get('/')->assertNotFound();
});

it('a une page de maintenance aux couleurs de MemoMe', function () {
    $page = view('errors.503')->render();

    expect($page)->toContain('MemoMe')->toContain('Mise à jour en cours')->toContain('#F4F3EF');
});
