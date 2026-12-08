<?php

namespace Tests\Feature;

use App\Enums\StatutAlerte;
use App\Models\Alerte;
use App\Models\Centrale;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReleveIngestionTest extends TestCase
{
    use RefreshDatabase;

    private Equipement $onduleur;

    protected function setUp(): void
    {
        parent::setUp();
        config(['solargest.simulateur_api_key' => 'test-key']);
        $centrale = Centrale::factory()->create(['seuil_production_faible_kwh' => 50]);
        $this->onduleur = Equipement::factory()->create(['centrale_id' => $centrale->id, 'numero_serie' => 'SN-1']);
    }

    private function envoyer(string $horodatage, float $energie, string $serie = 'SN-1', ?string $cle = 'test-key')
    {
        $headers = $cle ? ['X-API-Key' => $cle] : [];

        return $this->postJson('/api/v1/simulateur/releves', [
            'numero_serie' => $serie, 'horodatage' => $horodatage, 'energie_kwh' => $energie,
        ], $headers);
    }

    public function test_api_key_is_required(): void
    {
        $this->envoyer('2026-06-10T08:00:00Z', 10, 'SN-1', null)->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);
        $this->envoyer('2026-06-10T08:00:00Z', 10, 'SN-1', 'wrong')->assertStatus(401);
        $this->assertDatabaseCount('releves', 0);
    }

    public function test_valid_reading_is_stored_and_answer_has_contract_shape(): void
    {
        $response = $this->envoyer('2026-06-10T07:00:00Z', 80)
            ->assertStatus(201)
            ->assertJsonStructure(['message', 'releve' => ['id', 'equipement' => ['id', 'nom', 'numero_serie'], 'horodatage', 'energie_kwh'], 'alerte_creee'])
            ->assertJson(['alerte_creee' => false])
            ->assertJsonPath('releve.equipement.numero_serie', 'SN-1');
        $this->assertEquals(80, $response->json('releve.energie_kwh'));
        $this->assertDatabaseCount('releves', 1);
    }

    public function test_unknown_serial_number(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', 10, 'NOPE')->assertStatus(404)->assertJson(['code' => 'ONDULEUR_INCONNU']);
    }

    public function test_validation(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', -1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['energie_kwh']]);
        $this->envoyer('pas-une-date', 1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['horodatage']]);
        $this->postJson('/api/v1/simulateur/releves', [], ['X-API-Key' => 'test-key'])->assertStatus(422);
    }

    public function test_duplicate_is_refused_and_does_not_overwrite(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', 80)->assertStatus(201);
        $this->envoyer('2026-06-10T07:00:00Z', 999)->assertStatus(409)->assertJson(['code' => 'RELEVE_EXISTANT']);

        $this->assertDatabaseCount('releves', 1);
        $this->assertSame(80.0, (float) Releve::first()->energie_kwh);
    }

    public function test_same_timestamp_on_another_inverter_is_allowed(): void
    {
        Equipement::factory()->create(['numero_serie' => 'SN-2']);
        $this->envoyer('2026-06-10T07:00:00Z', 80, 'SN-1')->assertStatus(201);
        $this->envoyer('2026-06-10T07:00:00Z', 80, 'SN-2')->assertStatus(201);
    }

    public function test_zero_inside_window_creates_panne_and_window_boundaries(): void
    {
        $this->envoyer('2026-06-10T09:00:00Z', 0)->assertStatus(201)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseHas('alertes', ['equipement_id' => $this->onduleur->id, 'type' => 'PANNE', 'statut' => 'NON_TRAITEE']);
    }

    public function test_zero_before_10h_local_creates_nothing(): void
    {
        $this->envoyer('2026-06-10T08:59:00Z', 0)->assertStatus(201)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);
    }

    public function test_16h_local_is_outside_and_15h59_is_inside(): void
    {
        $this->envoyer('2026-06-10T15:00:00Z', 0)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);

        $this->envoyer('2026-06-10T14:59:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseCount('alertes', 1);
    }

    public function test_low_production_below_threshold(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 10)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseHas('alertes', ['type' => 'PRODUCTION_FAIBLE']);
    }

    public function test_reading_equal_or_above_threshold_creates_nothing(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 50)->assertJson(['alerte_creee' => false]);
        $this->envoyer('2026-06-10T10:05:00Z', 60)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);
    }

    public function test_no_second_alert_of_same_type_while_first_is_untreated(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->envoyer('2026-06-10T10:05:00Z', 0)->assertJson(['alerte_creee' => false]);
        $this->assertSame(1, Alerte::count());

        Alerte::query()->update(['statut' => StatutAlerte::TRAITEE->value, 'date_traitement' => now()]);
        $this->envoyer('2026-06-10T10:10:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->assertSame(2, Alerte::count());
    }

    public function test_other_alert_type_is_allowed_while_panne_is_open(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->envoyer('2026-06-10T10:05:00Z', 10)->assertJson(['alerte_creee' => true]);
        $this->assertSame(2, Alerte::count());
    }
}
