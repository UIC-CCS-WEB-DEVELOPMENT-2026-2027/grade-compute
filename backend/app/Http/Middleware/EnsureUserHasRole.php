<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The role check, the third of spec/api.md §2's checks: `role:student,professor`
 * on a route lets only those roles call it. Another role gets 403.
 */
class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        if (! in_array($request->user()?->role, $roles, true)) {
            abort(403, "You don't have access to this.");
        }

        return $next($request);
    }
}
