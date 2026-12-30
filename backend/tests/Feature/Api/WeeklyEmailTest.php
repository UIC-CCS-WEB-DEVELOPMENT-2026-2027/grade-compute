<?php

// The weekly email about new scores (spec/roles/parent.md §8, spec/api.md §5.7,
// T-JM-196): the student's choice, who gets it and when, and how it is stopped.

use App\Mail\WeeklyScoresMail;
use App\Models\Enrolment;
use App\Models\ParentalConsent;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Support\OfficialScores;
use App\Support\PrivacyConsent;
use App\Support\WeeklyEmail;
use GuzzleHttp\Client as HttpClient;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\MailManager;
use Illuminate\Mail\Transport\ResendTransport;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Resend\Client as ResendClient;
use Resend\Exceptions\ErrorException;
use Resend\Transporters\HttpTransporter;
use Resend\ValueObjects\ApiKey;
use Resend\ValueObjects\Transporter\BaseUri;
use Resend\ValueObjects\Transporter\Headers;
use Symfony\Component\Mailer\Exception\TransportException;

uses(RefreshDatabase::class);

const CHOOSE_WHAT = 'Choose what this parent can get.';
const STOP_LINK_WRONG = "This link doesn't work. Turn the emails off in Settings.";

/** What sending throws when Resend answers that it won't. */
function refusedByResend(): TransportException
{
    return new TransportException('refused', 0, new ErrorException(['message' => 'refused', 'name' => 'daily_quota_exceeded', 'statusCode' => 429]));
}

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    config(['services.resend.key' => 're_test', 'app.url' => 'https://compugrade.test']);
    // In the middle of the semester the factories' classes are in (first, 2026-2027).
    $this->travelTo('2026-10-07 09:00:00');
    Mail::fake();

    $this->newParent = fn (array $fields = []) => tap(
        User::factory()->parent()->create($fields),
        fn (User $parent) => Profile::factory()->for($parent)->create(),
    );
    // A link whose student chose the weekly email a month ago.
    $this->link = fn (User $parent, User $student, array $fields = []) => ParentLink::factory()->approved()->create([
        'parent_id' => $parent->id, 'student_id' => $student->id,
        'weekly_email_agreed_at' => now()->subMonth(), ...$fields,
    ]);
    $this->enrol = fn (User $student, array $class = []) => Enrolment::factory()->create([
        'student_id' => $student->id,
        'school_class_id' => SchoolClass::factory()->forProfessor()->create($class)->id,
    ]);
    // An official score in the student's class, first entered so long ago.
    $this->score = fn (Enrolment $enrolment, string $ago = '1 day', array $fields = []) => Score::factory()->create([
        'task_id' => Task::factory()->create(['school_class_id' => $enrolment->school_class_id])->id,
        'enrolment_id' => $enrolment->id,
        'official_score' => 8,
        'official_scored_at' => now()->sub($ago),
        ...$fields,
    ]);
    // A parent, their student and a score from yesterday: the parent is due.
    $this->family = function (array $parent = [], array $student = [], array $link = []): array {
        $parent = ($this->newParent)($parent);
        $student = User::factory()->create($student);
        $enrolment = ($this->enrol)($student);

        return [$parent, $student, $enrolment, ($this->link)($parent, $student, $link), ($this->score)($enrolment)];
    };
});

