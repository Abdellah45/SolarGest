# P06 — Client management (administrator)

Goal: `GET /clients`, `POST /clients`, `PATCH /clients/{client}`, `POST /clients/{client}/reinitialisation-mot-de-passe`. Rules: RG1, RG10, RG11, RG12, RG13.
Commit message: `P06: client management`

Read `00_READ_FIRST.md` rules first. P01..P05 must be done.

## 6.1 Small helper in the base controller
Edit `app/Http/Controllers/Api/V1/ApiController.php`: add `use Illuminate\Validation\ValidationException;` and this method inside the class:
```php
    /** PATCH bodies must contain at least one field (contract: minProperties 1). */
    protected function exigerAuMoinsUnChamp(array $data): void
    {
        if ($data === []) {
            throw ValidationException::withMessages([
                'corps' => ['Au moins un champ à modifier est requis.'],
            ]);
        }
    }
```

## 6.2 Route binding for `{client}`
A `{client}` in a URL must only match users whose role is CLIENT (an administrator id must give 404).
Edit `app/Providers/AppServiceProvider.php`: add `use App\Models\User;` and `use Illuminate\Support\Facades\Route;`, and add this line in `boot()` (after the `withoutWrapping` line):
```php
Route::bind('client', fn (string $value) => User::clients()->findOrFail($value));
```

## 6.3 Resource
`app/Http/Resources/ClientResource.php`
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Contract schema "Client" = Utilisateur + telephone + adresse */
class ClientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'email' => $this->email,
            'role' => $this->role->value,
            'statut' => $this->statut->value,
            'doit_changer_mot_de_passe' => (bool) $this->doit_changer_mot_de_passe,
            'telephone' => $this->telephone,
            'adresse' => $this->adresse,
        ];
    }
}
```

## 6.4 Form requests
`app/Http/Requests/StoreClientRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // NOTE: e-mail uniqueness is NOT a validation rule here: the contract wants 409 EMAIL_DEJA_UTILISE (done in the service).
        return [
            'nom' => ['required', 'string', 'max:150'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'telephone' => ['nullable', 'string', 'max:30'],
            'adresse' => ['nullable', 'string', 'max:255'],
            'mot_de_passe_temporaire' => ['required', 'string', 'min:10'],
        ];
    }
}
```
`app/Http/Requests/UpdateClientRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['sometimes', 'required', 'string', 'max:150'],
            'telephone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'adresse' => ['sometimes', 'nullable', 'string', 'max:255'],
            'statut' => ['sometimes', 'required', 'in:ACTIF,DESACTIVE'],
        ];
    }
}
```
`app/Http/Requests/ResetClientPasswordRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ResetClientPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'mot_de_passe_temporaire' => ['required', 'string', 'min:10'],
        ];
    }
}
```

## 6.5 Service
`app/Services/ClientService.php`
```php
<?php

namespace App\Services;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Exceptions\ApiException;
use App\Models\User;
use Illuminate\Support\Collection;

class ClientService
{
    /** @return Collection<int, User> */
    public function lister(): Collection
    {
        return User::clients()->orderBy('nom')->get();
    }

    /** RG10 + RG12: the administrator sets a temporary password; the client must change it. */
    public function creer(array $data): User
    {
        $email = strtolower(trim($data['email']));

        if (User::where('email', $email)->exists()) {
            throw new ApiException(409, 'EMAIL_DEJA_UTILISE', 'Cette adresse e-mail est déjà utilisée.');
        }

        return User::create([
            'nom' => $data['nom'],
            'email' => $email,
            'telephone' => $data['telephone'] ?? null,
            'adresse' => $data['adresse'] ?? null,
            'password' => $data['mot_de_passe_temporaire'], // hashed by the model cast
            'role' => Role::CLIENT,
            'statut' => StatutCompte::ACTIF,
            'doit_changer_mot_de_passe' => true,
        ]);
    }

    /** RG13: disabling a client revokes all his tokens but keeps his data. */
    public function modifier(User $client, array $data): User
    {
        $client->fill($data);
        $client->save();

        if ($client->statut === StatutCompte::DESACTIVE) {
            $client->tokens()->delete();
        }

        return $client->refresh();
    }

    /** New temporary password + must change it + close current sessions. */
    public function reinitialiserMotDePasse(User $client, string $motDePasseTemporaire): void
    {
        $client->password = $motDePasseTemporaire;
        $client->doit_changer_mot_de_passe = true;
        $client->save();

        $client->tokens()->delete();
    }
}
```
(`fill($data)` is safe because the request only lets `nom`, `telephone`, `adresse`, `statut` through `validated()`; `statut` is cast to the enum by the model.)

## 6.6 Controller
`app/Http/Controllers/Api/V1/ClientController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ResetClientPasswordRequest;
use App\Http\Requests\StoreClientRequest;
use App\Http\Requests\UpdateClientRequest;
use App\Http\Resources\ClientResource;
use App\Models\User;
use App\Services\ClientService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ClientController extends ApiController
{
    public function __construct(private readonly ClientService $clients) {}

    public function index(): JsonResponse
    {
        return $this->liste(ClientResource::class, $this->clients->lister());
    }

    public function store(StoreClientRequest $request): JsonResponse
    {
        return $this->cree(new ClientResource($this->clients->creer($request->validated())));
    }

    public function update(UpdateClientRequest $request, User $client): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new ClientResource($this->clients->modifier($client, $data)));
    }

    public function reinitialiserMotDePasse(ResetClientPasswordRequest $request, User $client): Response
    {
        $this->clients->reinitialiserMotDePasse($client, $request->validated('mot_de_passe_temporaire'));

        return response()->noContent();
    }
}
```

## 6.7 Routes
In `routes/api.php` add `use App\Http\Controllers\Api\V1\ClientController;` at the top, and REPLACE the comment line `// [P06+] routes for CLIENT or ADMIN are added here` with:
```php
        // Administrator only
        Route::middleware('role:ADMINISTRATEUR')->group(function () {
            Route::get('clients', [ClientController::class, 'index']);
            Route::post('clients', [ClientController::class, 'store']);
            Route::patch('clients/{client}', [ClientController::class, 'update']);
            Route::post('clients/{client}/reinitialisation-mot-de-passe', [ClientController::class, 'reinitialiserMotDePasse']);
            // [P07+] more administrator routes are added here
        });

        // [P08+] routes for CLIENT, or shared by ADMIN and CLIENT, are added here
```

## 6.8 Tests
Create `tests/Feature/ClientTest.php`:
```php
<?php

namespace Tests\Feature;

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
        $response->assertJsonStructure(['data' => [['id', 'nom', 'email', 'role', 'statut', 'doit_changer_mot_de_passe', 'telephone', 'adresse']]]);
        $this->assertSame('CLIENT', $response->json('data.0.role'));
    }

    public function test_create_client(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/v1/clients', $this->payload())
            ->assertStatus(201)
            ->assertJson(['nom' => 'Société Atlas', 'email' => 'atlas@test.ma', 'role' => 'CLIENT', 'statut' => 'ACTIF', 'doit_changer_mot_de_passe' => true])
            ->assertJsonMissingPath('password')
            ->assertJsonMissingPath('mot_de_passe_temporaire');

        $client = User::findOrFail($response->json('id'));
        $this->assertTrue(Hash::check('Temp-1234567', $client->password));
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
        $client = User::factory()->client()->create();

        $this->patchJson("/api/v1/clients/{$client->id}", ['nom' => 'Nouveau nom', 'telephone' => null])
            ->assertOk()->assertJson(['nom' => 'Nouveau nom', 'telephone' => null]);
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
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 8 routes listed.
