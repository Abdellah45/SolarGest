# P14 — Final checks, authorization matrix, README, cleanup

Goal: prove the API matches the contract and the security rules, clean the project.
Commit message: `P14: final checks and cleanup`

Read `00_READ_FIRST.md` rules first. P01..P13 must be done.

## 14.1 Route audit
Run:
```
php artisan route:list --path=api/v1
```
The list must contain EXACTLY the 27 routes of the table in `00_READ_FIRST.md` section 4 (method + path, with the `/api/v1` prefix), and nothing else (no `ping`, no `_test` route). If a route is missing or extra, fix `routes/api.php`.

## 14.2 Replace the welcome page
Replace the whole content of `routes/web.php` with:
```php
<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['application' => 'SolarGest API', 'version' => 'v1']));
```
Delete `resources/views/welcome.blade.php`.
Delete `tests/Feature/ExampleTest.php` and `tests/Unit/ExampleTest.php` if they still exist.

## 14.3 Authorization matrix test
Create `tests/Feature/AuthorizationMatrixTest.php`. It checks, for EVERY route, the three rules: no token -> 401; wrong role -> 403 `ROLE_INTERDIT`; temporary password -> 403 `MOT_DE_PASSE_A_CHANGER`. The ids in the URLs do not exist on purpose: the checks must happen BEFORE the 404.
```php
<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthorizationMatrixTest extends TestCase
{
    use RefreshDatabase;

    /** Routes reserved to ADMINISTRATEUR */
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

    /** Routes reserved to CLIENT */
    public static function clientRoutes(): array
    {
        return [
            ['GET', '/api/v1/moi/contrats'],
        ];
    }

    /** Routes open to both roles (ownership is checked inside) */
    public static function sharedRoutes(): array
    {
        return [
            ['GET', '/api/v1/contrats/9999/consommations'],
            ['GET', '/api/v1/rapports/consommation.pdf'],
        ];
    }

    /** Routes open to any authenticated user, even with a temporary password */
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
```
If a case returns 404 or 422 instead of the expected 403, the middleware order is wrong: re-check the `prependToPriorityList` lines added in P02 (section 2.3).

## 14.4 Response-shape checklist (manual, against `../docs/SolarGest_api_v1.yaml`)
For each item, open the matching Resource file and compare field names with the schema in the YAML. Fix any difference.
- `UtilisateurResource` = schema `Utilisateur` (id, nom, email, role, statut, doit_changer_mot_de_passe)
- `ClientResource` = `Client` (Utilisateur + telephone, adresse)
- `CentraleResource` = `Centrale`; `CentraleResumeResource` = `CentraleResume`
- `EquipementResource` = `Equipement`; `EquipementResumeResource` = `EquipementResume`
- `ContratResource` = `Contrat`
- `ReleveResource` = `Releve`; `POST /simulateur/releves` body = `{message, releve, alerte_creee}`
- `AlerteResource` = `Alerte`
- `ConsommationResource` = `Consommation`
- Dashboard response = `TableauDeBord`
Write the result of this checklist (OK / difference fixed) in your final answer.

## 14.5 README
REPLACE `back_end/README.md` with this text (keep it short):
```markdown
# SolarGest — API (Laravel)

REST API `/api/v1` of the SolarGest application (Laravel + Sanctum, MySQL, DomPDF).
Contract: `../docs/SolarGest_api_v1.yaml`. Business rules: `../docs/SolarGest_conception_v2.md`.

## Installation
1. `composer install`
2. `cp .env.example .env` then set `DB_*`, `SIMULATEUR_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
3. `php artisan key:generate`
4. `php artisan migrate --seed`   (creates the first administrator from the `ADMIN_*` values; he must change his password at first login)
5. `php artisan serve`   (http://127.0.0.1:8000, the React dev server proxies `/api` to it)

## Tests
`php artisan test`

## Structure
`app/Http/Controllers/Api/V1` controllers · `app/Http/Requests` validation · `app/Http/Resources` JSON output ·
`app/Services` business rules · `app/Models` + `app/Enums` data · `app/Http/Middleware` role / password / API key ·
`resources/views/pdf` PDF templates.

## Simulator
`POST /api/v1/simulateur/releves` with header `X-API-Key: <SIMULATEUR_API_KEY>` and body
`{"numero_serie": "...", "horodatage": "2026-06-10T09:30:00Z", "energie_kwh": 12.5}`.
```

## 14.6 Smoke test with the real server (if a database is reachable)
```
php artisan migrate:fresh --seed
php artisan serve &
curl -s -X POST http://127.0.0.1:8000/api/v1/auth/connexion -H "Accept: application/json" -H "Content-Type: application/json" \
  -d '{"email":"admin@solargest.test","mot_de_passe":"ChangeMe-12345"}'
```
Expected: a JSON with `jeton` and `utilisateur.doit_changer_mot_de_passe = true`. Then call `GET /api/v1/clients` with `Authorization: Bearer <jeton>`: expected 403 with `"code":"MOT_DE_PASSE_A_CHANGER"`. Stop the server afterwards. If no database is reachable, skip this section and say so.

## Verify
```
vendor/bin/pint
php artisan test
php artisan route:list --path=api/v1
git status
```
Expected: all tests pass, 27 routes, a clean working tree after the commit.
