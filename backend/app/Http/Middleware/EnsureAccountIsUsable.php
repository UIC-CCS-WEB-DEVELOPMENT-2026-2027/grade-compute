<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The account status check, the second of spec/api.md §2's checks. A pending
 * professor, or an account that must change its password, may only see who
 * they are, change the password and sign out. A deactivated account can't use
 * anything (an administrator's deactivation also ends its sessions).
 */
class EnsureAccountIsUsable
{
    /** The routes a pending or must-change-password account may still call. */
    public const ALWAYS_ALLOWED = ['user.show', 'user.password', 'logout'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user === null || $request->routeIs(...self::ALWAYS_ALLOWED)) {
            return $next($request);
        }

        if ($user->status === 'deactivated') {
            abort(403, "This account is deactivated. Contact your school's administrator.");
        }
        if ($user->status === 'pending') {
            abort(403, "Your professor account is waiting for an administrator's approval.");
        }
        if ($user->must_change_password) {
            abort(403, 'Choose a new password to continue.');
        }

        return $next($request);
    }
}
