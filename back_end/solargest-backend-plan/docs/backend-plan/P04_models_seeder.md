# P04 — Models, factories, admin seeder, test helpers

Goal: Eloquent models for every table, factories for tests, the seeder that creates the first administrator.
Commit message: `P04: models, factories, admin seeder`

Read `00_READ_FIRST.md` rules first. P01..P03 must be done.

Models contain ONLY: table name, fillable, casts, relations, tiny helper methods. No business rules.

## 4.1 User model
REPLACE `app/Models/User.php` with:
```php
<?php

namespace App\Models;

use App\Enums\Role;
use App\Enums\StatutCompte;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory;

    protected $table = 'users';

    protected $fillable = [
        'nom', 'email', 'password', 'role', 'statut',
        'doit_changer_mot_de_passe', 'telephone', 'adresse',
    ];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'role' => Role::class,
            'statut' => StatutCompte::class,
            'doit_changer_mot_de_passe' => 'boolean',
        ];
    }

    public function scopeClients(Builder $query): Builder
    {
        return $query->where('role', Role::CLIENT->value);
    }

    public function isAdmin(): bool
    {
        return $this->role === Role::ADMINISTRATEUR;
    }

    public function isActif(): bool
    {
        return $this->statut === StatutCompte::ACTIF;
    }

    public function contrats(): HasMany
    {
        return $this->hasMany(Contrat::class, 'client_id');
    }
}
```

## 4.2 Other models (one file each in `app/Models`)

`Centrale.php`
```php
<?php

namespace App\Models;

use Database\Factories\CentraleFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Centrale extends Model
{
    /** @use HasFactory<CentraleFactory> */
    use HasFactory;

    protected $table = 'centrales';

    protected $fillable = ['nom', 'localisation', 'puissance_installee_kw', 'seuil_production_faible_kwh'];

    public function equipements(): HasMany
    {
        return $this->hasMany(Equipement::class);
    }

    public function contrats(): HasMany
    {
        return $this->hasMany(Contrat::class);
    }
}
```
`Equipement.php`
```php
<?php

namespace App\Models;

use App\Enums\TypeEquipement;
use Database\Factories\EquipementFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Equipement extends Model
{
    /** @use HasFactory<EquipementFactory> */
    use HasFactory;

    protected $table = 'equipements';

    protected $fillable = ['centrale_id', 'nom', 'numero_serie', 'type'];

    protected function casts(): array
    {
        return ['type' => TypeEquipement::class];
    }

    public function centrale(): BelongsTo
    {
        return $this->belongsTo(Centrale::class);
    }

    public function releves(): HasMany
    {
        return $this->hasMany(Releve::class);
    }

    public function alertes(): HasMany
    {
        return $this->hasMany(Alerte::class);
    }
}
```
`Contrat.php`
```php
<?php

namespace App\Models;

use Database\Factories\ContratFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Contrat extends Model
{
    /** @use HasFactory<ContratFactory> */
    use HasFactory;

    protected $table = 'contrats';

    protected $fillable = ['reference', 'client_id', 'centrale_id', 'date_debut', 'date_fin'];

    protected function casts(): array
    {
        return ['date_debut' => 'date', 'date_fin' => 'date'];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function centrale(): BelongsTo
    {
        return $this->belongsTo(Centrale::class);
    }

    public function consommations(): HasMany
    {
        return $this->hasMany(Consommation::class);
    }
}
```
`Releve.php`
```php
<?php

namespace App\Models;

use Database\Factories\ReleveFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Releve extends Model
{
    /** @use HasFactory<ReleveFactory> */
    use HasFactory;

    protected $table = 'releves';

    protected $fillable = ['equipement_id', 'horodatage', 'energie_kwh'];

    protected function casts(): array
    {
        return ['horodatage' => 'datetime'];
    }

    public function equipement(): BelongsTo
    {
        return $this->belongsTo(Equipement::class);
    }
}
```
`Alerte.php` (no `created_at`/`updated_at`: the creation date column is `date_creation`)
```php
<?php

namespace App\Models;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use Database\Factories\AlerteFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Alerte extends Model
{
    /** @use HasFactory<AlerteFactory> */
    use HasFactory;

    public const CREATED_AT = 'date_creation';

    public const UPDATED_AT = null;

    protected $table = 'alertes';

    protected $fillable = ['equipement_id', 'type', 'statut', 'date_creation', 'date_traitement', 'traitee_par'];

    protected function casts(): array
    {
        return [
            'type' => TypeAlerte::class,
            'statut' => StatutAlerte::class,
            'date_creation' => 'datetime',
            'date_traitement' => 'datetime',
        ];
    }

    public function equipement(): BelongsTo
    {
        return $this->belongsTo(Equipement::class);
    }

    public function traitePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'traitee_par');
    }
}
```
`Consommation.php`
```php
<?php

namespace App\Models;

use Database\Factories\ConsommationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Consommation extends Model
{
    /** @use HasFactory<ConsommationFactory> */
    use HasFactory;

    protected $table = 'consommations';

    protected $fillable = ['contrat_id', 'periode', 'energie_kwh', 'enregistree_par'];

    protected function casts(): array
    {
        return ['periode' => 'date'];
    }

    public function contrat(): BelongsTo
    {
        return $this->belongsTo(Contrat::class);
    }

    public function enregistreePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'enregistree_par');
    }
}
```

