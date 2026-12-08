# P12 — Dashboard

Goal: `GET /tableau-de-bord?du=&au=` (administrator). Rules: RG5, "null means no data".
Commit message: `P12: dashboard`

Read `00_READ_FIRST.md` rules first. P01..P11 must be done.

Business rules to implement exactly:
- `du` / `au` optional. If missing, they default to the first / last day of the CURRENT month in `Africa/Casablanca` (each one separately). If `au < du` -> 422.
- Production of a plant = SUM of the readings of its inverters for the local days du..au (RG5). Use `Periode::debutUtc($du)` (>=) and `Periode::finExclueUtc($au)` (<).
- Consumption of a plant = SUM of the consumptions of its contracts whose month overlaps du..au: `periode >= first day of du's month` AND `periode <= au`.
- **Every plant is listed**, even without data. A plant with NO reading (or NO consumption) in the period has `null`, NOT 0. The total is `null` if no plant has data, otherwise the sum.
- `alertes_non_traitees` = count of ALL alerts with status NON_TRAITEE, whatever the period.
- The response is a plain object (not wrapped in `data`).

## 12.1 Service
`app/Services/DashboardService.php`
```php
<?php

namespace App\Services;

use App\Enums\StatutAlerte;
use App\Models\Alerte;
use App\Models\Centrale;
use App\Support\Periode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DashboardService
{
    public function calculer(?string $du, ?string $au): array
    {
        [$debutMois, $finMois] = Periode::moisCourant();
        $du ??= $debutMois;
        $au ??= $finMois;

        if ($au < $du) {
            throw ValidationException::withMessages([
                'au' => ['La date de fin ne peut pas être antérieure à la date de début.'],
            ]);
        }

        // centrale_id => total (only plants that have data appear in these maps)
        $production = DB::table('releves')
            ->join('equipements', 'equipements.id', '=', 'releves.equipement_id')
            ->where('releves.horodatage', '>=', Periode::debutUtc($du)->format('Y-m-d H:i:s'))
            ->where('releves.horodatage', '<', Periode::finExclueUtc($au)->format('Y-m-d H:i:s'))
            ->groupBy('equipements.centrale_id')
            ->selectRaw('equipements.centrale_id as centrale_id, SUM(releves.energie_kwh) as total')
            ->pluck('total', 'centrale_id');

        $consommation = DB::table('consommations')
            ->join('contrats', 'contrats.id', '=', 'consommations.contrat_id')
            ->where('consommations.periode', '>=', CarbonImmutable::parse($du)->startOfMonth()->toDateString())
            ->where('consommations.periode', '<=', $au)
            ->groupBy('contrats.centrale_id')
            ->selectRaw('contrats.centrale_id as centrale_id, SUM(consommations.energie_kwh) as total')
            ->pluck('total', 'centrale_id');

        $centrales = Centrale::orderBy('nom')->get(['id', 'nom']);

        return [
            'periode' => ['du' => $du, 'au' => $au],
            'production_totale_kwh' => $production->isEmpty() ? null : (float) $production->sum(),
            'consommation_totale_kwh' => $consommation->isEmpty() ? null : (float) $consommation->sum(),
            'alertes_non_traitees' => Alerte::where('statut', StatutAlerte::NON_TRAITEE->value)->count(),
            'production_par_centrale' => $centrales->map(fn (Centrale $c) => [
                'centrale_id' => $c->id,
                'centrale_nom' => $c->nom,
                'production_kwh' => $production->has($c->id) ? (float) $production[$c->id] : null,
            ])->values()->all(),
            'consommation_par_centrale' => $centrales->map(fn (Centrale $c) => [
                'centrale_id' => $c->id,
                'centrale_nom' => $c->nom,
                'consommation_kwh' => $consommation->has($c->id) ? (float) $consommation[$c->id] : null,
            ])->values()->all(),
        ];
    }
}
```

## 12.2 Controller
`app/Http/Controllers/Api/V1/TableauDeBordController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\PeriodeFacultativeRequest;
use App\Services\DashboardService;
use Illuminate\Http\JsonResponse;

class TableauDeBordController extends ApiController
{
    public function __construct(private readonly DashboardService $dashboard) {}

    public function show(PeriodeFacultativeRequest $request): JsonResponse
    {
        return response()->json(
            $this->dashboard->calculer($request->validated('du'), $request->validated('au')),
        );
    }
}
```

