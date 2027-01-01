<?php

// A forgotten password (SPEC.md §6, F1, spec/api.md §3 and §5.1, T-JM-125): the link by
// email, what it changes, when it stops working, and that nothing shows who has an account.

use App\Mail\PasswordChangedMail;
use App\Mail\PasswordResetMail;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\MailManager;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\View;
use Illuminate\Support\Sleep;
use Symfony\Component\Mailer\Exception\TransportException;

uses(RefreshDatabase::class);

const LINK_IS_OVER = 'This link has expired or was already used.';

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    config(['services.resend.key' => 're_test', 'app.url' => 'https://compugrade.test']);
    Mail::fake();
    Sleep::fake();
    $this->ana = User::factory()->unverified()->create([
        'role' => 'student', 'email' => 'ana+cs@student.edu', 'password' => 'Maroon#123',
    ]);
    $this->ask = fn (string $email = 'ana+cs@student.edu') => $this->postJson('/api/forgot-password', ['email' => $email]);
    // What the last link holds: ['email' => …, 'token' => …].
    $this->link = function (): array {
        parse_str(parse_url(Mail::sent(PasswordResetMail::class)->last()->url, PHP_URL_FRAGMENT), $link);

        return $link;
    };
    $this->save = fn (array $fields = []) => $this->postJson('/api/reset-password', [
        ...($this->link)(), 'password' => 'Violet#456', 'passwordConfirmation' => 'Violet#456', ...$fields,
    ]);
    $this->hasPassword = fn (string $password): bool => Hash::check($password, $this->ana->refresh()->password);
});

describe('asking for a link', function () {
    it('emails it to the account, confirmed or not', function (string $typed) {
        ($this->ask)($typed)->assertOk()->assertExactJson(['data' => ['email' => 'ana+cs@student.edu']]);

        Mail::assertSent(PasswordResetMail::class, 1);
        Mail::assertSent(PasswordResetMail::class, fn (PasswordResetMail $mail) => $mail->hasTo('ana+cs@student.edu'));
        expect(($this->link)()['email'])->toBe('ana+cs@student.edu');
    })->with(['ana+cs@student.edu', ' Ana+CS@Student.edu ']);

    it('answers the same for an email no account uses, and sends nothing', function () {
        ($this->ask)('nobody@student.edu')->assertOk()->assertExactJson(['data' => ['email' => 'nobody@student.edu']]);

        Mail::assertNothingSent();
        expect(DB::table('password_reset_tokens')->count())->toBe(0);
    });

    it('does the same work for an email no account uses, so the next request takes as long too', function (string $email) {
        Exceptions::fake();
        // Mail::fake() writes no email; this mailer writes it and keeps it here.
        Mail::swap(new MailManager($this->app));
        config(['mail.default' => 'array']);
        $written = 0;
        View::composer(['mail.password-reset', 'mail.password-reset-text'], function () use (&$written) {
            $written++;
        });
        DB::enableQueryLog();
        ($this->ask)($email)->assertOk();
        $tokens = collect(DB::getQueryLog())->filter(fn (array $query) => str_contains($query['query'], 'password_reset_tokens'));

        expect($tokens->map(fn (array $query) => str($query['query'])->before(' ')->value())->values()->all())->toBe(['delete', 'insert'])
            ->and(collect($tokens->last()['bindings'])->contains(fn (mixed $value) => Hash::isHashed((string) $value)))->toBeTrue()
            ->and($written)->toBe(2);
        Exceptions::assertNothingReported();
    })->with(['an account' => 'ana+cs@student.edu', 'no account' => 'nobody@student.edu']);

    it('answers before it looks for the account', function () {
        // Kept back, the work that waits for the answer to be sent never runs.
        $this->app->instance(DeferredCallbackCollection::class, new class extends DeferredCallbackCollection
        {
            public function invokeWhen(?Closure $when = null): void {}
        });
        DB::enableQueryLog();
        ($this->ask)()->assertOk();

        Mail::assertNothingSent();
        expect(collect(DB::getQueryLog())->pluck('query')->filter(fn (string $query) => str_contains($query, 'users'))->all())->toBe([]);
    });

    it('says how long the answer is, so Apache lets it go before the email is sent', function () {
        $answer = ($this->ask)();

        expect($answer->headers->get('Content-Length'))->toBe((string) strlen($answer->getContent()))
            // The next request on the same connection would wait for the email.
            ->and($answer->headers->get('Connection'))->toBe('close');
    });

    it('answers the same when the email can\'t be sent, and logs it', function () {
        Exceptions::fake();
        Mail::shouldReceive('to->send')->andThrow(new TransportException('down'));

        ($this->ask)()->assertOk();
        Exceptions::assertReported(TransportException::class);
    });

    it('checks the email', function (mixed $email, string $message) {
        $this->postJson('/api/forgot-password', ['email' => $email])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', $message);
    })->with([
        'nothing' => ['', 'Email is required.'],
        'not an email' => ['ana', 'Enter a valid email address.'],
    ]);

    it('isn\'t there when the site sends no emails', function () {
        config(['services.resend.key' => null]);

        ($this->ask)()->assertNotFound();
        Mail::assertNothingSent();
    });

    it('works only from the app\'s own site', function (string $path) {
        $this->withHeader('Origin', 'https://elsewhere.example')->postJson($path)->assertForbidden();
    })->with(['/api/forgot-password', '/api/reset-password']);
});

