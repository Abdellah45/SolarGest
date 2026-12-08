<?php

namespace Tests\Feature;

use App\Models\Consommation;
use App\Models\Contrat;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConsommationTest extends TestCase
{
    use RefreshDatabase;

    private function envoyerConsommation(Contrat $contrat, string $periode, float $kwh)
    {
        return $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => $periode, 'energie_kwh' => $kwh]);
    }

    public function test_client_cannot_post(): void
    {
        $this->actingAsClient();
        $contrat = Contrat::factory()->create();
        $this->envoyerConsommation($contrat, '2026-03-01', 10)->assertStatus(403);
    }

    public function test_create_gives_201_and_replace_gives_200(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);

        $this->envoyerConsommation($contrat, '2026-03-01', 1000)
            ->assertStatus(201)
            ->assertJson(['contrat_id' => $contrat->id, 'periode' => '2026-03-01'])
            ->assertJsonStructure(['id', 'contrat_id', 'periode', 'energie_kwh']);

        $this->envoyerConsommation($contrat, '2026-03-01', 1500)->assertStatus(200);

        $this->assertSame(1, Consommation::count());
        $this->assertSame(1500.0, (float) Consommation::first()->energie_kwh);
    }

    public function test_period_must_be_first_day_of_month(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();

        $this->envoyerConsommation($contrat, '2026-03-15', 10)->assertStatus(422)->assertJsonStructure(['erreurs' => ['periode']]);
        $this->envoyerConsommation($contrat, '2026-03', 10)->assertStatus(422);
    }

    public function test_negative_value_and_unknown_contract(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();

        $this->envoyerConsommation($contrat, '2026-03-01', -5)->assertStatus(422)->assertJsonStructure(['erreurs' => ['energie_kwh']]);
        $this->postJson('/api/v1/consommations', ['contrat_id' => 99999, 'periode' => '2026-03-01', 'energie_kwh' => 5])
            ->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_month_must_overlap_the_contract(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-03-15', 'date_fin' => '2026-04-30']);

        $this->envoyerConsommation($contrat, '2026-02-01', 1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['periode']]);
        $this->envoyerConsommation($contrat, '2026-03-01', 120)->assertCreated();
        $this->envoyerConsommation($contrat, '2026-04-01', 310)->assertCreated();
        $this->envoyerConsommation($contrat, '2026-05-01', 1)->assertStatus(422);

        $this->assertSame(
            ['2026-03-01', '2026-04-01'],
            Consommation::orderBy('periode')->pluck('periode')->map(fn ($periode) => $periode->toDateString())->all(),
        );
        $this->assertSame(
            [120.0, 310.0],
            Consommation::orderBy('periode')->pluck('energie_kwh')->map(fn ($energie) => (float) $energie)->all(),
        );
    }

    public function test_list_is_oldest_first_and_filtered_by_overlapping_months(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);
        foreach (['2026-04-01', '2026-02-01', '2026-03-01'] as $p) {
            Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => $p]);
        }

        $all = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertOk();
        $this->assertSame(['2026-02-01', '2026-03-01', '2026-04-01'], array_column($all->json('data'), 'periode'));

        $r = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?du=2026-03-01&au=2026-04-30")->assertOk();
        $this->assertSame(['2026-03-01', '2026-04-01'], array_column($r->json('data'), 'periode'));

        $r = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?au=2026-03-01")->assertOk();
        $this->assertSame(['2026-02-01', '2026-03-01'], array_column($r->json('data'), 'periode'));

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?du=2026-04-01&au=2026-03-01")->assertStatus(422);
    }

    public function test_client_sees_only_own_contract_and_other_gives_404(): void
    {
        $client = $this->actingAsClient();
        $mine = Contrat::factory()->create(['client_id' => $client->id]);
        $other = Contrat::factory()->create();
        Consommation::factory()->create(['contrat_id' => $mine->id]);
        Consommation::factory()->create(['contrat_id' => $other->id]);

        $this->getJson("/api/v1/contrats/{$mine->id}/consommations")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/contrats/{$other->id}/consommations")->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_admin_can_read_any_contract_and_unknown_is_404(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();
        Consommation::factory()->create(['contrat_id' => $contrat->id]);

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/contrats/99999/consommations')->assertStatus(404);
    }

    public function test_temporary_password_client_is_blocked(): void
    {
        $client = $this->actingAsClient(['doit_changer_mot_de_passe' => true]);
        $contrat = Contrat::factory()->create(['client_id' => $client->id]);

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }
}
