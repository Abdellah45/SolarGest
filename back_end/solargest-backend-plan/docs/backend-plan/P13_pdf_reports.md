# P13 — PDF reports

Goal: `GET /rapports/production.pdf` (admin) and `GET /rapports/consommation.pdf` (admin: any contract; client: own contracts only, else 404). Rules: RG5, RG9, RG15. PDFs are generated on demand with `barryvdh/laravel-dompdf` and NEVER stored in the database or on disk.
Commit message: `P13: pdf reports`

Read `00_READ_FIRST.md` rules first. P01..P12 must be done. The package `barryvdh/laravel-dompdf` was installed in P01 (check `composer.json`; if missing run `composer require barryvdh/laravel-dompdf`).

Business rules:
- Query parameters: production -> `centrale_id`, `du`, `au`; consumption -> `contrat_id`, `du`, `au` (all required, `au >= du`, dates `YYYY-MM-DD`).
- Production report content: plant name, period, installed power, total production over the period, production PER LOCAL DAY (Africa/Casablanca) in a table. **A day without any reading shows "aucune donnée" (null), NOT 0.** A day that has readings summing to 0 shows `0,00 kWh`.
- Consumption report content: client name, contract reference, associated plant, period, total consumption, detail per month (months overlapping the period, same rule as P11).
- Response: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="...pdf"`.

## 13.1 Form requests (`app/Http/Requests`)
`RapportProductionRequest.php`
```php
<?php

namespace App\Http\Requests;

class RapportProductionRequest extends PeriodeRequest
{
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'centrale_id' => ['required', 'integer', 'min:1'],
        ]);
    }
}
```
`RapportConsommationRequest.php`
```php
<?php

namespace App\Http\Requests;

class RapportConsommationRequest extends PeriodeRequest
{
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'contrat_id' => ['required', 'integer', 'min:1'],
        ]);
    }
}
```

## 13.2 Service
`app/Services/RapportService.php`
```php
<?php

namespace App\Services;

use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\Releve;
use App\Support\Periode;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

class RapportService
{
    public function __construct(private readonly ConsommationService $consommations) {}

    /**
     * Data of the production report.
     * 'jours' = one row per local day du..au: ['date' => 'YYYY-MM-DD', 'production_kwh' => float|null]
     * (null = no reading that day).
     */
    public function donneesProduction(Centrale $centrale, string $du, string $au): array
    {
        $releves = Releve::whereIn('equipement_id', $centrale->equipements()->select('id'))
            ->where('horodatage', '>=', Periode::debutUtc($du))
            ->where('horodatage', '<', Periode::finExclueUtc($au))
            ->get(['horodatage', 'energie_kwh']);

        $parJour = [];
        foreach ($releves as $releve) {
            $jour = $releve->horodatage->copy()->setTimezone(Periode::tz())->toDateString();
            $parJour[$jour] = ($parJour[$jour] ?? 0.0) + (float) $releve->energie_kwh;
        }

        $jours = [];
        $curseur = CarbonImmutable::parse($du);
        $fin = CarbonImmutable::parse($au);
        while ($curseur <= $fin) {
            $date = $curseur->toDateString();
            $jours[] = ['date' => $date, 'production_kwh' => $parJour[$date] ?? null];
            $curseur = $curseur->addDay();
        }

        return [
            'centrale' => $centrale,
            'du' => $du,
            'au' => $au,
            'total_kwh' => $parJour === [] ? null : array_sum($parJour),
            'jours' => $jours,
        ];
    }

    /** Data of the consumption report. 'mois' = ['periode' => 'YYYY-MM-01', 'energie_kwh' => float] */
    public function donneesConsommation(Contrat $contrat, string $du, string $au): array
    {
        $contrat->loadMissing(['client:id,nom', 'centrale:id,nom']);

        $mois = $this->consommations->lister($contrat, $du, $au)->map(fn ($c) => [
            'periode' => $c->periode->toDateString(),
            'energie_kwh' => (float) $c->energie_kwh,
        ])->all();

        return [
            'contrat' => $contrat,
            'du' => $du,
            'au' => $au,
            'total_kwh' => $mois === [] ? null : array_sum(array_column($mois, 'energie_kwh')),
            'mois' => $mois,
        ];
    }

