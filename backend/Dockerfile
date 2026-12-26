# The API on Render (T-JM-8, docs/archive/LARAVEL_PLAN.md §4 B2): PHP 8.6 with Apache,
# serving public/. Render has no native PHP, so it runs this image. The start
# script (docker/start.sh) prepares Laravel and the database, then starts
# Apache on the port Render gives the service.
FROM php:8.6-apache

# mbstring (Laravel needs it, and the PHP 8.6 image leaves it out), the MySQL
# driver for TiDB, and what Composer needs to unpack packages. The
# system CA bundle (/etc/ssl/certs/ca-certificates.crt) checks TiDB's TLS.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git unzip libonig-dev libzip-dev \
    && docker-php-ext-install mbstring pdo_mysql zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# PHP's production settings: errors go to the log, never into an answer.
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php.ini "$PHP_INI_DIR/conf.d/compugrade.ini"

# Apache serves public/ and sends every path that isn't a file to index.php.
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
RUN a2enmod rewrite headers

# No PHP version in the X-Powered-By header (docker/apache.conf hides Apache's).
RUN echo "expose_php = Off" > "$PHP_INI_DIR/conf.d/hide-version.ini"

WORKDIR /var/www/html

# Dependencies first, so they're cached between builds when only code changes.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader

COPY . .
RUN composer dump-autoload --optimize --no-dev \
    && mkdir -p storage/logs storage/framework/cache/data storage/framework/sessions \
        storage/framework/views bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod +x docker/start.sh

CMD ["docker/start.sh"]
