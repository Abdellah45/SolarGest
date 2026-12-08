<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = config('solargest.simulateur_api_key');
        $given = $request->header('X-API-Key');

        if (! is_string($expected) || $expected === '' || ! is_string($given) || ! hash_equals($expected, $given)) {
            throw new ApiException(401, 'CLE_API_INVALIDE', 'Clé API invalide ou manquante.');
        }

        return $next($request);
    }
}