    /** @return array{0: string, 1: string} [binary pdf content, file name] */
    public function pdfProduction(Centrale $centrale, string $du, string $au): array
    {
        $contenu = Pdf::loadView('pdf.production', $this->donneesProduction($centrale, $du, $au))->output();

        return [$contenu, 'rapport-production-'.Str::slug($centrale->nom)."-{$du}-{$au}.pdf"];
    }

    /** @return array{0: string, 1: string} [binary pdf content, file name] */
    public function pdfConsommation(Contrat $contrat, string $du, string $au): array
    {
        $contenu = Pdf::loadView('pdf.consommation', $this->donneesConsommation($contrat, $du, $au))->output();

        return [$contenu, 'rapport-consommation-'.Str::slug($contrat->reference)."-{$du}-{$au}.pdf"];
    }
}
```

## 13.3 Blade views (folder `resources/views/pdf`)
`resources/views/pdf/_style.blade.php`
```blade
<style>
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 12px; color: #1f2937; }
    h1 { font-size: 20px; margin: 0 0 4px 0; color: #12305a; }
    .sous-titre { color: #6b7280; margin-bottom: 18px; }
    .bloc { margin-bottom: 16px; }
    .bloc td { padding: 2px 8px 2px 0; }
    table.donnees { width: 100%; border-collapse: collapse; margin-top: 8px; }
    table.donnees th { background: #12305a; color: #ffffff; text-align: left; padding: 6px 8px; }
    table.donnees td { border-bottom: 1px solid #e5e7eb; padding: 5px 8px; }
    .droite { text-align: right; }
    .vide { color: #9ca3af; font-style: italic; }
    .total { font-size: 14px; font-weight: bold; margin: 12px 0; }
    .pied { margin-top: 24px; font-size: 10px; color: #9ca3af; }
</style>
```
`resources/views/pdf/production.blade.php`
```blade
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rapport de production</title>
    @include('pdf._style')
</head>
<body>
    <h1>Rapport de production</h1>
    <div class="sous-titre">SolarGest</div>

    <table class="bloc">
        <tr><td><strong>Centrale</strong></td><td>{{ $centrale->nom }}</td></tr>
        <tr><td><strong>Localisation</strong></td><td>{{ $centrale->localisation }}</td></tr>
        <tr><td><strong>Puissance installée</strong></td><td>{{ number_format((float) $centrale->puissance_installee_kw, 2, ',', ' ') }} kW</td></tr>
        <tr><td><strong>Période</strong></td><td>du {{ \Carbon\Carbon::parse($du)->format('d/m/Y') }} au {{ \Carbon\Carbon::parse($au)->format('d/m/Y') }}</td></tr>
    </table>

    <div class="total">
        Production totale :
        @if ($total_kwh === null)
            <span class="vide">aucune donnée</span>
        @else
            {{ number_format($total_kwh, 2, ',', ' ') }} kWh
        @endif
    </div>

    <table class="donnees">
        <thead>
            <tr><th>Jour</th><th class="droite">Production</th></tr>
        </thead>
        <tbody>
            @foreach ($jours as $jour)
                <tr>
                    <td>{{ \Carbon\Carbon::parse($jour['date'])->format('d/m/Y') }}</td>
                    <td class="droite">
                        @if ($jour['production_kwh'] === null)
                            <span class="vide">aucune donnée</span>
                        @else
                            {{ number_format($jour['production_kwh'], 2, ',', ' ') }} kWh
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="pied">Généré le {{ now()->timezone(config('solargest.timezone'))->format('d/m/Y H:i') }} (heure du Maroc)</div>
</body>
</html>
```
`resources/views/pdf/consommation.blade.php`
```blade
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rapport de consommation</title>
    @include('pdf._style')
</head>
<body>
    <h1>Rapport de consommation</h1>
    <div class="sous-titre">SolarGest</div>

    <table class="bloc">
        <tr><td><strong>Client</strong></td><td>{{ $contrat->client->nom }}</td></tr>
        <tr><td><strong>Contrat</strong></td><td>{{ $contrat->reference }}</td></tr>
        <tr><td><strong>Centrale associée</strong></td><td>{{ $contrat->centrale->nom }}</td></tr>
        <tr><td><strong>Période</strong></td><td>du {{ \Carbon\Carbon::parse($du)->format('d/m/Y') }} au {{ \Carbon\Carbon::parse($au)->format('d/m/Y') }}</td></tr>
    </table>

    <div class="total">
        Consommation totale :
        @if ($total_kwh === null)
            <span class="vide">aucune donnée</span>
        @else
            {{ number_format($total_kwh, 2, ',', ' ') }} kWh
        @endif
    </div>

    <table class="donnees">
        <thead>
            <tr><th>Mois</th><th class="droite">Consommation</th></tr>
        </thead>
        <tbody>
            @forelse ($mois as $ligne)
                <tr>
                    <td>{{ \Carbon\Carbon::parse($ligne['periode'])->locale('fr')->translatedFormat('F Y') }}</td>
                    <td class="droite">{{ number_format($ligne['energie_kwh'], 2, ',', ' ') }} kWh</td>
                </tr>
            @empty
                <tr><td colspan="2" class="vide">Aucune consommation enregistrée sur cette période.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="pied">Généré le {{ now()->timezone(config('solargest.timezone'))->format('d/m/Y H:i') }} (heure du Maroc)</div>
</body>
</html>
```

## 13.4 Controller
`app/Http/Controllers/Api/V1/RapportController.php`
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Requests\RapportConsommationRequest;
use App\Http\Requests\RapportProductionRequest;
use App\Models\Centrale;
use App\Models\Contrat;
use App\Services\ContratService;
use App\Services\RapportService;
use Illuminate\Http\Response;

class RapportController extends ApiController
{
    public function __construct(
        private readonly RapportService $rapports,
        private readonly ContratService $contrats,
    ) {}

    /** ADMIN only (route middleware) */
    public function production(RapportProductionRequest $request): Response
    {
        $centrale = Centrale::find($request->validated('centrale_id'))
            ?? throw ApiException::introuvable('Centrale introuvable.');

        [$contenu, $nom] = $this->rapports->pdfProduction($centrale, $request->validated('du'), $request->validated('au'));

        return $this->pdf($contenu, $nom);
    }

    /** ADMIN: any contract. CLIENT: own contracts only (RG9, RG15), else 404. */
    public function consommation(RapportConsommationRequest $request): Response
    {
        $contrat = Contrat::find($request->validated('contrat_id'))
            ?? throw ApiException::introuvable('Contrat introuvable.');

        $this->contrats->verifierAcces($request->user(), $contrat);

        [$contenu, $nom] = $this->rapports->pdfConsommation($contrat, $request->validated('du'), $request->validated('au'));

        return $this->pdf($contenu, $nom);
    }

    private function pdf(string $contenu, string $nom): Response
    {
        return response($contenu, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$nom.'"',
        ]);
    }
}
```

## 13.5 Routes
In `routes/api.php` add `use App\Http\Controllers\Api\V1\RapportController;` and:
1. In the admin group REPLACE the line `// [P13+] more administrator routes are added here` with:
```php
            Route::get('rapports/production.pdf', [RapportController::class, 'production']);
```
2. REPLACE the line `// [P13+] the shared consumption PDF route is added here` with:
```php
        Route::get('rapports/consommation.pdf', [RapportController::class, 'consommation']);
```

## 13.6 Tests
Create `tests/Feature/RapportTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\Centrale;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\Equipement;
use App\Models\Releve;
use App\Services\RapportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RapportTest extends TestCase
{
    use RefreshDatabase;

    public function test_production_pdf_for_admin(): void
    {
        $this->actingAsAdmin();
        $centrale = Centrale::factory()->create(['nom' => 'Centrale Sud']);

        $response = $this->get("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-01&au=2026-06-30");

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString('attachment; filename="rapport-production-centrale-sud-2026-06-01-2026-06-30.pdf"', $response->headers->get('Content-Disposition'));
        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_production_pdf_is_admin_only_and_validated(): void
    {
        $centrale = Centrale::factory()->create();

        $this->actingAsClient();
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-01&au=2026-06-30")->assertStatus(403);

        $this->actingAsAdmin();
        $this->getJson('/api/v1/rapports/production.pdf?centrale_id=99999&du=2026-06-01&au=2026-06-30')->assertStatus(404);
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}")->assertStatus(422);
        $this->getJson("/api/v1/rapports/production.pdf?centrale_id={$centrale->id}&du=2026-06-10&au=2026-06-01")->assertStatus(422);
    }

    public function test_production_data_distinguishes_no_data_from_zero(): void
    {
        $centrale = Centrale::factory()->create();
        $eq = Equipement::factory()->create(['centrale_id' => $centrale->id]);

        // Casablanca UTC+1 in June. 2026-06-10 local: one reading of 4 kWh and one of 6 kWh. 2026-06-11 local: a reading of 0.
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 10:00:00', 'energie_kwh' => 4]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 11:00:00', 'energie_kwh' => 6]);
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-11 10:00:00', 'energie_kwh' => 0]);

        $data = app(RapportService::class)->donneesProduction($centrale, '2026-06-09', '2026-06-12');
        $jours = array_column($data['jours'], 'production_kwh', 'date');

        $this->assertNull($jours['2026-06-09']);          // no reading -> null
        $this->assertSame(10.0, $jours['2026-06-10']);
        $this->assertSame(0.0, $jours['2026-06-11']);     // measured zero -> 0.0, NOT null
        $this->assertNull($jours['2026-06-12']);
        $this->assertSame(10.0, $data['total_kwh']);
    }

    public function test_production_local_day_boundary(): void
    {
        $centrale = Centrale::factory()->create();
        $eq = Equipement::factory()->create(['centrale_id' => $centrale->id]);
        // 2026-06-10 23:30 UTC = 2026-06-11 00:30 local -> belongs to 06-11
        Releve::factory()->create(['equipement_id' => $eq->id, 'horodatage' => '2026-06-10 23:30:00', 'energie_kwh' => 3]);

        $jours = array_column(app(RapportService::class)->donneesProduction($centrale, '2026-06-10', '2026-06-11')['jours'], 'production_kwh', 'date');

        $this->assertNull($jours['2026-06-10']);
        $this->assertSame(3.0, $jours['2026-06-11']);
    }

    public function test_consumption_pdf_for_admin_and_owner_client(): void
    {
        $client = $this->actingAsClient();
        $contrat = Contrat::factory()->create(['client_id' => $client->id, 'date_debut' => '2026-01-01']);
        Consommation::factory()->create(['contrat_id' => $contrat->id, 'periode' => '2026-06-01', 'energie_kwh' => 1234.5]);

        $url = "/api/v1/rapports/consommation.pdf?contrat_id={$contrat->id}&du=2026-06-01&au=2026-06-30";

        $response = $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $response->getContent());

        $this->actingAsAdmin();
        $this->get($url)->assertOk();
    }

    public function test_consumption_pdf_of_another_client_is_404_and_unknown_is_404(): void
    {
        $this->actingAsClient();
        $autre = Contrat::factory()->create();

        $this->getJson("/api/v1/rapports/consommation.pdf?contrat_id={$autre->id}&du=2026-06-01&au=2026-06-30")
            ->assertStatus(404)->assertJson(['code' => 'RESSOURCE_INTROUVABLE']);
        $this->getJson('/api/v1/rapports/consommation.pdf?contrat_id=99999&du=2026-06-01&au=2026-06-30')->assertStatus(404);
        $this->getJson('/api/v1/rapports/consommation.pdf?du=2026-06-01&au=2026-06-30')->assertStatus(422);
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; 27 routes listed (the full table of `00_READ_FIRST.md` section 4). If the PDF tests fail because of a missing PHP extension (`gd`, `mbstring`, `dom`), report which one; do not remove the tests.
