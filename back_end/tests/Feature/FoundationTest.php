<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class FoundationTest extends TestCase
{
    public function test_unknown_api_route_returns_contract_404(): void
    {
        $this->getJson('/api/v1/n-existe-pas')
            ->assertStatus(404)
            ->assertExactJson(['message' => 'Ressource introuvable.', 'code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_api_key_middleware(): void
    {
        config(['solargest.simulateur_api_key' => 'secret-key']);
        Route::middleware('api.key')->get('/api/v1/_test-key', fn () => response()->json(['ok' => true]));

        $this->getJson('/api/v1/_test-key')
            ->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);

        $this->getJson('/api/v1/_test-key', ['X-API-Key' => 'wrong'])
            ->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);

        $this->getJson('/api/v1/_test-key', ['X-API-Key' => 'secret-key'])
            ->assertOk();
    }
}
