<?php

// The Privacy Notice and consent (SPEC.md §6, F31, spec/api.md §2, §3 and §5.1, T-JM-128):
// who has to agree, what an account can do until then, the parent's or guardian's link,
// and when an account that nobody agreed to goes away.

use App\Http\Middleware\CountTriesFirst;
use App\Mail\ParentConsentMail;
use App\Models\Enrolment;
use App\Models\ParentalConsent;
use App\Models\User;
use App\Support\PrivacyConsent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportException;

uses(RefreshDatabase::class);

const TICK_THE_BOX = 'Read the Privacy Notice and tick this box to continue.';
const CONSENT_LINK_OVER = "This link doesn't work any more. Ask the student to send a new one.";

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    config(['services.resend.key' => 're_test', 'app.url' => 'https://compugrade.test']);
    $this->freezeSecond();
    Mail::fake();
    $this->register = fn (array $fields = []) => $this->postJson('/api/register', [
        'name' => 'Ana Cruz', 'email' => 'ana@student.edu', 'role' => 'student',
        'password' => 'Maroon#123', 'passwordConfirmation' => 'Maroon#123',
        'isMinor' => false, 'privacyAccepted' => true, ...$fields,
    ]);
    $this->registerMinor = fn (array $fields = []) => ($this->register)([
        'isMinor' => true, 'privacyAccepted' => null, 'parentEmail' => 'rosa@example.com', ...$fields,
    ]);
    // The token of the last link that was sent.
    $this->token = function (): string {
        parse_str(parse_url(Mail::sent(ParentConsentMail::class)->last()->url, PHP_URL_FRAGMENT), $link);

        return $link['token'];
    };
    // The parent's side, from a browser that isn't signed in.
    $this->answer = function (string $what, array $fields = [], ?string $token = null) {
        $token ??= ($this->token)();
        $this->app['auth']->forgetGuards();

        return $this->flushSession()->postJson("/api/consent/$what", ['token' => $token, ...$fields]);
    };
    $this->agree = fn (array $fields = []) => ($this->answer)('agree', [
        'name' => 'Rosa Cruz', 'relationship' => 'Mother', 'accepted' => true, ...$fields,
    ]);
    $this->consentOf = fn (User $user) => $this->actingAs($user->refresh())->getJson('/api/user')->json('data.consent');
});

