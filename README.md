# SolarGest

Solar energy production and distribution management. Monorepo:

| Folder | What | Stack |
|---|---|---|
| `back_end/` | REST API `/api/v1` | Laravel 13, Sanctum, MySQL, DomPDF |
| `front_end/` | Web application (admin and client) | React 19, Vite |
| `simulator/` | Inverter reading simulator | Python 3 |

## Run everything with Docker

Requirements: Docker Engine with the Compose plugin.

```bash
cp .env.example .env
# edit .env: fill APP_KEY, DB_PASSWORD, DB_ROOT_PASSWORD, SIMULATEUR_API_KEY, ADMIN_PASSWORD
#   APP_KEY line:  echo "APP_KEY=base64:$(openssl rand -base64 32)"
docker compose up -d --build
```

Open http://localhost:8080 and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`
(the administrator must choose a new password at first login).

How it is wired: the browser only talks to the `web` container (nginx). It serves the React app and
forwards `/api/*` to the `app` container (Laravel on php-fpm), which talks to the `db` container (MySQL).
The `migrate` container runs the migrations and creates the first administrator, then stops.

### Daily commands

```bash
docker compose ps                       # state of the containers
docker compose logs -f app              # API logs (errors appear here)
docker compose up -d --build            # rebuild and restart after changing code
docker compose down                     # stop (data is kept)
docker compose down -v                  # stop AND delete the database
```

### Simulator

```bash
docker compose run --rm simulator                                   # normal production, 1 simulated hour / 10 s (Ctrl+C to stop)
docker compose run --rm simulator --once --start-hour 12            # one cycle, then exit
docker compose run --rm simulator --mode panne --numero-serie SN-001   # zero production for one inverter
```

The simulator discovers the registered inverters by itself. It uses `SIMULATEUR_API_KEY` from `.env`.

### Tests

```bash
docker compose run --rm test            # PHPUnit (SQLite in memory, does not touch MySQL)
```

### Database backup and restore

```bash
docker compose exec -T db sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > backup.sql
docker compose exec -T db sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' < backup.sql
```

### Troubleshooting

- `required variable ... is missing a value`: a value is empty in `.env`.
- Port already used: change `WEB_PORT` (and `APP_URL`) in `.env`, then `docker compose up -d`.
- The `migrate` container failed: `docker compose logs migrate`. The database password in `.env` is only applied
  the first time the database volume is created; after changing it run `docker compose down -v`.
- 502 Bad Gateway: the `app` container is not running, see `docker compose logs app`.