describe('the student chooses', function () {
    it('asks for the choice when making a link, with nothing chosen in advance', function (mixed $answer) {
        $student = User::factory()->create();

        $this->actingAs($student)->postJson('/api/parent-link-codes', $answer)
            ->assertUnprocessable()->assertJsonValidationErrors(['weeklyEmail' => CHOOSE_WHAT]);
        expect(ParentLinkCode::count())->toBe(0);
    })->with(['nothing' => [[]], 'null' => [['weeklyEmail' => null]], 'words' => [['weeklyEmail' => 'sure']], 'a list' => [['weeklyEmail' => [true]]]]);

    it('copies the choice to the link the code makes, from when the student made the code', function (bool $choice) {
        $student = User::factory()->create();
        $parent = ($this->newParent)();
        $made = now();
        $code = $this->actingAs($student)->postJson('/api/parent-link-codes', ['weeklyEmail' => $choice])
            ->assertCreated()->json('data.code');

        $this->travel(2)->hours();
        $this->actingAs($parent)->postJson('/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => $code])
            ->assertCreated()->assertJsonPath('data.weeklyEmail', $choice);

        expect(ParentLink::sole()->weekly_email_agreed_at?->toJSON())->toBe($choice ? $made->toJSON() : null);
    })->with([true, false]);

    it('asks for the choice when allowing a request, and keeps it', function (bool $choice) {
        $link = ParentLink::factory()->create();

        $this->actingAs($link->student)->postJson("/api/parent-links/$link->id/allow")
            ->assertUnprocessable()->assertJsonValidationErrors(['weeklyEmail' => CHOOSE_WHAT]);
        expect($link->refresh()->status)->toBe('waiting_for_student');

        $this->postJson("/api/parent-links/$link->id/allow", ['weeklyEmail' => $choice])
            ->assertOk()->assertJsonPath('data.status', 'approved')->assertJsonPath('data.weeklyEmail', $choice);
        expect($link->refresh()->weekly_email_agreed_at?->toJSON())->toBe($choice ? now()->toJSON() : null);
    })->with([true, false]);

    it('asks nothing where the site cannot send emails, and keeps no choice', function () {
        config(['services.resend.key' => '']);
        $link = ParentLink::factory()->create();

        $this->actingAs($link->student)->postJson("/api/parent-links/$link->id/allow")->assertOk()
            ->assertJsonPath('data.weeklyEmail', false);
        $this->postJson('/api/parent-link-codes', ['weeklyEmail' => true])->assertCreated();
        expect(ParentLinkCode::sole()->weekly_email)->toBeFalse();
    });

    it('declines without a choice', function () {
        $link = ParentLink::factory()->create();
        $this->actingAs($link->student)->postJson("/api/parent-links/$link->id/decline")->assertOk();
    });

    it('changes it later, and keeps the time when it was on already', function () {
        [, $student, , $link] = ($this->family)();
        $agreed = $link->weekly_email_agreed_at;
        $this->actingAs($student);

        $this->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => true])->assertOk()->assertJsonPath('data.weeklyEmail', true);
        expect($link->refresh()->weekly_email_agreed_at)->toEqual($agreed);
        $this->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => false])->assertOk()->assertJsonPath('data.weeklyEmail', false);
        expect($link->refresh()->weekly_email_agreed_at)->toBeNull();
        $this->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => true])->assertOk();
        expect($link->refresh()->weekly_email_agreed_at)->toEqual(now());
        $this->patchJson("/api/parent-links/$link->id")->assertJsonValidationErrors(['weeklyEmail' => CHOOSE_WHAT]);
    });

    it('is nobody else\'s to change', function () {
        [$parent, , , $link] = ($this->family)();

        $this->actingAs($parent)->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => false])->assertForbidden();
        $this->actingAs(User::factory()->create())->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => false])->assertNotFound();
        expect($link->refresh()->weekly_email_agreed_at)->not->toBeNull();
    });

    it('says nothing about a link that is somebody else\'s, without an answer too', function (string $method, string $path) {
        $link = ParentLink::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->json($method, "/api/parent-links/$link->id$path")->assertNotFound();
        $this->actingAs($link->parent)->json($method, "/api/parent-links/$link->id$path")->assertForbidden();
    })->with(['the switch' => ['PATCH', ''], 'Allow' => ['POST', '/allow']]);

    it('never uses the choice of a code the student has just replaced', function () {
        $student = User::factory()->create();
        ['code' => $old] = ParentLinkCode::issueFor($student, true);
        // The student makes the new code after the old one was found.
        ParentLinkCode::retrieved(function () use ($student) {
            ParentLinkCode::withoutEvents(fn () => ParentLinkCode::issueFor($student, false));
        });

        $this->actingAs(($this->newParent)())
            ->postJson('/api/parent-links', ['method' => 'code', 'code' => $old, 'relationship' => 'Mother'])
            ->assertUnprocessable()->assertJsonValidationErrors(['code' => "This code isn't valid. Ask the student for a new one."]);
        expect(ParentLink::count())->toBe(0)->and(ParentLinkCode::count())->toBe(1);
    });

    it('is only for an approved link', function (string $state) {
        $link = $state === 'waiting' ? ParentLink::factory()->create() : ParentLink::factory()->declined()->create();

        $this->actingAs($link->student)->patchJson("/api/parent-links/$link->id", ['weeklyEmail' => true])->assertConflict();
        expect($link->refresh()->weekly_email_agreed_at)->toBeNull();
    })->with(['waiting', 'declined']);

    it('shows on an approved link only, to both sides', function () {
        [$parent, $student] = ($this->family)();
        ParentLink::factory()->create(['parent_id' => $parent->id]);

        foreach ([$parent, $student] as $user) {
            $links = collect($this->actingAs($user)->getJson('/api/parent-links')->assertOk()->json('data'));
            expect($links->firstWhere('status', 'approved')['weeklyEmail'])->toBeTrue();
            $waiting = $links->firstWhere('status', 'waiting_for_student');
            expect($waiting === null || ! array_key_exists('weeklyEmail', $waiting))->toBeTrue();
        }
    });
});