describe('registering', function () {
    it('keeps when and to which notice an adult student agreed', function () {
        ($this->register)()->assertCreated()
            ->assertJsonPath('data.consent', 'given')
            ->assertJsonPath('data.isMinor', false);

        $user = User::firstWhere('email', 'ana@student.edu');
        expect($user->privacy_accepted_at)->toEqual(now())
            ->and($user->privacy_notice_version)->toBe(PrivacyConsent::VERSION)
            ->and($user->is_minor)->toBeFalse();
        Mail::assertNothingSent();
    });

    it('asks professors and parents for the box, never their age', function (string $role) {
        ($this->register)(['role' => $role, 'privacyAccepted' => false, 'isMinor' => null])
            ->assertJsonValidationErrors(['privacyAccepted' => TICK_THE_BOX])
            ->assertJsonMissingValidationErrors('isMinor');

        ($this->register)(['role' => $role, 'isMinor' => true])->assertCreated()
            ->assertJsonPath('data.consent', 'given')
            ->assertJsonMissingPath('data.isMinor');
        expect(User::firstWhere('email', 'ana@student.edu')->is_minor)->toBeNull();
    })->with(['professor', 'parent']);

    it('makes no account without an answer', function (array $fields, string $field, string $message) {
        ($this->register)($fields)->assertUnprocessable()->assertJsonValidationErrors([$field => $message]);

        expect(User::count())->toBe(0);
        Mail::assertNothingSent();
    })->with([
        'the box not ticked' => [['privacyAccepted' => false], 'privacyAccepted', TICK_THE_BOX],
        'no box at all' => [['privacyAccepted' => null], 'privacyAccepted', TICK_THE_BOX],
        'no age' => [['isMinor' => null], 'isMinor', 'Choose one.'],
        'an age that is no answer' => [['isMinor' => 'maybe'], 'isMinor', 'Choose one.'],
        "no parent's email" => [['isMinor' => true], 'parentEmail', 'Email is required.'],
        "a parent's email that isn't one" => [['isMinor' => true, 'parentEmail' => 'rosa'], 'parentEmail', 'Enter a valid email address.'],
        "the student's own email" => [
            ['isMinor' => true, 'parentEmail' => ' ANA@student.edu '], 'parentEmail',
            "Use your parent's or guardian's own email, not yours.",
        ],
    ]);

    it('asks the parent of a student under 18', function () {
        ($this->registerMinor)(['parentEmail' => ' Rosa@Example.com '])->assertCreated()
            ->assertJsonPath('data.consent', 'waiting')
            ->assertJsonPath('data.isMinor', true)
            ->assertJsonPath('data.parentEmail', 'rosa@example.com')
            ->assertJsonPath('data.consentUntil', now()->addDays(14)->toJSON())
            ->assertJsonPath('data.deletedOn', now()->addDays(14)->toJSON());

        $user = User::firstWhere('email', 'ana@student.edu');
        $token = ($this->token)();
        expect($user->privacy_accepted_at)->toBeNull()
            ->and($user->parentalConsent->token_hash)->toBe(hash('sha256', $token))
            ->and(strlen($token))->toBeGreaterThanOrEqual(40);
        Mail::assertSent(ParentConsentMail::class, fn (ParentConsentMail $mail) => $mail->hasTo('rosa@example.com')
            && str_starts_with($mail->url, 'https://compugrade.test/consent#token=')
            && $mail->hasSubject('A student needs your agreement'));
    });

    it('names nobody in the email', function () {
        ($this->registerMinor)();
        $mail = Mail::sent(ParentConsentMail::class)->sole();

        $mail->assertDontSeeInHtml('Ana')->assertDontSeeInText('Ana')->assertDontSeeInText('ana@student.edu')
            ->assertSeeInHtml($mail->url)->assertSeeInText($mail->url)
            ->assertSeeInText("I don't agree", false);
    });

    it('needs a site that can send emails for a student under 18', function () {
        config(['services.resend.key' => null]);

        ($this->registerMinor)()->assertUnprocessable()->assertJsonValidationErrors([
            'parentEmail' => "This site can't send emails, so it can't ask your parent or guardian.",
        ]);
        expect(User::count())->toBe(0);
        ($this->register)()->assertCreated();
    });

    it("makes no account when the email can't be sent", function () {
        Exceptions::fake();
        Mail::shouldReceive('to->send')->andThrow(new TransportException('down'));

        ($this->registerMinor)()->assertStatus(503)
            ->assertJsonPath('message', "The email couldn't be sent. Try again in a few minutes.");
        expect(User::count())->toBe(0);
        $this->getJson('/api/user')->assertUnauthorized();
    });

    it('lets a test account under 18 wait too', function () {
        ($this->registerMinor)(['email' => 'manla.minor@qa.test'])->assertJsonPath('data.consent', 'waiting');
    });
});

describe('without consent', function () {
    it('opens only the consent screen and what it offers', function (string $consent) {
        $student = match ($consent) {
            'needed' => User::factory()->withoutConsent()->create(),
            'waiting' => ParentalConsent::factory()->create()->user,
            'refused' => ParentalConsent::factory()->refused()->create()->user,
        };
        $this->actingAs($student);

        $this->getJson('/api/user')->assertOk()->assertJsonPath('data.consent', $consent);
        $this->getJson('/api/user/export')->assertOk();
        foreach (['/api/enrolments', '/api/profile', '/api/sessions', '/api/semesters/current'] as $address) {
            $this->getJson($address)->assertForbidden()->assertJsonPath('message', 'Agree to the Privacy Notice to continue.');
        }
        $this->putJson('/api/user/password', [])->assertUnprocessable();
        $this->deleteJson('/api/user', ['password' => 'password'])->assertNoContent();
        expect($student->fresh())->toBeNull();
    })->with(['needed', 'waiting', 'refused']);

    it('lets anyone log out', function () {
        $this->actingAs(User::factory()->withoutConsent()->create())->postJson('/api/logout')->assertNoContent();
    });

    it('asks professors and parents too', function (string $role) {
        $user = User::factory()->withoutConsent()->create(['role' => $role]);
        expect(($this->consentOf)($user))->toBe('needed');
        $this->getJson('/api/profile')->assertForbidden();

        $this->postJson('/api/user/consent', ['privacyAccepted' => true])->assertOk()
            ->assertJsonPath('data.consent', 'given');
        $this->getJson('/api/profile')->assertOk();
    })->with(['professor', 'parent']);

    it('asks again when the notice changed', function () {
        $adult = User::factory()->create(['privacy_notice_version' => '0']);
        $minor = ParentalConsent::factory()->agreed()->create(['notice_version' => '0'])->user;

        expect(($this->consentOf)($adult))->toBe('needed')
            ->and(($this->consentOf)($minor))->toBe('needed');
    });

    it('asks for a new password first', function () {
        $user = User::factory()->withoutConsent()->create(['must_change_password' => true]);

        $this->actingAs($user)->getJson('/api/user/export')->assertForbidden()
            ->assertJsonPath('message', 'Choose a new password to continue.');
    });
});

