<?php

namespace Tests\Feature;

use App\Models\Centrale;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CentraleTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return array_merge([
            'nom' => 'Centrale Nord',
            'localisation' => 'Tanger',
            'puissance_installee_kw' => 750.5,
            'seuil_production_faible_kwh' => 40,
        ], $override);
    }

    public function test_client_cannot_access(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/centrales')->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
        $this->postJson('/api/v1/centrales', $this->payload())->assertStatus(403);
    }

    public function test_list_returns_numbers_not_strings(): void
    {
        $this->actingAsAdmin();
        Centrale::factory()->create(['puissance_installee_kw' => 500, 'seuil_production_faible_kwh' => 50]);

        $json = $this->getJson('/api/v1/centrales')->assertOk()->json('data.0');
        $this->assertEquals(500.0, $json['puissance_installee_kw']);
        $this->assertEquals(50.0, $json['seuil_production_faible_kwh']);
    }

    public function test_create(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/centrales', $this->payload())
            ->assertStatus(201)
            ->assertJson([
                'nom' => 'Centrale Nord',
                'puissance_installee_kw' => 750.5,
                'seuil_production_faible_kwh' => 40,
            ]);
        $reference = $response->json('reference');
        $this->assertMatchesRegularExpression('/^CTR-\d{4,}$/', $reference);
        $this->assertDatabaseHas('centrales', ['nom' => 'Centrale Nord', 'reference' => $reference]);
    }

    public function test_create_validation(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/centrales', $this->payload(['puissance_installee_kw' => 0, 'seuil_production_faible_kwh' => -1]))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['puissance_installee_kw', 'seuil_production_faible_kwh']]);
        $this->postJson('/api/v1/centrales', [])->assertStatus(422)->assertJson(['code' => 'VALIDATION']);
    }

    public function test_partial_update_and_errors(): void
    {
        $this->actingAsAdmin();
        $created = $this->postJson('/api/v1/centrales', $this->payload(['nom' => 'Ancien']))
            ->assertCreated();
        $centraleId = $created->json('id');
        $reference = $created->json('reference');

        $this->patchJson("/api/v1/centrales/{$centraleId}", ['nom' => 'Nouveau', 'reference' => 'CTR-0000'])
            ->assertOk()
            ->assertJson(['nom' => 'Nouveau', 'id' => $centraleId])
            ->assertJsonPath('reference', $reference);
        $this->patchJson("/api/v1/centrales/{$centraleId}", [])->assertStatus(422);
        $this->patchJson('/api/v1/centrales/99999', ['nom' => 'X'])->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }
}
