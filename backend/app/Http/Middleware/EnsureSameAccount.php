<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The tabs of a browser share one sign-in, so a tab can still show one account
 * after another tab signed in with another. The app names the account a tab shows
 * in X-Account-Id; when that isn't the one signed in, nothing is read or saved
 * (spec/api.md §6, T-JM-166). GET /api/user is how the tab then learns who is.
 */
class EnsureSameAccount
{
    public const OTHER_ACCOUNT = 'Another account is signed in on this browser. Nothing was saved.';

    public function handle(Request $request, Closure $next): Response
    {
        $shown = $request->header('X-Account-Id');
        abort_if(
            $shown !== null && $shown !== (string) $request->user()?->id && ! $request->routeIs('user.show'),
            409,
            self::OTHER_ACCOUNT,
        );

        return $next($request);
    }
}
