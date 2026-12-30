<?php

namespace App\Mail;

use App\Support\EmailCode;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * The email with a confirmation code (F1, T-JM-177). It holds nothing else: anyone can
 * type any address, so it says nothing about an account.
 */
class EmailCodeMail extends Mailable
{
    public function __construct(public readonly string $code) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your CompUGrade code');
    }

    public function content(): Content
    {
        return new Content(
            view: 'mail.email-code',
            text: 'mail.email-code-text',
            with: ['minutes' => EmailCode::MINUTES],
        );
    }
}
