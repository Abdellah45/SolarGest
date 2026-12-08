<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->doit_changer_mot_de_passe) {
            throw new ApiException(403, 'MOT_DE_PASSE_A_CHANGER', 'Vous devez changer votre mot de passe temporaire avant de continuer.');
        }

        return $next($request);
    }
}
