<?php

namespace App\Support;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

/**
 * The cookie that says which accounts signed in from this browser before
 * (spec/api.md §3, T-JM-176). Each has its own sign-in limit here, which nobody
 * else's tries use up. It signs nobody in: the password is still needed.
 *
 * It is encrypted, and so signed, here and not by Laravel's cookie middleware,
 * which leaves a request from another site's cookies as they came.
 */
class KnownBrowser
{
    public const COOKIE = 'known_browser';

    private const DAYS = 180;

    /** The most accounts one browser is known for: the last ones to sign in. */
    private const MOST_ACCOUNTS = 5;

    /** This browser's id for the account with this email (as stored), or null when it isn't known. */
    public static function id(Request $request, string $email): ?string
    {
        return self::accounts($request)[self::key($email)]['id'] ?? null;
    }

    /** Someone just signed in to the account with this email: the browser is known for it from now. */
    public static function remember(Request $request, string $email): void
    {
        $accounts = self::accounts($request);
        $id = $accounts[self::key($email)]['id'] ?? Str::random(32);
        unset($accounts[self::key($email)]);
        $accounts = [self::key($email) => ['id' => $id, 'at' => now()->getTimestamp()], ...$accounts];

        Cookie::queue(self::COOKIE, Crypt::encryptString(json_encode(array_slice($accounts, 0, self::MOST_ACCOUNTS))), self::DAYS * 24 * 60);
    }

    /**
     * What the cookie says, the last sign-in first, without the ones that are too old.
     *
     * @return array<string, array{id: string, at: int}>
     */
    private static function accounts(Request $request): array
    {
        $cookie = $request->cookie(self::COOKIE);
        try {
            $accounts = is_string($cookie) ? json_decode(Crypt::decryptString($cookie), true) : null;
        } catch (DecryptException) {
            return [];
        }

        return array_filter(
            is_array($accounts) ? $accounts : [],
            fn (mixed $account) => is_array($account) && is_string($account['id'] ?? null)
                && ($account['at'] ?? 0) > now()->subDays(self::DAYS)->getTimestamp(),
        );
    }

    /** An account's name in the cookie, which doesn't show the email. */
    private static function key(string $email): string
    {
        return hash('sha256', $email);
    }
}
