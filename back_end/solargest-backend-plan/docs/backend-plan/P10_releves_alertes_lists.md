# P10 — Reading list, alert list, treat an alert

Goal: `GET /centrales/{centrale}/releves`, `GET /alertes`, `POST /alertes/{alerte}/traitement` (all administrator only).
Commit message: `P10: readings list and alerts`

Read `00_READ_FIRST.md` rules first. P01..P09 must be done.

## 10.1 Shared period request
`app/Http/Requests/PeriodeRequest.php` — required `du` and `au` (reused in P13 by the PDF reports). Dates are `YYYY-MM-DD`, interpreted in `Africa/Casablanca`.
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PeriodeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'du' => ['required', 'date_format:Y-m-d'],
            'au' => ['required', 'date_format:Y-m-d', 'after_or_equal:du'],
        ];
    }
}
```
`app/Http/Requests/ListeRelevesRequest.php` — same, plus the 31-day maximum
```php
<?php

namespace App\Http\Requests;

use App\Support\Periode;
use Illuminate\Validation\Validator;

class ListeRelevesRequest extends PeriodeRequest
{
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $max = config('solargest.releves_max_jours');

            if (Periode::nbJours($this->input('du'), $this->input('au')) > $max) {
                $validator->errors()->add('au', "La période ne peut pas dépasser {$max} jours.");
            }
        });
    }
}
```
`app/Http/Requests/ListeAlertesRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListeAlertesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'statut' => ['sometimes', 'string', 'in:NON_TRAITEE,TRAITEE'],
        ];
    }
}
```

## 10.2 Alert resource
`app/Http/Resources/AlerteResource.php` (contract "Alerte"; relations `equipement.centrale` MUST be loaded)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AlerteResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'equipement' => new EquipementResumeResource($this->equipement),
            'centrale' => new CentraleResumeResource($this->equipement->centrale),
            'type' => $this->type->value,
            'statut' => $this->statut->value,
            'date_creation' => $this->date_creation->utc()->toIso8601String(),
            'date_traitement' => $this->date_traitement?->utc()->toIso8601String(),
        ];
    }
}
```

## 10.3 Services
Edit `app/Services/AlerteService.php`: add these `use` lines: `use App\Exceptions\ApiException;`, `use App\Models\User;`, `use Illuminate\Support\Collection;` and add these two methods inside the class (after `evaluer`):
```php
    /** @return Collection<int, Alerte> newest first */
    public function lister(?string $statut = null): Collection
    {
        return Alerte::with('equipement.centrale')
            ->when($statut, fn ($query) => $query->where('statut', $statut))
            ->orderByDesc('date_creation')
            ->orderByDesc('id')
            ->get();
    }

    /** Marks an alert as treated by the connected administrator. 409 if it is already treated. */
    public function traiter(Alerte $alerte, User $admin): Alerte
    {
        // atomic: only one request can switch NON_TRAITEE -> TRAITEE
        $modifiees = Alerte::where('id', $alerte->id)
            ->where('statut', StatutAlerte::NON_TRAITEE->value)
            ->update([
                'statut' => StatutAlerte::TRAITEE->value,
                'date_traitement' => now(),
                'traitee_par' => $admin->id,
            ]);

        if ($modifiees === 0) {
            throw new ApiException(409, 'ALERTE_DEJA_TRAITEE', 'Cette alerte a déjà été traitée.');
        }

        return $alerte->refresh()->load('equipement.centrale');
    }
```
Edit `app/Services/ReleveService.php`: add `use App\Models\Centrale;`, `use App\Support\Periode;`, `use Illuminate\Support\Collection;` and add this method inside the class:
```php
    /**
     * Readings of all the inverters of a plant for the days du..au (inclusive, Africa/Casablanca),
     * newest first.
     *
     * @return Collection<int, Releve>
     */
    public function listerParCentrale(Centrale $centrale, string $du, string $au): Collection
    {
        return Releve::with('equipement:id,nom,numero_serie')
            ->whereIn('equipement_id', $centrale->equipements()->select('id'))
            ->where('horodatage', '>=', Periode::debutUtc($du))
            ->where('horodatage', '<', Periode::finExclueUtc($au))
            ->orderByDesc('horodatage')
            ->orderByDesc('id')
            ->get();
    }
```