describe('who gets it', function () {
    it('goes to a parent whose student agreed, once there is a new score', function () {
        [$parent] = ($this->family)();

        expect(WeeklyEmail::send())->toBe(1);
        Mail::assertSent(WeeklyScoresMail::class, fn ($mail) => $mail->hasTo($parent->email));
        expect($parent->profile->refresh()->grades_emailed_at)->toEqual(now());
    });

    it('is one email for all of a parent\'s students', function () {
        [$parent] = ($this->family)();
        $other = User::factory()->create();
        ($this->link)($parent, $other);
        ($this->score)(($this->enrol)($other));

        expect(WeeklyEmail::send())->toBe(1);
        Mail::assertSentCount(1);
    });

    it('needs the agreement of the student who has the new score', function () {
        $parent = ($this->newParent)();
        [$agreed, $didNot] = User::factory()->count(2)->create();
        ($this->link)($parent, $agreed);
        ($this->enrol)($agreed);
        ($this->link)($parent, $didNot, ['weekly_email_agreed_at' => null]);
        ($this->score)(($this->enrol)($didNot));

        expect(WeeklyEmail::send())->toBe(0);
    });

    it('goes to nobody without a reason to', function (Closure $change) {
        [$parent, $student, $enrolment, $link, $score] = ($this->family)();
        $change($parent, $student, $enrolment, $link, $score);

        expect(WeeklyEmail::send())->toBe(0);
        Mail::assertNothingSent();
        expect($parent->profile()->first()?->grades_emailed_at)->toBeNull();
    })->with([
        'the student chose grades only' => [fn ($p, $s, $e, $link) => $link->update(['weekly_email_agreed_at' => null])],
        'the parent turned it off' => [fn ($parent) => $parent->profile->update(['grade_notifications' => false])],
        'the request waits' => [fn ($p, $s, $e, $link) => $link->update(['status' => 'waiting_for_student'])],
        'the request was declined' => [fn ($p, $s, $e, $link) => $link->update(['status' => 'rejected'])],
        'the link was removed' => [fn ($p, $s, $e, $link) => $link->delete()],
        'the parent is deactivated' => [fn ($parent) => $parent->forceFill(['status' => 'deactivated'])->save()],
        'the student is deactivated' => [fn ($p, $student) => $student->forceFill(['status' => 'deactivated'])->save()],
        'the parent\'s email isn\'t confirmed' => [fn ($parent) => $parent->forceFill(['email_verified_at' => null])->save()],
        'the parent hasn\'t agreed to the notice' => [fn ($parent) => $parent->forceFill(['privacy_accepted_at' => null, 'privacy_notice_version' => null])->save()],
        'the student hasn\'t agreed to the notice' => [fn ($p, $student) => $student->forceFill(['privacy_accepted_at' => null, 'privacy_notice_version' => null])->save()],
        'the student\'s parent took the consent back' => [function ($p, $student) {
            $student->forceFill(['is_minor' => true, 'privacy_accepted_at' => null, 'privacy_notice_version' => null])->save();
            ParentalConsent::factory()->create(['user_id' => $student->id, 'refused_at' => now()]);
        }],
        'the site can\'t send emails' => [fn () => config(['services.resend.key' => ''])],
        'the score is the student\'s own' => [fn ($p, $s, $e, $l, $score) => $score->update([
            'official_score' => null, 'official_scored_at' => null, 'student_reported_score' => 8, 'student_scored_at' => now(),
        ])],
        'the student left the class' => [fn ($p, $s, $enrolment) => $enrolment->forceFill(['ended_at' => now()])->save()],
        'the class has no professor' => [fn ($p, $s, $enrolment) => $enrolment->schoolClass->update(['professor_id' => null])],
        'the class is last semester\'s' => [fn ($p, $s, $enrolment) => $enrolment->schoolClass->update(['semester' => 'second', 'academic_year' => '2025-2026'])],
        'the score is from before the student agreed' => [fn ($p, $s, $e, $link) => $link->update(['weekly_email_agreed_at' => now()->subHour()])],
        'the score is older than 14 days' => [fn ($p, $s, $e, $l, $score) => $score->update(['official_scored_at' => now()->subDays(14)])],
    ]);

    it('goes to a parent of a student under 18 whose parent or guardian agreed', function () {
        [, $student] = ($this->family)();
        $student->forceFill(['is_minor' => true, 'privacy_accepted_at' => null, 'privacy_notice_version' => null])->save();
        ParentalConsent::factory()->create([
            'user_id' => $student->id, 'agreed_at' => now()->subMonth(), 'notice_version' => PrivacyConsent::VERSION,
        ]);

        expect(WeeklyEmail::send())->toBe(1);
    });

    it('asks for consent as the rest of the app does', function () {
        $states = [
            User::factory()->create(),
            User::factory()->withoutConsent()->create(),
            User::factory()->create(['privacy_notice_version' => '0']),
            ...collect([
                null,
                [],
                ['agreed_at' => now(), 'notice_version' => PrivacyConsent::VERSION],
                ['agreed_at' => now(), 'notice_version' => '0'],
                ['agreed_at' => now(), 'notice_version' => PrivacyConsent::VERSION, 'refused_at' => now()],
            ])->map(function (?array $answer) {
                $student = User::factory()->withoutConsent()->create(['is_minor' => true]);
                if ($answer !== null) {
                    ParentalConsent::factory()->create(['user_id' => $student->id, ...$answer]);
                }

                return $student;
            }),
        ];
        $given = User::query()->tap(PrivacyConsent::whereGiven(...))->pluck('id');

        foreach ($states as $user) {
            expect($given->contains($user->id))->toBe(PrivacyConsent::isGiven($user->refresh()));
        }
        expect($given)->toHaveCount(2);
    });
});

