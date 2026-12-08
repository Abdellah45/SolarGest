# SolarGest back end — build plan (READ FIRST)

You are building the Laravel back end of SolarGest. You will receive ONE step file at a time (`P01_...md`, `P02_...md`, ...). Do ONLY the step you were given. Never start the next step on your own.

## 0. Rules you must follow in EVERY step

1. Work inside the folder `back_end/` (the Laravel project). All commands below are run from `back_end/`.
2. Do exactly what the step says. Do not add features, endpoints, packages, tables or columns that are not written in the step. The project scope is already reduced; do not make it bigger.
3. If the step contains code, copy it exactly, then only fix obvious typos or missing `use` imports.
4. The API contract is `../docs/SolarGest_api_v1.yaml` (the `docs/` folder is at the repository root, one level above `back_end/`). The business rules (RG1..RG17) are in `../docs/SolarGest_conception_v2.md`. If a step and the contract disagree, STOP and report the disagreement. Do not guess.
5. Do NOT install Laravel Boost and do NOT run `php artisan boost:install`, even though `AGENTS.md` says so. Ignore the "Agent Setup" section of `AGENTS.md`.
6. Do not edit the front end (`front_end/`).
7. JSON field names are French snake_case exactly as in the contract (`mot_de_passe`, `energie_kwh`, `date_debut`, ...). Enum values are UPPERCASE (`ADMINISTRATEUR`, `NON_TRAITEE`, ...).
8. At the end of each step: run the "Verify" commands. If something fails, fix it. If you cannot fix it after 3 tries, STOP and report the exact error. Then run `vendor/bin/pint` and commit: `git add -A && git commit -m "<message given in the step>"`. Do not push unless the user asks.
9. In your final answer for a step, give: files created/changed, the output of the verify commands, anything you were unsure about.

## 1. Architecture (MVC adapted to a REST API)

| Layer | Folder | Role |
|---|---|---|
| Model | `app/Models`, `app/Enums` | Eloquent models, relations, casts. No business rules. |
| View | `app/Http/Resources` | JSON output only (API Resources). Exactly the contract shapes. |
| Controller | `app/Http/Controllers/Api/V1` | Thin: validate (FormRequest) -> call a Service -> return a Resource. No business logic, no queries. |
| Validation | `app/Http/Requests` | One FormRequest per write endpoint. |
| Services | `app/Services` | All business logic and rules (RG1..RG17), all non-trivial queries. |
| Middleware | `app/Http/Middleware` | `role`, `mdp.change`, `api.key`. |
| Errors | `app/Exceptions/ApiException.php` + handlers in `bootstrap/app.php` | Contract error shape. |
| PDF | `app/Services/RapportService.php` + `resources/views/pdf` | DomPDF. |

Dependency direction: Controller -> Service -> Model. A Service never calls a Controller. A Model never calls a Service.

## 2. Global conventions (apply everywhere)

- Base path of the API: `/api/v1` (same origin as the React app, no CORS needed).
- Time: the database stores UTC. `config('app.timezone')` stays `UTC`. The business timezone is `config('solargest.timezone')` = `Africa/Casablanca`.
  - API date-times are output in ISO 8601 UTC: `$carbon->toIso8601String()`.
  - API dates (`date_debut`, `periode`, `du`, `au`) are plain `YYYY-MM-DD` and are NOT timezone-converted, except when a `du`/`au` filter is applied to timestamps (releves): then `du` = start of that day and `au` = end of that day in `Africa/Casablanca`, converted to UTC.
- Decimals come back from Eloquent as strings: ALWAYS cast to `(float)` in Resources.
- List endpoints return `{"data": [ ... ]}` (no pagination). Single-object endpoints return the object directly (NOT wrapped in `data`).
- Error shape (always): `{"message": "<French text>", "code": "<CODE>"}`. Validation errors (422) add `"erreurs": {"field": ["msg", ...]}` and use `code` = `VALIDATION`.
- Error codes allowed: NON_AUTHENTIFIE, IDENTIFIANTS_INVALIDES, COMPTE_DESACTIVE, MOT_DE_PASSE_A_CHANGER, ROLE_INTERDIT, RESSOURCE_INTROUVABLE, EMAIL_DEJA_UTILISE, TROP_DE_TENTATIVES, CLE_API_INVALIDE, ONDULEUR_INCONNU, RELEVE_EXISTANT, ALERTE_DEJA_TRAITEE (+ VALIDATION for 422).
- A client asking for another client's resource gets **404 RESSOURCE_INTROUVABLE**, never 403.
- Roles: `ADMINISTRATEUR`, `CLIENT`. Account status: `ACTIF`, `DESACTIVE`.
- Code style: PHP 8.3+, `declare(strict_types=1);` is NOT required. Run `vendor/bin/pint` before each commit.
- Tests: PHPUnit feature tests in `tests/Feature`, use `RefreshDatabase`. Tests run on SQLite in memory (already configured in `phpunit.xml`), so migrations must not use MySQL-only syntax.

