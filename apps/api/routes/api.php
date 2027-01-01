<?php

use App\Http\Controllers\ConnexionController;
use App\Http\Controllers\DonneesController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\MoiController;
use App\Http\Controllers\SyncController;
use Illuminate\Support\Facades\Route;

// Préfixe /api/v1 (bootstrap/app.php). Tout est réservé au propriétaire, sauf la santé et la connexion.

Route::get('/health', HealthController::class)->name('health');

Route::post('/auth/code', [ConnexionController::class, 'code'])->middleware('throttle:code');
Route::post('/auth/verify', [ConnexionController::class, 'verifier'])->middleware('throttle:verification');

Route::middleware('auth:sanctum')->group(function () {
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
});
