<?php

namespace Tests\Feature;

use App\Enums\StatutCompte;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ClientTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return array_merge([
            'nom' => 'Société Atlas',
            'email' => 'atlas@test.ma',
            'telephone' => '0612345678',
            'adresse' => 'Rabat',
            'mot_de_passe_temporaire' => 'Temp-1234567',
        ], $override);
    }

    public function test_requires_authentication_and_admin_role(): void
    {
        $this->getJson('/api/v1/clients')->assertStatus(401);

        $this->actingAsClient();
        $this->getJson('/api/v1/clients')->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
    }

    public function test_admin_with_temporary_password_is_blocked(): void
    {
        $this->actingAsAdmin(['doit_changer_mot_de_passe' => true]);

        $this->getJson('/api/v1/clients')->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }

    public function test_list_contains_only_clients_in_a_data_wrapper(): void
    {
        $this->actingAsAdmin();
        User::factory()->client()->count(2)->create();

        $response = $this->getJson('/api/v1/clients')->assertOk();
        $this->assertCount(2, $response->json('data'));
        $response->assertJsonStructure(['data' => [['id', 'reference', 'nom', 'email', 'role', 'statut', 'doit_changer_mot_de_passe', 'telephone', 'adresse']]]);
        $this->assertSame('CLIENT', $response->json('data.0.role'));
    }

    public function test_create_client(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/clients', $this->payload())
            ->assertStatus(201)
            ->assertJson(['nom' => 'Société Atlas', 'email' => 'atlas@test.ma', 'role' => 'CLIENT', 'statut' => 'EN_ATTENTE_CONTRAT', 'doit_changer_mot_de_passe' => true])
            ->assertJsonMissingPath('password')
            ->assertJsonMissingPath('mot_de_passe_temporaire');

        $reference = $response->json('reference');
        $this->assertMatchesRegularExpression('/^CLI-\d{4,}$/', $reference);
        $this->assertDatabaseHas('users', ['id' => $response->json('id'), 'reference' => $reference]);

        $client = User::findOrFail($response->json('id'));
        $this->assertTrue(Hash::check('Temp-1234567', $client->password));
    }

    public function test_client_waiting_for_contract_cannot_be_manually_activated(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->enAttenteContrat()->create();

        $this->patchJson("/api/v1/clients/{$client->id}", ['statut' => 'ACTIF'])
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.statut.0', "Un contrat doit être créé avant l'activation du compte.");

        $this->assertSame(StatutCompte::EN_ATTENTE_CONTRAT, $client->refresh()->statut);
    }

    public function test_client_without_contract_cannot_be_manually_reactivated(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->desactive()->create();

        $this->patchJson("/api/v1/clients/{$client->id}", ['statut' => 'ACTIF'])
            ->assertUnprocessable()
            ->assertJsonPath('erreurs.statut.0', "Un contrat doit être créé avant l'activation du compte.");

        $this->assertSame(StatutCompte::DESACTIVE, $client->refresh()->statut);
    }

    public function test_create_duplicate_email_gives_409_even_with_different_case(): void
    {
        $this->actingAsAdmin();
        User::factory()->create(['email' => 'atlas@test.ma']);

        $this->postJson('/api/v1/clients', $this->payload(['email' => 'ATLAS@test.ma']))
            ->assertStatus(409)->assertJson(['code' => 'EMAIL_DEJA_UTILISE']);
    }

    public function test_create_validation(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/clients', $this->payload(['email' => 'pas-un-email', 'mot_de_passe_temporaire' => 'court']))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['email', 'mot_de_passe_temporaire']]);
        $this->postJson('/api/v1/clients', [])->assertStatus(422)->assertJson(['code' => 'VALIDATION']);
    }

    public function test_update_contact_fields(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create(['reference' => 'CLI-0099']);

        $this->patchJson("/api/v1/clients/{$client->id}", [
            'nom' => 'Nouveau nom',
            'telephone' => null,
            'reference' => 'CLI-0000',
        ])
            ->assertOk()
            ->assertJson(['nom' => 'Nouveau nom', 'telephone' => null])
            ->assertJsonPath('reference', 'CLI-0099');
    }

    public function test_update_with_empty_body_is_422(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();

        $this->patchJson("/api/v1/clients/{$client->id}", [])->assertStatus(422);
    }

    public function test_disabling_revokes_tokens_and_reactivating_works(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        Contrat::factory()->create(['client_id' => $client->id]);
        $client->createToken('api');

        $this->patchJson("/api/v1/clients/{$client->id}", ['statut' => 'DESACTIVE'])
            ->assertOk()->assertJson(['statut' => 'DESACTIVE']);
        $this->assertSame(0, $client->tokens()->count());

        $this->patchJson("/api/v1/clients/{$client->id}", ['statut' => 'ACTIF'])
            ->assertOk()->assertJson(['statut' => 'ACTIF']);
    }

    public function test_unknown_client_and_administrator_id_give_404(): void
    {
        $admin = $this->actingAsAdmin();

        $this->patchJson('/api/v1/clients/99999', ['nom' => 'X'])->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
        $this->patchJson("/api/v1/clients/{$admin->id}", ['nom' => 'X'])->assertStatus(404);
    }

    public function test_reset_password(): void
    {
        Cache::flush();
        $this->actingAsAdmin();
        $client = User::factory()->client()->create(['password' => 'Ancien-123456']);
        $client->createToken('api');

        $this->postJson("/api/v1/clients/{$client->id}/reinitialisation-mot-de-passe", ['mot_de_passe_temporaire' => 'Temp-9999999'])
            ->assertNoContent();

        $client->refresh();
        $this->assertTrue($client->doit_changer_mot_de_passe);
        $this->assertSame(0, $client->tokens()->count());
        $this->assertTrue(Hash::check('Temp-9999999', $client->password));

        $this->postJson("/api/v1/clients/{$client->id}/reinitialisation-mot-de-passe", ['mot_de_passe_temporaire' => 'court'])
            ->assertStatus(422);
    }
}