describe('an account made before', function () {
    beforeEach(function () {
        $this->student = User::factory()->withoutConsent()->create(['email' => 'ben@student.edu']);
        Enrolment::factory()->create(['student_id' => $this->student->id]);
        $this->ask = fn (array $fields = []) => $this->actingAs($this->student->refresh())
            ->postJson('/api/user/consent', ['isMinor' => true, 'parentEmail' => 'rosa@example.com', ...$fields]);
    });

    it('opens once its student, 18 or older, agrees', function () {
        ($this->ask)(['isMinor' => false])->assertJsonValidationErrors(['privacyAccepted' => TICK_THE_BOX]);
        ($this->ask)(['isMinor' => null, 'privacyAccepted' => true])->assertJsonValidationErrors(['isMinor' => 'Choose one.']);

        ($this->ask)(['isMinor' => false, 'privacyAccepted' => true])->assertOk()->assertJsonPath('data.consent', 'given');
        $this->getJson('/api/enrolments')->assertOk()->assertJsonCount(1, 'data');
        Mail::assertNothingSent();
    });

    it('waits, with its records, when its student is under 18', function () {
        ($this->ask)(['parentEmail' => 'BEN@student.edu'])
            ->assertJsonValidationErrors(['parentEmail' => "Use your parent's or guardian's own email, not yours."]);

        ($this->ask)()->assertOk()->assertJsonPath('data.consent', 'waiting');
        $this->travel(20)->days();
        $this->artisan('model:prune')->assertSuccessful();
        expect($this->student->fresh())->not->toBeNull()
            ->and($this->student->enrolments()->count())->toBe(1);
        // The link has ended, and can be sent again.
        ($this->ask)()->assertOk()->assertJsonPath('data.consentUntil', now()->addDays(14)->toJSON())
            ->assertJsonMissingPath('data.deletedOn');
    });

    it('closes when the parent refuses, and is deleted 30 days later', function () {
        ($this->ask)();
        ($this->answer)('refuse')->assertNoContent();

        $this->actingAs($this->student->refresh())->getJson('/api/user')
            ->assertJsonPath('data.consent', 'refused')
            ->assertJsonPath('data.deletedOn', now()->addDays(30)->toJSON())
            ->assertJsonMissingPath('data.parentEmail');
        ($this->agree)()->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);

        $this->travel(29)->days();
        $this->artisan('model:prune');
        expect($this->student->fresh())->not->toBeNull();
        $this->travel(1)->days();
        $this->artisan('model:prune');
        expect($this->student->fresh())->toBeNull()
            ->and(Enrolment::withEnded()->count())->toBe(0);
    });

    it('can ask someone else after a refusal, and stays once they agree', function () {
        ($this->ask)();
        ($this->answer)('refuse');
        $deletedOn = now()->addDays(30);
        $this->travel(10)->days();
        ($this->ask)(['parentEmail' => 'jose@example.com'])->assertOk()
            ->assertJsonPath('data.consent', 'waiting')
            ->assertJsonPath('data.parentEmail', 'jose@example.com')
            ->assertJsonPath('data.deletedOn', $deletedOn->toJSON());

        ($this->agree)()->assertNoContent();
        $this->travel(40)->days();
        $this->artisan('model:prune');
        expect(($this->consentOf)($this->student))->toBe('given');
    });

    it('is still deleted 30 days after a refusal when nobody agrees', function () {
        ($this->ask)();
        ($this->answer)('refuse');
        $this->travel(5)->days();
        ($this->ask)(['parentEmail' => 'jose@example.com'])->assertOk();
        ($this->answer)('refuse')->assertNoContent();
        expect(($this->consentOf)($this->student))->toBe('refused');
        ($this->ask)(['parentEmail' => 'lito@example.com'])->assertOk();

        $this->travel(24)->days();
        $this->artisan('model:prune');
        expect($this->student->fresh())->not->toBeNull();
        $this->travel(1)->days();
        $this->artisan('model:prune');
        expect($this->student->fresh())->toBeNull();
    });

    it('gets a link after a refusal that ends before the account goes', function () {
        ($this->ask)();
        ($this->answer)('refuse');
        $deletedOn = now()->addDays(30);
        $this->travel(20)->days();
        ($this->ask)()->assertOk()->assertJsonPath('data.consentUntil', $deletedOn->copy()->subSecond()->toJSON());
        Mail::sent(ParentConsentMail::class)->last()->assertSeeInText('This link works for 10 days.');

        // Refused in that last stretch too, the account isn't taken for a new one.
        ($this->answer)('refuse')->assertNoContent();
        expect(($this->consentOf)($this->student))->toBe('refused');

        $this->travel(10)->days();
        ($this->ask)()->assertConflict()->assertJsonPath('message', 'This account is about to be deleted.');
        Mail::assertSentCount(2);
    });

    it("can't pass the parent by turning 18 while it waits or after a refusal", function () {
        $grown = ['isMinor' => false, 'privacyAccepted' => true];
        ($this->ask)();
        ($this->ask)($grown)->assertConflict()->assertJsonPath('message', 'Your parent or guardian has to agree first.');
        ($this->answer)('refuse');
        ($this->ask)($grown)->assertConflict();
        expect(($this->consentOf)($this->student))->toBe('refused');
    });
});

