<?php

namespace App\Support\Qa;

use RuntimeException;

/**
 * Whether QA may run here. QA exists only on the test site and locally, never
 * when APP_ENV=production (SPEC.md §2).
 */
class QaSite
{
    public const REFUSED = 'QA is not available in production.';

    /** The domain every QA account's email uses. */
    public const EMAIL_DOMAIN = 'qa.test';

    public static function enabled(): bool
    {
        return ! app()->environment('production');
    }

    /**
     * Stops a QA seeder or command in production.
     *
     * @throws RuntimeException
     */
    public static function ensureEnabled(): void
    {
        if (! self::enabled()) {
            throw new RuntimeException(self::REFUSED);
        }
    }

    /**
     * A tester's email for one role: `<lastname>.<role>@qa.test`.
     */
    public static function email(string $lastname, string $role): string
    {
        return $lastname.'.'.$role.'@'.self::EMAIL_DOMAIN;
    }

    /**
     * A comma-separated setting as a clean list, without blanks or repeats.
     *
     * @return list<string>
     */
    public static function list(?string $value): array
    {
        return array_values(array_unique(array_filter(
            array_map(fn (string $item) => strtolower(trim($item)), explode(',', $value ?? '')),
            fn (string $item) => $item !== '',
        )));
    }
}
