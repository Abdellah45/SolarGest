# P05 — Authentication (login, logout, /moi, change password, lockout)

Goal: contract endpoints `POST /auth/connexion`, `POST /auth/deconnexion`, `GET /moi`, `PUT /moi/mot-de-passe`, with RG11, RG12, RG14 and the 5-failures / 15-minutes lockout.
Commit message: `P05: authentication`

Read `00_READ_FIRST.md` rules first. P01..P04 must be done.

## 5.1 Resource (JSON view of a user)
Create `app/Http/Resources/UtilisateurResource.php`:
```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Contract schema "Utilisateur" */
class UtilisateurResource extends JsonResource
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
        ];
    }
}
```

## 5.2 Form requests (`app/Http/Requests`)
`LoginRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'mot_de_passe' => ['required', 'string'],
        ];
    }
}
```
`ChangePasswordRequest.php`
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ChangePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'mot_de_passe_actuel' => ['required', 'string'],
            'nouveau_mot_de_passe' => ['required', 'string', 'min:10', 'different:mot_de_passe_actuel'],
            'confirmation' => ['required', 'string', 'same:nouveau_mot_de_passe'],
        ];
    }
}
```

## 5.3 Service
Create folder `app/Services` and `app/Services/AuthService.php`:
```php
<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthService
{
    /**
     * Login (RG11). Returns ['jeton' => string, 'utilisateur' => User].
     * - unknown e-mail and wrong password give the SAME 401 answer;
     * - a disabled account is reported (403) only AFTER the password is correct;
     * - 5 failures for the same e-mail -> blocked for 15 minutes (429).
     */
    public function connecter(string $email, string $motDePasse): array
    {
        $email = strtolower(trim($email));

        $this->verifierBlocage($email);

        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check($motDePasse, $user->password)) {
            $this->enregistrerEchec($email);
            throw new ApiException(401, 'IDENTIFIANTS_INVALIDES', 'E-mail ou mot de passe incorrect.');
        }

        $this->reinitialiserEchecs($email);

        if (! $user->isActif()) {
            throw new ApiException(403, 'COMPTE_DESACTIVE', "Ce compte est désactivé. Contactez l'administrateur.");
        }

        return [
            'jeton' => $user->createToken('api')->plainTextToken,
            'utilisateur' => $user,
        ];
    }

    /** Revokes ONLY the token used for the current request. */
    public function deconnecter(User $user): void
    {
        $token = $user->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
    }

    /** RG14: change own password. A successful change also satisfies RG12. */
    public function changerMotDePasse(User $user, string $actuel, string $nouveau): void
    {
        if (! Hash::check($actuel, $user->password)) {
            throw ValidationException::withMessages([
                'mot_de_passe_actuel' => ['Le mot de passe actuel est incorrect.'],
            ]);
        }

        $user->password = $nouveau; // hashed by the model cast
        $user->doit_changer_mot_de_passe = false;
        $user->save();
    }

    // ---- lockout (counters live in the cache) -------------------------------------------------

    private function cleEchecs(string $email): string
    {
        return 'login:echecs:'.sha1($email);
    }

    private function cleBlocage(string $email): string
    {
        return 'login:blocage:'.sha1($email);
    }

    private function verifierBlocage(string $email): void
    {
        $jusqua = Cache::get($this->cleBlocage($email));

        if ($jusqua && $jusqua > now()->timestamp) {
            $reste = $jusqua - now()->timestamp;
            $minutes = (int) ceil($reste / 60);

            throw new ApiException(
                429,
                'TROP_DE_TENTATIVES',
                "Trop de tentatives de connexion. Réessayez dans {$minutes} minute(s).",
                ['Retry-After' => (string) $reste],
            );
        }
    }

    private function enregistrerEchec(string $email): void
    {
        $max = config('solargest.login.max_attempts');
        $duree = config('solargest.login.lockout_seconds');
        $cle = $this->cleEchecs($email);

        Cache::add($cle, 0, $duree);
        $total = Cache::increment($cle);

        if ($total >= $max) {
            Cache::put($this->cleBlocage($email), now()->timestamp + $duree, $duree);
            Cache::forget($cle);
        }
    }

    private function reinitialiserEchecs(string $email): void
    {
        Cache::forget($this->cleEchecs($email));
        Cache::forget($this->cleBlocage($email));
    }
}
```

## 5.4 Controller
Create `app/Http/Controllers/Api/V1/AuthController.php`:
```php
<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UtilisateurResource;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AuthController extends ApiController
{
    public function __construct(private readonly AuthService $auth) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $session = $this->auth->connecter($request->validated('email'), $request->validated('mot_de_passe'));

        return response()->json([
            'jeton' => $session['jeton'],
            'utilisateur' => new UtilisateurResource($session['utilisateur']),
        ]);
    }

    public function logout(Request $request): Response
    {
        $this->auth->deconnecter($request->user());

        return response()->noContent();
    }

    public function moi(Request $request): JsonResponse
    {
        return $this->un(new UtilisateurResource($request->user()));
    }

    public function changerMotDePasse(ChangePasswordRequest $request): Response
    {
        $this->auth->changerMotDePasse(
            $request->user(),
            $request->validated('mot_de_passe_actuel'),
            $request->validated('nouveau_mot_de_passe'),
        );

        return response()->noContent();
    }
}
```

## 5.5 Routes
REPLACE `routes/api.php` with (the `ping` route is removed; later steps add lines where the comments say):
```php
<?php

