<?php

namespace Tests\Feature;

use App\Enums\StatutCompte;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function login(string $email, string $password)
    {
        return $this->postJson('/api/v1/auth/connexion', ['email' => $email, 'mot_de_passe' => $password]);
    }

    public function test_login_success_returns_token_and_user_without_password(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $this->login('a@test.ma', 'Secret-12345')
            ->assertOk()
            ->assertJsonStructure(['jeton', 'utilisateur' => ['id', 'nom', 'email', 'role', 'statut', 'doit_changer_mot_de_passe']])
            ->assertJsonMissingPath('utilisateur.password');
    }

    public function test_login_email_is_case_insensitive(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $this->login('A@Test.MA', 'Secret-12345')->assertOk();
    }

    public function test_unknown_email_and_wrong_password_give_same_answer(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $unknown = $this->login('nobody@test.ma', 'whatever')->assertStatus(401)->json();
        $wrong = $this->login('a@test.ma', 'whatever')->assertStatus(401)->json();

        $this->assertSame('IDENTIFIANTS_INVALIDES', $unknown['code']);
        $this->assertSame($unknown, $wrong);
    }

    public function test_disabled_account_is_reported_only_with_correct_password(): void
    {
        User::factory()->desactive()->create(['email' => 'd@test.ma', 'password' => 'Secret-12345']);

        $this->login('d@test.ma', 'Secret-12345')->assertStatus(403)->assertJson(['code' => 'COMPTE_DESACTIVE']);
        $this->login('d@test.ma', 'bad-password')->assertStatus(401)->assertJson(['code' => 'IDENTIFIANTS_INVALIDES']);
    }

    public function test_client_waiting_for_contract_cannot_log_in(): void
    {
        $client = User::factory()->client()->enAttenteContrat()->create([
            'email' => 'pending@test.ma',
            'password' => 'Secret-12345',
        ]);

        $this->login('pending@test.ma', 'Secret-12345')
            ->assertForbidden()
            ->assertJson([
                'code' => 'CONTRAT_REQUIS',
                'message' => 'Un contrat doit être créé pour ce compte avant sa première connexion.',
            ]);

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertSame(StatutCompte::EN_ATTENTE_CONTRAT, $client->refresh()->statut);
    }

    public function test_five_failures_lock_the_email_for_fifteen_minutes(): void
    {
        User::factory()->create(['email' => 'l@test.ma', 'password' => 'Secret-12345']);

        for ($i = 0; $i < 5; $i++) {
            $this->login('l@test.ma', 'bad')->assertStatus(401);
        }

        $this->login('l@test.ma', 'Secret-12345')
            ->assertStatus(429)
            ->assertJson(['code' => 'TROP_DE_TENTATIVES'])
            ->assertHeader('Retry-After');
    }

    public function test_lockout_applies_to_unknown_emails_too(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->login('ghost@test.ma', 'bad')->assertStatus(401);
        }
        $this->login('ghost@test.ma', 'bad')->assertStatus(429);
    }

    public function test_login_validation_error_shape(): void
    {
        $this->postJson('/api/v1/auth/connexion', [])
            ->assertStatus(422)
            ->assertJson(['code' => 'VALIDATION'])
            ->assertJsonStructure(['message', 'code', 'erreurs' => ['email', 'mot_de_passe']]);
    }

    public function test_moi_requires_authentication(): void
    {
        $this->getJson('/api/v1/moi')->assertStatus(401)->assertJson(['code' => 'NON_AUTHENTIFIE']);
    }

    public function test_moi_returns_current_user(): void
    {
        $user = $this->actingAsClient();

        $this->getJson('/api/v1/moi')->assertOk()->assertJson(['id' => $user->id, 'role' => 'CLIENT']);
    }

    public function test_logout_revokes_current_token(): void
    {
        User::factory()->create(['email' => 'o@test.ma', 'password' => 'Secret-12345']);
        $jeton = $this->login('o@test.ma', 'Secret-12345')->json('jeton');

        $this->withHeader('Authorization', 'Bearer '.$jeton)->postJson('/api/v1/auth/deconnexion')->assertNoContent();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$jeton)->getJson('/api/v1/moi')->assertStatus(401);
    }

    public function test_temporary_password_blocks_protected_routes_but_not_account_routes(): void
    {
        Route::middleware(['auth:sanctum', 'mdp.change'])->get('/api/v1/_test-protected', fn () => response()->json(['ok' => true]));
        $this->actingAsClient(['doit_changer_mot_de_passe' => true]);

        $this->getJson('/api/v1/_test-protected')->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
        $this->getJson('/api/v1/moi')->assertOk()->assertJson(['doit_changer_mot_de_passe' => true]);
    }

    public function test_change_password_success_clears_the_flag(): void
    {
        $user = $this->actingAsClient(['password' => 'Temp-1234567', 'doit_changer_mot_de_passe' => true]);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567',
            'nouveau_mot_de_passe' => 'Nouveau-12345',
            'confirmation' => 'Nouveau-12345',
        ])->assertNoContent();

        $user->refresh();
        $this->assertFalse($user->doit_changer_mot_de_passe);
        $this->assertTrue(Hash::check('Nouveau-12345', $user->password));
    }

    public function test_change_password_wrong_current_is_a_validation_error(): void
    {
        $this->actingAsClient(['password' => 'Temp-1234567']);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'wrong',
            'nouveau_mot_de_passe' => 'Nouveau-12345',
            'confirmation' => 'Nouveau-12345',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['mot_de_passe_actuel']]);
    }

    public function test_change_password_rules(): void
    {
        $this->actingAsClient(['password' => 'Temp-1234567']);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'short', 'confirmation' => 'short',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['nouveau_mot_de_passe']]);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'Nouveau-12345', 'confirmation' => 'Autre-123456',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['confirmation']]);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'Temp-1234567', 'confirmation' => 'Temp-1234567',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['nouveau_mot_de_passe']]);
    }
}
