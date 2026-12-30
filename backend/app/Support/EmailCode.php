<?php

namespace App\Support;

use App\Mail\EmailCodeMail;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Resend\Exceptions\ErrorException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/**
 * The 6-digit code that confirms an email (spec/api.md §5.1, T-JM-177). Each belongs
 * to whoever asked for it: a browser that is registering, or an account. A new one
 * replaces the old one. Only its hash is kept, with the app's key, for 15 minutes.
 */
class EmailCode
{
    public const MINUTES = 15;

    /** The wrong codes that use a code up. */
    public const TRIES = 5;

    /** Resend's names for a used-up plan, for the day or the month. */
    private const LIMIT_REACHED = ['daily_quota_exceeded', 'monthly_quota_exceeded'];

    /**
     * Emails a new code. The old one works until the new one is on its way.
     *
     * @throws HttpException 503 when it couldn't be sent
     */
    public static function send(string $owner, string $email): void
    {
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);

        try {
            Mail::to($email)->send(new EmailCodeMail($code));
        } catch (TransportExceptionInterface $e) {
            report($e);
            $reason = $e->getPrevious();
            throw new HttpException(503, $reason instanceof ErrorException && in_array($reason->getErrorType(), self::LIMIT_REACHED, true)
                ? "We can't send more emails today. Try again tomorrow."
                : "The email couldn't be sent. Try again in a few minutes.", $e);
        }

        $until = now()->addMinutes(self::MINUTES);
        Cache::put(self::key($owner).':tries', 0, $until);
        Cache::put(self::key($owner), ['email' => $email, 'hash' => self::hash($code)], $until);
    }

    /**
     * The email a right code confirms. The code is used up by it, or by too many
     * wrong ones. Each try is counted before it is looked at, so tries sent at the
     * same moment can't pass the limit.
     *
     * @throws ValidationException when the code is wrong, used up or too old
     */
    public static function check(string $owner, string $code): string
    {
        $key = self::key($owner);
        $sent = Cache::get($key);
        if ($sent === null) {
            self::refuse('This code has expired. Send a new one.');
        }

        $try = (int) Cache::increment($key.':tries');
        $isRight = $try <= self::TRIES && hash_equals($sent['hash'], self::hash($code));
        if ($isRight || $try >= self::TRIES) {
            Cache::forget($key);
        }
        if (! $isRight) {
            self::refuse($try >= self::TRIES
                ? 'Too many wrong codes. Send a new one.'
                : "This code isn't right. Check it and try again.");
        }

        return $sent['email'];
    }

    private static function refuse(string $message): never
    {
        throw ValidationException::withMessages(['code' => $message]);
    }

    private static function key(string $owner): string
    {
        return 'email-code:'.hash('sha256', $owner);
    }

    /** Six digits are quickly tried one by one, so the hash needs the app's key too. */
    private static function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
