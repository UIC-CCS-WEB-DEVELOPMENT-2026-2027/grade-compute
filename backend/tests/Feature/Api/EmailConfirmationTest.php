<?php

// Confirmed emails (SPEC.md §6, spec/api.md §2, §3 and §5.1, T-JM-177): the code while
// registering and later, what waits for it, and who counts as confirmed.

use App\Http\Middleware\EnsureEmailIsConfirmed;
use App\Mail\EmailCodeMail;
use App\Models\ClassInvitation;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\EmailCode;
use App\Support\EmailConfirmation;
use Database\Seeders\DemoRosterSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Resend\Exceptions\ErrorException;
use Symfony\Component\Mailer\Exception\TransportException;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    config(['services.resend.key' => 're_test']);
    Mail::fake();
    // The last code sent.
    $this->code = fn (): string => Mail::sent(EmailCodeMail::class)->last()->code;
    $this->wrong = fn (): string => ($this->code)() === '000000' ? '111111' : '000000';
    $this->register = fn (array $fields = []) => $this->postJson('/api/register', [
        'name' => 'Ana Reyes', 'email' => 'ana@student.edu', 'password' => 'Maroon#123',
        'passwordConfirmation' => 'Maroon#123', 'role' => 'student',
        'isMinor' => false, 'privacyAccepted' => true, ...$fields,
    ]);
    $this->unconfirmed = fn (string $role = 'student', array $fields = []) => User::factory()->unverified()
        ->create(['role' => $role, 'password' => 'Maroon#123', ...$fields]);
});

describe('while registering', function () {
    it('confirms the email with the code before the account is made', function () {
        $this->getJson('/api/register/options')->assertJsonPath('data.emailCode', true);
        $this->postJson('/api/register/email-code', ['email' => ' Ana@Student.edu '])
            ->assertOk()->assertExactJson(['data' => ['email' => 'ana@student.edu', 'confirmed' => false]]);
        Mail::assertSent(EmailCodeMail::class, fn (EmailCodeMail $mail) => $mail->hasTo('ana@student.edu'));
        expect(User::count())->toBe(0);

        $this->postJson('/api/register/email-code/check', ['code' => chunk_split(($this->code)(), 3, ' ')])
            ->assertOk()->assertExactJson(['data' => ['email' => 'ana@student.edu', 'confirmed' => true]]);
        ($this->register)(['email' => 'ANA@student.edu'])->assertCreated()->assertJsonPath('data.emailConfirmed', true);
        expect(User::sole()->email_verified_at)->not->toBeNull();
    });

    it('goes on without a code, not confirmed', function () {
        ($this->register)()->assertCreated()->assertJsonPath('data.emailConfirmed', false);
        expect(User::sole()->email_verified_at)->toBeNull();
    });

    it('confirms only the email the code went to', function () {
        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu']);
        $this->postJson('/api/register/email-code/check', ['code' => ($this->code)()])->assertOk();
        ($this->register)(['email' => 'someone@student.edu'])->assertCreated()->assertJsonPath('data.emailConfirmed', false);
    });

    it('forgets a confirmed email once a code is asked for again, and once the account is made', function () {
        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu']);
        $this->postJson('/api/register/email-code/check', ['code' => ($this->code)()])->assertOk();
        $this->postJson('/api/register/email-code', ['email' => 'ben@student.edu'])->assertOk();
        ($this->register)()->assertJsonPath('data.emailConfirmed', false);
        expect(session()->all())->not->toHaveKey('registration');
    });

    it('sends no code to an email that has an account, or that isn\'t one', function (mixed $email, string $message) {
        User::factory()->create(['email' => 'ysa@student.edu']);
        $this->postJson('/api/register/email-code', ['email' => $email])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', $message);
        Mail::assertNothingSent();
    })->with([
        'taken' => ['YSA@student.edu', 'This email is already registered. Please log in.'],
        'not an email' => ['ysa', 'Enter a valid email address.'],
        'a list' => [['ysa@student.edu'], 'The email field must be a string.'],
        'none' => ['', 'Email is required.'],
    ]);

    it('takes the professor code only with a confirmed email', function () {
        config(['auth.professor_code' => 'Kape-Barako-2026']);
        $fields = ['role' => 'professor', 'professorCode' => 'Kape-Barako-2026'];
        ($this->register)($fields)->assertUnprocessable()
            ->assertJsonPath('errors.professorCode', ['Confirm your email first. You can add this code later in Settings.']);
        expect(User::count())->toBe(0);

        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu']);
        $this->postJson('/api/register/email-code/check', ['code' => ($this->code)()]);
        ($this->register)($fields)->assertCreated()->assertJsonPath('data.isVerified', true);
    });

    it('works only from the app\'s own site', function (string $path) {
        $this->withHeader('Origin', 'https://elsewhere.test')->postJson($path, ['email' => 'ana@student.edu', 'code' => '123456'])
            ->assertForbidden();
        Mail::assertNothingSent();
    })->with(['/api/register/email-code', '/api/register/email-code/check']);
});