use App\Http\Controllers\Api\V1\AuthController;
use Illuminate\Support\Facades\Route;

// Public
Route::post('auth/connexion', [AuthController::class, 'login']);

// Authenticated (any role), allowed even while the password is temporary (RG12)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('auth/deconnexion', [AuthController::class, 'logout']);
    Route::get('moi', [AuthController::class, 'moi']);
    Route::put('moi/mot-de-passe', [AuthController::class, 'changerMotDePasse']);

    // Everything below requires the password to have been changed (RG12)
    Route::middleware('mdp.change')->group(function () {
        // [P06+] routes for CLIENT or ADMIN are added here
    });
});

// [P09] simulator route (api.key) is added here
```

## 5.6 Tests
Create `tests/Feature/AuthTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function login(string $email, string $password)
    {
        return $this->postJson('/api/v1/auth/connexion', ['email' => $email, 'mot_de_passe' => $password]);
    }

    public function test_login_success_returns_token_and_user_without_password(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $this->login('a@test.ma', 'Secret-12345')
            ->assertOk()
            ->assertJsonStructure(['jeton', 'utilisateur' => ['id', 'nom', 'email', 'role', 'statut', 'doit_changer_mot_de_passe']])
            ->assertJsonMissingPath('utilisateur.password');
    }

    public function test_login_email_is_case_insensitive(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $this->login('A@Test.MA', 'Secret-12345')->assertOk();
    }

    public function test_unknown_email_and_wrong_password_give_same_answer(): void
    {
        User::factory()->create(['email' => 'a@test.ma', 'password' => 'Secret-12345']);

        $unknown = $this->login('nobody@test.ma', 'whatever')->assertStatus(401)->json();
        $wrong = $this->login('a@test.ma', 'whatever')->assertStatus(401)->json();

        $this->assertSame('IDENTIFIANTS_INVALIDES', $unknown['code']);
        $this->assertSame($unknown, $wrong);
    }

    public function test_disabled_account_is_reported_only_with_correct_password(): void
    {
        User::factory()->desactive()->create(['email' => 'd@test.ma', 'password' => 'Secret-12345']);

        $this->login('d@test.ma', 'Secret-12345')->assertStatus(403)->assertJson(['code' => 'COMPTE_DESACTIVE']);
        $this->login('d@test.ma', 'bad-password')->assertStatus(401)->assertJson(['code' => 'IDENTIFIANTS_INVALIDES']);
    }

    public function test_five_failures_lock_the_email_for_fifteen_minutes(): void
    {
        User::factory()->create(['email' => 'l@test.ma', 'password' => 'Secret-12345']);

        for ($i = 0; $i < 5; $i++) {
            $this->login('l@test.ma', 'bad')->assertStatus(401);
        }

        // even the correct password is refused while locked
        $this->login('l@test.ma', 'Secret-12345')
            ->assertStatus(429)
            ->assertJson(['code' => 'TROP_DE_TENTATIVES'])
            ->assertHeader('Retry-After');
    }

    public function test_lockout_applies_to_unknown_emails_too(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->login('ghost@test.ma', 'bad')->assertStatus(401);
        }
        $this->login('ghost@test.ma', 'bad')->assertStatus(429);
    }

    public function test_login_validation_error_shape(): void
    {
        $this->postJson('/api/v1/auth/connexion', [])
            ->assertStatus(422)
            ->assertJson(['code' => 'VALIDATION'])
            ->assertJsonStructure(['message', 'code', 'erreurs' => ['email', 'mot_de_passe']]);
    }

    public function test_moi_requires_authentication(): void
    {
        $this->getJson('/api/v1/moi')->assertStatus(401)->assertJson(['code' => 'NON_AUTHENTIFIE']);
    }

    public function test_moi_returns_current_user(): void
    {
        $user = $this->actingAsClient();

        $this->getJson('/api/v1/moi')->assertOk()->assertJson(['id' => $user->id, 'role' => 'CLIENT']);
    }

    public function test_logout_revokes_current_token(): void
    {
        User::factory()->create(['email' => 'o@test.ma', 'password' => 'Secret-12345']);
        $jeton = $this->login('o@test.ma', 'Secret-12345')->json('jeton');

        $this->withHeader('Authorization', 'Bearer '.$jeton)->postJson('/api/v1/auth/deconnexion')->assertNoContent();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards(); // the guard caches the user inside one test
        $this->withHeader('Authorization', 'Bearer '.$jeton)->getJson('/api/v1/moi')->assertStatus(401);
    }

    public function test_temporary_password_blocks_protected_routes_but_not_account_routes(): void
    {
        Route::middleware(['auth:sanctum', 'mdp.change'])->get('/api/v1/_test-protected', fn () => response()->json(['ok' => true]));
        $this->actingAsClient(['doit_changer_mot_de_passe' => true]);

        $this->getJson('/api/v1/_test-protected')->assertStatus(403)->assertJson(['code' => 'MOT_DE_PASSE_A_CHANGER']);
        $this->getJson('/api/v1/moi')->assertOk()->assertJson(['doit_changer_mot_de_passe' => true]);
    }

    public function test_change_password_success_clears_the_flag(): void
    {
        $user = $this->actingAsClient(['password' => 'Temp-1234567', 'doit_changer_mot_de_passe' => true]);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567',
            'nouveau_mot_de_passe' => 'Nouveau-12345',
            'confirmation' => 'Nouveau-12345',
        ])->assertNoContent();

        $user->refresh();
        $this->assertFalse($user->doit_changer_mot_de_passe);
        $this->assertTrue(Hash::check('Nouveau-12345', $user->password));
    }

    public function test_change_password_wrong_current_is_a_validation_error(): void
    {
        $this->actingAsClient(['password' => 'Temp-1234567']);

        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'wrong',
            'nouveau_mot_de_passe' => 'Nouveau-12345',
            'confirmation' => 'Nouveau-12345',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['mot_de_passe_actuel']]);
    }

    public function test_change_password_rules(): void
    {
        $this->actingAsClient(['password' => 'Temp-1234567']);

        // too short
        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'short', 'confirmation' => 'short',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['nouveau_mot_de_passe']]);

        // confirmation differs
        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'Nouveau-12345', 'confirmation' => 'Autre-123456',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['confirmation']]);

        // same as current
        $this->putJson('/api/v1/moi/mot-de-passe', [
            'mot_de_passe_actuel' => 'Temp-1234567', 'nouveau_mot_de_passe' => 'Temp-1234567', 'confirmation' => 'Temp-1234567',
        ])->assertStatus(422)->assertJsonStructure(['erreurs' => ['nouveau_mot_de_passe']]);
    }
}
```

## Verify
```
php artisan test
php artisan route:list --path=api/v1
```
Expected: all tests pass; the route list shows exactly 4 routes (`POST auth/connexion`, `POST auth/deconnexion`, `GET moi`, `PUT moi/mot-de-passe`).
