<?php

namespace App\Support;

use App\Mail\PasswordChangedMail;
use App\Mail\PasswordResetMail;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Timebox;

/**
 * A forgotten password (SPEC.md §6, T-JM-125): the link by email, and the new password
 * it lets someone save. Laravel's password broker makes the link's token, keeps only
 * its hash, and ends it after 60 minutes (config/auth.php).
 */
class PasswordReset
{
    /** How long refusing a link takes, in microseconds, whatever is wrong with it. */
    private const REFUSAL_TIME = 1_000_000;

    /**
     * Emails a link to the account with this email, if there is one. It runs once the
     * answer is sent, so neither the answer nor its time shows whether there is. It
     * keeps the small hosted server busy, though, which slows the next request, so
     * without an account it does the same work for nothing.
     */
    public static function sendLink(string $email): void
    {
        defer(function () use ($email) {
            $user = self::accountWith($email);
            if ($user === null) {
                self::workForNothing($email);

                return;
            }
            $token = Password::broker()->createToken($user);
            Mail::to($user->email)->send(new PasswordResetMail(self::url($user->email, $token)));
        });
    }

    /**
     * What sending a link costs, without an account: the token is hashed and the email
     * written, but the token isn't kept and nothing is sent.
     */
    private static function workForNothing(string $email): void
    {
        DB::beginTransaction();
        try {
            $token = Password::broker()->createToken((new User)->forceFill(['email' => $email]));
        } finally {
            DB::rollBack();
        }
        // This mailer writes the whole email, but only keeps it in memory.
        Mail::build(['transport' => 'array'])->to($email)->send(
            (new PasswordResetMail(self::url($email, $token)))->from(config('mail.from.address'), config('mail.from.name')),
        );
    }

    /**
     * Saves the new password if the link is right, and signs the account out everywhere.
     * Opening the link showed that the email is theirs, so it counts as confirmed.
     * Null when the link is wrong, used or too old, always after the same time.
     */
    public static function save(string $email, string $token, string $password): ?User
    {
        return (new Timebox)->call(function (Timebox $timebox) use ($email, $token, $password) {
            $user = DB::transaction(function () use ($email, $token, $password) {
                $user = self::accountWith($email);
                // Held, so two tabs can't both use the link.
                $user?->hold();
                if ($user === null || ! Password::broker()->tokenExists($user, $token)) {
                    return null;
                }
                $user->forceFill([
                    'password' => $password,
                    'must_change_password' => false,
                    'email_verified_at' => $user->email_verified_at ?? now(),
                ])->save();
                self::cancel($user);
                UserSessions::signOutOthers($user, null);

                return $user;
            });
            if ($user !== null) {
                $timebox->returnEarly();
                defer(fn () => Mail::to($user->email)->send(new PasswordChangedMail));
            }

            return $user;
        }, self::REFUSAL_TIME);
    }

    /** The account's link stops working: its password was changed. */
    public static function cancel(User $user): void
    {
        Password::broker()->deleteToken($user);
    }

    /**
     * The account with exactly this email, as signing in finds it: the hosted database
     * also finds "josé@…" for "jose@…".
     */
    private static function accountWith(string $email): ?User
    {
        $user = User::firstWhere('email', $email);

        return $user?->email === $email ? $user : null;
    }

    /**
     * The page on the app's own address, never the one the request names. What follows
     * the # stays in the browser: no server or log sees it.
     */
    private static function url(string $email, string $token): string
    {
        return rtrim((string) config('app.url'), '/').'/reset-password#'.http_build_query(['email' => $email, 'token' => $token]);
    }
}
