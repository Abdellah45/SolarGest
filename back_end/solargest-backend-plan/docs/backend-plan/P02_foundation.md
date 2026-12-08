# P02 — Foundation: enums, errors, middleware, French messages, helpers

Goal: everything shared by all endpoints. After this step, every error produced by Laravel has the contract shape.
Commit message: `P02: foundation (enums, errors, middleware, helpers)`

Read `00_READ_FIRST.md` rules first. P01 must be done.

## 2.1 Enums (create folder `app/Enums`)

Create these 5 files exactly. All are string-backed enums.

`app/Enums/Role.php`
```php
<?php

namespace App\Enums;

enum Role: string
{
    case ADMINISTRATEUR = 'ADMINISTRATEUR';
    case CLIENT = 'CLIENT';
}
```
`app/Enums/StatutCompte.php`
```php
<?php

namespace App\Enums;

enum StatutCompte: string
{
    case ACTIF = 'ACTIF';
    case DESACTIVE = 'DESACTIVE';
}
```
`app/Enums/TypeAlerte.php`
```php
<?php

namespace App\Enums;

enum TypeAlerte: string
{
    case PANNE = 'PANNE';
    case PRODUCTION_FAIBLE = 'PRODUCTION_FAIBLE';
}
```
`app/Enums/StatutAlerte.php`
```php
<?php

namespace App\Enums;

enum StatutAlerte: string
{
    case NON_TRAITEE = 'NON_TRAITEE';
    case TRAITEE = 'TRAITEE';
}
```
`app/Enums/TypeEquipement.php`
```php
<?php

namespace App\Enums;

enum TypeEquipement: string
{
    case ONDULEUR = 'ONDULEUR';
}
```

## 2.2 ApiException
Create `app/Exceptions/ApiException.php`:
```php
<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Business error rendered with the contract shape {message, code}.
 */
class ApiException extends RuntimeException
{
    /**
     * @param  array<string, string>  $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $codeErreur,
        string $message,
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }

    public function render(): JsonResponse
    {
        return response()->json(
            ['message' => $this->getMessage(), 'code' => $this->codeErreur],
            $this->status,
            $this->headers,
        );
    }

    public static function introuvable(string $message = 'Ressource introuvable.'): self
    {
        return new self(404, 'RESSOURCE_INTROUVABLE', $message);
    }
}
```

## 2.3 Global error handling
Edit `bootstrap/app.php`. Add these `use` lines at the top (keep the existing ones):
```php
use App\Http\Middleware\CheckRole;
use App\Http\Middleware\EnsurePasswordChanged;
use App\Http\Middleware\VerifyApiKey;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
```
Replace the `withMiddleware` and `withExceptions` closures with:
```php
->withMiddleware(function (Middleware $middleware): void {
    $middleware->alias([
        'role' => CheckRole::class,
        'mdp.change' => EnsurePasswordChanged::class,
        'api.key' => VerifyApiKey::class,
    ]);

    // Role and password checks must run BEFORE route-model binding, so that a forbidden user
    // gets 403 (not 404 because the bound id does not exist). Keep this order: mdp.change first, then role.
    $middleware->prependToPriorityList(SubstituteBindings::class, EnsurePasswordChanged::class);
    $middleware->prependToPriorityList(SubstituteBindings::class, CheckRole::class);
})
->withExceptions(function (Exceptions $exceptions): void {
    $exceptions->shouldRenderJsonWhen(
        fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
    );

    // 422: contract shape with code VALIDATION and "erreurs"
    $exceptions->render(function (ValidationException $e, Request $request) {
        if ($request->is('api/*') || $request->expectsJson()) {
            return response()->json([
                'message' => 'Les données fournies sont invalides.',
                'code' => 'VALIDATION',
                'erreurs' => $e->errors(),
            ], 422);
        }
    });

    // 401: missing/invalid Bearer token
    $exceptions->render(function (AuthenticationException $e, Request $request) {
        if ($request->is('api/*') || $request->expectsJson()) {
            return response()->json([
                'message' => 'Authentification requise.',
                'code' => 'NON_AUTHENTIFIE',
            ], 401);
        }
    });

    // 404: unknown route OR model not found (Laravel converts ModelNotFoundException to NotFoundHttpException)
    $exceptions->render(function (NotFoundHttpException $e, Request $request) {
        if ($request->is('api/*') || $request->expectsJson()) {
            return response()->json([
                'message' => 'Ressource introuvable.',
                'code' => 'RESSOURCE_INTROUVABLE',
            ], 404);
        }
    });
})
```
`ApiException` renders itself (it has a `render()` method) so it needs no handler here.

## 2.4 Middleware (3 files in `app/Http/Middleware`)

`CheckRole.php` — usage in routes: `role:ADMINISTRATEUR` or `role:CLIENT`.
```php
<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! in_array($user->role->value, $roles, true)) {
            throw new ApiException(403, 'ROLE_INTERDIT', "Vous n'avez pas le droit d'effectuer cette action.");
        }

        return $next($request);
    }
}
```
`EnsurePasswordChanged.php` (RG12 — server side block while the password is temporary):
```php
<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->doit_changer_mot_de_passe) {
            throw new ApiException(403, 'MOT_DE_PASSE_A_CHANGER', 'Vous devez changer votre mot de passe temporaire avant de continuer.');
        }

        return $next($request);
    }
}
```
`VerifyApiKey.php` (simulator):
```php
<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = config('solargest.simulateur_api_key');
        $given = $request->header('X-API-Key');

        if (! is_string($expected) || $expected === '' || ! is_string($given) || ! hash_equals($expected, $given)) {
            throw new ApiException(401, 'CLE_API_INVALIDE', 'Clé API invalide ou manquante.');
        }

        return $next($request);
    }
}
```

