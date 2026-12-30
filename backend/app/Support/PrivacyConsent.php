<?php

namespace App\Support;

use App\Models\User;

/**
 * Consent to the Privacy Notice (SPEC.md §6, F31, T-JM-128). An account opens only once
 * someone agreed to it: the person themselves or, for a student under 18, a parent or
 * guardian (ParentConsent). EnsureAccountIsUsable asks here.
 */
class PrivacyConsent
{
    /**
     * The notice's version (spec/privacy-notice.md). Changing it asks everyone again,
     * so only a change that matters gets a new one.
     */
    public const VERSION = '1';

    /** Nobody was asked yet, or the notice changed since. */
    public const NEEDED = 'needed';

    /** A parent or guardian was asked. */
    public const WAITING = 'waiting';

    /** A parent or guardian didn't agree, or took it back. */
    public const REFUSED = 'refused';

    public const GIVEN = 'given';

    public static function statusOf(User $user): string
    {
        if (! $user->is_minor) {
            $agreed = $user->privacy_accepted_at !== null && $user->privacy_notice_version === self::VERSION;

            return $agreed ? self::GIVEN : self::NEEDED;
        }
        $consent = $user->parentalConsent;

        return match (true) {
            $consent === null => self::NEEDED,
            $consent->refused_at !== null => self::REFUSED,
            $consent->agreed_at === null => self::WAITING,
            default => $consent->notice_version === self::VERSION ? self::GIVEN : self::NEEDED,
        };
    }

    public static function isGiven(User $user): bool
    {
        return self::statusOf($user) === self::GIVEN;
    }

    /** What an account keeps once its own person agreed. */
    public static function agreement(): array
    {
        return ['privacy_accepted_at' => now(), 'privacy_notice_version' => self::VERSION];
    }
}
