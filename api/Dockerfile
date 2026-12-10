FROM php:8.4-cli-alpine

RUN apk add --no-cache icu-dev libpq-dev libzip-dev \
 && docker-php-ext-install intl pdo_pgsql zip opcache

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app
COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-interaction --prefer-dist --no-progress

COPY . .
ENV APP_ENV=prod
RUN composer dump-autoload --classmap-authoritative --no-dev \
 && composer run-script --no-dev post-install-cmd

EXPOSE 8000
# shortcut: PHP's built-in server is fine for a demo; switch to FrankenPHP or php-fpm + Caddy for real traffic.
# shortcut: schema:update instead of migrations, because local dev runs on SQLite and migrations are
# platform-specific; generate Postgres migrations once a Postgres database is available (Neon).
CMD ["sh", "-c", "php bin/console doctrine:schema:update --force --complete && php -S 0.0.0.0:${PORT:-8000} -t public"]