describe('a new account', function () {
    beforeEach(function () {
        ($this->registerMinor)()->assertCreated();
        $this->ana = User::firstWhere('email', 'ana@student.edu');
        $this->ask = fn (string $email = 'rosa@example.com') => $this->actingAs($this->ana->refresh())
            ->postJson('/api/user/consent', ['isMinor' => true, 'parentEmail' => $email]);
    });

    it('is deleted when the link ends without an answer', function () {
        $this->travel(13)->days();
        $this->artisan('model:prune');
        expect($this->ana->fresh())->not->toBeNull();

        $this->travel(1)->days();
        $this->artisan('model:prune');
        expect($this->ana->fresh())->toBeNull()
            ->and(ParentalConsent::count())->toBe(0);
    });

    it('gets 14 more days with a new link, and the old one stops working', function () {
        $first = ($this->token)();
        $this->travel(10)->days();
        ($this->ask)('jose@example.com')->assertOk()
            ->assertJsonPath('data.parentEmail', 'jose@example.com')
            ->assertJsonPath('data.consentUntil', now()->addDays(14)->toJSON());

        ($this->answer)('check', token: $first)->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
        ($this->answer)('check')->assertOk();
        $this->travel(5)->days();
        $this->artisan('model:prune');
        expect($this->ana->fresh())->not->toBeNull();
    });

    it('is deleted at once when the parent refuses', function () {
        DB::table('sessions')->insert(['id' => 's1', 'user_id' => $this->ana->id, 'payload' => '', 'last_activity' => time()]);

        ($this->answer)('refuse')->assertNoContent();

        expect($this->ana->fresh())->toBeNull()
            ->and(DB::table('sessions')->where('user_id', $this->ana->id)->count())->toBe(0);
        ($this->answer)('check')->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
    });

    it("keeps the old link when the new email can't be sent", function () {
        Exceptions::fake();
        $token = ($this->token)();
        Mail::shouldReceive('to->send')->andThrow(new TransportException('down'));

        ($this->ask)('jose@example.com')->assertStatus(503);
        ($this->answer)('check', token: $token)->assertOk();
        expect($this->ana->parentalConsent->fresh()->parent_email)->toBe('rosa@example.com');
    });

    it('sends 3 emails in 15 minutes and 10 a day, whichever email they go to', function () {
        ($this->ask)('a@example.com')->assertOk();
        ($this->ask)('b@example.com')->assertOk();
        ($this->ask)('c@example.com')->assertTooManyRequests()->assertHeader('Retry-After');

        foreach (range(1, 7) as $n) {
            $this->travel(16)->minutes();
            ($this->ask)("more$n@example.com")->assertOk();
        }
        $this->travel(16)->minutes();
        ($this->ask)('last@example.com')->assertTooManyRequests();
        Mail::assertSentCount(10);
    });

    it('sends 50 a day from one address on the network, whoever asks', function () {
        $this->withoutMiddleware(CountTriesFirst::class);
        $register = function (int $n) {
            $this->app['auth']->forgetGuards();

            return ($this->registerMinor)(['email' => "s$n@student.edu", 'parentEmail' => "p$n@example.com"]);
        };
        // Ana's was the first.
        foreach (range(2, 49) as $n) {
            $register($n)->assertCreated();
        }
        // Asking from inside an account counts too.
        $this->app['auth']->forgetGuards();
        $this->flushSession()->actingAs(User::firstWhere('email', 's2@student.edu'))
            ->postJson('/api/user/consent', ['isMinor' => true, 'parentEmail' => 'other@example.com'])->assertOk();

        $register(51)->assertTooManyRequests()->assertHeader('Retry-After');
        expect(User::firstWhere('email', 's51@student.edu'))->toBeNull();
        Mail::assertSentCount(50);

        $this->travel(1)->days();
        $register(51)->assertCreated();
    });

    it('sends no more to one email, whoever asks', function () {
        foreach (['bea', 'carl'] as $name) {
            $this->app['auth']->forgetGuards();
            ($this->registerMinor)(['email' => "$name@student.edu"])->assertCreated();
        }
        $this->app['auth']->forgetGuards();
        ($this->registerMinor)(['email' => 'dan@student.edu'])->assertTooManyRequests();
        expect(User::firstWhere('email', 'dan@student.edu'))->toBeNull();

        ($this->registerMinor)(['email' => 'dan@student.edu', 'parentEmail' => 'dina@example.com'])->assertCreated();
    });
});

