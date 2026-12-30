<?php

namespace App\Support;

use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Support\Str;

/**
 * Confirmed emails (SPEC.md §6, T-JM-177): whether an account's email belongs to
 * the person who uses it. They confirm it with a code (EmailCode). Until then the
 * account can't do what connects it to other people (EnsureEmailIsConfirmed).
 */
class EmailConfirmation
{
    /** Whether the site can send emails. If it can't, nobody is asked to confirm. */
    public static function isOffered(): bool
    {
        return filled(config('services.resend.key'));
    }

    public static function isConfirmed(User $user): bool
    {
        return $user->email_verified_at !== null || ! self::isOffered();
    }

    /**
     * The test site's own addresses get no email, so they count as confirmed. Never
     * in production, where anyone could register with one.
     */
    public static function isTestAddress(string $email): bool
    {
        return QaSite::enabled() && Str::endsWith(Str::lower($email), '@'.QaSite::EMAIL_DOMAIN);
    }
}