## 4.3 Factories (folder `database/factories`)

REPLACE `UserFactory.php`:
```php
<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'nom' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => Role::CLIENT,
            'statut' => StatutCompte::ACTIF,
            'doit_changer_mot_de_passe' => false,
            'telephone' => '0600000000',
            'adresse' => 'Casablanca',
        ];
    }

    public function admin(): static
    {
        return $this->state(fn () => ['role' => Role::ADMINISTRATEUR, 'telephone' => null, 'adresse' => null]);
    }

    public function client(): static
    {
        return $this->state(fn () => ['role' => Role::CLIENT]);
    }

    public function desactive(): static
    {
        return $this->state(fn () => ['statut' => StatutCompte::DESACTIVE]);
    }

    public function motDePasseTemporaire(): static
    {
        return $this->state(fn () => ['doit_changer_mot_de_passe' => true]);
    }
}
```
Create the other factories:

`CentraleFactory.php`
```php
<?php

namespace Database\Factories;

use App\Models\Centrale;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Centrale> */
class CentraleFactory extends Factory
{
    public function definition(): array
    {
        return [
            'nom' => 'Centrale '.fake()->unique()->city(),
            'localisation' => fake()->city(),
            'puissance_installee_kw' => 500,
            'seuil_production_faible_kwh' => 50,
        ];
    }
}
```
`EquipementFactory.php`
```php
<?php

namespace Database\Factories;

use App\Enums\TypeEquipement;
use App\Models\Centrale;
use App\Models\Equipement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Equipement> */
class EquipementFactory extends Factory
{
    public function definition(): array
    {
        return [
            'centrale_id' => Centrale::factory(),
            'nom' => 'Onduleur '.fake()->unique()->numerify('###'),
            'numero_serie' => 'SN-'.fake()->unique()->numerify('########'),
            'type' => TypeEquipement::ONDULEUR,
        ];
    }
}
```
`ContratFactory.php`
```php
<?php

namespace Database\Factories;

use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Contrat> */
class ContratFactory extends Factory
{
    public function definition(): array
    {
        return [
            'reference' => 'C-'.fake()->unique()->numerify('######'),
            'client_id' => User::factory()->client(),
            'centrale_id' => Centrale::factory(),
            'date_debut' => '2026-01-01',
            'date_fin' => null,
        ];
    }
}
```
`ReleveFactory.php`
```php
<?php

namespace Database\Factories;

use App\Models\Equipement;
use App\Models\Releve;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Releve> */
class ReleveFactory extends Factory
{
    public function definition(): array
    {
        return [
            'equipement_id' => Equipement::factory(),
            'horodatage' => CarbonImmutable::parse('2026-03-01 00:00:00', 'UTC')
                ->addMinutes(fake()->unique()->numberBetween(0, 200000)),
            'energie_kwh' => 5,
        ];
    }
}
```
`AlerteFactory.php`
```php
<?php

namespace Database\Factories;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use App\Models\Alerte;
use App\Models\Equipement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Alerte> */
class AlerteFactory extends Factory
{
    public function definition(): array
    {
        return [
            'equipement_id' => Equipement::factory(),
            'type' => TypeAlerte::PANNE,
            'statut' => StatutAlerte::NON_TRAITEE,
            'date_creation' => now(),
            'date_traitement' => null,
        ];
    }

    public function traitee(): static
    {
        return $this->state(fn () => [
            'statut' => StatutAlerte::TRAITEE,
            'date_traitement' => now(),
        ]);
    }
}
```
`ConsommationFactory.php`
```php
<?php

namespace Database\Factories;

use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Consommation> */
class ConsommationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'contrat_id' => Contrat::factory(),
            'periode' => '2026-03-01',
            'energie_kwh' => 1000,
            'enregistree_par' => User::factory()->admin(),
        ];
    }
}
```

