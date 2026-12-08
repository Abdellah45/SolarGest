# P08 — Contracts and "my contracts"

Goal: `GET/POST /contrats`, `PATCH /contrats/{contrat}` (admin) and `GET /moi/contrats` (client). Rules: RG3, RG9. A contract links one client to one plant. Only the dates can be modified after creation. No deletes.
Commit message: `P08: contrats`

Read `00_READ_FIRST.md` rules first. P01..P07 must be done.

## 8.1 Resource
`app/Http/Resources/ContratResource.php` (contract "Contrat"; relations `client` and `centrale` MUST be loaded)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ContratResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'client' => ['id' => $this->client->id, 'nom' => $this->client->nom],
            'centrale' => new CentraleResumeResource($this->centrale),
            'date_debut' => $this->date_debut->toDateString(),
            'date_fin' => $this->date_fin?->toDateString(),
        ];
    }
}
```

## 8.2 Form requests
`app/Http/Requests/StoreContratRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['required', 'string', 'max:100', Rule::unique('contrats', 'reference')],
            'client_id' => ['required', 'integer', 'min:1', Rule::exists('users', 'id')->where('role', 'CLIENT')],
            'centrale_id' => ['required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_debut'],
        ];
    }
}
```
`app/Http/Requests/UpdateContratRequest.php` (only dates; the consistency `date_fin >= date_debut` against the stored values is checked in the service)
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date_debut' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'date_fin' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
        ];
    }
}
```

## 8.3 Service
`app/Services/ContratService.php`
```php
<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class ContratService
{
    private const RELATIONS = ['client:id,nom', 'centrale:id,nom'];

    /** @return Collection<int, Contrat> */
    public function lister(): Collection
    {
        return Contrat::with(self::RELATIONS)->orderBy('reference')->get();
    }

    /** RG9: a client sees only his own contracts. */
    public function listerPourClient(User $client): Collection
    {
        return Contrat::with(self::RELATIONS)
            ->where('client_id', $client->id)
            ->orderBy('reference')
            ->get();
    }

    public function creer(array $data): Contrat
    {
        $contrat = Contrat::create([
            'reference' => $data['reference'],
            'client_id' => $data['client_id'],
            'centrale_id' => $data['centrale_id'],
            'date_debut' => $data['date_debut'],
            'date_fin' => $data['date_fin'] ?? null,
        ]);

        return $contrat->load(self::RELATIONS);
    }

    public function modifier(Contrat $contrat, array $data): Contrat
    {
        $debut = $data['date_debut'] ?? $contrat->date_debut->toDateString();
        $fin = array_key_exists('date_fin', $data) ? $data['date_fin'] : $contrat->date_fin?->toDateString();

        if ($fin !== null && $fin < $debut) {
            throw ValidationException::withMessages([
                'date_fin' => ['La date de fin ne peut pas être antérieure à la date de début.'],
            ]);
        }

        $contrat->update(['date_debut' => $debut, 'date_fin' => $fin]);

        return $contrat->refresh()->load(self::RELATIONS);
    }

    /**
     * RG9: administrators can use any contract; a client only his own.
     * Another client's contract answers 404 (not 403), so its existence is not revealed.
     */
    public function verifierAcces(User $user, Contrat $contrat): void
    {
        if (! $user->isAdmin() && $contrat->client_id !== $user->id) {
            throw ApiException::introuvable();
        }
    }
}
```

## 8.4 Controller
`app/Http/Controllers/Api/V1/ContratController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreContratRequest;
use App\Http\Requests\UpdateContratRequest;
use App\Http\Resources\ContratResource;
use App\Models\Contrat;
use App\Services\ContratService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContratController extends ApiController
{
    public function __construct(private readonly ContratService $contrats) {}

    public function index(): JsonResponse
    {
        return $this->liste(ContratResource::class, $this->contrats->lister());
    }

    public function store(StoreContratRequest $request): JsonResponse
    {
        return $this->cree(new ContratResource($this->contrats->creer($request->validated())));
    }

    public function update(UpdateContratRequest $request, Contrat $contrat): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new ContratResource($this->contrats->modifier($contrat, $data)));
    }

    /** GET /moi/contrats (CLIENT) */
    public function mesContrats(Request $request): JsonResponse
    {
        return $this->liste(ContratResource::class, $this->contrats->listerPourClient($request->user()));
    }
}
```

## 8.5 Routes
In `routes/api.php` add `use App\Http\Controllers\Api\V1\ContratController;`.
1. REPLACE the line `// [P08+] more administrator routes are added here` (inside the admin group) with:
```php
            Route::get('contrats', [ContratController::class, 'index']);
            Route::post('contrats', [ContratController::class, 'store']);
            Route::patch('contrats/{contrat}', [ContratController::class, 'update']);
            // [P09+] more administrator routes are added here
```
2. REPLACE the line `// [P08+] routes for CLIENT, or shared by ADMIN and CLIENT, are added here` (it is outside the admin group, inside the `mdp.change` group) with:
```php
        // Client only
        Route::get('moi/contrats', [ContratController::class, 'mesContrats'])->middleware('role:CLIENT');

        // [P11+] routes shared by ADMIN and CLIENT are added here
```

## 8.6 Tests
Create `tests/Feature/ContratTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContratTest extends TestCase
{
    use RefreshDatabase;

    private function payload(User $client, Centrale $centrale, array $override = []): array
    {
        return array_merge([
            'reference' => 'C-2026-001',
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

        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale))
            ->assertStatus(201)
            ->assertJsonPath('reference', 'C-2026-001')
            ->assertJsonPath('date_fin', null)
            ->assertJsonPath('client.id', $client->id);
    }

    public function test_create_validation(): void
    {
        $this->actingAsAdmin();
        $client = User::factory()->client()->create();
        $admin = User::factory()->admin()->create();
        $centrale = Centrale::factory()->create();
        Contrat::factory()->create(['reference' => 'C-DUP']);

        // duplicate reference
        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['reference' => 'C-DUP']))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['reference']]);
        // client_id must be a CLIENT (an administrator id is refused)
        $this->postJson('/api/v1/contrats', $this->payload($admin, $centrale))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['client_id']]);
        // end before start
        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['date_fin' => '2025-12-31']))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['date_fin']]);
        // unknown plant
        $this->postJson('/api/v1/contrats', $this->payload($client, $centrale, ['centrale_id' => 99999]))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['centrale_id']]);
    }

    public function test_update_dates_only(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01', 'date_fin' => null]);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => '2026-12-31'])
            ->assertOk()->assertJsonPath('date_fin', '2026-12-31')->assertJsonPath('date_debut', '2026-01-01');

        // end before the stored start date
        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => '2025-01-01'])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['date_fin']]);

        // end date can be removed
        $this->patchJson("/api/v1/contrats/{$contrat->id}", ['date_fin' => null])
            ->assertOk()->assertJsonPath('date_fin', null);

        $this->patchJson("/api/v1/contrats/{$contrat->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/contrats/99999', ['date_fin' => null])->assertStatus(404);
    }

    public function test_my_contracts_returns_only_own_contracts(): void
    {
        $client = $this->actingAsClient();
        $mine = Contrat::factory()->create(['client_id' => $client->id]);
        Contrat::factory()->create(); // somebody else's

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
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 18 routes listed.
