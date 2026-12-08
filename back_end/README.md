# SolarGest — API (Laravel)

REST API `/api/v1` of the SolarGest application (Laravel + Sanctum, MySQL, DomPDF).
Contract: `../docs/SolarGest_api_v1.yaml`. Business rules: `../docs/SolarGest_conception_v2.md`.

## Installation
1. `composer install`
2. `cp .env.example .env` then set `DB_*`, `SIMULATEUR_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
3. `php artisan key:generate`
4. `php artisan migrate --seed`   (creates the first administrator from the `ADMIN_*` values; he must change his password at first login)
5. `php artisan serve`   (http://127.0.0.1:8000, the React dev server proxies `/api` to it)

## Tests
`php artisan test`

## Structure
`app/Http/Controllers/Api/V1` controllers · `app/Http/Requests` validation · `app/Http/Resources` JSON output ·
`app/Services` business rules · `app/Models` + `app/Enums` data · `app/Http/Middleware` role / password / API key ·
`resources/views/pdf` PDF templates.

## Simulator
`POST /api/v1/simulateur/releves` with header `X-API-Key: <SIMULATEUR_API_KEY>` and body
`{"numero_serie": "...", "horodatage": "2026-06-10T09:30:00Z", "energie_kwh": 12.5}`.
