# P11 — Monthly consumption

Goal: `POST /consommations` (admin, upsert) and `GET /contrats/{contrat}/consommations` (admin = any contract, client = own contracts only). Rules: RG6, RG9, RG16.
Commit message: `P11: consommations`

Read `00_READ_FIRST.md` rules first. P01..P10 must be done.

Business rules to implement exactly:
- `periode` is the FIRST day of a month (`2026-03-01`). Any other day -> 422 on `periode`.
- One value per contract and per month. POSTing the same month again REPLACES the value: answer **200**. A new month: answer **201**. (The UI asks the admin to confirm before replacing; the server just replaces.)
- The month must overlap the contract period: contract start <= last day of the month AND (contract end is null OR contract end >= first day of the month). Otherwise 422 on `periode`.
- Unknown `contrat_id` -> 404.
- Listing: returns the months overlapping the optional range `du..au`, oldest first. A month overlaps the range when `periode <= au` and `periode >= first day of the month of du`. No `du`/`au` -> all months. Dates here are calendar dates (no timezone conversion).
- A client asking for a contract that is not his own gets 404.

## 11.1 Resource
`app/Http/Resources/ConsommationResource.php` (contract "Consommation")
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ConsommationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'contrat_id' => $this->contrat_id,
            'periode' => $this->periode->toDateString(),
            'energie_kwh' => (float) $this->energie_kwh,
        ];
    }
}
```

## 11.2 Form requests
`app/Http/Requests/StoreConsommationRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreConsommationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // existence of the contract is checked in the service (contract wants 404, not 422)
            'contrat_id' => ['required', 'integer', 'min:1'],
            'periode' => ['required', 'date_format:Y-m-d', 'regex:/^\d{4}-\d{2}-01$/'],
            'energie_kwh' => ['required', 'numeric', 'min:0'],
        ];
    }

    public function messages(): array
    {
        return ['periode.regex' => 'La période doit être le premier jour du mois (AAAA-MM-01).'];
    }
}
```
`app/Http/Requests/PeriodeFacultativeRequest.php` (optional `du` / `au`; reused by the dashboard in P12)
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PeriodeFacultativeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $au = ['sometimes', 'nullable', 'date_format:Y-m-d'];

        if ($this->filled('du')) {
            $au[] = 'after_or_equal:du';
        }

        return [
            'du' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'au' => $au,
        ];
    }
}
```

## 11.3 Service
`app/Services/ConsommationService.php`
```php
<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConsommationService
{
    /**
     * RG16. Returns [consommation, remplacee]: remplacee = true when an existing value was replaced (HTTP 200),
     * false when a new value was created (HTTP 201).
     *
     * @return array{0: Consommation, 1: bool}
     */
    public function enregistrer(array $data, User $admin): array
    {
        $contrat = Contrat::find($data['contrat_id']);

        if (! $contrat) {
            throw ApiException::introuvable('Contrat introuvable.');
        }

        $this->verifierChevauchement($contrat, $data['periode']);

        return DB::transaction(function () use ($contrat, $data, $admin) {
            $existante = Consommation::where('contrat_id', $contrat->id)
                ->where('periode', $data['periode'])
                ->first();

            if ($existante) {
                $existante->update([
                    'energie_kwh' => $data['energie_kwh'],
                    'enregistree_par' => $admin->id,
                ]);

                return [$existante->refresh(), true];
            }

            $creee = Consommation::create([
                'contrat_id' => $contrat->id,
                'periode' => $data['periode'],
                'energie_kwh' => $data['energie_kwh'],
                'enregistree_par' => $admin->id,
            ]);

            return [$creee->refresh(), false];
        });
    }

    /**
     * Months of a contract, oldest first. $du / $au are optional YYYY-MM-DD.
     *
     * @return Collection<int, Consommation>
     */
    public function lister(Contrat $contrat, ?string $du, ?string $au): Collection
    {
        return Consommation::where('contrat_id', $contrat->id)
            ->when($du, fn ($q) => $q->where('periode', '>=', CarbonImmutable::parse($du)->startOfMonth()->toDateString()))
            ->when($au, fn ($q) => $q->where('periode', '<=', $au))
            ->orderBy('periode')
            ->get();
    }

    private function verifierChevauchement(Contrat $contrat, string $periode): void
    {
        $debutMois = CarbonImmutable::parse($periode)->toDateString();
        $finMois = CarbonImmutable::parse($periode)->endOfMonth()->toDateString();

        $debutContrat = $contrat->date_debut->toDateString();
        $finContrat = $contrat->date_fin?->toDateString();

        $chevauche = $debutContrat <= $finMois && ($finContrat === null || $finContrat >= $debutMois);

        if (! $chevauche) {
            throw ValidationException::withMessages([
                'periode' => ['Ce mois ne chevauche pas la période du contrat.'],
            ]);
        }
    }
}
```

## 11.4 Controller
`app/Http/Controllers/Api/V1/ConsommationController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\PeriodeFacultativeRequest;
use App\Http\Requests\StoreConsommationRequest;
use App\Http\Resources\ConsommationResource;
use App\Models\Contrat;
use App\Services\ConsommationService;
use App\Services\ContratService;
use Illuminate\Http\JsonResponse;

class ConsommationController extends ApiController
{
    public function __construct(
        private readonly ConsommationService $consommations,
        private readonly ContratService $contrats,
    ) {}

    /** POST /consommations (ADMIN): 201 if created, 200 if an existing month was replaced */
    public function store(StoreConsommationRequest $request): JsonResponse
    {
        [$consommation, $remplacee] = $this->consommations->enregistrer($request->validated(), $request->user());

        $resource = new ConsommationResource($consommation);

        return $remplacee ? $this->un($resource) : $this->cree($resource);
    }

    /** GET /contrats/{contrat}/consommations (ADMIN: any contract, CLIENT: own contracts only, else 404) */
    public function parContrat(PeriodeFacultativeRequest $request, Contrat $contrat): JsonResponse
    {
        $this->contrats->verifierAcces($request->user(), $contrat);

        return $this->liste(
            ConsommationResource::class,
            $this->consommations->lister($contrat, $request->validated('du'), $request->validated('au')),
        );
    }
}
```

