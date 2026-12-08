<?php

namespace Tests\Feature;

use App\Models\Alerte;
use App\Models\Centrale;
use App\Models\Equipement;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AlerteTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_is_forbidden(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/alertes')->assertStatus(403);
        $this->postJson('/api/v1/alertes/1/traitement')->assertStatus(403);
    }

    public function test_list_shape_filter_and_order(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale X']);
        $eq = Equipement::factory()->create(['centrale_id' => $centrale->id]);
        $ancienne = Alerte::factory()->create(['equipement_id' => $eq->id, 'date_creation' => '2026-06-01 10:00:00']);
        $recente = Alerte::factory()->create(['equipement_id' => $eq->id, 'date_creation' => '2026-06-02 10:00:00']);
        $traitee = Alerte::factory()->traitee()->create(['equipement_id' => $eq->id, 'date_creation' => '2026-06-03 10:00:00']);

        $all = $this->getJson('/api/v1/alertes')->assertOk();
        $this->assertSame([$traitee->id, $recente->id, $ancienne->id], array_column($all->json('data'), 'id'));
        $all->assertJsonStructure(['data' => [['id', 'equipement' => ['id', 'nom', 'numero_serie'], 'centrale' => ['id', 'nom'], 'type', 'statut', 'date_creation', 'date_traitement']]]);
        $all->assertJsonPath('data.0.centrale.nom', 'Centrale X');

        $open = $this->getJson('/api/v1/alertes?statut=NON_TRAITEE')->assertOk();
        $this->assertCount(2, $open->json('data'));
        $this->assertCount(1, $this->getJson('/api/v1/alertes?statut=TRAITEE')->json('data'));
        $this->getJson('/api/v1/alertes?statut=BIDON')->assertStatus(422);
    }

    public function test_treat_alert(): void
    {
        $admin = $this->actingAsAdmin();
        $alerte = Alerte::factory()->create();

        $this->postJson("/api/v1/alertes/{$alerte->id}/traitement")
            ->assertOk()
            ->assertJson(['id' => $alerte->id, 'statut' => 'TRAITEE'])
            ->assertJsonMissingPath('traitee_par');

        $alerte->refresh();
        $this->assertNotNull($alerte->date_traitement);
        $this->assertSame($admin->id, $alerte->traitee_par);
    }

    public function test_treating_twice_gives_409_and_unknown_gives_404(): void
    {
        $this->actingAsAdmin();
        $alerte = Alerte::factory()->traitee()->create();

        $this->postJson("/api/v1/alertes/{$alerte->id}/traitement")->assertStatus(409)->assertJson(['code' => 'ALERTE_DEJA_TRAITEE']);
        $this->postJson('/api/v1/alertes/99999/traitement')->assertStatus(404);
    }
}