## 3. Step list (give them to the agent in this order, one by one)

| Step | File | Result |
|---|---|---|
| P01 | `P01_setup.md` | Packages, config, env, API routing, docs copied |
| P02 | `P02_foundation.md` | Enums, ApiException, error handling, middleware, French validation messages |
| P03 | `P03_database.md` | All migrations |
| P04 | `P04_models_seeder.md` | Models, factories, admin seeder, test helpers |
| P05 | `P05_auth.md` | Login, logout, /moi, change password, lockout |
| P06 | `P06_clients.md` | Admin client management |
| P07 | `P07_centrales_equipements.md` | Plants and inverters |
| P08 | `P08_contrats.md` | Contracts and /moi/contrats |
| P09 | `P09_releves_alertes_ingestion.md` | Simulator endpoint + alert generation |
| P10 | `P10_releves_alertes_lists.md` | Readings list, alerts list, treat alert |
| P11 | `P11_consommations.md` | Monthly consumption |
| P12 | `P12_dashboard.md` | Dashboard |
| P13 | `P13_pdf_reports.md` | PDF reports |
| P14 | `P14_final_checks.md` | Route audit, authorization matrix, README, cleanup |

## 4. Final route table (the finished API has exactly these routes under `/api/v1`)

| Method | Path | Auth | Role | `mdp.change` applies |
|---|---|---|---|---|
| POST | /auth/connexion | none | - | - |
| POST | /auth/deconnexion | Bearer | any | no |
| GET | /moi | Bearer | any | no |
| PUT | /moi/mot-de-passe | Bearer | any | no |
| GET | /moi/contrats | Bearer | CLIENT | yes |
| GET | /clients | Bearer | ADMIN | yes |
| POST | /clients | Bearer | ADMIN | yes |
| PATCH | /clients/{client} | Bearer | ADMIN | yes |
| POST | /clients/{client}/reinitialisation-mot-de-passe | Bearer | ADMIN | yes |
| GET | /centrales | Bearer | ADMIN | yes |
| POST | /centrales | Bearer | ADMIN | yes |
| PATCH | /centrales/{centrale} | Bearer | ADMIN | yes |
| GET | /centrales/{centrale}/releves | Bearer | ADMIN | yes |
| GET | /equipements | Bearer | ADMIN | yes |
| POST | /equipements | Bearer | ADMIN | yes |
| PATCH | /equipements/{equipement} | Bearer | ADMIN | yes |
| GET | /contrats | Bearer | ADMIN | yes |
| POST | /contrats | Bearer | ADMIN | yes |
| PATCH | /contrats/{contrat} | Bearer | ADMIN | yes |
| GET | /contrats/{contrat}/consommations | Bearer | ADMIN or CLIENT (own) | yes |
| POST | /consommations | Bearer | ADMIN | yes |
| GET | /alertes | Bearer | ADMIN | yes |
| POST | /alertes/{alerte}/traitement | Bearer | ADMIN | yes |
| GET | /tableau-de-bord | Bearer | ADMIN | yes |
| GET | /rapports/production.pdf | Bearer | ADMIN | yes |
| GET | /rapports/consommation.pdf | Bearer | ADMIN or CLIENT (own) | yes |
| POST | /simulateur/releves | `X-API-Key` header | - | - |

## 5. Where the plan files live
This plan sits in `docs/backend-plan/` (repository root). `PROMPT_TEMPLATE.md` is the message the user sends with each step.

## 6. Files you need next to the plan

Put these three files in the repository ROOT under `docs/` (next to `back_end/` and `front_end/`) (the user does this once before P01):
`docs/SolarGest_api_v1.yaml`, `docs/SolarGest_conception_v2.md`, `docs/SolarGest_functional_screen_specification.md`.