describe('a code', function () {
    beforeEach(function () {
        $this->user = ($this->unconfirmed)();
        $this->actingAs($this->user)->postJson('/api/user/email-code')->assertOk();
        $this->check = fn (string $code) => $this->postJson('/api/user/email-code/check', ['code' => $code]);
    });

    it('is used up by five wrong tries, even for the right one', function () {
        for ($try = 1; $try < EmailCode::TRIES; $try++) {
            ($this->check)(($this->wrong)())->assertUnprocessable()
                ->assertJsonPath('errors.code.0', "This code isn't right. Check it and try again.");
        }
        ($this->check)(($this->wrong)())->assertJsonPath('errors.code.0', 'Too many wrong codes. Send a new one.');
        ($this->check)(($this->code)())->assertUnprocessable()
            ->assertJsonPath('errors.code.0', 'This code has expired. Send a new one.');
        expect($this->user->fresh()->email_verified_at)->toBeNull();
    });

    it('works on the fifth try', function () {
        for ($try = 1; $try < EmailCode::TRIES; $try++) {
            ($this->check)(($this->wrong)());
        }
        ($this->check)(($this->code)())->assertOk();
    });

    it('works for 15 minutes', function (int $minutes, int $status) {
        $this->travel($minutes)->minutes();
        ($this->check)(($this->code)())->assertStatus($status);
    })->with([[14, 200], [16, 422]]);

    it('is replaced by a new one', function () {
        $old = ($this->code)();
        do {
            cache()->flush();
            $this->postJson('/api/user/email-code')->assertOk();
        } while (($this->code)() === $old);
        ($this->check)($old)->assertUnprocessable();
        ($this->check)(($this->code)())->assertOk();
    });

    it('belongs to the account that asked for it', function () {
        $this->actingAs(($this->unconfirmed)());
        ($this->check)(($this->code)())->assertUnprocessable();
    });

    it('has to be six digits', function (mixed $code) {
        $this->postJson('/api/user/email-code/check', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', 'Enter the 6 digits from the email.');
    })->with(['', '12345', '1234567', 'abcdef', [['123456']], [null]]);

    it('is never kept as it is', function () {
        $kept = json_encode(cache()->get('email-code:'.hash('sha256', 'account|'.$this->user->id)));
        expect($kept)->toContain('hash')->not->toContain(($this->code)());
    });
});

it('puts only the code in the email', function () {
    $mail = new EmailCodeMail('048213');
    $mail->assertHasSubject('Your CompUGrade code');
    $mail->assertSeeInHtml('048213');
    $mail->assertSeeInText('048213');
    $mail->assertSeeInText('It works for 15 minutes.');
});

describe('an account that skipped it', function () {
    it('confirms its own email', function () {
        $user = ($this->unconfirmed)();
        $this->actingAs($user)->getJson('/api/user')->assertJsonPath('data.emailConfirmed', false);
        $this->postJson('/api/user/email-code')->assertOk()->assertJsonPath('data.email', $user->email);
        $this->postJson('/api/user/email-code/check', ['code' => ($this->code)()])
            ->assertOk()->assertJsonPath('data.emailConfirmed', true)->assertJsonPath('data.email', $user->email);

        $this->postJson('/api/user/email-code')->assertConflict();
        $this->postJson('/api/user/email-code/check', ['code' => '123456'])->assertConflict();
    });

    it('corrects a wrong email, which changes only once it is confirmed', function () {
        $user = ($this->unconfirmed)('student', ['email' => 'ana@studnet.edu']);
        $this->actingAs($user)->postJson('/api/user/email-code', ['email' => 'Ana@student.edu', 'currentPassword' => 'Maroon#123'])
            ->assertOk()->assertJsonPath('data.email', 'ana@student.edu');
        expect($user->fresh()->email)->toBe('ana@studnet.edu');

        $this->postJson('/api/user/email-code/check', ['code' => ($this->code)()])
            ->assertOk()->assertJsonPath('data.email', 'ana@student.edu');
        expect($user->fresh()->email)->toBe('ana@student.edu')
            ->and(Hash::check('Maroon#123', $user->fresh()->password))->toBeTrue();
    });

    it('needs the password for another email, and one nobody uses', function (array $fields, string $field, string $message) {
        User::factory()->create(['email' => 'ysa@student.edu']);
        $this->actingAs(($this->unconfirmed)())->postJson('/api/user/email-code', $fields)
            ->assertUnprocessable()->assertJsonPath("errors.$field.0", $message);
        Mail::assertNothingSent();
    })->with([
        'no password' => [['email' => 'a@b.edu'], 'currentPassword', 'Password is required.'],
        'a wrong one' => [['email' => 'a@b.edu', 'currentPassword' => 'nope'], 'currentPassword', 'The current password is incorrect.'],
        'taken' => [['email' => 'ysa@student.edu', 'currentPassword' => 'Maroon#123'], 'email', 'Another account uses this email.'],
        'not an email' => [['email' => 'x', 'currentPassword' => 'Maroon#123'], 'email', 'Enter a valid email address.'],
    ]);

    it('keeps its email if someone registers the corrected one meanwhile', function () {
        $user = ($this->unconfirmed)('student', ['email' => 'ana@studnet.edu']);
        $this->actingAs($user)->postJson('/api/user/email-code', ['email' => 'ana@student.edu', 'currentPassword' => 'Maroon#123']);
        User::factory()->create(['email' => 'ana@student.edu']);
        $this->postJson('/api/user/email-code/check', ['code' => ($this->code)()])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', 'Another account uses this email.');
        expect($user->fresh()->only(['email', 'email_verified_at']))->toBe(['email' => 'ana@studnet.edu', 'email_verified_at' => null]);
    });
});

describe('what waits for a confirmed email', function () {
    beforeEach(function () {
        // The same request, first without and then with a confirmed email.
        $this->waits = function (User $user, string $method, string $path, array $fields = []) {
            $user->forceFill(['email_verified_at' => null])->save();
            $this->actingAs($user)->json($method, $path, $fields)
                ->assertForbidden()->assertJsonPath('message', EnsureEmailIsConfirmed::MESSAGE);
            $user->forceFill(['email_verified_at' => now()])->save();
            $answer = $this->actingAs($user->fresh())->json($method, $path, $fields);
            expect($answer->getContent())->not->toContain(EnsureEmailIsConfirmed::MESSAGE)
                ->and($answer->status())->not->toBe(403);
        };
    });

    it('is, for a student, joining, invitations and letting a parent in', function () {
        $student = User::factory()->create();
        $invitation = ClassInvitation::create([
            'school_class_id' => SchoolClass::factory()->create(['professor_id' => User::factory()->professor()])->id, 'email' => $student->email,
        ]);
        $link = ParentLink::factory()->create(['student_id' => $student->id, 'status' => 'waiting_for_student']);
        foreach ([
            ['GET', '/api/classes/join/ABCD2345'],
            ['POST', '/api/enrolments/join', ['joinCode' => 'ABCD2345']],
            ['GET', '/api/invitations'],
            ['GET', "/api/invitations/{$invitation->id}"],
            ['POST', "/api/invitations/{$invitation->id}/decline"],
            ['POST', "/api/invitations/{$invitation->id}/accept"],
            ['POST', '/api/parent-link-codes'],
            ['POST', "/api/parent-links/{$link->id}/allow"],
        ] as $request) {
            ($this->waits)($student, ...$request);
        }
    });

    it('is, for a professor, a new class, inviting, a new class code and the professor code', function () {
        config(['auth.professor_code' => 'Kape-Barako-2026']);
        $professor = User::factory()->professor()->create();
        $class = SchoolClass::factory()->create(['professor_id' => $professor->id, 'created_by' => $professor->id]);
        foreach ([
            ['POST', '/api/classes'],
            ['POST', "/api/classes/{$class->id}/invitations", ['emails' => ['a@b.edu']]],
            ['POST', "/api/classes/{$class->id}/join-code"],
            ['POST', '/api/user/verification', ['professorCode' => 'Kape-Barako-2026']],
        ] as $request) {
            ($this->waits)($professor, ...$request);
        }
    });

    it('is, for a parent, linking to a student', function () {
        ($this->waits)(User::factory()->parent()->create(), 'POST', '/api/parent-links');
    });

    it('is nothing else', function () {
        $student = ($this->unconfirmed)();
        $link = ParentLink::factory()->create(['student_id' => $student->id, 'status' => 'waiting_for_student']);
        $this->actingAs($student);
        foreach (['/api/enrolments', '/api/rules', '/api/profile', '/api/guardians', '/api/parent-links', '/api/user/export'] as $path) {
            $this->getJson($path)->assertOk();
        }
        $this->postJson("/api/parent-links/{$link->id}/decline")->assertOk();

        $professor = ($this->unconfirmed)('professor');
        $class = SchoolClass::factory()->create(['professor_id' => $professor->id, 'created_by' => $professor->id]);
        $this->actingAs($professor);
        foreach (['/api/classes', "/api/classes/{$class->id}", "/api/classes/{$class->id}/students", "/api/classes/{$class->id}/invitations"] as $path) {
            $this->getJson($path)->assertOk();
        }
        $this->deleteJson("/api/classes/{$class->id}/join-code")->assertSuccessful();
    });
});

describe('sending', function () {
    it('stops after 3 codes in 15 minutes to one email, whoever asks', function () {
        foreach (range(1, 3) as $n) {
            $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])->assertOk();
        }
        $this->postJson('/api/register/email-code', ['email' => ' ANA@student.edu'])->assertTooManyRequests()->assertHeader('Retry-After');
        $this->postJson('/api/register/email-code', ['email' => 'ben@student.edu'])->assertOk();
        $this->travel(16)->minutes();
        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])->assertOk();
    });

    it('stops after 10 codes a day to one email', function () {
        foreach (range(1, 10) as $n) {
            $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])->assertOk();
            $this->travel(16)->minutes();
        }
        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])->assertTooManyRequests();
    });

    it('counts password tries with the ones of changing it', function () {
        $this->actingAs(($this->unconfirmed)());
        foreach (range(1, 5) as $n) {
            $this->postJson('/api/user/email-code', ['email' => 'a@b.edu', 'currentPassword' => 'nope'])->assertUnprocessable();
        }
        $this->putJson('/api/user/password', ['currentPassword' => 'Maroon#123'])->assertTooManyRequests();
    });

    it('says when it fails, and doesn\'t count it', function (Throwable $reason, string $message) {
        Mail::shouldReceive('to->send')->times(4)->andThrow(new TransportException('Refused', 0, $reason));
        foreach (range(1, 4) as $n) {
            $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])
                ->assertStatus(503)->assertJsonPath('message', $message);
        }
    })->with([
        'the day\'s emails are used up' => [
            fn () => new ErrorException(['message' => 'x', 'name' => 'daily_quota_exceeded', 'statusCode' => 429]),
            "We can't send more emails today. Try again tomorrow.",
        ],
        'something else' => [
            fn () => new ErrorException(['message' => 'x', 'name' => 'validation_error', 'statusCode' => 422]),
            "The email couldn't be sent. Try again in a few minutes.",
        ],
        'no answer' => [fn () => new RuntimeException('timeout'), "The email couldn't be sent. Try again in a few minutes."],
    ]);
});

