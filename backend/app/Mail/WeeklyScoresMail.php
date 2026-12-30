<?php

namespace App\Mail;

use App\Models\User;
use App\Support\WeeklyEmail;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Tells a parent that there are new scores (spec/roles/parent.md §8, T-JM-196). It never
 * has a name, a subject or a grade: those stay behind the sign-in.
 */
class WeeklyScoresMail extends Mailable
{
    public readonly string $url;

    public readonly string $stopUrl;

    public function __construct(User $parent)
    {
        $this->url = WeeklyEmail::scoresUrl();
        $this->stopUrl = WeeklyEmail::stopUrl($parent);
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'New scores in CompUGrade');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.weekly-scores', text: 'mail.weekly-scores-text');
    }
}