describe('the link', function () {
    it('opens the app\'s own page, with the token where no server sees it', function () {
        $this->withHeader('Host', 'elsewhere.example');
        ($this->ask)();
        $url = Mail::sent(PasswordResetMail::class)->sole()->url;

        expect($url)->toStartWith('https://compugrade.test/reset-password#')
            ->and(parse_url($url, PHP_URL_QUERY))->toBeNull()
            ->and(strlen(($this->link)()['token']))->toBe(64);
    });

    it('is kept only as a hash', function () {
        ($this->ask)();

        expect(DB::table('password_reset_tokens')->sole()->token)->not->toContain(($this->link)()['token']);
    });

    it('works once', function () {
        ($this->ask)();
        $link = ($this->link)();
        ($this->save)()->assertNoContent();

        ($this->save)([...$link, 'password' => 'Copper#789', 'passwordConfirmation' => 'Copper#789'])
            ->assertUnprocessable()->assertJsonPath('errors.token.0', LINK_IS_OVER);
        expect(($this->hasPassword)('Violet#456'))->toBeTrue();
    });

    it('works for 60 minutes', function (int $minutes, int $status) {
        ($this->ask)();
        $this->travel($minutes)->minutes();

        ($this->save)()->assertStatus($status);
    })->with([[59, 204], [61, 422]]);

    it('stops working when a newer one is made', function () {
        ($this->ask)();
        $old = ($this->link)();
        ($this->ask)();

        ($this->save)($old)->assertUnprocessable();
        ($this->save)()->assertNoContent();
    });

    it('stops working when the password changes in Settings', function () {
        ($this->ask)();
        $this->actingAs($this->ana)->putJson('/api/user/password', [
            'currentPassword' => 'Maroon#123', 'password' => 'Copper#789', 'passwordConfirmation' => 'Copper#789',
        ])->assertNoContent();

        ($this->save)()->assertUnprocessable();
        expect(($this->hasPassword)('Copper#789'))->toBeTrue();
    });

    it('stops working when the server command sets a temporary password', function () {
        ($this->ask)();
        $this->artisan('account:temporary-password', ['email' => 'ana+cs@student.edu'])
            ->expectsQuestion('Temporary password', 'Recover#2026')
            ->expectsQuestion('The same password again', 'Recover#2026')->assertSuccessful();

        ($this->save)()->assertUnprocessable();
    });

    it('opens only the account it was sent to', function () {
        User::factory()->create(['email' => 'ben@student.edu', 'password' => 'Maroon#123']);
        ($this->ask)();

        ($this->save)(['email' => 'ben@student.edu'])->assertUnprocessable()->assertJsonPath('errors.token.0', LINK_IS_OVER);
        expect(($this->hasPassword)('Maroon#123'))->toBeTrue();
    });

    it('refuses anything else with the same words and in the same time', function (array $fields) {
        ($this->ask)();
        ($this->save)($fields)->assertUnprocessable();
        // Laravel's Timebox waits until a second has passed.
        Sleep::assertSleptTimes(1);

        expect(($this->hasPassword)('Maroon#123'))->toBeTrue();
    })->with([
        'a wrong token' => [['token' => str_repeat('a', 64)]],
        'an email no account uses' => [['email' => 'nobody@student.edu']],
    ]);

    it('has to be whole', function (array $fields, string $field) {
        ($this->ask)();
        ($this->save)($fields)->assertUnprocessable()->assertJsonPath("errors.$field.0", LINK_IS_OVER);
    })->with([
        'no token' => [['token' => ''], 'token'],
        'a list for a token' => [['token' => ['a']], 'token'],
        'no email' => [['email' => ''], 'email'],
    ]);
});

