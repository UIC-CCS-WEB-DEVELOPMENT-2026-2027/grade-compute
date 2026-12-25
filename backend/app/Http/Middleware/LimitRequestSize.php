<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A request is at most 5 MB (spec/api.md §1). A few bytes of JSON can become a
 * hundred times as much in memory, so a body with far more values than any save has
 * is refused too.
 *
 * Laravel reads a request's JSON before any middleware runs, so public/index.php
 * asks tooLarge() before Laravel starts. The middleware is the same check for a
 * request that gets here another way. It takes the place of Laravel's check against
 * PHP's own limit, which is set a little higher (docker/php.ini).
 */
class LimitRequestSize
{
    public const MESSAGE = 'This is too large to send. Send less at once.';

    public const MAX_BYTES = 5 * 1024 * 1024;

    /** Values, lists and objects together. A full class record's save has about half. */
    public const MAX_VALUES = 100_000;

    public function handle(Request $request, Closure $next): Response
    {
        abort_if(self::tooLarge($request->server('CONTENT_LENGTH'), $request->getContent()), 413, self::MESSAGE);

        return $next($request);
    }

    /** By its Content-Length header too: a body over PHP's own limit arrives empty. */
    public static function tooLarge(mixed $contentLength, string $body): bool
    {
        return (int) $contentLength > self::MAX_BYTES
            || strlen($body) > self::MAX_BYTES
            || substr_count($body, ',') + substr_count($body, '[') + substr_count($body, '{') > self::MAX_VALUES;
    }
}
