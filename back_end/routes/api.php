<?php

use App\Http\Controllers\Api\V1\AlerteController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CentraleController;
use App\Http\Controllers\Api\V1\ClientController;
use App\Http\Controllers\Api\V1\ConsommationController;
use App\Http\Controllers\Api\V1\ContratController;
use App\Http\Controllers\Api\V1\EquipementController;
use App\Http\Controllers\Api\V1\RapportController;
use App\Http\Controllers\Api\V1\ReleveController;
use App\Http\Controllers\Api\V1\SimulateurController;
use App\Http\Controllers\Api\V1\TableauDeBordController;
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
            Route::get('equipements/{equipement}/releves', [ReleveController::class, 'parEquipement']);
            Route::get('contrats', [ContratController::class, 'index']);
            Route::post('contrats', [ContratController::class, 'store']);
            Route::patch('contrats/{contrat}', [ContratController::class, 'update']);
            Route::get('centrales/{centrale}/releves', [ReleveController::class, 'parCentrale']);

            Route::get('alertes', [AlerteController::class, 'index']);
            Route::post('alertes/{alerte}/traitement', [AlerteController::class, 'traiter']);
            Route::post('consommations', [ConsommationController::class, 'store']);
            Route::get('tableau-de-bord', [TableauDeBordController::class, 'show']);
            Route::get('rapports/production.pdf', [RapportController::class, 'production']);
        });

        // Client only
        Route::get('moi/contrats', [ContratController::class, 'mesContrats'])->middleware('role:CLIENT');

        // Shared by ADMIN and CLIENT (ownership is checked in the controller/service)
        Route::get('contrats/{contrat}/consommations', [ConsommationController::class, 'parContrat']);
        Route::get('rapports/consommation.pdf', [RapportController::class, 'consommation']);
    });
});

// Simulator (API key, no user account)
Route::get('simulateur/equipements', [SimulateurController::class, 'equipements'])->middleware('api.key');
Route::post('simulateur/releves', [SimulateurController::class, 'store'])->middleware('api.key');