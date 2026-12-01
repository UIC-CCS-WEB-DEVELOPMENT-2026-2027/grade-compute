<?php

namespace App\Http\Middleware;

use App\Support\Qa\QaSite;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The QA routes (spec/api.md §5.9) answer 404 in production and to any account
 * that doesn't belong to a QA tester, so they can't be found there.
 */
class EnsureQaTester
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! QaSite::enabled() || $request->user()?->qa_tester_id === null) {
            abort(404);
        }

        return $next($request);
    }
}
