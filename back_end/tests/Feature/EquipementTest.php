<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Equipement;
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
            ->assertJsonPath('data.0.centrale', ['id' => $centrale->id, 'nom' => 'Centrale Sud']);
    }

    public function test_create_inverter(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/equipements', ['nom' => 'Onduleur A', 'numero_serie' => 'SN-001', 'centrale_id' => $centrale->id])
            ->assertStatus(201)
            ->assertJson(['nom' => 'Onduleur A', 'numero_serie' => 'SN-001', 'type' => 'ONDULEUR'])
            ->assertJsonPath('centrale.id', $centrale->id);
    }

    public function test_create_validation_unknown_plant_and_duplicate_serial(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();
        Equipement::factory()->create(['numero_serie' => 'SN-DUP']);

        $this->postJson('/api/v1/equipements', ['nom' => 'X', 'numero_serie' => 'SN-NEW', 'centrale_id' => 99999])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['centrale_id']]);
        $this->postJson('/api/v1/equipements', ['nom' => 'X', 'numero_serie' => 'SN-DUP', 'centrale_id' => $centrale->id])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['numero_serie']]);
    }

    public function test_update_name_and_serial_but_not_plant(): void
    {
        $this->actingAsAdmin();
        $equipement = Equipement::factory()->create(['numero_serie' => 'SN-OLD']);
        $autre = Centrale::factory()->create();

        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['numero_serie' => 'SN-OLD', 'nom' => 'Renommé'])
            ->assertOk()->assertJson(['nom' => 'Renommé']);

        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['nom' => 'Renommé 2', 'centrale_id' => $autre->id])
            ->assertOk();
        $this->assertNotSame($autre->id, $equipement->refresh()->centrale_id);

        $this->patchJson("/api/v1/equipements/{$equipement->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/equipements/99999', ['nom' => 'X'])->assertStatus(404);
    }
}
