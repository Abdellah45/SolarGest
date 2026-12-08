<?php

use App\Http\Controllers\Api\V1\AuthController;
use Illuminate\Support\Facades\Route;

// Public
Route::post('auth/connexion', [AuthController::class, 'login']);

// Authenticated (any role), allowed even while the password is temporary (RG12)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('auth/deconnexion', [AuthController::class, 'logout']);
    Route::get('moi', [AuthController::class, 'moi']);
    Route::put('moi/mot-de-passe', [AuthController::class, 'changerMotDePasse']);

    // Everything below requires the password to have been changed (RG12)
    Route::middleware('mdp.change')->group(function () {
        // [P06+] routes for CLIENT or ADMIN are added here
    });
});

// [P09] simulator route (api.key) is added here
