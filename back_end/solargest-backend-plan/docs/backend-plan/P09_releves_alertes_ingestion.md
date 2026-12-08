# P09 — Simulator endpoint and automatic alerts

Goal: `POST /simulateur/releves` (API key) stores ONE reading and creates alerts automatically. Rules: RG4, RG6, RG7, RG8, RG17.
Commit message: `P09: reading ingestion and alert generation`

Read `00_READ_FIRST.md` rules first. P01..P08 must be done.

Processing order for one request (do NOT change the order):
1. `X-API-Key` valid? else 401 `CLE_API_INVALIDE` (middleware `api.key`, already exists).
2. Body valid? else 422 `VALIDATION`.
3. Inverter with that `numero_serie` exists? else 404 `ONDULEUR_INCONNU`.
4. A reading already exists for that inverter and that exact `horodatage`? else 409 `RELEVE_EXISTANT` (nothing is overwritten).
5. Save the reading, then evaluate the alert rules (RG7, RG8), then answer 201.

## 9.1 Resource
`app/Http/Resources/ReleveResource.php` (contract "Releve"; relation `equipement` MUST be loaded)
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReleveResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'equipement' => new EquipementResumeResource($this->equipement),
            'horodatage' => $this->horodatage->utc()->toIso8601String(),
            'energie_kwh' => (float) $this->energie_kwh,
        ];
    }
}
```

## 9.2 Form request
`app/Http/Requests/NouveauReleveRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class NouveauReleveRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'numero_serie' => ['required', 'string', 'max:100'],
            'horodatage' => ['required', 'string', 'date'],   // ISO 8601, e.g. 2026-06-10T09:30:00Z
            'energie_kwh' => ['required', 'numeric', 'min:0'], // RG6
        ];
    }
}
```

## 9.3 Alert service (rules RG7 and RG8)
`app/Services/AlerteService.php` (more methods are added in P10; for now only `evaluer`)
```php
<?php

namespace App\Services;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use App\Models\Alerte;
use App\Models\Equipement;
use App\Models\Releve;

class AlerteService
{
    /**
     * RG7: only readings whose LOCAL hour (Africa/Casablanca) satisfies start <= hour < end are evaluated
     *   - energy == 0                -> PANNE
     *   - 0 < energy < plant threshold -> PRODUCTION_FAIBLE
     * RG8: no new alert if an alert of the same type is still NON_TRAITEE for this inverter.
     * Returns the created alert, or null.
     */
    public function evaluer(Equipement $equipement, Releve $releve): ?Alerte
    {
        $heureLocale = (int) $releve->horodatage->copy()->setTimezone(config('solargest.timezone'))->format('G');

        if ($heureLocale < config('solargest.alertes.heure_debut') || $heureLocale >= config('solargest.alertes.heure_fin')) {
            return null;
        }

        $energie = (float) $releve->energie_kwh;
        $seuil = (float) $equipement->centrale->seuil_production_faible_kwh;

        if ($energie == 0.0) {
            $type = TypeAlerte::PANNE;
        } elseif ($energie < $seuil) {
            $type = TypeAlerte::PRODUCTION_FAIBLE;
        } else {
            return null;
        }

        $dejaOuverte = Alerte::where('equipement_id', $equipement->id)
            ->where('type', $type->value)
            ->where('statut', StatutAlerte::NON_TRAITEE->value)
            ->exists();

        if ($dejaOuverte) {
            return null;
        }

        return Alerte::create([
            'equipement_id' => $equipement->id,
            'type' => $type,
            'statut' => StatutAlerte::NON_TRAITEE,
            'date_creation' => now(),
        ]);
    }
}
```

## 9.4 Reading service
`app/Services/ReleveService.php` (more methods are added in P10; for now only `enregistrer`)
```php
<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Equipement;
use App\Models\Releve;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class ReleveService
{
    public function __construct(private readonly AlerteService $alertes) {}

    /**
     * @return array{0: Releve, 1: bool}  [the saved reading, whether an alert was created]
     */
    public function enregistrer(array $data): array
    {
        $equipement = Equipement::with('centrale')->where('numero_serie', $data['numero_serie'])->first();

        if (! $equipement) {
            throw new ApiException(404, 'ONDULEUR_INCONNU', 'Aucun onduleur ne porte ce numéro de série.');
        }

        // Normalised to UTC, whole seconds. A string without time zone is read as UTC.
        $horodatage = CarbonImmutable::parse($data['horodatage'], 'UTC')->utc()->startOfSecond();

        $existe = Releve::where('equipement_id', $equipement->id)->where('horodatage', $horodatage)->exists();
        if ($existe) {
            throw $this->doublon();
        }

        try {
            return DB::transaction(function () use ($equipement, $horodatage, $data) {
                $releve = Releve::create([
                    'equipement_id' => $equipement->id,
                    'horodatage' => $horodatage,
                    'energie_kwh' => $data['energie_kwh'],
                ]);

                $alerte = $this->alertes->evaluer($equipement, $releve);

                return [$releve->load('equipement:id,nom,numero_serie'), $alerte !== null];
            });
        } catch (UniqueConstraintViolationException) {
            // two identical readings arrived at the same time: the database unique index wins (RG17)
            throw $this->doublon();
        }
    }

    private function doublon(): ApiException
    {
        return new ApiException(409, 'RELEVE_EXISTANT', 'Un relevé existe déjà pour cet onduleur à cet horodatage.');
    }
}
```

## 9.5 Controller
`app/Http/Controllers/Api/V1/SimulateurController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\NouveauReleveRequest;
use App\Http\Resources\ReleveResource;
use App\Services\ReleveService;
use Illuminate\Http\JsonResponse;

