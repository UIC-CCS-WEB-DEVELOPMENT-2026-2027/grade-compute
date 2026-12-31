<?php

namespace App\Support;

use App\Mail\ParentConsentMail;
use App\Models\ParentalConsent;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Asking a parent or guardian to agree for a student under 18, and their answer
 * (SPEC.md §6, F31, T-JM-128). The link in the email is their only key: it needs no
 * account, and only its hash is stored.
 */
class ParentConsent
{
    /** How long the link can be used to agree. A new account goes away with it. */
    public const DAYS = 14;

    /** How long an account used before stays, closed, after a refusal. */
    public const DAYS_AFTER_REFUSAL = 30;

    /** How many emails one account can have sent, and one address can get: [how many, seconds]. */
    private const LIMITS = ['quarter' => [3, 15 * 60], 'day' => [10, 24 * 60 * 60]];

    /** How many emails one IP address can have sent, whichever accounts ask. */
    private const IP_LIMITS = ['day' => [50, 24 * 60 * 60]];

    /**
     * Emails a new link, which replaces the student's old one. Run it in a transaction:
     * if the email can't be sent (503) or too many were (429), nothing is kept.
     *
     * After a refusal the account's last day stays as it was: only an agreement takes it
     * away. The link ends before it, so linkWorks() never outlives the account.
     */
    public static function ask(User $student, string $email, bool $isNewAccount = false): void
    {
        $lastDay = $isNewAccount ? null : $student->parentalConsent?->delete_after;
        abort_if($lastDay?->lte(now()) ?? false, 409, 'This account is about to be deleted.');

        self::countEmail("account|$student->id");
        self::countEmail("email|$email");
        self::countEmail('ip|'.request()->ip(), self::IP_LIMITS);

        $token = Str::random(64);
        $until = now()->addDays(self::DAYS);
        if ($lastDay?->lte($until)) {
            $until = $lastDay->copy()->subSecond();
        }
        $student->forceFill(['is_minor' => true, 'privacy_accepted_at' => null, 'privacy_notice_version' => null])->save();
        $student->setRelation('parentalConsent', ParentalConsent::updateOrCreate(['user_id' => $student->id], [
            'parent_email' => $email,
            'token_hash' => self::hashOf($token),
            'expires_at' => $until,
            'name' => null,
            'relationship' => null,
            'agreed_at' => null,
            'notice_version' => null,
            'refused_at' => null,
            'delete_after' => $isNewAccount ? $until : $lastDay,
        ]));
        SendNow::to($email, new ParentConsentMail(self::url($token), (int) ceil(now()->diffInDays($until))));
    }

    /** The request a link belongs to, if the link works. */
    public static function find(string $token): ?ParentalConsent
    {
        $consent = ParentalConsent::with('user')->firstWhere('token_hash', self::hashOf($token));

        return $consent?->linkWorks() ? $consent : null;
    }

    /**
     * The parent or guardian agrees. False when the link doesn't work. Agreeing twice,
     * from two tabs, keeps the first answer.
     */
    public static function agree(string $token, string $name, string $relationship): bool
    {
        return self::answer($token, function (ParentalConsent $consent) use ($name, $relationship) {
            if ($consent->agreed_at !== null) {
                return;
            }
            $consent->update([
                'name' => $name,
                'relationship' => $relationship,
                'agreed_at' => now(),
                'notice_version' => PrivacyConsent::VERSION,
                'delete_after' => null,
            ]);
        });
    }

    /**
     * The parent or guardian doesn't agree, or takes it back. False when the link
     * doesn't work. A new account is deleted at once.
     */
    public static function refuse(string $token): bool
    {
        return self::answer($token, function (ParentalConsent $consent) {
            if ($consent->isForNewAccount()) {
                UserSessions::signOutOthers($consent->user, null);
                $consent->user->deleteWithRecords();

                return;
            }
            // A second refusal doesn't move the day the first one set.
            $consent->update([
                'refused_at' => now(),
                'delete_after' => $consent->delete_after ?? now()->addDays(self::DAYS_AFTER_REFUSAL),
            ]);
        });
    }

    /** Runs $keep with the link's request, holding the account so answers come one by one. */
    private static function answer(string $token, Closure $keep): bool
    {
        return DB::transaction(function () use ($token, $keep) {
            self::find($token)?->user->hold();
            // Read again: another answer, or the clean-up, may have come first.
            $consent = self::find($token);
            if ($consent === null) {
                return false;
            }
            $keep($consent);

            return true;
        });
    }

    /** Counted before it is checked, so two requests sent at once can't both fit. */
    private static function countEmail(string $whose, array $limits = self::LIMITS): void
    {
        foreach ($limits as $name => [$most, $seconds]) {
            $key = "parent-consent:$name|$whose";
            if (RateLimiter::increment($key, $seconds) > $most) {
                RateLimiter::decrement($key, $seconds);
                abort(429, 'Too Many Attempts.', ['Retry-After' => (string) RateLimiter::availableIn($key)]);
            }
        }
    }

    private static function hashOf(string $token): string
    {
        return hash('sha256', $token);
    }

    /**
     * The page on the app's own address, never the one the request names. What follows
     * the # stays in the browser: no server or log sees it.
     */
    private static function url(string $token): string
    {
        return rtrim((string) config('app.url'), '/').'/consent#'.http_build_query(['token' => $token]);
    }
}
