<?php

namespace App\Support;

use App\Support\Qa\QaSite;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Symfony\Component\Mime\Address;

/**
 * Emails to the demo and QA accounts (SPEC.md §6, T-JM-182). Nobody has an inbox at
 * their addresses, so what the app sends them goes to one real inbox, TEST_MAIL_TO,
 * or nowhere without one. It looks at every email on its way out, so a feature that
 * sends one needs nothing of its own.
 */
class TestInbox
{
    /** How many go out in a day in production, where the demo password is public. */
    public const DAILY = 20;

    /** The demo accounts UserSeeder makes. */
    private const DEMO = ['ysa@student.edu', 'maria@faculty.edu', 'parent@compugrade.edu'];

    /** The ones DemoRosterSeeder makes: student01@demo.test to student40@demo.test. */
    private const DEMO_ROSTER = '/\Astudent(0[1-9]|[1-3][0-9]|40)@demo\.test\z/';

    /**
     * Laravel's last look at an email before it is sent.
     *
     * @return false|null false when nobody is left to send it to
     */
    public static function redirect(MessageSending $event): ?bool
    {
        $message = $event->message;
        $covered = [];
        foreach (['To', 'Cc', 'Bcc'] as $field) {
            [$test, $real] = collect($message->{'get'.$field}())
                ->partition(fn (Address $address) => self::covers($address->getAddress()));
            if ($test->isNotEmpty()) {
                $message->{Str::lower($field)}(...$real->values());
                array_push($covered, ...$test->map->getAddress());
            }
        }
        if ($covered === []) {
            return null;
        }

        $inbox = self::address();
        if ($inbox !== null && self::hasRoom()) {
            $message->addTo($inbox);
            $message->subject('['.implode(', ', $covered).'] '.$message->getSubject());
        }

        return [...$message->getTo(), ...$message->getCc(), ...$message->getBcc()] === [] ? false : null;
    }

    /** Whether this is a demo account's email or, on the test site, a QA account's. */
    public static function covers(string $email): bool
    {
        $email = Str::lower($email);

        return in_array($email, self::DEMO, true)
            || preg_match(self::DEMO_ROSTER, $email) === 1
            || EmailConfirmation::isTestAddress($email);
    }

    private static function address(): ?string
    {
        $inbox = trim((string) config('mail.test_inbox'));
        if ($inbox === '') {
            return null;
        }
        if (filter_var($inbox, FILTER_VALIDATE_EMAIL) === false) {
            Log::warning('TEST_MAIL_TO is not an email address, so emails to demo and QA accounts are not sent.');

            return null;
        }

        return $inbox;
    }

    private static function hasRoom(): bool
    {
        return QaSite::enabled() || RateLimiter::hit('test-inbox', 86_400) <= self::DAILY;
    }
}
