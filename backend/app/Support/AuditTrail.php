<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * The activity log's writer (SPEC.md §6, spec/data-model.md §5): every server
 * command that changes an account or a subject, and a professor's verification,
 * writes one row, in the same transaction as the change itself. So does reaching an
 * account's sign-in limit, on its own. A password or a code
 * is never written, only that one was set or typed.
 */
class AuditTrail
{
    /**
     * A server command's change. Nobody is signed in, so it names no user.
     *
     * @param  string  $action  for example `user.deactivated`
     * @param  Model  $subject  the record the change was on
     * @param  string  $summary  a short summary of the change
     */
    public static function command(string $action, Model $subject, string $summary): AuditLog
    {
        return self::write('command', null, $action, $subject, $summary);
    }

    /** What a signed-in user did to their own account in the app. */
    public static function app(string $action, User $user, string $summary): AuditLog
    {
        return self::write('app', $user, $action, $user, $summary);
    }

    /**
     * The sign-in limit for this email was reached (spec/data-model.md §5, T-JM-176),
     * by a try from this address. Nobody is signed in, so it names no user. Written
     * once the answer is sent, so its time doesn't show whether an account has the email.
     */
    public static function signInBlocked(string $email, string $address): void
    {
        defer(function () use ($email, $address) {
            $user = User::firstWhere('email', $email);
            if ($user?->email === $email) {
                self::write('app', null, AuditLog::SIGN_IN_BLOCKED, $user, "Too many sign-in tries, the last from $address.");
            }
        })->always();
    }

    private static function write(string $source, ?User $user, string $action, Model $subject, string $summary): AuditLog
    {
        return AuditLog::create([
            'user_id' => $user?->id,
            'source' => $source,
            'action' => $action,
            'subject_type' => self::type($subject),
            'subject_id' => $subject->getKey(),
            'summary' => mb_substr($summary, 0, 255),
        ]);
    }

    /** `user` or `subject`, from the model's class. */
    private static function type(Model $subject): string
    {
        return (string) str(class_basename($subject))->snake();
    }
}
