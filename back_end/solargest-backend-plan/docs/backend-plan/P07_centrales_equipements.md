# P07 — Plants (centrales) and inverters (equipements)

Goal: `GET/POST /centrales`, `PATCH /centrales/{centrale}`, `GET/POST /equipements`, `PATCH /equipements/{equipement}`. Rules: RG2, RG4. Only the type ONDULEUR exists. No deletes.
Commit message: `P07: centrales and equipements`

Read `00_READ_FIRST.md` rules first. P01..P06 must be done.

## 7.1 Resources (`app/Http/Resources`)
`CentraleResource.php` (contract "Centrale")
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CentraleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'localisation' => $this->localisation,
            'puissance_installee_kw' => (float) $this->puissance_installee_kw,
            'seuil_production_faible_kwh' => (float) $this->seuil_production_faible_kwh,
        ];
    }
}
```
`CentraleResumeResource.php` (contract "CentraleResume" = `{id, nom}`; the relation `centrale` must be loaded)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CentraleResumeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'nom' => $this->nom];
    }
}
```
`EquipementResumeResource.php` (contract "EquipementResume" = `{id, nom, numero_serie}`)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EquipementResumeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'nom' => $this->nom, 'numero_serie' => $this->numero_serie];
    }
}
```
`EquipementResource.php` (contract "Equipement"; relation `centrale` must be loaded)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EquipementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'numero_serie' => $this->numero_serie,
            'type' => $this->type->value,
            'centrale' => new CentraleResumeResource($this->centrale),
        ];
    }
}
```

## 7.2 Form requests (`app/Http/Requests`)
`StoreCentraleRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCentraleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:150'],
            'localisation' => ['required', 'string', 'max:255'],
            'puissance_installee_kw' => ['required', 'numeric', 'gt:0'],
            'seuil_production_faible_kwh' => ['required', 'numeric', 'min:0'],
        ];
    }
}
```
`UpdateCentraleRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCentraleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['sometimes', 'required', 'string', 'max:150'],
            'localisation' => ['sometimes', 'required', 'string', 'max:255'],
            'puissance_installee_kw' => ['sometimes', 'required', 'numeric', 'gt:0'],
            'seuil_production_faible_kwh' => ['sometimes', 'required', 'numeric', 'min:0'],
        ];
    }
}
```
`StoreEquipementRequest.php` (the only equipment type is ONDULEUR; `type` is NOT accepted from the client)
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEquipementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:150'],
            'numero_serie' => ['required', 'string', 'max:100', Rule::unique('equipements', 'numero_serie')],
            'centrale_id' => ['required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
        ];
    }
}
```
`UpdateEquipementRequest.php` (only `nom` and `numero_serie` can change; the plant of an inverter cannot be changed)
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEquipementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['sometimes', 'required', 'string', 'max:150'],
            'numero_serie' => [
                'sometimes', 'required', 'string', 'max:100',
                Rule::unique('equipements', 'numero_serie')->ignore($this->route('equipement')),
            ],
        ];
    }
}
```

## 7.3 Services (`app/Services`)
`CentraleService.php`
```php
<?php

namespace App\Services;

use App\Models\Centrale;
use Illuminate\Support\Collection;

class CentraleService
{
    /** @return Collection<int, Centrale> */
    public function lister(): Collection
    {
        return Centrale::orderBy('nom')->get();
    }

    public function creer(array $data): Centrale
    {
        return Centrale::create($data);
    }

    public function modifier(Centrale $centrale, array $data): Centrale
    {
        $centrale->update($data);

        return $centrale->refresh();
    }
}
```
`EquipementService.php`
```php
<?php

namespace App\Services;

use App\Enums\TypeEquipement;
use App\Models\Equipement;
use Illuminate\Support\Collection;

class EquipementService
{
    /** @return Collection<int, Equipement> */
    public function lister(): Collection
    {
        return Equipement::with('centrale:id,nom')->orderBy('nom')->get();
    }

    /** RG2: an inverter belongs to one plant. RG4: only inverters exist. */
    public function creer(array $data): Equipement
    {
        $equipement = Equipement::create([
            'nom' => $data['nom'],
            'numero_serie' => $data['numero_serie'],
            'centrale_id' => $data['centrale_id'],
            'type' => TypeEquipement::ONDULEUR,
        ]);

        return $equipement->load('centrale:id,nom');
    }

    public function modifier(Equipement $equipement, array $data): Equipement
    {
        $equipement->update($data);

        return $equipement->refresh()->load('centrale:id,nom');
    }
}
```

## 7.4 Controllers (`app/Http/Controllers/Api/V1`)
`CentraleController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreCentraleRequest;
use App\Http\Requests\UpdateCentraleRequest;
use App\Http\Resources\CentraleResource;
use App\Models\Centrale;
use App\Services\CentraleService;
use Illuminate\Http\JsonResponse;

class CentraleController extends ApiController
{
    public function __construct(private readonly CentraleService $centrales) {}

    public function index(): JsonResponse
    {
        return $this->liste(CentraleResource::class, $this->centrales->lister());
    }

    public function store(StoreCentraleRequest $request): JsonResponse
    {
        return $this->cree(new CentraleResource($this->centrales->creer($request->validated())));
    }

    public function update(UpdateCentraleRequest $request, Centrale $centrale): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new CentraleResource($this->centrales->modifier($centrale, $data)));
    }
}
```
`EquipementController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreEquipementRequest;
use App\Http\Requests\UpdateEquipementRequest;
use App\Http\Resources\EquipementResource;
use App\Models\Equipement;
use App\Services\EquipementService;
use Illuminate\Http\JsonResponse;

class EquipementController extends ApiController
{
    public function __construct(private readonly EquipementService $equipements) {}

    public function index(): JsonResponse
    {
        return $this->liste(EquipementResource::class, $this->equipements->lister());
    }

    public function store(StoreEquipementRequest $request): JsonResponse
    {
        return $this->cree(new EquipementResource($this->equipements->creer($request->validated())));
    }

    public function update(UpdateEquipementRequest $request, Equipement $equipement): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new EquipementResource($this->equipements->modifier($equipement, $data)));
    }
}
```

