<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EquipementTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_cannot_access(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/equipements')->assertStatus(403);
    }

    public function test_list_has_nested_centrale(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale Sud']);
        Equipement::factory()->create(['centrale_id' => $centrale->id]);

        $this->getJson('/api/v1/equipements')->assertOk()
            ->assertJsonPath('data.0.type', 'ONDULEUR')
            ->assertJsonStructure(['data' => [['reference', 'numero_serie']]])
            ->assertJsonPath('data.0.centrale.id', $centrale->id)
            ->assertJsonPath('data.0.centrale.nom', 'Centrale Sud');
    }

    public function test_create_inverter(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $response = $this->postJson('/api/v1/equipements', [
            'nom' => 'Onduleur A',
            'numero_serie' => 'MANUEL-001',
            'centrale_id' => $centrale->id,
        ])
            ->assertStatus(201)
            ->assertJson([
                'nom' => 'Onduleur A',
                'type' => 'ONDULEUR',
            ])
            ->assertJsonPath('centrale.id', $centrale->id);
        $reference = $response->json('reference');
        $this->assertMatchesRegularExpression('/^INV-\d{4,}$/', $reference);
        $this->assertSame($reference, $response->json('numero_serie'));
    }

    public function test_create_validation_rejects_unknown_plant_and_ignores_submitted_reference(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/equipements', ['nom' => 'X', 'numero_serie' => 'SN-NEW', 'centrale_id' => 99999])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['centrale_id']]);

        $response = $this->postJson('/api/v1/equipements', [
            'nom' => 'Onduleur B',
            'reference' => 'INV-0000',
            'numero_serie' => 'MANUEL-002',
            'centrale_id' => $centrale->id,
        ])
            ->assertCreated();
        $reference = $response->json('reference');
        $this->assertMatchesRegularExpression('/^INV-\d{4,}$/', $reference);
        $this->assertSame($reference, $response->json('numero_serie'));
    }

    public function test_update_does_not_change_generated_reference_and_can_move_without_history(): void
    {
        $this->actingAsAdmin();
        $equipement = Equipement::factory()->create(['numero_serie' => 'SN-OLD']);
        $autre = Centrale::factory()->create();

        $this->patchJson("/api/v1/equipements/{$equipement->id}", [
            'numero_serie' => 'CHANGED',
            'nom' => 'Renommé',
        ])
            ->assertOk()
            ->assertJson(['nom' => 'Renommé', 'numero_serie' => 'SN-OLD'])
            ->assertJsonPath('reference', $equipement->numero_serie);

        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['nom' => 'Renommé 2', 'centrale_id' => $autre->id])
            ->assertOk();
        $this->assertSame($autre->id, $equipement->refresh()->centrale_id);

        $this->patchJson("/api/v1/equipements/{$equipement->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/equipements/99999', ['nom' => 'X'])->assertStatus(404);
    }

    public function test_update_cannot_move_inverter_with_production_history(): void
    {
        $this->actingAsAdmin();
        $equipement = Equipement::factory()->create();
        Releve::factory()->create(['equipement_id' => $equipement->id]);
        $autre = Centrale::factory()->create();

        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['centrale_id' => $autre->id])
            ->assertUnprocessable()
            ->assertJsonStructure(['erreurs' => ['centrale_id']]);

        $this->assertNotSame($autre->id, $equipement->refresh()->centrale_id);
    }
}
