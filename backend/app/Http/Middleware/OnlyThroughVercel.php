<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Hosted, the API answers only requests that came through the app's Vercel site
 * (spec/api.md §3). Vercel adds a secret header to each request it passes on, and
 * the same secret is ORIGIN_SECRET here. Such a request's visitor address is the
 * one Vercel reports, so the rate limits and the session list use the visitor's
 * own address, not a proxy's.
 *
 * With no ORIGIN_SECRET (on a developer's machine, in CI) nothing is checked. The
 * hosted API doesn't start without one (`php artisan app:check-hosting`).
 * Render's health check, GET /up, doesn't come through Vercel and always answers.
 */
class OnlyThroughVercel
{
    /** The header Vercel sets (qa-site/vercel.json); a visitor's own value is replaced. */
    public const HEADER = 'X-Origin-Secret';

    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) config('services.vercel.origin_secret');
        if ($secret === '' || $request->is('up')) {
            return $next($request);
        }

        if (! hash_equals($secret, (string) $request->headers->get(self::HEADER))) {
            return response()->json(['message' => 'Open CompUGrade from its website.'], 403);
        }
        // Nothing after this needs the secret, so it can't end up in a log.
        $request->headers->remove(self::HEADER);

        // Vercel starts the list with the visitor's address; each later proxy adds its own.
        $visitor = trim(explode(',', (string) $request->headers->get('X-Forwarded-For'))[0]);
        if (filter_var($visitor, FILTER_VALIDATE_IP) !== false) {
            $request->headers->set('X-Forwarded-For', $visitor);
        } else {
            $request->headers->remove('X-Forwarded-For');
        }

        return $next($request);
    }
}
