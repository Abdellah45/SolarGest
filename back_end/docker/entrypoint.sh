#!/bin/sh
# Runs as www-data (see USER in the Dockerfile).
set -e
cd /var/www/html

# Cache config and views in production only. All env() calls live in config/*.php, so this is safe.
# NEVER add `php artisan route:cache`: routes/web.php contains a closure and route:cache would fail.
if [ "${APP_ENV}" = "production" ]; then
    php artisan config:cache --no-interaction
    php artisan view:cache --no-interaction
fi

exec "$@"
