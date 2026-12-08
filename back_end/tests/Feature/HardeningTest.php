<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class HardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_consumption_month_is_stored_as_a_pure_date(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);

        $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => '2026-03-01', 'energie_kwh' => 10])->assertStatus(201);

        $this->assertSame('2026-03-01', DB::table('consommations')->value('periode'));
        $this->assertSame('2026-01-01', DB::table('contrats')->value('date_debut'));
    }

    public function test_replacing_twice_keeps_one_row(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);

        $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => '2026-03-01', 'energie_kwh' => 10])->assertStatus(201);
        $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => '2026-03-01', 'energie_kwh' => 20])->assertStatus(200);
        $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => '2026-03-01', 'energie_kwh' => 30])->assertStatus(200);

        $this->assertDatabaseCount('consommations', 1);
    }

    public function test_values_too_large_are_a_validation_error_not_a_500(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);

        $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => '2026-03-01', 'energie_kwh' => 10000000000])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['energie_kwh']]);

        $this->postJson('/api/v1/centrales', ['nom' => 'X', 'localisation' => 'Y', 'puissance_installee_kw' => 1000000000, 'seuil_production_faible_kwh' => 1])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['puissance_installee_kw']]);
    }

    public function test_production_pdf_range_is_capped_at_366_days(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-01-01&au=2027-01-02")
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['au']]);
        $this->get("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-01-01&au=2026-12-31")
            ->assertOk();
    }

    public function test_tokens_expire(): void
    {
        config(['sanctum.expiration' => 720]);
        User::factory()->create(['email' => 'e@test.ma', 'password' => 'Secret-12345']);

        $jeton = $this->postJson('/api/v1/auth/connexion', ['email' => 'e@test.ma', 'mot_de_passe' => 'Secret-12345'])->json('jeton');

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$jeton)->getJson('/api/v1/moi')->assertOk();

        $this->travel(13)->hours();

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$jeton)->getJson('/api/v1/moi')->assertStatus(401)->assertJson(['code' => 'NON_AUTHENTIFIE']);
    }
}
