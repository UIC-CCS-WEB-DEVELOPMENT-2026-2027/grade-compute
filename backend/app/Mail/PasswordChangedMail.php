<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Says that a link changed the password, in case it wasn't its owner (F1, T-JM-125). */
class PasswordChangedMail extends Mailable
{
    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your CompUGrade password was changed');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.password-changed', text: 'mail.password-changed-text');
    }
}
