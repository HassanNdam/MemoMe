<?php

use App\Http\Controllers\ConnexionController;
use App\Http\Controllers\DonneesController;
use App\Http\Controllers\GoogleController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\MoiController;
use App\Http\Controllers\RaccourciController;
use App\Http\Controllers\RappelsController;
use App\Http\Controllers\SauvegardesController;
use App\Http\Controllers\SyncController;
use Illuminate\Support\Facades\Route;

// Préfixe /api/v1 (bootstrap/app.php). Tout est réservé au propriétaire, sauf la santé et la connexion.

Route::get('/health', HealthController::class)->name('health');

Route::post('/auth/code', [ConnexionController::class, 'code'])->middleware('throttle:code');
Route::post('/auth/verify', [ConnexionController::class, 'verifier'])->middleware('throttle:verification');

// Le retour de Google après l'accord : une page ouverte par le navigateur, sans jeton.
Route::get('/google/retour', [GoogleController::class, 'retour'])->middleware('throttle:verification')->name('google.retour');

// Le raccourci iPhone : son jeton ne sert qu'ici.
Route::get('/export/ios', [RaccourciController::class, 'export'])
    ->middleware(['auth:sanctum', 'ability:'.SauvegardesController::CAPACITE_RACCOURCI, 'throttle:raccourci']);

// Les appareils connectés (jeton d'appareil, pas celui du raccourci).
Route::middleware(['auth:sanctum', 'abilities:appareil'])->group(function () {
    Route::post('/auth/logout', [ConnexionController::class, 'deconnecter']);
    Route::post('/auth/docs', [ConnexionController::class, 'documentation']);

    Route::get('/me', [MoiController::class, 'moi']);
    Route::get('/me/devices', [MoiController::class, 'appareils']);
    Route::delete('/me/devices/{appareil}', [MoiController::class, 'deconnecterAppareil'])->whereNumber('appareil');

    Route::get('/sync', [SyncController::class, 'index']);
    Route::post('/sync', [SyncController::class, 'store']);

    Route::get('/export', [DonneesController::class, 'export']);
    Route::post('/import', [DonneesController::class, 'import']);
    Route::delete('/donnees', [DonneesController::class, 'effacer']);

    Route::get('/backups', [SauvegardesController::class, 'index']);
    Route::post('/backups', [SauvegardesController::class, 'store'])->middleware('throttle:sauvegardes');
    Route::post('/backups/{sauvegarde}/restore', [SauvegardesController::class, 'restaurer'])->whereNumber('sauvegarde');
    Route::post('/restore', [SauvegardesController::class, 'restaurerFichier']);

    Route::post('/google', [GoogleController::class, 'autoriser']);
    Route::delete('/google', [GoogleController::class, 'delier']);

    Route::post('/raccourci', [RaccourciController::class, 'creer']);
    Route::delete('/raccourci', [RaccourciController::class, 'revoquer']);

    Route::get('/rappels', [RappelsController::class, 'index']);
    Route::put('/rappels', [RappelsController::class, 'modifier']);
    Route::post('/notifications', [RappelsController::class, 'abonner']);
    Route::delete('/notifications', [RappelsController::class, 'desabonner']);
    Route::post('/notifications/essai', [RappelsController::class, 'essai'])->middleware('throttle:sauvegardes');
});