describe("the parent's link", function () {
    beforeEach(function () {
        ($this->registerMinor)()->assertCreated();
        $this->ana = User::firstWhere('email', 'ana@student.edu');
    });

    it("shows only the student's name", function () {
        ($this->answer)('check')->assertOk()->assertExactJson(['data' => ['student' => 'Ana Cruz', 'agreedAt' => null]]);
    });

    it('opens the account once the parent agrees', function () {
        ($this->agree)(['name' => "  Rosa\tCruz "])->assertNoContent();

        expect(($this->consentOf)($this->ana))->toBe('given');
        $this->getJson('/api/enrolments')->assertOk();
        $consent = $this->ana->parentalConsent;
        expect($consent->only(['name', 'relationship', 'notice_version', 'delete_after']))->toBe([
            'name' => 'Rosa Cruz', 'relationship' => 'Mother', 'notice_version' => PrivacyConsent::VERSION, 'delete_after' => null,
        ])->and($consent->agreed_at)->toEqual(now())
            // Agreeing never links the parent to the grades.
            ->and($this->ana->linksAsStudent()->count())->toBe(0);
    });

    it('needs a name, a relationship and the box', function () {
        ($this->agree)(['name' => ' ', 'relationship' => '', 'accepted' => false])->assertJsonValidationErrors([
            'name' => 'Full name is required.', 'relationship' => 'Relationship is required.', 'accepted' => TICK_THE_BOX,
        ]);
        ($this->agree)(['name' => str_repeat('a', 101), 'relationship' => str_repeat('a', 51)])->assertJsonValidationErrors([
            'name' => 'Use 100 characters or fewer.', 'relationship' => 'Use 50 characters or fewer.',
        ]);
        expect(($this->consentOf)($this->ana))->toBe('waiting');
    });

    it('works once more after agreeing: to take the agreement back', function () {
        ($this->agree)();
        $agreedAt = now()->toJSON();
        $this->travel(60)->days();
        $this->artisan('model:prune');

        ($this->answer)('check')->assertOk()->assertJsonPath('data.agreedAt', $agreedAt);
        // Another tab, still on the form: the first agreement stays.
        ($this->agree)(['name' => 'Someone Else'])->assertNoContent();
        expect($this->ana->parentalConsent->fresh()->name)->toBe('Rosa Cruz');

        ($this->answer)('refuse')->assertNoContent();
        $this->actingAs($this->ana->refresh())->getJson('/api/user')
            ->assertJsonPath('data.consent', 'refused')
            ->assertJsonPath('data.deletedOn', now()->addDays(30)->toJSON());
        $this->getJson('/api/enrolments')->assertForbidden();
        ($this->answer)('check')->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
    });

    it('ends after 14 days', function () {
        $this->travel(14)->days();

        ($this->answer)('check')->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
        ($this->agree)()->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
        ($this->answer)('refuse')->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
    });

    it("doesn't open with anything else", function (mixed $token) {
        foreach (['check', 'agree', 'refuse'] as $what) {
            $this->postJson("/api/consent/$what", ['token' => $token, 'name' => 'Rosa', 'relationship' => 'Mother', 'accepted' => true])
                ->assertUnprocessable()->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
        }
    })->with(['nothing' => [null], 'a made-up token' => ['abc'], 'a list' => [['a']]]);

    it('takes 10 tries a minute', function () {
        foreach (range(1, 10) as $try) {
            ($this->answer)('check', token: "wrong$try")->assertUnprocessable();
        }
        ($this->answer)('check')->assertTooManyRequests();
    });
});

