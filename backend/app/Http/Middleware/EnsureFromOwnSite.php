<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signing in and registering work only from the app's own site (spec/api.md §1):
 * the addresses in SANCTUM_STATEFUL_DOMAINS, the only ones that get a session.
 * Any other request gets 403, and nothing is saved.
 */
class EnsureFromOwnSite
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(
            EnsureFrontendRequestsAreStateful::fromFrontend($request),
            403,
            'Open CompUGrade from its website.',
        );

        return $next($request);
    }
}