## 12.3 Route
In `routes/api.php` add `use App\Http\Controllers\Api\V1\TableauDeBordController;` and REPLACE the line `// [P12+] more administrator routes are added here` with:
```php
            Route::get('tableau-de-bord', [TableauDeBordController::class, 'show']);
            // [P13+] more administrator routes are added here
```

## 12.4 Tests
Create `tests/Feature/TableauDeBordTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Alerte;
use App\Models\Centrale;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TableauDeBordTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_is_forbidden(): void
    {
        $this->actingAsClient();
        $this->getJson('/api/v1/tableau-de-bord')->assertStatus(403);
    }

    public function test_no_data_gives_nulls_but_lists_plants_and_counts_open_alerts(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale A']);
        Alerte::factory()->count(2)->create();
        Alerte::factory()->traitee()->create();

        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')
            ->assertOk()
            ->assertJsonPath('periode', ['du' => '2026-06-01', 'au' => '2026-06-30'])
            ->assertJsonPath('production_totale_kwh', null)
            ->assertJsonPath('consommation_totale_kwh', null)
            ->assertJsonPath('alertes_non_traitees', 2)
            ->assertJsonPath('production_par_centrale.0', ['centrale_id' => $centrale->id, 'centrale_nom' => 'Centrale A', 'production_kwh' => null])
            ->assertJsonPath('consommation_par_centrale.0', ['centrale_id' => $centrale->id, 'centrale_nom' => 'Centrale A', 'consommation_kwh' => null]);
    }

    public function test_sums_production_and_consumption_per_plant(): void
    {
        $this->actingAsAdmin();
        $a = Centrale::factory()->create(['nom' => 'A']);
        $b = Centrale::factory()->create(['nom' => 'B']);
        $eqA1 = Equipement::factory()->create(['centrale_id' => $a->id]);
        $eqA2 = Equipement::factory()->create(['centrale_id' => $a->id]);

        Releve::factory()->create(['equipement_id' => $eqA1->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 10]);
        Releve::factory()->create(['equipement_id' => $eqA2->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 15.5]);
        // outside the period (local day 2026-07-01 starts 2026-06-30 23:00Z)
        Releve::factory()->create(['equipement_id' => $eqA1->id, 'horodatage' => '2026-06-30 23:00:00', 'energie_kwh' => 999]);

        $contrat = Contrat::factory()->create(['centrale_id' => $a->id, 'date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 100]);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-05-01', 'energie_kwh' => 7]); // before the period

        $json = $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')->assertOk()->json();

        $this->assertEquals(25.5, $json['production_totale_kwh']);
        $this->assertEquals(100, $json['consommation_totale_kwh']);
        $this->assertEquals(25.5, $json['production_par_centrale'][0]['production_kwh']);   // A
        $this->assertNull($json['production_par_centrale'][1]['production_kwh']);           // B has no data -> null, not 0
        $this->assertEquals(100, $json['consommation_par_centrale'][0]['consommation_kwh']);
        $this->assertNull($json['consommation_par_centrale'][1]['consommation_kwh']);
    }

    public function test_consumption_month_overlapping_the_range_is_included(): void
    {
        $this->actingAsAdmin();
        $contrat = Contrat::factory()->create(['date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 50]);

        // the range starts in the middle of June: June still overlaps
        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-20&au=2026-06-25')->assertOk()
            ->assertJsonPath('consommation_totale_kwh', 50.0);
    }

    public function test_open_alerts_are_counted_whatever_the_period(): void
    {
        $this->actingAsAdmin();
        Alerte::factory()->create(['date_creation' => '2020-01-01 10:00:00']);

        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-01&au=2026-06-30')->assertJsonPath('alertes_non_traitees', 1);
    }

    public function test_default_period_is_the_current_month(): void
    {
        $this->actingAsAdmin();
        $this->travelTo('2026-06-15 12:00:00');
        $eq = Equipement::factory()->create();
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 5]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-05-10 10:00:00', 'energie_kwh' => 1000]);

        $this->getJson('/api/v1/tableau-de-bord')->assertOk()
            ->assertJsonPath('periode', ['du' => '2026-06-01', 'au' => '2026-06-30'])
            ->assertJsonPath('production_totale_kwh', 5.0);
    }

    public function test_invalid_range(): void
    {
        $this->actingAsAdmin();
        $this->getJson('/api/v1/tableau-de-bord?du=2026-06-10&au=2026-06-01')->assertStatus(422);
        $this->getJson('/api/v1/tableau-de-bord?du=bad')->assertStatus(422);
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 25 routes listed.
