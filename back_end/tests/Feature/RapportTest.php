<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\Equipement;
use App\Models\Releve;
use App\Services\RapportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RapportTest extends TestCase
{
    use RefreshDatabase;

    public function test_production_pdf_for_admin(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale Sud']);

        $response = $this->get("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-01&au=2026-06-30");

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString('attachment; filename="rapport-production-centrale-sud-2026-06-01-2026-06-30.pdf"', $response->headers->get('Content-Disposition'));
        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_production_pdf_is_admin_only_and_validated(): void
    {
        $centrale = Centrale::factory()->create();

        $this->actingAsClient();
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-01&au=2026-06-30")->assertStatus(403);

        $this->actingAsAdmin();
        $this->getJson('/api/v1/rapports/production.pdf?centrale_id=99999&du=2026-06-01&au=2026-06-30')->assertStatus(404);
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}")->assertStatus(422);
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-10&au=2026-06-01")->assertStatus(422);
    }

    public function test_production_data_distinguishes_no_data_from_zero(): void
    {
        $centrale = Centrale::factory()->create();
        $eq = Equipement::factory()->create(['centrale_id' => $centrale->id]);

        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 4]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 11:00:00', 'energie_kwh' => 6]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-11 10:00:00', 'energie_kwh' => 0]);

        $data = app(RapportService::class)->donneesProduction($centrale, '2026-06-09', '2026-06-12');
        $jours = array_column($data['jours'], 'production_kwh', 'date');

        $this->assertNull($jours['2026-06-09']);
        $this->assertSame(10.0, $jours['2026-06-10']);
        $this->assertSame(0.0, $jours['2026-06-11']);
        $this->assertNull($jours['2026-06-12']);
        $this->assertSame(10.0, $data['total_kwh']);
    }

    public function test_production_local_day_boundary(): void
    {
        $centrale = Centrale::factory()->create();
        $eq = Equipement::factory()->create(['centrale_id' => $centrale->id]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 23:30:00', 'energie_kwh' => 3]);

        $jours = array_column(app(RapportService::class)->donneesProduction($centrale, '2026-06-10', '2026-06-11')['jours'], 'production_kwh', 'date');

        $this->assertNull($jours['2026-06-10']);
        $this->assertSame(3.0, $jours['2026-06-11']);
    }

    public function test_consumption_pdf_for_admin_and_owner_client(): void
    {
        $client = $this->actingAsClient();
        $contrat = Contrat::factory()->create(['client_id' => $client->id, 'date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 1234.5]);

        $url = "/api/v1/rapports/consommation.pdf?contrat_id={$contrat->id}&du=2026-06-01&au=2026-06-30";

        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $response->getContent());

        $this->actingAsAdmin();
        $this->get($url)->assertOk();
    }

    public function test_consumption_pdf_of_another_client_is_404_and_unknown_is_404(): void
    {
        $this->actingAsClient();
        $autre = Contrat::factory()->create();

        $this->getJson("/api/v1/rapports/consommation.pdf?contrat_id={$autre->id}&du=2026-06-01&au=2026-06-30")
            ->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
        $this->getJson('/api/v1/rapports/consommation.pdf?contrat_id=99999&du=2026-06-01&au=2026-06-30')->assertStatus(404);
        $this->getJson('/api/v1/rapports/consommation.pdf?du=2026-06-01&au=2026-06-30')->assertStatus(422);
    }

    public function test_consumption_report_shows_month_range_coverage_and_measured_values(): void
    {
        $contrat = Contrat::factory()->create([
            'date_debut' => '2026-03-15',
            'date_fin' => '2026-08-31',
        ]);
        Consommation::factory()->create([
            'contrat_id' => $contrat->id,
            'periode' => '2026-03-01',
            'energie_kwh' => 1234.5,
        ]);
        Consommation::factory()->create([
            'contrat_id' => $contrat->id,
            'periode' => '2026-04-01',
            'energie_kwh' => 310,
        ]);
        Consommation::factory()->create([
            'contrat_id' => $contrat->id,
            'periode' => '2026-08-01',
            'energie_kwh' => 789.5,
        ]);

        $donnees = app(RapportService::class)->donneesConsommation($contrat, '2026-03-01', '2026-08-31');
        $html = preg_replace('/\s+/', ' ', view('pdf.consommation', $donnees)->render());

        $this->assertSame(
            ['2026-03-15', '2026-04-01', '2026-08-01'],
            array_column($donnees['mois'], 'debut_couvert'),
        );
        $this->assertSame(
            ['2026-03-31', '2026-04-30', '2026-08-31'],
            array_column($donnees['mois'], 'fin_couvert'),
        );
        $this->assertSame(2334.0, $donnees['total_kwh']);
        $this->assertStringContainsString('de mars 2026 à août 2026', $html);
        $this->assertStringContainsString('Période couverte : du 15/03/2026 au 31/03/2026', $html);
        $this->assertStringContainsString('1 234,50 kWh', $html);
    }
}