class SimulateurController extends ApiController
{
    public function __construct(private readonly ReleveService $releves) {}

    public function store(NouveauReleveRequest $request): JsonResponse
    {
        [$releve, $alerteCreee] = $this->releves->enregistrer($request->validated());

        return response()->json([
            'message' => 'Relevé enregistré.',
            'releve' => new ReleveResource($releve),
            'alerte_creee' => $alerteCreee,
        ], 201);
    }
}
```

## 9.6 Route
In `routes/api.php` add `use App\Http\Controllers\Api\V1\SimulateurController;` and REPLACE the line `// [P09] simulator route (api.key) is added here` with:
```php
// Simulator (API key, no user account)
Route::post('simulateur/releves', [SimulateurController::class, 'store'])->middleware('api.key');
```
Also, in the admin group, REPLACE the line `// [P09+] more administrator routes are added here` with the line `// [P10+] more administrator routes are added here` (nothing is added in the admin group in this step).

## 9.7 Tests
Create `tests/Feature/ReleveIngestionTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Enums\StatutAlerte;
use App\Models\Alerte;
use App\Models\Centrale;
use App\Models\Equipement;
use App\Models\Releve;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReleveIngestionTest extends TestCase
{
    use RefreshDatabase;

    private Equipement $onduleur;

    protected function setUp(): void
    {
        parent::setUp();
        config(['solargest.simulateur_api_key' => 'test-key']);
        $centrale = Centrale::factory()->create(['seuil_production_faible_kwh' => 50]);
        $this->onduleur = Equipement::factory()->create(['centrale_id' => $centrale->id, 'numero_serie' => 'SN-1']);
    }

    private function envoyer(string $horodatage, float $energie, string $serie = 'SN-1', ?string $cle = 'test-key')
    {
        $headers = $cle ? ['X-API-Key' => $cle] : [];

        return $this->postJson('/api/v1/simulateur/releves', [
            'numero_serie' => $serie, 'horodatage' => $horodatage, 'energie_kwh' => $energie,
        ], $headers);
    }

    // 2026-06-10: Africa/Casablanca is UTC+1, so local hour = UTC hour + 1

    public function test_api_key_is_required(): void
    {
        $this->envoyer('2026-06-10T08:00:00Z', 10, 'SN-1', null)->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);
        $this->envoyer('2026-06-10T08:00:00Z', 10, 'SN-1', 'wrong')->assertStatus(401);
        $this->assertDatabaseCount('releves', 0);
    }

    public function test_valid_reading_is_stored_and_answer_has_contract_shape(): void
    {
        $response = $this->envoyer('2026-06-10T07:00:00Z', 80)
            ->assertStatus(201)
            ->assertJsonStructure(['message', 'releve' => ['id', 'equipement' => ['id', 'nom', 'numero_serie'], 'horodatage', 'energie_kwh'], 'alerte_creee'])
            ->assertJson(['alerte_creee' => false])
            ->assertJsonPath('releve.equipement.numero_serie', 'SN-1');
        $this->assertEquals(80, $response->json('releve.energie_kwh'));
        $this->assertDatabaseCount('releves', 1);
    }

    public function test_unknown_serial_number(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', 10, 'NOPE')->assertStatus(404)->assertJson(['code' => 'ONDULEUR_INCONNU']);
    }

    public function test_validation(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', -1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['energie_kwh']]);
        $this->envoyer('pas-une-date', 1)->assertStatus(422)->assertJsonStructure(['erreurs' => ['horodatage']]);
        $this->postJson('/api/v1/simulateur/releves', [], ['X-API-Key' => 'test-key'])->assertStatus(422);
    }

    public function test_duplicate_is_refused_and_does_not_overwrite(): void
    {
        $this->envoyer('2026-06-10T07:00:00Z', 80)->assertStatus(201);
        $this->envoyer('2026-06-10T07:00:00Z', 999)->assertStatus(409)->assertJson(['code' => 'RELEVE_EXISTANT']);

        $this->assertDatabaseCount('releves', 1);
        $this->assertSame(80.0, (float) Releve::first()->energie_kwh);
    }

    public function test_same_timestamp_on_another_inverter_is_allowed(): void
    {
        Equipement::factory()->create(['numero_serie' => 'SN-2']);
        $this->envoyer('2026-06-10T07:00:00Z', 80, 'SN-1')->assertStatus(201);
        $this->envoyer('2026-06-10T07:00:00Z', 80, 'SN-2')->assertStatus(201);
    }

    public function test_zero_inside_window_creates_panne_and_window_boundaries(): void
    {
        // local 10:00 (09:00Z) is INSIDE
        $this->envoyer('2026-06-10T09:00:00Z', 0)->assertStatus(201)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseHas('alertes', ['equipement_id' => $this->onduleur->id, 'type' => 'PANNE', 'statut' => 'NON_TRAITEE']);
    }

    public function test_zero_before_10h_local_creates_nothing(): void
    {
        // local 09:59 (08:59Z)
        $this->envoyer('2026-06-10T08:59:00Z', 0)->assertStatus(201)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);
    }

    public function test_16h_local_is_outside_and_15h59_is_inside(): void
    {
        // local 16:00 (15:00Z) is OUTSIDE
        $this->envoyer('2026-06-10T15:00:00Z', 0)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);

        // local 15:59 (14:59Z) is INSIDE
        $this->envoyer('2026-06-10T14:59:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseCount('alertes', 1);
    }

    public function test_low_production_below_threshold(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 10)->assertJson(['alerte_creee' => true]);
        $this->assertDatabaseHas('alertes', ['type' => 'PRODUCTION_FAIBLE']);
    }

    public function test_reading_equal_or_above_threshold_creates_nothing(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 50)->assertJson(['alerte_creee' => false]);
        $this->envoyer('2026-06-10T10:05:00Z', 60)->assertJson(['alerte_creee' => false]);
        $this->assertDatabaseCount('alertes', 0);
    }

    public function test_no_second_alert_of_same_type_while_first_is_untreated(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->envoyer('2026-06-10T10:05:00Z', 0)->assertJson(['alerte_creee' => false]);
        $this->assertSame(1, Alerte::count());

        // once treated, a new PANNE can be created
        Alerte::query()->update(['statut' => StatutAlerte::TRAITEE->value, 'date_traitement' => now()]);
        $this->envoyer('2026-06-10T10:10:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->assertSame(2, Alerte::count());
    }

    public function test_other_alert_type_is_allowed_while_panne_is_open(): void
    {
        $this->envoyer('2026-06-10T10:00:00Z', 0)->assertJson(['alerte_creee' => true]);
        $this->envoyer('2026-06-10T10:05:00Z', 10)->assertJson(['alerte_creee' => true]);
        $this->assertSame(2, Alerte::count());
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 19 routes listed (the new one is `POST simulateur/releves`).
