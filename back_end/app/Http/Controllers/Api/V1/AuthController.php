<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UtilisateurResource;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AuthController extends ApiController
{
    public function __construct(private readonly AuthService $auth) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $session = $this->auth->connecter($request->validated('email'), $request->validated('mot_de_passe'));

        return response()->json([
            'jeton' => $session['jeton'],
            'utilisateur' => new UtilisateurResource($session['utilisateur']),
        ]);
    }

    public function logout(Request $request): Response
    {
        $this->auth->deconnecter($request->user());

        return response()->noContent();
    }

    public function moi(Request $request): JsonResponse
    {
        return $this->un(new UtilisateurResource($request->user()));
    }

    public function changerMotDePasse(ChangePasswordRequest $request): Response
    {
        $this->auth->changerMotDePasse(
            $request->user(),
            $request->validated('mot_de_passe_actuel'),
            $request->validated('nouveau_mot_de_passe'),
        );

        return response()->noContent();
    }
}
