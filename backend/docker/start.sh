#!/bin/sh
# Starts the API on Render (T-JM-8). Runs on every deploy, and every time the
# free service wakes up:
# 1. the check that ORIGIN_SECRET is set: without it nothing below runs, and
#    Render keeps the version that was running (docs/qa/SETUP.md section 9)
# 2. Laravel's caches for production (php artisan optimize; OWASP A02)
# 3. the database migrations, then the seed data if the database has no
#    accounts yet (owner decision, 2026-11-30), then the demo roster, which
#    only adds what is missing (T-JM-89, owner decision, 2026-12-02)
# 4. the clean-up of old records (model:prune) and old password links
#    (auth:clear-resets): the free plan has no scheduled jobs, so they run
#    here too (routes/console.php schedules them daily where a scheduler runs)
# 5. the weekly email about new scores (app:email-parents, T-JM-196), for the same
#    reason. In the background, so the start doesn't wait for the emails
# 6. Apache, on the port Render gives the service
# Steps 1 to 5 run as www-data, the user Apache's workers run as. Only Apache's
# parent process, which opens the port and the logs, runs as root.
set -e

PORT="${PORT:-10000}"
echo "Listen ${PORT}" > /etc/apache2/ports.conf
export PORT

artisan() {
    runuser -u www-data -- php artisan "$@"
}

artisan app:check-hosting
artisan optimize
artisan migrate --force
artisan app:seed-if-empty
# The demo data must never stop the API from starting.
artisan app:demo-roster || echo "The demo roster could not be added; the API starts without it."
artisan model:prune
artisan auth:clear-resets
(artisan app:email-parents || echo "The weekly emails could not be sent; the next start tries again.") &

exec apache2-foreground
