<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CentraleController;
use App\Http\Controllers\Api\V1\ClientController;
use App\Http\Controllers\Api\V1\EquipementController;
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
        // Administrator only
        Route::middleware('role:ADMINISTRATEUR')->group(function () {
            Route::get('clients', [ClientController::class, 'index']);
            Route::post('clients', [ClientController::class, 'store']);
            Route::patch('clients/{client}', [ClientController::class, 'update']);
            Route::post('clients/{client}/reinitialisation-mot-de-passe', [ClientController::class, 'reinitialiserMotDePasse']);
            Route::get('centrales', [CentraleController::class, 'index']);
            Route::post('centrales', [CentraleController::class, 'store']);
            Route::patch('centrales/{centrale}', [CentraleController::class, 'update']);
            Route::get('equipements', [EquipementController::class, 'index']);
            Route::post('equipements', [EquipementController::class, 'store']);
            Route::patch('equipements/{equipement}', [EquipementController::class, 'update']);
            // [P08+] more administrator routes are added here
        });

        // [P08+] routes for CLIENT, or shared by ADMIN and CLIENT, are added here
    });
});

// [P09] simulator route (api.key) is added here
