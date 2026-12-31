<?php

use App\Http\Controllers\HealthController;
use Illuminate\Support\Facades\Route;

// Préfixe /api/v1 (bootstrap/app.php). Les routes de connexion et de synchronisation arrivent au sprint 5.

Route::get('/health', HealthController::class)->name('health');