## 10.4 Controllers
`app/Http/Controllers/Api/V1/ReleveController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ListeRelevesRequest;
use App\Http\Resources\ReleveResource;
use App\Models\Centrale;
use App\Services\ReleveService;
use Illuminate\Http\JsonResponse;

class ReleveController extends ApiController
{
    public function __construct(private readonly ReleveService $releves) {}

    public function parCentrale(ListeRelevesRequest $request, Centrale $centrale): JsonResponse
    {
        return $this->liste(
            ReleveResource::class,
            $this->releves->listerParCentrale($centrale, $request->validated('du'), $request->validated('au')),
        );
    }
}
```
`app/Http/Controllers/Api/V1/AlerteController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ListeAlertesRequest;
use App\Http\Resources\AlerteResource;
use App\Models\Alerte;
use App\Services\AlerteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AlerteController extends ApiController
{
    public function __construct(private readonly AlerteService $alertes) {}

    public function index(ListeAlertesRequest $request): JsonResponse
    {
        return $this->liste(AlerteResource::class, $this->alertes->lister($request->validated('statut')));
    }

    public function traiter(Request $request, Alerte $alerte): JsonResponse
    {
        return $this->un(new AlerteResource($this->alertes->traiter($alerte, $request->user())));
    }
}
```

## 10.5 Routes
In `routes/api.php` add the `use` lines for `ReleveController` and `AlerteController`, and REPLACE the line `// [P10+] more administrator routes are added here` with:
```php
            Route::get('centrales/{centrale}/releves', [ReleveController::class, 'parCentrale']);

            Route::get('alertes', [AlerteController::class, 'index']);
            Route::post('alertes/{alerte}/traitement', [AlerteController::class, 'traiter']);
            // [P11+] more administrator routes are added here
```

## 10.6 Tests
Create `tests/Feature/ReleveListTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReleveListTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_is_forbidden(): void
    {
        $this->actingAsClient();
        $centrale = Centrale::factory()->create();
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-10")->assertStatus(403);
    }

    public function test_unknown_plant_is_404(): void
    {
        $this->actingAsAdmin();
        $this->getJson('/api/v1/centrales/99999/releves?du=2026-06-10&au=2026-06-10')->assertStatus(404);
    }

    public function test_du_and_au_are_required_and_ordered(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->getJson("/api/v1/centrales/{$centrale->id}/releves")->assertStatus(422)->assertJsonStructure(['erreurs' => ['du', 'au']]);
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-09")->assertStatus(422);
    }

    public function test_range_is_limited_to_31_days(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();

        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-01&au=2026-07-01")->assertStatus(422); // 31 days + 1
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-01&au=2026-07-01")->assertJsonStructure(['erreurs' => ['au']]);
        $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-05-31&au=2026-06-30")->assertOk(); // exactly 31 days
    }

    public function test_filters_by_local_days_sorted_newest_first_and_only_this_plant(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create();
        $onduleur = Equipement::factory()->create(['centrale_id' => $centrale->id]);
        $autre = Equipement::factory()->create(); // another plant

        // Casablanca = UTC+1 in June. Local day 2026-06-10 = 2026-06-09T23:00:00Z .. 2026-06-10T22:59:59Z
        $avant = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-09 22:59:59']);   // local 23:59:59 on 06-09
        $debut = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-09 23:00:00']);   // local 00:00 on 06-10
        $fin = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-10 22:59:59']);     // local 23:59:59 on 06-10
        $apres = Releve::factory()->create(['equipement_id' => $onduleur->id, 'horodatage' => '2026-06-10 23:00:00']);   // local 00:00 on 06-11
        Releve::factory()->create(['equipement_id' => $autre->id, 'horodatage' => '2026-06-10 12:00:00']);

        $response = $this->getJson("/api/v1/centrales/{$centrale->id}/releves?du=2026-06-10&au=2026-06-10")->assertOk();

        $ids = array_column($response->json('data'), 'id');
        $this->assertSame([$fin->id, $debut->id], $ids); // newest first, boundaries respected
        $response->assertJsonStructure(['data' => [['id', 'equipement' => ['id', 'nom', 'numero_serie'], 'horodatage', 'energie_kwh']]]);
    }
}
```
Create `tests/Feature/AlerteTest.php`:
```php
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
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 22 routes listed.