## 4.4 Admin seeder (RG10, dossier section 7.3)
Create `database/seeders/AdminSeeder.php`:
```php
<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $config = config('solargest.admin');

        if (empty($config['email']) || empty($config['password'])) {
            throw new RuntimeException('ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis dans le fichier .env.');
        }

        User::firstOrCreate(
            ['email' => strtolower(trim($config['email']))],
            [
                'nom' => $config['nom'],
                'password' => $config['password'],   // hashed automatically by the model cast
                'role' => Role::ADMINISTRATEUR,
                'statut' => StatutCompte::ACTIF,
                'doit_changer_mot_de_passe' => true,  // must replace the .env password at first login
            ],
        );
    }
}
```
REPLACE `database/seeders/DatabaseSeeder.php` with:
```php
<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(AdminSeeder::class);
    }
}
```

## 4.5 Test helpers
REPLACE `tests/TestCase.php` with:
```php
<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Sanctum\Sanctum;

abstract class TestCase extends BaseTestCase
{
    protected function actingAsAdmin(array $attributes = []): User
    {
        $user = User::factory()->admin()->create($attributes);
        Sanctum::actingAs($user);

        return $user;
    }

    protected function actingAsClient(array $attributes = []): User
    {
        $user = User::factory()->client()->create($attributes);
        Sanctum::actingAs($user);

        return $user;
    }
}
```

## 4.6 Test
Create `tests/Feature/AdminSeederTest.php`:
```php
<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_creates_admin_with_temporary_password_flag(): void
    {
        config(['solargest.admin' => ['nom' => 'Admin', 'email' => 'Admin@Test.ma', 'password' => 'Secret-12345']]);

        $this->seed(AdminSeeder::class);

        $admin = User::where('email', 'admin@test.ma')->firstOrFail();
        $this->assertSame(Role::ADMINISTRATEUR, $admin->role);
        $this->assertTrue($admin->doit_changer_mot_de_passe);
        $this->assertTrue(Hash::check('Secret-12345', $admin->password));
    }

    public function test_seeder_fails_without_env_values(): void
    {
        config(['solargest.admin' => ['nom' => 'Admin', 'email' => null, 'password' => null]]);

        $this->expectException(\RuntimeException::class);
        $this->seed(AdminSeeder::class);
    }
}
```

## Verify
```
php artisan test
```
Expected: all tests pass (Foundation, Schema, AdminSeeder; the default example tests may exist: if `tests/Feature/ExampleTest.php` fails because it requests `/`, delete that file and `tests/Unit/ExampleTest.php`).