describe('saving the new password', function () {
    it('changes it, and confirms the email', function () {
        ($this->ask)();
        ($this->save)()->assertNoContent();

        expect(($this->hasPassword)('Violet#456'))->toBeTrue()
            ->and($this->ana->email_verified_at)->not->toBeNull()
            ->and(DB::table('password_reset_tokens')->count())->toBe(0);
        $this->assertGuest('web');
        $this->postJson('/api/login', ['email' => 'ana+cs@student.edu', 'password' => 'Violet#456'])->assertOk();
    });

    it('keeps the day an email was confirmed before', function () {
        $this->ana->forceFill(['email_verified_at' => '2026-10-01 08:00:00'])->save();
        ($this->ask)();
        ($this->save)()->assertNoContent();

        expect($this->ana->refresh()->email_verified_at->toDateString())->toBe('2026-10-01');
    });

    it('follows F1\'s rules, and leaves the link working', function (array $fields, string $field, string $message) {
        ($this->ask)();
        ($this->save)($fields)->assertUnprocessable()->assertJsonPath("errors.$field.0", $message);

        ($this->save)()->assertNoContent();
    })->with([
        'too short' => [['password' => 'V#4'], 'password', 'Use at least 8 characters.'],
        'too common' => [['password' => 'Password123!', 'passwordConfirmation' => 'Password123!'], 'password', 'This password is too common. Choose another one.'],
        'not the same twice' => [['passwordConfirmation' => 'Violet#457'], 'passwordConfirmation', 'Passwords do not match.'],
    ]);

    it('signs the account out everywhere, and nobody else', function () {
        $ben = User::factory()->create();
        DB::table('sessions')->insert(array_map(fn (string $id, int $user) => [
            'id' => $id, 'user_id' => $user, 'payload' => '', 'last_activity' => now()->getTimestamp(),
        ], ['a1', 'a2', 'b1'], [$this->ana->id, $this->ana->id, $ben->id]));
        ($this->ask)();
        ($this->save)()->assertNoContent();

        expect(DB::table('sessions')->whereNotNull('user_id')->pluck('id')->all())->toBe(['b1']);
    });

    it('signs out the browser that saves it too, if it is this account\'s', function () {
        ($this->ask)();
        $this->actingAs($this->ana, 'web');
        ($this->save)()->assertNoContent();

        $this->assertGuest('web');
    });

    it('replaces a temporary password', function () {
        $this->ana->forceFill(['must_change_password' => true])->save();
        ($this->ask)();
        ($this->save)()->assertNoContent();

        expect($this->ana->refresh()->must_change_password)->toBeFalse();
    });

    it('leaves a deactivated account deactivated', function () {
        $this->ana->forceFill(['status' => 'deactivated', 'deactivated_at' => now()])->save();
        ($this->ask)();
        ($this->save)()->assertNoContent();

        $this->postJson('/api/login', ['email' => 'ana+cs@student.edu', 'password' => 'Violet#456'])
            ->assertForbidden()->assertJsonPath('message', 'This account is deactivated. Contact your school.');
    });

    it('emails that it was changed, only once it was', function () {
        ($this->ask)();
        ($this->save)(['token' => 'wrong']);
        Mail::assertNotSent(PasswordChangedMail::class);

        ($this->save)()->assertNoContent();
        Mail::assertSent(PasswordChangedMail::class, fn (PasswordChangedMail $mail) => $mail->hasTo('ana+cs@student.edu'));
    });

    it('lets its owner sign in after too many wrong tries', function () {
        $try = fn (string $password) => $this->postJson('/api/login', ['email' => 'ana+cs@student.edu', 'password' => $password]);
        foreach (range(1, 5) as $n) {
            $try('Wrong#1234');
        }
        $try('Wrong#1234')->assertTooManyRequests();
        ($this->ask)();
        $known = ($this->save)()->assertNoContent()->getCookie('known_browser', false)->getValue();

        $this->withCredentials()->withUnencryptedCookie('known_browser', $known);
        $try('Violet#456')->assertOk();
    });
});

