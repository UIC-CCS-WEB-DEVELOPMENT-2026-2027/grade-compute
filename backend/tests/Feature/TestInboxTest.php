<?php

// Emails to the demo and QA accounts go to one real inbox (SPEC.md §6, T-JM-182).
// They go through the real mailer, with Laravel's `array` transport keeping them.

use App\Mail\EmailCodeMail;
use App\Models\User;
use App\Support\TestInbox;
use Database\Seeders\DemoRosterSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\SentMessage;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['mail.default' => 'array', 'mail.test_inbox' => 'owner@example.com']);
    // What was sent: [who really gets it, the subject].
    $this->sent = fn (): array => Mail::getSymfonyTransport()->messages()->map(fn (SentMessage $sent) => [
        array_map(fn ($address) => $address->getAddress(), $sent->getEnvelope()->getRecipients()),
        $sent->getOriginalMessage()->getSubject(),
    ])->all();
    $this->inProduction = fn () => $this->app->detectEnvironment(fn () => 'production');
});

it('sends a demo or QA account\'s email to the inbox, and says whose it is', function (string $email) {
    Mail::to($email)->send(new EmailCodeMail('123456'));

    expect(($this->sent)())->toBe([[['owner@example.com'], "[$email] Your CompUGrade code"]]);
})->with(['ysa@student.edu', 'maria@faculty.edu', 'parent@compugrade.edu', 'student01@demo.test', 'student40@demo.test', 'manla.student@qa.test']);

it('sends everyone else\'s to their own address, unchanged', function (string $email) {
    Mail::to($email)->send(new EmailCodeMail('123456'));

    expect(($this->sent)())->toBe([[[$email], 'Your CompUGrade code']]);
})->with(['ana@student.edu', 'xysa@student.edu', 'student41@demo.test', 'student00@demo.test', 'ana@notqa.test']);

it('covers every account the demo seeders make', function () {
    $this->seed([UserSeeder::class, DemoRosterSeeder::class]);

    expect(User::count())->toBeGreaterThan(40)
        ->and(User::pluck('email')->reject(TestInbox::covers(...))->all())->toBe([]);
});

it('sends nothing without an inbox', function (?string $inbox) {
    config(['mail.test_inbox' => $inbox]);
    Mail::to('ysa@student.edu')->send(new EmailCodeMail('123456'));
    Mail::to('ana@student.edu')->send(new EmailCodeMail('123456'));

    expect(($this->sent)())->toBe([[['ana@student.edu'], 'Your CompUGrade code']]);
})->with([null, '', ' ']);

it('says so in the log when the inbox isn\'t an email, and sends nothing', function () {
    Log::spy();
    config(['mail.test_inbox' => 'owner']);
    Mail::to('ysa@student.edu')->send(new EmailCodeMail('123456'));

    expect(($this->sent)())->toBe([]);
    Log::shouldHaveReceived('warning')->once();
});

it('changes only the demo accounts among several people', function () {
    Mail::to(['ana@student.edu', 'ysa@student.edu'])->cc('maria@faculty.edu')->bcc('ben@student.edu')
        ->send(new EmailCodeMail('123456'));

    expect(($this->sent)()[0][0])->toEqualCanonicalizing(['ana@student.edu', 'owner@example.com', 'ben@student.edu']);
});

describe('in production', function () {
    beforeEach(fn () => ($this->inProduction)());

    it('covers the demo accounts, not @qa.test, which anyone could register', function () {
        Mail::to('ysa@student.edu')->send(new EmailCodeMail('123456'));
        Mail::to('manla.student@qa.test')->send(new EmailCodeMail('123456'));

        expect(array_column(($this->sent)(), 0))->toBe([['owner@example.com'], ['manla.student@qa.test']]);
    });

    it('sends at most 20 of them a day, and everyone else\'s still', function () {
        foreach (range(1, TestInbox::DAILY + 2) as $i) {
            Mail::to($i % 2 ? 'ysa@student.edu' : 'maria@faculty.edu')->send(new EmailCodeMail('123456'));
        }
        expect(($this->sent)())->toHaveCount(20);

        Mail::to('ana@student.edu')->send(new EmailCodeMail('123456'));
        expect(($this->sent)())->toHaveCount(21);

        $this->travel(25)->hours();
        Mail::to('ysa@student.edu')->send(new EmailCodeMail('123456'));
        expect(($this->sent)())->toHaveCount(22);
    });
});

it('has no daily limit on the test site', function () {
    foreach (range(1, TestInbox::DAILY + 2) as $i) {
        Mail::to('ysa@student.edu')->send(new EmailCodeMail('123456'));
    }

    expect(($this->sent)())->toHaveCount(22);
});
