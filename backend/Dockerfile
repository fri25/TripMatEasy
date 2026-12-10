# API Laravel servie par FrankenPHP. Même image pour api, worker de files et planificateur.
FROM dunglas/frankenphp:1-php8.4-alpine

RUN install-php-extensions pdo_pgsql redis intl zip gd pcntl opcache

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist

COPY . .
RUN composer dump-autoload --optimize \
    && php artisan storage:link \
    && chown -R www-data:www-data storage bootstrap/cache

# public/ est la racine servie par FrankenPHP (Caddy)
ENV SERVER_NAME=:8000 \
    SERVER_ROOT=/app/public
EXPOSE 8000
