<?php

namespace Tests\Feature;

use App\Models\Alerte;
use App\Models\Centrale;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TableauDeBordTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_is_forbidden(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/tableau-de-bord')->assertStatus(403);
    }

    public function test_no_data_gives_nulls_but_lists_plants_and_counts_open_alerts(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale A']);
        Alerte::factory()->count(2)->create();
        Alerte::factory()->traitee()->create();

        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')
            ->assertOk()
            ->assertJsonPath('periode', ['du' => '2026-06-01', 'au' => '2026-06-30'])
            ->assertJsonPath('production_totale_kwh', null)
            ->assertJsonPath('consommation_totale_kwh', null)
            ->assertJsonPath('alertes_non_traitees', 2)
            ->assertJsonPath('production_par_centrale.0', ['centrale_id' => $centrale->id, 'centrale_nom' => 'Centrale A', 'production_kwh' => null])
            ->assertJsonPath('consommation_par_centrale.0', ['centrale_id' => $centrale->id, 'centrale_nom' => 'Centrale A', 'consommation_kwh' => null]);
    }

    public function test_sums_production_and_consumption_per_plant(): void
    {
        $this->actingAsAdmin();
        $a = Centrale::factory()->create(['nom' => 'A']);
        $b = Centrale::factory()->create(['nom' => 'B']);
        $eqA1 = Equipement::factory()->create(['centrale_id' => $a->id]);
        $eqA2 = Equipement::factory()->create(['centrale_id' => $a->id]);

        Releve::factory()->create(['equipement_id' => $eqA1->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 10]);
        Releve::factory()->create(['equipement_id' => $eqA2->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 15.5]);
        Releve::factory()->create(['equipement_id' => $eqA1->id, 'horodatage' => '2026-06-30 23:00:00', 'energie_kwh' => 999]);

        $contrat = Contrat::factory()->create(['centrale_id' => $a->id, 'date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 100]);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-05-01', 'energie_kwh' => 7]);

        $json = $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')->assertOk()->json();

        $this->assertEquals(25.5, $json['production_totale_kwh']);
        $this->assertEquals(100, $json['consommation_totale_kwh']);
        $this->assertEquals(25.5, $json['production_par_centrale'][0]['production_kwh']);
        $this->assertNull($json['production_par_centrale'][1]['production_kwh']);
        $this->assertEquals(100, $json['consommation_par_centrale'][0]['consommation_kwh']);
        $this->assertNull($json['consommation_par_centrale'][1]['consommation_kwh']);
    }

    public function test_consumption_month_overlapping_the_range_is_included(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 50]);

        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-20&au=2026-06-25')->assertOk()
            ->assertJson(fn ($json) => $json->where('consommation_totale_kwh', 50)->etc());
    }

    public function test_open_alerts_are_counted_whatever_the_period(): void
    {
        $this->actingAsAdmin();
        Alerte::factory()->create(['date_creation' => '2020-01-01 10:00:00']);

        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')->assertJsonPath('alertes_non_traitees', 1);
    }

    public function test_default_period_is_the_current_month(): void
    {
        $this->actingAsAdmin();
        $this->travelTo('2026-06-15 12:00:00');
        $eq = Equipement::factory()->create();
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 5]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-05-10 10:00:00', 'energie_kwh' => 1000]);

        $this->getJson('/api/v1/tableau-de-bord')->assertOk()
            ->assertJsonPath('periode', ['du' => '2026-06-01', 'au' => '2026-06-30'])
            ->assertJson(fn ($json) => $json->where('production_totale_kwh', 5)->etc());
    }

    public function test_invalid_range(): void
    {
        $this->actingAsAdmin();
        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-10&au=2026-06-01')->assertStatus(422);
        $this->getJson('/api/v1/tableau-de-bord?du=bad')->assertStatus(422);
    }
}