describe('without an email key', function () {
    beforeEach(fn () => config(['services.resend.key' => '']));

    it('never asks, and nothing waits', function () {
        $this->getJson('/api/register/options')->assertJsonPath('data.emailCode', false);
        $this->postJson('/api/register/email-code', ['email' => 'ana@student.edu'])->assertNotFound();
        ($this->register)()->assertCreated()->assertJsonPath('data.emailConfirmed', true);
        $this->getJson('/api/invitations')->assertOk();
        $this->postJson('/api/user/email-code')->assertNotFound();
        // Not confirmed for good: once the site has a key, it asks.
        expect(User::sole()->email_verified_at)->toBeNull();
    });
});

describe('demo and QA accounts', function () {
    it('are made confirmed', function () {
        $this->seed(UserSeeder::class);
        expect(User::whereNull('email_verified_at')->count())->toBe(0)->and(User::count())->toBe(3);
    });

    it('need no code on the test site, and get no email', function () {
        $this->postJson('/api/register/email-code', ['email' => 'manla.student@qa.test'])
            ->assertOk()->assertJsonPath('data.confirmed', true);
        Mail::assertNothingSent();
        ($this->register)(['email' => 'manla.student@qa.test'])->assertCreated()->assertJsonPath('data.emailConfirmed', true);
    });

    it('are nothing special in production', function () {
        app()->detectEnvironment(fn () => 'production');
        expect(EmailConfirmation::isTestAddress('manla.student@qa.test'))->toBeFalse()
            ->and(User::factory()->unverified()->create(['email' => 'manla.student@qa.test'])->email_verified_at)->toBeNull();
    });

    it('that exist already are marked by the migration, and nobody else', function (string $environment, array $confirmed) {
        foreach (['ysa@student.edu', DemoRosterSeeder::email(40), 'student41@demo.test', 'manla.student@qa.test', 'ana@student.edu'] as $email) {
            User::factory()->create(['email' => $email]);
        }
        DB::table('users')->update(['email_verified_at' => null]);
        app()->detectEnvironment(fn () => $environment);
        (require database_path('migrations/2026_12_30_090000_mark_demo_emails_as_confirmed.php'))->up();
        expect(User::whereNotNull('email_verified_at')->orderBy('id')->pluck('email')->all())->toBe($confirmed);
    })->with([
        'production' => ['production', ['ysa@student.edu', 'student40@demo.test']],
        'the test site' => ['staging', ['ysa@student.edu', 'student40@demo.test', 'manla.student@qa.test']],
    ]);
});
