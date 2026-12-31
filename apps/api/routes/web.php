<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Toute adresse qui n'est ni un fichier de public/ ni une route de l'API sert l'appli web compilée.
// index.html est renommé app.html : Apache ne le sert donc jamais seul, et la page de maintenance
// (php artisan down) couvre aussi l'appli. Sans session ni cookie : c'est un fichier statique.
Route::fallback(function (Request $request) {
    abort_if($request->is('api/*'), 404);

    $appli = public_path('app.html');
    abort_unless(is_file($appli), 404, 'Appli web non compilée : lancer « pnpm local » (voir README).');

    return response()->file($appli, ['Cache-Control' => 'no-cache']);
})->withoutMiddleware('web');
