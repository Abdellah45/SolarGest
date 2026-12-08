<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReleveListTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_is_forbidden(): void
    {
        $this->actingAsClient();
        $centrale = Centrale::factory()->create();
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-10")->assertStatus(403);
    }

    public function test_unknown_plant_is_404(): void
    {
        $this->actingAsAdmin();
        $this->getJson('/api/v1/centrales/99999/releves?du=2026-06-10&au=2026-06-10')->assertStatus(404);
    }

    public function test_client_cannot_access_inverter_readings(): void
    {
        $this->actingAsClient();
        $equipement = Equipement::factory()->create();

        $this->getJson("/api/v1/equipements/{$equipement->id}/releves?du=2026-06-10&au=2026-06-10")
            ->assertForbidden();
    }

    public function test_inverter_readings_are_limited_to_that_equipment_and_date_range(): void
    {
        $this->actingAsAdmin();
        $equipement = Equipement::factory()->create();
        $autre = Equipement::factory()->create(['centrale_id' => $equipement->centrale_id]);

        $outsideRange = Releve::factory()->create([
            'equipement_id' => $equipement->id,
            'horodatage' => '2026-06-09 22:59:59',
        ]);
        $reading = Releve::factory()->create([
            'equipement_id' => $equipement->id,
            'horodatage' => '2026-06-09 23:00:00',
        ]);
        Releve::factory()->create([
            'equipement_id' => $autre->id,
            'horodatage' => '2026-06-10 12:00:00',
        ]);

        $response = $this->getJson("/api/v1/equipements/{$equipement->id}/releves?du=2026-06-10&au=2026-06-10")
            ->assertOk()
            ->assertJsonStructure(['data' => [['id', 'equipement' => ['id', 'nom', 'reference'], 'horodatage', 'energie_kwh']]]);

        $this->assertSame([$reading->id], array_column($response->json('data'), 'id'));
        $this->assertNotContains($outsideRange->id, array_column($response->json('data'), 'id'));
    }

    public function test_du_and_au_are_required_and_ordered(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->getJson("/api/v1/centrales/{$centrale->id}/releves")->assertStatus(422)->assertJsonStructure(['erreurs' => ['du', 'au']]);
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-09")->assertStatus(422);
    }

    public function test_range_is_limited_to_31_days(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-01&au=2026-07-02")->assertStatus(422);
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-01&au=2026-07-02")->assertJsonStructure(['erreurs' => ['au']]);
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-05-31&au=2026-06-30")->assertOk();
    }

    public function test_filters_by_local_days_sorted_newest_first_and_only_this_plant(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();
        $onduleur = Equipement::factory()->create(['centrale_id' => $centrale->id]);
        $autre = Equipement::factory()->create();

        Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-09 22:59:59']);
        $debut = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-09 23:00:00']);
        $fin = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-10 22:59:59']);
        Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-10 23:00:00']);
        Releve::factory()->create(['equipement_id' => $autre->id, 'horodatage' => '2026-06-10 12:00:00']);

        $response = $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-10")->assertOk();

        $ids = array_column($response->json('data'), 'id');
        $this->assertSame([$fin->id, $debut->id], $ids);
        $response->assertJsonStructure(['data' => [['id', 'equipement' => ['id', 'nom', 'numero_serie'], 'horodatage', 'energie_kwh']]]);
    }
}