## 11.5 Routes
In `routes/api.php` add `use App\Http\Controllers\Api\V1\ConsommationController;` and:
1. REPLACE the line `// [P11+] more administrator routes are added here` (admin group) with:
```php
            Route::post('consommations', [ConsommationController::class, 'store']);
            // [P12+] more administrator routes are added here
```
2. REPLACE the line `// [P11+] routes shared by ADMIN and CLIENT are added here` (outside the admin group) with:
```php
        // Shared by ADMIN and CLIENT (ownership is checked in the controller/service)
        Route::get('contrats/{contrat}/consommations', [ConsommationController::class, 'parContrat']);
        // [P13+] the shared consumption PDF route is added here
```

## 11.6 Tests
Create `tests/Feature/ConsommationTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Consommation;
use App\Models\Contrat;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConsommationTest extends TestCase
{
    use RefreshDatabase;

    private function post(Contrat $contrat, string $periode, float $kwh)
    {
        return $this->postJson('/api/v1/consommations', ['contrat_id' => $contrat->id, 'periode' => $periode, 'energie_kwh' => $kwh]);
    }

    public function test_client_cannot_post(): void
    {
        $this->actingAsClient();
        $contrat = Contrat::factory()->create();
        $this->post($contrat, '2026-03-01', 10)->assertStatus(403);
    }

    public function test_create_gives_201_and_replace_gives_200(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);

        $this->post($contrat, '2026-03-01', 1000)
            ->assertStatus(201)
            ->assertJson(['contrat_id' => $contrat->id, 'periode' => '2026-03-01'])
            ->assertJsonStructure(['id', 'contrat_id', 'periode', 'energie_kwh']);

        $this->post($contrat, '2026-03-01', 1500)->assertStatus(200);

        $this->assertSame(1, Consommation::count());
        $this->assertSame(1500.0, (float) Consommation::first()->energie_kwh);
    }

    public function test_period_must_be_first_day_of_month(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();

        $this->post($contrat, '2026-03-15', 10)->assertStatus(422)->assertJsonStructure(['erreurs' => ['periode']]);
        $this->post($contrat, '2026-03', 10)->assertStatus(422);
    }

    public function test_negative_value_and_unknown_contract(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();

        $this->post($contrat, '2026-03-01', -5)->assertStatus(422)->assertJsonStructure(['erreurs' => ['energie_kwh']]);
        $this->postJson('/api/v1/consommations', ['contrat_id' => 99999, 'periode' => '2026-03-01', 'energie_kwh' => 5])
            ->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_month_must_overlap_the_contract(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-03-15', 'date_fin' => '2026-04-10']);

        $this->post($contrat, '2026-02-01', 1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['periode']]); // ends before start
        $this->post($contrat, '2026-03-01', 1)->assertStatus(201); // contains the start day
        $this->post($contrat, '2026-04-01', 1)->assertStatus(201); // contains the end day
        $this->post($contrat, '2026-05-01', 1)->assertStatus(422); // begins after end
    }

    public function test_list_is_oldest_first_and_filtered_by_overlapping_months(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);
        foreach (['2026-04-01', '2026-02-01', '2026-03-01'] as $p) {
            Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => $p]);
        }

        $all = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertOk();
        $this->assertSame(['2026-02-01', '2026-03-01', '2026-04-01'], array_column($all->json('data'), 'periode'));

        // du in the middle of March keeps March (the month overlaps the range)
        $r = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?du=2026-03-15&au=2026-04-30")->assertOk();
        $this->assertSame(['2026-03-01', '2026-04-01'], array_column($r->json('data'), 'periode'));

        // au = first day of March keeps March but not April
        $r = $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?au=2026-03-01")->assertOk();
        $this->assertSame(['2026-02-01', '2026-03-01'], array_column($r->json('data'), 'periode'));

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations?du=2026-04-01&au=2026-03-01")->assertStatus(422);
    }

    public function test_client_sees_only_own_contract_and_other_gives_404(): void
    {
        $client = $this->actingAsClient();
        $mine = Contrat::factory()->create(['client_id' => $client->id]);
        $other = Contrat::factory()->create();
        Consommation::factory()->create(['contrat_id' => $mine->id]);
        Consommation::factory()->create(['contrat_id' => $other->id]);

        $this->getJson("/api/v1/contrats/{$mine->id}/consommations")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/contrats/{$other->id}/consommations")->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_admin_can_read_any_contract_and_unknown_is_404(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create();
        Consommation::factory()->create(['contrat_id' => $contrat->id]);

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/contrats/99999/consommations')->assertStatus(404);
    }

    public function test_temporary_password_client_is_blocked(): void
    {
        $client = $this->actingAsClient(['doit_changer_mot_de_passe' => true]);
        $contrat = Contrat::factory()->create(['client_id' => $client->id]);

        $this->getJson("/api/v1/contrats/{$contrat->id}/consommations")->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 24 routes listed.