## 7.5 Routes
In `routes/api.php` add the two `use` lines (`CentraleController`, `EquipementController`, same namespace as the others) and REPLACE the line `// [P07+] more administrator routes are added here` with:
```php
            Route::get('centrales', [CentraleController::class, 'index']);
            Route::post('centrales', [CentraleController::class, 'store']);
            Route::patch('centrales/{centrale}', [CentraleController::class, 'update']);

            Route::get('equipements', [EquipementController::class, 'index']);
            Route::post('equipements', [EquipementController::class, 'store']);
            Route::patch('equipements/{equipement}', [EquipementController::class, 'update']);
            // [P08+] more administrator routes are added here
```

## 7.6 Tests
Create `tests/Feature/CentraleTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Centrale;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CentraleTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return array_merge([
            'nom' => 'Centrale Nord',
            'localisation' => 'Tanger',
            'puissance_installee_kw' => 750.5,
            'seuil_production_faible_kwh' => 40,
        ], $override);
    }

    public function test_client_cannot_access(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/centrales')->assertStatus(403)->assertJson(['code' => 'ROLE_INTERDIT']);
        $this->postJson('/api/v1/centrales', $this->payload())->assertStatus(403);
    }

    public function test_list_returns_numbers_not_strings(): void
    {
        $this->actingAsAdmin();
        Centrale::factory()->create(['puissance_installee_kw' => 500, 'seuil_production_faible_kwh' => 50]);

        $json = $this->getJson('/api/v1/centrales')->assertOk()->json('data.0');
        $this->assertSame(500.0, $json['puissance_installee_kw']);
        $this->assertSame(50.0, $json['seuil_production_faible_kwh']);
    }

    public function test_create(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/centrales', $this->payload())
            ->assertStatus(201)
            ->assertJson(['nom' => 'Centrale Nord', 'puissance_installee_kw' => 750.5, 'seuil_production_faible_kwh' => 40]);
        $this->assertDatabaseHas('centrales', ['nom' => 'Centrale Nord']);
    }

    public function test_create_validation(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/centrales', $this->payload(['puissance_installee_kw' => 0, 'seuil_production_faible_kwh' => -1]))
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['puissance_installee_kw', 'seuil_production_faible_kwh']]);
        $this->postJson('/api/v1/centrales', [])->assertStatus(422)->assertJson(['code' => 'VALIDATION']);
    }

    public function test_partial_update_and_errors(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Ancien']);

        $this->patchJson("/api/v1/centrales/{$centrale->id}", ['nom' => 'Nouveau'])
            ->assertOk()->assertJson(['nom' => 'Nouveau', 'id' => $centrale->id]);
        $this->patchJson("/api/v1/centrales/{$centrale->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/centrales/99999', ['nom' => 'X'])->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }
}
```
Create `tests/Feature/EquipementTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Equipement;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EquipementTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_cannot_access(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/equipements')->assertStatus(403);
    }

    public function test_list_has_nested_centrale(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale Sud']);
        Equipement::factory()->create(['centrale_id' => $centrale->id]);

        $this->getJson('/api/v1/equipements')->assertOk()
            ->assertJsonPath('data.0.type', 'ONDULEUR')
            ->assertJsonPath('data.0.centrale', ['id' => $centrale->id, 'nom' => 'Centrale Sud']);
    }

    public function test_create_inverter(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->postJson('/api/v1/equipements', ['nom' => 'Onduleur A', 'numero_serie' => 'SN-001', 'centrale_id' => $centrale->id])
            ->assertStatus(201)
            ->assertJson(['nom' => 'Onduleur A', 'numero_serie' => 'SN-001', 'type' => 'ONDULEUR'])
            ->assertJsonPath('centrale.id', $centrale->id);
    }

    public function test_create_validation_unknown_plant_and_duplicate_serial(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();
        Equipement::factory()->create(['numero_serie' => 'SN-DUP']);

        $this->postJson('/api/v1/equipements', ['nom' => 'X', 'numero_serie' => 'SN-NEW', 'centrale_id' => 99999])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['centrale_id']]);
        $this->postJson('/api/v1/equipements', ['nom' => 'X', 'numero_serie' => 'SN-DUP', 'centrale_id' => $centrale->id])
            ->assertStatus(422)->assertJsonStructure(['erreurs' => ['numero_serie']]);
    }

    public function test_update_name_and_serial_but_not_plant(): void
    {
        $this->actingAsAdmin();
        $equipement = Equipement::factory()->create(['numero_serie' => 'SN-OLD']);
        $autre = Centrale::factory()->create();

        // same serial as itself is allowed
        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['numero_serie' => 'SN-OLD', 'nom' => 'Renommé'])
            ->assertOk()->assertJson(['nom' => 'Renommé']);

        // centrale_id is ignored
        $this->patchJson("/api/v1/equipements/{$equipement->id}", ['nom' => 'Renommé 2', 'centrale_id' => $autre->id])
            ->assertOk();
        $this->assertNotSame($autre->id, $equipement->refresh()->centrale_id);

        $this->patchJson("/api/v1/equipements/{$equipement->id}", [])->assertStatus(422);
        $this->patchJson('/api/v1/equipements/99999', ['nom' => 'X'])->assertStatus(404);
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 14 routes listed.