describe('how often', function () {
    it('waits 7 days, then needs a score entered since', function () {
        [$parent, , $enrolment] = ($this->family)();
        WeeklyEmail::send();
        $this->travel(1)->day();
        ($this->score)($enrolment, '1 hour');

        $this->travel(6)->days();
        $this->travel(-1)->seconds();
        expect(WeeklyEmail::send())->toBe(0);
        $this->travel(1)->second();
        expect(WeeklyEmail::send())->toBe(1);

        $this->travel(8)->days();
        expect(WeeklyEmail::send())->toBe(0);
        Mail::assertSent(WeeklyScoresMail::class, 2);
        expect($parent->profile->refresh()->grades_emailed_at)->toEqual(now()->subDays(8));
    });

    it('sends nothing for a corrected or a cleared score', function (string $new) {
        [, , $enrolment, , $score] = ($this->family)();
        WeeklyEmail::send();
        $this->travel(8)->days();
        $stored = OfficialScores::lock($score->task_id, $enrolment->id);
        OfficialScores::write($score->task_id, $enrolment->id, $stored, $new, $enrolment->schoolClass->professor, null);

        expect(WeeklyEmail::send())->toBe(0);
    })->with(['corrected' => '9', 'cleared' => '']);

    it('sends 50 in a day at most, those waiting longest first', function () {
        $parents = collect(range(1, 52))->map(fn () => ($this->family)()[0]);
        // The last one got theirs three weeks ago, the one before two; the rest never did.
        $parents[51]->profile->forceFill(['grades_emailed_at' => now()->subWeeks(3)])->save();
        $parents[50]->profile->forceFill(['grades_emailed_at' => now()->subWeeks(2)])->save();

        expect(WeeklyEmail::send())->toBe(50)->and(WeeklyEmail::send())->toBe(0);
        Mail::assertNotSent(WeeklyScoresMail::class, fn ($mail) => $mail->hasTo($parents[50]->email) || $mail->hasTo($parents[51]->email));

        $this->travel(1)->day();
        expect(WeeklyEmail::send())->toBe(2);
        expect(Mail::sent(WeeklyScoresMail::class)[50]->hasTo($parents[51]->email))->toBeTrue();
    });
});