## 2.5 Helper for periods and timezone
Create `app/Support/Periode.php`:
```php
<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Date helpers. Database timestamps are UTC; business days are in Africa/Casablanca.
 */
final class Periode
{
    public static function tz(): string
    {
        return config('solargest.timezone');
    }

    /** Start of the local day `$date` (YYYY-MM-DD), expressed in UTC. Use with ">=". */
    public static function debutUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::tz())->startOfDay()->utc();
    }

    /** Start of the local day AFTER `$date`, expressed in UTC. Use with "<" (exclusive upper bound). */
    public static function finExclueUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::tz())->addDay()->startOfDay()->utc();
    }

    /** [first day, last day] of the current month in the business timezone, as YYYY-MM-DD. */
    public static function moisCourant(): array
    {
        $now = CarbonImmutable::now(self::tz());

        return [$now->startOfMonth()->toDateString(), $now->endOfMonth()->toDateString()];
    }

    /** Number of days from $du to $au, both included. */
    public static function nbJours(string $du, string $au): int
    {
        return (int) CarbonImmutable::parse($du)->diffInDays(CarbonImmutable::parse($au)) + 1;
    }
}
```

## 2.6 Resource wrapping + base controller
Edit `app/Providers/AppServiceProvider.php`: add `use Illuminate\Http\Resources\Json\JsonResource;` and put this in `boot()`:
```php
JsonResource::withoutWrapping();
```
Create `app/Http/Controllers/Api/V1/ApiController.php`:
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

abstract class ApiController extends Controller
{
    /** List response: {"data": [...]} */
    protected function liste(string $resourceClass, iterable $items): JsonResponse
    {
        return response()->json([
            'data' => $resourceClass::collection(Collection::make($items)),
        ]);
    }

    /** Single object, 200 */
    protected function un(JsonResource $resource): JsonResponse
    {
        return $resource->response()->setStatusCode(200);
    }

    /** Single object, 201 */
    protected function cree(JsonResource $resource): JsonResponse
    {
        return $resource->response()->setStatusCode(201);
    }
}
```

## 2.7 French validation messages
Create folder `lang/fr` and the file `lang/fr/validation.php`:
```php
<?php

return [
    'required' => 'Ce champ est obligatoire.',
    'string' => 'Ce champ doit être un texte.',
    'email' => 'Ce champ doit être une adresse e-mail valide.',
    'numeric' => 'Ce champ doit être un nombre.',
    'integer' => 'Ce champ doit être un entier.',
    'array' => 'Ce champ doit être une liste.',
    'date_format' => 'Ce champ doit respecter le format :format.',
    'after_or_equal' => 'Cette date ne peut pas être antérieure à :date.',
    'in' => 'La valeur choisie est invalide.',
    'exists' => 'La valeur choisie est introuvable.',
    'unique' => 'Cette valeur est déjà utilisée.',
    'same' => 'Ce champ doit être identique à :other.',
    'different' => 'Ce champ doit être différent de :other.',
    'regex' => 'Le format de ce champ est invalide.',
    'min' => [
        'numeric' => 'La valeur doit être au moins :min.',
        'string' => 'Ce champ doit contenir au moins :min caractères.',
        'array' => 'Cette liste doit contenir au moins :min éléments.',
        'file' => 'Le fichier doit faire au moins :min ko.',
    ],
    'max' => [
        'numeric' => 'La valeur ne peut pas dépasser :max.',
        'string' => 'Ce champ ne peut pas dépasser :max caractères.',
        'array' => 'Cette liste ne peut pas dépasser :max éléments.',
        'file' => 'Le fichier ne peut pas dépasser :max ko.',
    ],
    'gt' => [
        'numeric' => 'La valeur doit être supérieure à :value.',
        'string' => 'Ce champ doit être plus long que :value caractères.',
        'array' => 'Cette liste doit contenir plus de :value éléments.',
        'file' => 'Le fichier doit être supérieur à :value ko.',
    ],
    'attributes' => [],
    'custom' => [],
];
```

## 2.8 Tests
Create `tests/Feature/FoundationTest.php`:
```php
<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class FoundationTest extends TestCase
{
    public function test_unknown_api_route_returns_contract_404(): void
    {
        $this->getJson('/api/v1/n-existe-pas')
            ->assertStatus(404)
            ->assertExactJson(['message' => 'Ressource introuvable.', 'code' => 'RESSOURCE_INTROUVABLE']);
    }

    public function test_api_key_middleware(): void
    {
        config(['solargest.simulateur_api_key' => 'secret-key']);
        Route::middleware('api.key')->get('/api/v1/_test-key', fn () => response()->json(['ok' => true]));

        $this->getJson('/api/v1/_test-key')
            ->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);

        $this->getJson('/api/v1/_test-key', ['X-API-Key' => 'wrong'])
            ->assertStatus(401)->assertJson(['code' => 'CLE_API_INVALIDE']);

        $this->getJson('/api/v1/_test-key', ['X-API-Key' => 'secret-key'])
            ->assertOk();
    }
}
```

## Verify
```
php artisan test --filter=FoundationTest
```
Expected: 2 tests pass. If a test fails, read the error, fix your code, and re-run. If it still fails after 3 tries, STOP and report the exact error.
