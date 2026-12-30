<?php

namespace App\Support;

use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;
use Resend\Exceptions\ErrorException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/**
 * An email the person waits for: they are told when it couldn't be sent (spec/api.md §4).
 */
class SendNow
{
    /** Resend's names for a used-up plan, for the day or the month. */
    private const LIMIT_REACHED = ['daily_quota_exceeded', 'monthly_quota_exceeded'];

    /**
     * @throws HttpException 503 when it couldn't be sent
     */
    public static function to(string $email, Mailable $mail): void
    {
        try {
            Mail::to($email)->send($mail);
        } catch (TransportExceptionInterface $e) {
            report($e);
            $reason = $e->getPrevious();
            throw new HttpException(503, $reason instanceof ErrorException && in_array($reason->getErrorType(), self::LIMIT_REACHED, true)
                ? "We can't send more emails today. Try again tomorrow."
                : "The email couldn't be sent. Try again in a few minutes.", $e);
        }
    }
}
