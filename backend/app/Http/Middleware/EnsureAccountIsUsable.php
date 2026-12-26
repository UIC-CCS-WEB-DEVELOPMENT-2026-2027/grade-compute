<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The account status check, the second of spec/api.md §2's checks. An account
 * that must change its password may only see who it is, change the password and
 * sign out. A deactivated account may only sign out (deactivating it also signs
 * it out everywhere).
 */
class EnsureAccountIsUsable
{
    /** The routes a must-change-password account may still call. */
    public const ALWAYS_ALLOWED = ['user.show', 'user.password', 'logout'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user === null || $request->routeIs('logout')) {
            return $next($request);
        }

        if ($user->status === 'deactivated') {
            abort(403, 'This account is deactivated. Contact your school.');
        }
        if ($user->must_change_password && ! $request->routeIs(...self::ALWAYS_ALLOWED)) {
            abort(403, 'Choose a new password to continue.');
        }

        return $next($request);
    }
}
