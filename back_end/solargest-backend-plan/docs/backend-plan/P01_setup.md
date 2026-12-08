# P01 — Project setup

Goal: install packages, create config, set environment, enable API routing under `/api/v1`. No business code yet.
Commit message: `P01: project setup`

Read `00_READ_FIRST.md` rules first. Work in `back_end/`.

## 1.1 Check tools
```
php -v        # must be 8.3 or higher
composer -V
```
If missing, STOP and report.

## 1.2 Install dependencies
```
composer install
cp .env.example .env      # only if .env does not exist
php artisan key:generate
```
If `composer install` fails because of the PHP version, STOP and report the exact message.

## 1.3 Install Sanctum + API routing
```
php artisan install:api --no-interaction
composer require barryvdh/laravel-dompdf --no-interaction
```
`install:api` installs Laravel Sanctum, creates `routes/api.php`, publishes the `personal_access_tokens` migration and registers the API routes in `bootstrap/app.php`. If it asks questions, answer "no" to anything about extra packages.

## 1.4 API prefix `/api/v1`
Open `bootstrap/app.php`. In `->withRouting(...)`, the `api:` line must exist and the prefix must be `api/v1`. Final result must look like this (keep the other lines as they are):

```php
->withRouting(
    web: __DIR__.'/../routes/web.php',
    api: __DIR__.'/../routes/api.php',
    apiPrefix: 'api/v1',
    commands: __DIR__.'/../routes/console.php',
    health: '/up',
)
```
Leave the `shouldRenderJsonWhen(...)` block in `withExceptions` untouched for now.

Replace the whole content of `routes/api.php` with:
```php
<?php

use Illuminate\Support\Facades\Route;

// Routes are added step by step (P05 and following).
Route::get('ping', fn () => response()->json(['status' => 'ok']));
```
(The `ping` route is removed in P14.)

## 1.5 Business config
Create `config/solargest.php`:
```php
<?php

return [
    // Business timezone (RG7 and date filters). Database stays in UTC.
    'timezone' => 'Africa/Casablanca',

    // API key expected in the X-API-Key header by POST /simulateur/releves
    'simulateur_api_key' => env('SIMULATEUR_API_KEY'),

    // First administrator created by the seeder (RG10)
    'admin' => [
        'nom' => env('ADMIN_NOM', 'Administrateur'),
        'email' => env('ADMIN_EMAIL'),
        'password' => env('ADMIN_PASSWORD'),
    ],

    // Login lockout: 5 failures per e-mail -> blocked 15 minutes
    'login' => [
        'max_attempts' => 5,
        'lockout_seconds' => 900,
    ],

    // RG7: alert window on the LOCAL hour of the reading: start <= hour < end
    'alertes' => [
        'heure_debut' => 10,
        'heure_fin' => 16,
    ],

    // Maximum range of GET /centrales/{id}/releves
    'releves_max_jours' => 31,
];
```

## 1.6 Environment files
Edit `.env.example` (and copy the same values into `.env`). Change/add these lines, leave the others:
```
APP_NAME=SolarGest
APP_LOCALE=fr
APP_FALLBACK_LOCALE=fr
APP_FAKER_LOCALE=fr_FR

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=solargest
DB_USERNAME=root
DB_PASSWORD=

SESSION_DRIVER=array
QUEUE_CONNECTION=sync
CACHE_STORE=database

SIMULATEUR_API_KEY=change-me-simulateur-key
ADMIN_NOM=Administrateur
ADMIN_EMAIL=admin@solargest.test
ADMIN_PASSWORD=ChangeMe-12345
```
Why `CACHE_STORE=database`: the login lockout counters (P05) are stored in the cache and the `cache` table already exists.

Make sure `.env` is listed in `.gitignore` (it is by default in Laravel). Never commit `.env`.

For local development without MySQL the user may temporarily use `DB_CONNECTION=sqlite` in `.env`. Do not change `.env.example` for that.

## 1.7 Docs
Check that the folder `../docs/` exists and contains `SolarGest_api_v1.yaml`. If not, STOP and ask the user to add the docs files (see `00_READ_FIRST.md` section 5).

## Verify
```
php artisan about | head -20
php artisan route:list --path=api
```
Expected: the route list shows `GET api/v1/ping`. Also run:
```
php artisan tinker --execute="echo config('solargest.timezone');"
```
Expected output: `Africa/Casablanca`.