describe('a student who is 18 now', function () {
    it("agrees for themselves, and the parent's link stops working", function () {
        ($this->registerMinor)();
        ($this->agree)();
        $ana = User::firstWhere('email', 'ana@student.edu');
        $this->actingAs($ana);
        $this->postJson('/api/user/consent', ['isMinor' => true, 'parentEmail' => 'jose@example.com'])->assertConflict();
        $this->postJson('/api/user/consent', ['isMinor' => false])->assertJsonValidationErrors(['privacyAccepted' => TICK_THE_BOX]);

        $this->postJson('/api/user/consent', ['isMinor' => false, 'privacyAccepted' => true])->assertOk()
            ->assertJsonPath('data.consent', 'given')->assertJsonPath('data.isMinor', false);

        expect(ParentalConsent::count())->toBe(0)
            ->and($ana->refresh()->privacy_accepted_at)->not->toBeNull();
        ($this->answer)('refuse')->assertJsonValidationErrors(['token' => CONSENT_LINK_OVER]);
        expect(($this->consentOf)($ana))->toBe('given');
    });
});

it('puts the consent in the downloaded data, without the link', function () {
    $student = ParentalConsent::factory()->agreed()->create(['name' => 'Rosa Cruz'])->user;

    $file = $this->actingAs($student)->getJson('/api/user/export')->assertOk();
    $file->assertJsonPath('account.is_minor', true)
        ->assertJsonPath('parentalConsent.name', 'Rosa Cruz')
        ->assertJsonMissingPath('parentalConsent.token_hash');
});

it('counts the demo accounts as agreed, and nobody else', function () {
    $emails = ['ysa@student.edu', 'student07@demo.test', 'manla.student@qa.test', 'real@student.edu'];
    foreach ($emails as $email) {
        User::factory()->withoutConsent()->create(['email' => $email]);
    }
    DB::table('users')->update(['privacy_accepted_at' => null, 'privacy_notice_version' => null]);

    (require database_path('migrations/2026_12_31_000002_mark_demo_accounts_as_agreed.php'))->up();

    expect(DB::table('users')->whereNotNull('privacy_accepted_at')->where('privacy_notice_version', '1')->pluck('email')->all())
        ->toEqualCanonicalizing(['ysa@student.edu', 'student07@demo.test', 'manla.student@qa.test']);
});

it("doesn't delete an account someone agreed to while the clean-up ran", function () {
    ($this->registerMinor)();
    $ana = User::firstWhere('email', 'ana@student.edu');
    $this->travel(14)->days();
    $listed = (new User)->prunable()->get()->sole();
    $ana->parentalConsent->update(['agreed_at' => now(), 'notice_version' => '1', 'delete_after' => null]);

    $listed->prune();

    expect($ana->fresh())->not->toBeNull();
});
