# syntax=docker/dockerfile:1

# ---------- base: PHP 8.4 (composer.lock needs >= 8.4) + the extensions the project uses ----------
FROM php:8.4-fpm-alpine AS base
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_mysql intl bcmath gd zip opcache
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html

# ---------- vendor: production dependencies only (cached while composer.* do not change) ----------
FROM base AS vendor
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist

# ---------- vendor-dev: same + dev dependencies (PHPUnit), used only by the "test" stage ----------
FROM base AS vendor-dev
COPY composer.json composer.lock ./
RUN composer install --no-scripts --no-autoloader --no-interaction --prefer-dist

# ---------- test: runs `php artisan test` (SQLite in memory, no MySQL needed) ----------
FROM base AS test
COPY --from=vendor-dev /var/www/html/vendor ./vendor
COPY . .
RUN mkdir -p storage/logs storage/fonts storage/framework/cache/data storage/framework/sessions storage/framework/views bootstrap/cache \
 && composer dump-autoload --no-interaction
CMD ["php", "artisan", "test"]

# ---------- app: the production image (default target, must stay LAST) ----------
FROM base AS app
COPY --from=vendor /var/www/html/vendor ./vendor
COPY . .
RUN mkdir -p storage/logs storage/fonts storage/framework/cache/data storage/framework/sessions storage/framework/views bootstrap/cache \
 && composer dump-autoload --no-dev --optimize --no-interaction \
 && chown -R www-data:www-data storage bootstrap/cache
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-solargest.ini
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh
USER www-data
EXPOSE 9000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["php-fpm"]