describe('the emails', function () {
    it('says what the link is for, in both forms', function () {
        $mail = new PasswordResetMail('https://compugrade.test/reset-password#email=ana%40student.edu&token=abc');

        $mail->assertHasSubject('Reset your CompUGrade password');
        $mail->assertSeeInHtml('href="https://compugrade.test/reset-password#email=ana%40student.edu&amp;token=abc"', false);
        $mail->assertSeeInText('https://compugrade.test/reset-password#email=ana%40student.edu&token=abc');
        $mail->assertSeeInHtml('works once, for 60 minutes');
        $mail->assertSeeInText('works once, for 60 minutes');
    });

    it('says what to do if it wasn\'t them', function () {
        $mail = new PasswordChangedMail;

        $mail->assertHasSubject('Your CompUGrade password was changed');
        $mail->assertSeeInHtml('Wasn\'t it you?', false);
        $mail->assertSeeInText('Wasn\'t it you?');
    });
});

describe('the limits', function () {
    it('stops after 3 links in 15 minutes, whether or not an account uses the email', function (string $email) {
        foreach (range(1, 3) as $n) {
            ($this->ask)($email)->assertOk();
        }
        ($this->ask)($email)->assertTooManyRequests()->assertHeader('Retry-After');

        $this->travel(16)->minutes();
        ($this->ask)($email)->assertOk();
    })->with(['ana+cs@student.edu', 'nobody@student.edu']);

    it('stops after 10 links a day to one email', function () {
        foreach (range(1, 10) as $n) {
            ($this->ask)()->assertOk();
            $this->travel(16)->minutes();
        }
        ($this->ask)()->assertTooManyRequests();
    });

    it('stops after 10 a minute and 50 a day from one address', function () {
        foreach (range(1, 50) as $n) {
            ($this->ask)("a$n@student.edu")->assertOk();
            if ($n === 10) {
                ($this->ask)('more@student.edu')->assertTooManyRequests();
            }
            if ($n % 10 === 0) {
                $this->travel(2)->minutes();
            }
        }
        ($this->ask)('more@student.edu')->assertTooManyRequests();
    });

    it('is not used up by confirmation codes', function () {
        foreach (range(1, 3) as $n) {
            $this->postJson('/api/register/email-code', ['email' => 'new@student.edu'])->assertOk();
        }
        ($this->ask)('new@student.edu')->assertOk();
    });

    it('stops saving after 10 tries a minute from one address', function () {
        ($this->ask)();
        foreach (range(1, 10) as $n) {
            ($this->save)(['token' => 'wrong'])->assertUnprocessable();
        }
        ($this->save)()->assertTooManyRequests();
    });
});

it('deletes old links every day, and when the hosted API starts', function () {
    ($this->ask)();
    $this->travel(61)->minutes();
    $this->artisan('auth:clear-resets')->assertSuccessful();

    expect(DB::table('password_reset_tokens')->count())->toBe(0)
        ->and(collect(app(Schedule::class)->events())->contains(fn ($event) => str_contains((string) $event->command, 'auth:clear-resets')))->toBeTrue()
        ->and(file_get_contents(base_path('docker/start.sh')))->toContain("\nartisan auth:clear-resets\n");
});
