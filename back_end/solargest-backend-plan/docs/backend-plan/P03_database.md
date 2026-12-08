# P03 — Database migrations

Goal: create every table. No models yet.
Commit message: `P03: database migrations`

Read `00_READ_FIRST.md` rules first. P01 and P02 must be done.

Tables (final): `users`, `centrales`, `equipements`, `contrats`, `releves`, `alertes`, `consommations`, plus Laravel's `cache`, `jobs`, and Sanctum's `personal_access_tokens` (already created by P01).

## 3.1 Replace the `users` migration
The file `database/migrations/0001_01_01_000000_create_users_table.php` is the Laravel default. REPLACE its entire content with this (it removes `password_reset_tokens` and `sessions`, which are out of scope, renames `name` to `nom`, and adds the SolarGest columns):
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('nom', 150);
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role', 20);                                  // ADMINISTRATEUR | CLIENT
            $table->string('statut', 20)->default('ACTIF');              // ACTIF | DESACTIVE
            $table->boolean('doit_changer_mot_de_passe')->default(false);
            $table->string('telephone', 30)->nullable();                 // clients only
            $table->string('adresse', 255)->nullable();                  // clients only
            $table->timestamps();

            $table->index('role');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
```

## 3.2 New migrations
Create these files in `database/migrations/` with EXACTLY these names (the date prefix keeps the order).

`2026_01_01_000001_create_centrales_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('centrales', function (Blueprint $table) {
            $table->id();
            $table->string('nom', 150);
            $table->string('localisation', 255);
            $table->decimal('puissance_installee_kw', 10, 2);
            $table->decimal('seuil_production_faible_kwh', 12, 3);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('centrales');
    }
};
```
`2026_01_01_000002_create_equipements_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('equipements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('centrale_id')->constrained('centrales')->restrictOnDelete();
            $table->string('nom', 150);
            $table->string('numero_serie', 100)->unique();
            $table->string('type', 30)->default('ONDULEUR');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('equipements');
    }
};
```
`2026_01_01_000003_create_contrats_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contrats', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 100)->unique();
            $table->foreignId('client_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('centrale_id')->constrained('centrales')->restrictOnDelete();
            $table->date('date_debut');
            $table->date('date_fin')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contrats');
    }
};
```
`2026_01_01_000004_create_releves_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('releves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('equipement_id')->constrained('equipements')->restrictOnDelete();
            $table->dateTime('horodatage');                      // stored in UTC
            $table->decimal('energie_kwh', 12, 3);               // never negative (RG6)
            $table->timestamps();

            $table->unique(['equipement_id', 'horodatage']);     // RG17
            $table->index('horodatage');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('releves');
    }
};
```
`2026_01_01_000005_create_alertes_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alertes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('equipement_id')->constrained('equipements')->restrictOnDelete();
            $table->string('type', 30);                          // PANNE | PRODUCTION_FAIBLE
            $table->string('statut', 20)->default('NON_TRAITEE'); // NON_TRAITEE | TRAITEE
            $table->dateTime('date_creation');
            $table->dateTime('date_traitement')->nullable();
            $table->foreignId('traitee_par')->nullable()->constrained('users')->restrictOnDelete();

            $table->index(['equipement_id', 'type', 'statut']);
            $table->index('statut');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alertes');
    }
};
```
`2026_01_01_000006_create_consommations_table.php`
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('consommations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contrat_id')->constrained('contrats')->restrictOnDelete();
            $table->date('periode');                             // first day of the month (RG16)
            $table->decimal('energie_kwh', 12, 3);               // never negative (RG6)
            $table->foreignId('enregistree_par')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->unique(['contrat_id', 'periode']);           // RG16
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consommations');
    }
};
```

## 3.3 Test
Create `tests/Feature/SchemaTest.php`:
```php
<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class SchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_tables_and_columns_exist(): void
    {
        $this->assertTrue(Schema::hasColumns('users', ['nom', 'email', 'password', 'role', 'statut', 'doit_changer_mot_de_passe', 'telephone', 'adresse']));
        $this->assertTrue(Schema::hasColumns('centrales', ['nom', 'localisation', 'puissance_installee_kw', 'seuil_production_faible_kwh']));
        $this->assertTrue(Schema::hasColumns('equipements', ['centrale_id', 'nom', 'numero_serie', 'type']));
        $this->assertTrue(Schema::hasColumns('contrats', ['reference', 'client_id', 'centrale_id', 'date_debut', 'date_fin']));
        $this->assertTrue(Schema::hasColumns('releves', ['equipement_id', 'horodatage', 'energie_kwh']));
        $this->assertTrue(Schema::hasColumns('alertes', ['equipement_id', 'type', 'statut', 'date_creation', 'date_traitement', 'traitee_par']));
        $this->assertTrue(Schema::hasColumns('consommations', ['contrat_id', 'periode', 'energie_kwh', 'enregistree_par']));
        $this->assertTrue(Schema::hasTable('personal_access_tokens'));
    }
}
```

## Verify
```
php artisan test --filter=SchemaTest
touch /tmp/solargest-check.sqlite
DB_CONNECTION=sqlite DB_DATABASE=/tmp/solargest-check.sqlite php artisan migrate:fresh --force
```
Expected: the test passes and the migrate command lists all migrations as DONE with no error. (If the real MySQL database is reachable, you may also run `php artisan migrate:fresh`; if MySQL is not reachable, skip it and say so.)
