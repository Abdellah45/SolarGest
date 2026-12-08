<?php

namespace Tests\Feature;

use App\Enums\StatutCompte;
use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ContratTest extends TestCase
{
    use RefreshDatabase;

    private function payload(User $client, Centrale $centrale, array $override = []): array
    {
        return array_merge([
            'client_id' => $client->id,
            'centrale_id' => $centrale->id,
            'date_debut' => '2026-01-01',
            'date_fin' => null,
        ], $override);
    }

    public function test_client_cannot_use_admin_endpoints(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/contrats')->assertStatus(403);
        $this->postJson('/api/v1/contrats', [])->assertStatus(403);
    }

    public function test_list_has_nested_client_and_centrale(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_fin' => '2026-12-31']);

        $this->getJson('/api/v1/contrats')->assertOk()
            ->assertJsonPath('data.0.id', $contrat->id)
            ->assertJsonPath('data.0.client.id', $contrat->client_id)
            ->assertJsonPath('data.0.client.nom', $contrat->client->nom)
            ->assertJsonPath('data.0.centrale.id', $contrat->centrale_id)
            ->assertJsonPath('data.0.date_debut', '2026-01-01')
            ->assertJsonPath('data.0.date_fin', '2026-12-31');
    }

    public function test_create(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $centrale = Centrale::factory()->create();

        $this->travelTo('2026-06-10 12:00:00');

        $response = $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['reference' => 'MANUEL-001']))
            ->assertStatus(201)
            ->assertJsonPath('date_fin', null)
            ->assertJsonPath('client.id', $client->id);

        $reference = $response->json('reference');
        $this->assertMatchesRegularExpression('/^CONT-2026-\d{4,}$/', $reference);
        $this->assertDatabaseHas('contrats', ['reference' => $reference]);
    }

    public static function validMonthEndDates(): array
    {
        return [
            'common year February' => ['2026-02-28'],
            'leap year February' => ['2024-02-29'],
            'thirty-day month' => ['2026-04-30'],
        ];
    }

    #[DataProvider('validMonthEndDates')]
    public function test_create_accepts_a_month_end_date(string $dateFin): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $centrale = Centrale::factory()->create();
        $dateDebut = substr($dateFin, 0, 7).'-15';

        $response = $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, [
            'date_debut' => $dateDebut,
            'date_fin' => $dateFin,
        ]))
            ->assertCreated()
            ->assertJsonPath('date_debut', $dateDebut)
            ->assertJsonPath('date_fin', $dateFin);

        $this->assertModelExists(Contrat::findOrFail($response->json('id')));
    }

    public function test_create_accepts_an_arbitrary_start_date_and_null_end_date(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, [
            'date_debut' => '2026-03-15',
            'date_fin' => null,
        ]))
            ->assertCreated()
            ->assertJsonPath('date_debut', '2026-03-15')
            ->assertJsonPath('date_fin', null);
    }

    public function test_create_rejects_an_end_date_in_the_middle_of_a_month(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, [
            'date_debut' => '2026-03-01',
            'date_fin' => '2026-03-30',
        ]))
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.date_fin.0', 'La date de fin doit être le dernier jour du mois.');
    }

    public function test_create_rejects_an_end_date_before_the_start_date(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, [
            'date_debut' => '2026-03-15',
            'date_fin' => '2026-02-28',
        ]))
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.date_fin.0', 'La date de fin ne peut pas être antérieure à la date de début.');
    }

    public function test_creating_contract_activates_client_waiting_for_contract(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->enAttenteContrat()->create();
        $centrale = Centrale::factory()->create();

        $this->travelTo('2026-06-10 12:00:00');

        $response = $this->postJson('/api/v1/contrats', $this->payload($client, $centrale))
            ->assertCreated()
            ->assertJsonPath('client.id', $client->id);

        $this->assertSame(StatutCompte::ACTIF, $client->refresh()->statut);
        $this->assertModelExists(Contrat::where('reference', $response->json('reference'))->firstOrFail());
    }

    public function test_creating_contract_does_not_reactivate_manually_disabled_client(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->desactive()->create();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale))
            ->assertCreated();

        $this->assertSame(StatutCompte::DESACTIVE, $client->refresh()->statut);
    }

    public function test_create_validation(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $admin = User::factory()->admin()->create();
        $centrale = Centrale::factory()->create();
        $this->postJson('/api/v1/contrats', $this->payload($admin, $centrale))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['client_id']]);
        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['date_fin' => '2025-12-31']))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['date_fin']]);
        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['centrale_id' => 99999]))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['centrale_id']]);
    }

    public function test_update_dates_only(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01', 'date_fin' => null]);

        $reference = $contrat->reference;
        $this->patchJson("/api/v1/contrats/{$contrat->id}", [
            'date_fin' => '2026-12-31',
            'reference' => 'MANUEL-CHANGE',
        ])
            ->assertOk()
            ->assertJsonPath('date_fin', '2026-12-31')
            ->assertJsonPath('date_debut', '2026-01-01')
            ->assertJsonPath('reference', $reference);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => '2025-01-01'])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['date_fin']]);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => null])
            ->assertOk()->assertJsonPath('date_fin', null);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/contrats/99999', ['date_fin' => null])->assertStatus(404);
    }

    #[DataProvider('validMonthEndDates')]
    public function test_update_accepts_a_month_end_date(string $dateFin): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01', 'date_fin' => null]);
        $dateDebut = substr($dateFin, 0, 7).'-15';

        $this->patchJson("/api/v1/contrats/{$contrat->id}", [
            'date_debut' => $dateDebut,
            'date_fin' => $dateFin,
        ])
            ->assertOk()
            ->assertJsonPath('date_debut', $dateDebut)
            ->assertJsonPath('date_fin', $dateFin);

        $this->assertSame($dateFin, $contrat->refresh()->date_fin->toDateString());
    }

    public function test_update_rejects_a_mid_month_end_date_and_end_before_start(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-03-15', 'date_fin' => null]);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => '2026-03-30'])
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.date_fin.0', 'La date de fin doit être le dernier jour du mois.');

        $this->patchJson("/api/v1/contrats/{$contrat->id}", [
            'date_debut' => '2026-03-15',
            'date_fin' => '2026-02-28',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.date_fin.0', 'La date de fin ne peut pas être antérieure à la date de début.');

        $this->assertNull($contrat->refresh()->date_fin);
    }

    public static function invalidEffectiveDatePairs(): array
    {
        return [
            'existing end date is mid-month' => [
                '2026-03-30',
                '2026-03-01',
                'La date de fin doit être le dernier jour du mois.',
            ],
            'new start date is after existing end date' => [
                '2026-03-31',
                '2026-04-01',
                'La date de fin ne peut pas être antérieure à la date de début.',
            ],
        ];
    }

    #[DataProvider('invalidEffectiveDatePairs')]
    public function test_update_rejects_invalid_effective_dates_when_end_date_is_omitted(
        string $existingDateFin,
        string $submittedDateDebut,
        string $expectedError,
    ): void {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create([
            'date_debut' => '2026-03-01',
            'date_fin' => $existingDateFin,
        ]);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_debut' => $submittedDateDebut])
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.date_fin.0', $expectedError);

        $this->assertSame('2026-03-01', $contrat->refresh()->date_debut->toDateString());
        $this->assertSame($existingDateFin, $contrat->date_fin->toDateString());
    }

    public function test_my_contracts_returns_only_own_contracts(): void
    {
        $client = $this->actingAsClient();
        $mine = Contrat::factory()->create(['client_id' => $client->id]);
        Contrat::factory()->create();

        $response = $this->getJson('/api/v1/moi/contrats')->assertOk();
        $this->assertCount(1, $response->json('data'));
        $this->assertSame($mine->id, $response->json('data.0.id'));
    }

    public function test_my_contracts_is_empty_list_when_none_and_forbidden_for_admin(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/moi/contrats')->assertOk()->assertExactJson(['data' => []]);

        $this->actingAsAdmin();
        $this->getJson('/api/v1/moi/contrats')->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
    }
}
