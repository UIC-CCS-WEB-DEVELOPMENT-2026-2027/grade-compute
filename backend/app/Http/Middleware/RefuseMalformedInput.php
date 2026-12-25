<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Text that can't be read gets a 422 (spec/api.md §4) before anything uses it: a
 * body that isn't JSON although it says so, and text that isn't UTF-8 or holds a
 * NUL character, which the database and the password hash refuse with an error.
 *
 * A record's number in the address with more digits than a number can have is a
 * record that isn't there: 404.
 */
class RefuseMalformedInput
{
    public const BODY = "This request can't be read.";

    public const TEXT = "This text can't be read. Type it again.";

    /** The most digits every whole number PHP can hold has. */
    private const MAX_DIGITS = 18;

    public function handle(Request $request, Closure $next): Response
    {
        foreach ($request->route()?->originalParameters() ?? [] as $value) {
            abort_if(ctype_digit((string) $value) && strlen((string) $value) > self::MAX_DIGITS, 404);
        }

        if ($request->isJson() && $request->getContent() !== '' && ! json_validate($request->getContent())) {
            throw ValidationException::withMessages(['body' => self::BODY]);
        }

        foreach ($request->all() as $field => $value) {
            // A field whose own name can't be read isn't named in the answer.
            if (self::isUnreadable($field)) {
                throw ValidationException::withMessages(['body' => self::BODY]);
            }
            if (self::isUnreadable($value)) {
                throw ValidationException::withMessages([$field => self::TEXT]);
            }
        }

        return $next($request);
    }

    /** Whether this text, or any inside this list, can't be read. */
    private static function isUnreadable(mixed $value): bool
    {
        if (is_array($value)) {
            foreach ($value as $key => $item) {
                if (self::isUnreadable($key) || self::isUnreadable($item)) {
                    return true;
                }
            }

            return false;
        }

        return is_string($value) && (str_contains($value, "\0") || ! mb_check_encoding($value, 'UTF-8'));
    }
}
