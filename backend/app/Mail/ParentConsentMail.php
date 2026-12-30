<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Asks a parent or guardian to agree for a student under 18 (F31, T-JM-128). It names
 * nobody: anyone could type any name and any address.
 */
class ParentConsentMail extends Mailable
{
    /** @param  int  $days  How long the link works, in days. */
    public function __construct(public readonly string $url, public readonly int $days) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'A student needs your agreement');
    }

    public function content(): Content
    {
        return new Content(
            view: 'mail.parent-consent',
            text: 'mail.parent-consent-text',
        );
    }
}
