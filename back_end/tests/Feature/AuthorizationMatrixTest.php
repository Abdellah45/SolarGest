<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthorizationMatrixTest extends TestCase
{
    use RefreshDatabase;

    public static function adminRoutes(): array
    {
        return [
            ['GET', '/api/v1/clients'],
            ['POST', '/api/v1/clients'],
            ['PATCH', '/api/v1/clients/9999'],
            ['POST', '/api/v1/clients/9999/reinitialisation-mot-de-passe'],
            ['GET', '/api/v1/centrales'],
            ['POST', '/api/v1/centrales'],
            ['PATCH', '/api/v1/centrales/9999'],
            ['GET', '/api/v1/centrales/9999/releves'],
            ['GET', '/api/v1/equipements'],
            ['POST', '/api/v1/equipements'],
            ['PATCH', '/api/v1/equipements/9999'],
            ['GET', '/api/v1/contrats'],
            ['POST', '/api/v1/contrats'],
            ['PATCH', '/api/v1/contrats/9999'],
            ['POST', '/api/v1/consommations'],
            ['GET', '/api/v1/alertes'],
            ['POST', '/api/v1/alertes/9999/traitement'],
            ['GET', '/api/v1/tableau-de-bord'],
            ['GET', '/api/v1/rapports/production.pdf'],
        ];
    }

    public static function clientRoutes(): array
    {
        return [['GET', '/api/v1/moi/contrats']];
    }

    public static function sharedRoutes(): array
    {
        return [
            ['GET', '/api/v1/contrats/9999/consommations'],
            ['GET', '/api/v1/rapports/consommation.pdf'],
        ];
    }

    public static function accountRoutes(): array
    {
        return [
            ['POST', '/api/v1/auth/deconnexion'],
            ['GET', '/api/v1/moi'],
            ['PUT', '/api/v1/moi/mot-de-passe'],
        ];
    }

    public static function allProtectedRoutes(): array
    {
        return array_merge(self::adminRoutes(), self::clientRoutes(), self::sharedRoutes(), self::accountRoutes());
    }

    #[DataProvider('allProtectedRoutes')]
    public function test_no_token_gives_401(string $method, string $uri): void
    {
        $this->json($method, $uri)->assertStatus(401)->assertJson(['code' => 'NON_AUTHENTIFIE']);
    }

    #[DataProvider('adminRoutes')]
    public function test_client_gets_403_on_admin_routes(string $method, string $uri): void
    {
        $this->actingAsClient();
        $this->json($method, $uri)->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
    }

    #[DataProvider('clientRoutes')]
    public function test_admin_gets_403_on_client_routes(string $method, string $uri): void
    {
        $this->actingAsAdmin();
        $this->json($method, $uri)->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
    }

    #[DataProvider('adminRoutes')]
    public function test_admin_with_temporary_password_is_blocked(string $method, string $uri): void
    {
        $this->actingAsAdmin(['doit_changer_mot_de_passe' => true]);
        $this->json($method, $uri)->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }

    #[DataProvider('sharedRoutes')]
    public function test_client_with_temporary_password_is_blocked_on_shared_routes(string $method, string $uri): void
    {
        $this->actingAsClient(['doit_changer_mot_de_passe' => true]);
        $this->json($method, $uri)->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }

    #[DataProvider('clientRoutes')]
    public function test_client_with_temporary_password_is_blocked_on_client_routes(string $method, string $uri): void
    {
        $this->actingAsClient(['doit_changer_mot_de_passe' => true]);
        $this->json($method, $uri)->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }

    public function test_account_routes_stay_open_with_a_temporary_password(): void
    {
        $this->actingAsClient(['doit_changer_mot_de_passe' => true]);
        $this->getJson('/api/v1/moi')->assertOk();
        $this->postJson('/api/v1/auth/deconnexion')->assertNoContent();
    }

    public function test_simulator_route_needs_the_api_key_not_a_user_token(): void
    {
        config(['solargest.simulateur_api_key' => 'k']);
        $this->actingAsAdmin();
        $this->postJson('/api/v1/simulateur/releves', [])->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);
    }
}