describe('when something goes wrong', function () {
    it('leaves a parent due when their email could not be sent, and goes on', function () {
        [$first] = ($this->family)();
        [$second] = ($this->family)();
        Exceptions::fake();
        $tries = 0;
        Mail::shouldReceive('to->send')->twice()->andReturnUsing(function () use (&$tries) {
            throw_if(++$tries === 1, refusedByResend());
        });

        expect(WeeklyEmail::send())->toBe(1);
        expect($first->profile->refresh()->grades_emailed_at)->toBeNull()
            ->and($second->profile->refresh()->grades_emailed_at)->toEqual(now());
        Exceptions::assertReported(TransportException::class);
    });

    it('stops after three failures in a row', function () {
        collect(range(1, 5))->each(fn () => ($this->family)());
        Exceptions::fake();
        Mail::shouldReceive('to->send')->times(3)->andThrow(refusedByResend());

        expect(WeeklyEmail::send())->toBe(0);
        expect(Profile::whereNotNull('grades_emailed_at')->count())->toBe(0);
    });

    it('tries again only when the email surely did not go out', function (Throwable|Response $answer, bool $triesAgain) {
        [$parent] = ($this->family)();
        Exceptions::fake();
        // The real client and transport, with this in place of Resend's answer.
        Mail::swap(new MailManager($this->app));
        Mail::extend('resend', fn () => new ResendTransport(new ResendClient(new HttpTransporter(
            new HttpClient(['handler' => new MockHandler([$answer])]),
            BaseUri::from('api.resend.com'),
            Headers::withAuthorization(ApiKey::from('re_test')),
        ))));
        config(['mail.default' => 'resend']);

        expect(WeeklyEmail::send())->toBe(0);
        expect($parent->profile->refresh()->grades_emailed_at === null)->toBe($triesAgain);
        Exceptions::assertReportedCount(1);
    })->with([
        'Resend says no' => [fn () => new Response(429, ['Content-Type' => 'application/json'], '{"statusCode":429,"name":"daily_quota_exceeded","message":"No more today."}'), true],
        'no answer in time' => [fn () => new ConnectException('timed out', new Request('POST', 'emails')), false],
        'an answer that can\'t be read' => [fn () => new Response(502, ['Content-Type' => 'text/html'], '<h1>Bad gateway</h1>'), false],
    ]);

    it('tries again when the email could not be made', function () {
        [$parent] = ($this->family)();
        Exceptions::fake();
        Mail::shouldReceive('to->send')->once()->andThrow(new RuntimeException('no such view'));

        expect(WeeklyEmail::send())->toBe(0);
        expect($parent->profile->refresh()->grades_emailed_at)->toBeNull();
    });

    it('leaves out a parent another run marked meanwhile', function () {
        [$parent] = ($this->family)();
        // The other run marks them after this one read who is due.
        Profile::retrieved(function (Profile $profile) {
            Profile::withoutEvents(fn () => Profile::whereKey($profile->id)->update(['grades_emailed_at' => now()]));
        });

        expect(WeeklyEmail::send())->toBe(0);
        Mail::assertNothingSent();
    });
});

