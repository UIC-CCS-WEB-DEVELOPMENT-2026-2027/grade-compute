<?php

namespace App\Http\Middleware;

use App\Support\EmailConfirmation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * `confirmed` on a route: only for an account whose email is confirmed (spec/api.md
 * §2, T-JM-177). It guards what connects an account to other people, who know it by
 * its email. Everything else works without it.
 */
class EnsureEmailIsConfirmed
{
    public const MESSAGE = 'Confirm your email to do this.';

    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(EmailConfirmation::isConfirmed($request->user()), 403, self::MESSAGE);

        return $next($request);
    }
}
