<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

final class HealthController
{
    /**
     * État de l'API.
     *
     * Vérifié après chaque mise en ligne et par la surveillance : 200 si l'API et la base
     * répondent, 503 si la base est injoignable.
     *
     * @unauthenticated
     */
    public function __invoke(): JsonResponse
    {
        try {
            DB::select('select 1');
            $database = 'ok';
        } catch (Throwable) {
            $database = 'erreur';
        }

        $ok = $database === 'ok';

        return response()->json([
            /** @var 'ok'|'erreur' */
            'status' => $ok ? 'ok' : 'erreur',
            /** @example v0.1.0 */
            'version' => (string) config('memome.version'),
            /** @var 'ok'|'erreur' */
            'database' => $database,
        ], $ok ? 200 : 503);
    }
}