describe('the email', function () {
    it('says there are new scores, with no name, subject or grade', function () {
        [$parent, $student, $enrolment] = ($this->family)(
            ['name' => 'Rosa Villanueva'], ['name' => 'Ana Villanueva'],
        );
        WeeklyEmail::send();

        $mail = Mail::sent(WeeklyScoresMail::class)->sole();
        $mail->assertHasSubject('New scores in CompUGrade');
        foreach (['assertSeeInHtml', 'assertSeeInText'] as $sees) {
            $mail->$sees('New scores were posted for a student you follow. Sign in to see them.');
            $mail->$sees('See the scores');
            $mail->$sees('Stop these emails');
            $mail->$sees('https://compugrade.test/parent');
            $mail->$sees(WeeklyEmail::stopUrl($parent), false);
        }
        foreach (['Rosa', 'Ana', 'Villanueva', $student->email, $enrolment->schoolClass->subject->subject_code, $enrolment->schoolClass->subject->subject_name] as $private) {
            $mail->assertDontSeeInHtml($private);
            $mail->assertDontSeeInText($private);
        }
    });

    it('goes out with app:email-parents, which says how many and nobody\'s email', function () {
        [$parent] = ($this->family)();

        $this->artisan('app:email-parents')->expectsOutput('Weekly emails sent: 1.')
            ->doesntExpectOutputToContain($parent->email)->assertSuccessful();
        $this->artisan('app:email-parents')->expectsOutput('Weekly emails sent: 0.')->assertSuccessful();
    });
});

describe('stopping it from the email', function () {
    beforeEach(function () {
        $this->tokenFor = function (User $parent): string {
            parse_str(parse_url(WeeklyEmail::stopUrl($parent), PHP_URL_FRAGMENT), $link);

            return $link['token'];
        };
        $this->stop = fn (mixed $token) => $this->postJson('/api/parent-emails/stop', ['token' => $token]);
    });

    it('works without signing in, twice too, and keeps the key out of the address', function () {
        [$parent] = ($this->family)();
        expect(WeeklyEmail::stopUrl($parent))->toStartWith('https://compugrade.test/stop-emails#token=');

        ($this->stop)(($this->tokenFor)($parent))->assertNoContent();
        ($this->stop)(($this->tokenFor)($parent))->assertNoContent();
        expect($parent->profile->refresh()->grade_notifications)->toBeFalse()
            ->and(WeeklyEmail::send())->toBe(0);
        $this->assertGuest();
    });

    it('can be turned on again in Settings', function () {
        [$parent] = ($this->family)();
        ($this->stop)(($this->tokenFor)($parent))->assertNoContent();

        $this->actingAs($parent)->patchJson('/api/profile', ['gradeNotifications' => true])->assertOk();
        expect(WeeklyEmail::send())->toBe(1);
    });

    it('refuses a key that isn\'t right, and changes nobody', function (Closure $token) {
        [$parent] = ($this->family)();
        [$other] = ($this->family)();

        ($this->stop)($token(($this->tokenFor)($parent), $parent, $other))
            ->assertUnprocessable()->assertJsonValidationErrors(['token' => STOP_LINK_WRONG]);
        expect(Profile::where('grade_notifications', false)->count())->toBe(0);
    })->with([
        'another parent\'s id' => [fn ($token, $parent, $other) => str_replace("$parent->id-", "$other->id-", $token)],
        'only an id' => [fn ($token, $parent) => "$parent->id-"],
        'nothing' => [fn () => null],
        'a list' => [fn ($token) => [$token]],
        'the site\'s key changed' => [function ($token) {
            config(['app.key' => 'base64:'.base64_encode(str_repeat('k', 32))]);

            return $token;
        }],
        'the account is gone' => [function ($token, $parent) {
            $parent->delete();

            return $token;
        }],
    ]);

    it('has a limit of 10 a minute per address', function () {
        foreach (range(1, 10) as $try) {
            ($this->stop)('1-wrong')->assertUnprocessable();
        }
        ($this->stop)('1-wrong')->assertTooManyRequests();
    });
});
