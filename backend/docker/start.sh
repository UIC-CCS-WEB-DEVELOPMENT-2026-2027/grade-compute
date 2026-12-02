#!/bin/sh
# Starts the API on Render (T-JM-8). Runs on every deploy, and every time the
# free service wakes up:
# 1. Laravel's caches for production (php artisan optimize; OWASP A02)
# 2. the database migrations, then the seed data if the database has no
#    accounts yet (owner decision, 2026-11-30), then the demo roster, which
#    only adds what is missing (T-JM-89, owner decision, 2026-12-02)
# 3. the clean-up of old records (model:prune): the free plan has no
#    scheduled jobs, so it runs here too (routes/console.php schedules it
#    daily where a scheduler runs)
# 4. Apache, on the port Render gives the service
set -e

PORT="${PORT:-10000}"
echo "Listen ${PORT}" > /etc/apache2/ports.conf
export PORT

php artisan optimize
php artisan migrate --force
php artisan app:seed-if-empty
# The demo data must never stop the API from starting.
php artisan app:demo-roster || echo "The demo roster could not be added; the API starts without it."
php artisan model:prune

exec apache2-foreground
