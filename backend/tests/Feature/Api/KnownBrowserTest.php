<?php

// A browser that signed in to an account before has its own sign-in limit
// (spec/api.md §3, App\Support\KnownBrowser), and reaching an email's limit is
// written to the activity log (spec/data-model.md §5, T-JM-176).

use App\Models\AuditLog;
use App\Models\User;
use App\Support\KnownBrowser;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\RateLimiter;

uses(RefreshDatabase::class);

beforeEach(function () {
    // Not the fixed time each wrong sign-in takes: it isn't what these check.
    config(['auth.timebox_duration' => 0]);
    $this->withHeader('Origin', 'http://localhost:5173')->withCredentials();
    $this->ana = User::factory()->create(['email' => 'ana@student.edu', 'password' => 'Secret#123']);
    // One try from this address, in a browser with this cookie (null: a new one).
    $this->signIn = function (int $address, ?string $cookie, string $password = 'Wrong#123', string $email = 'ana@student.edu') {
        $this->unencryptedCookies = $cookie === null ? [] : [KnownBrowser::COOKIE => $cookie];

        return $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.$address"])
            ->postJson('/api/login', ['email' => $email, 'password' => $password]);
    };
    $this->cookieOf = fn ($response) => $response->getCookie(KnownBrowser::COOKIE, false)?->getValue();
    $this->block = function () {
        foreach (range(1, 20) as $n) {
            ($this->signIn)($n, null)->assertUnprocessable();
        }
        ($this->signIn)(21, null, 'Secret#123')->assertTooManyRequests();
    };
});

it('still signs in from a browser that did before, while other browsers use up the limit', function () {
    $known = ($this->cookieOf)(($this->signIn)(50, null, 'Secret#123')->assertOk());
    $this->travel(16)->minutes();
    ($this->block)();

    ($this->signIn)(50, $known, 'Secret#123')->assertOk();
    // From any address, and other capitals.
    ($this->signIn)(1, $known, 'Secret#123', 'ANA@student.edu')->assertOk();
});

it('knows the browser an account was registered in', function () {
    $answer = $this->postJson('/api/register', [
        'name' => 'Ben Cruz', 'email' => 'Ben@student.edu', 'password' => 'Maroon#123', 'passwordConfirmation' => 'Maroon#123', 'role' => 'student',
        'isMinor' => false, 'privacyAccepted' => true,
    ])->assertCreated();
    foreach (range(1, 20) as $n) {
        ($this->signIn)($n, null, 'Wrong#123', 'ben@student.edu')->assertUnprocessable();
    }

    ($this->signIn)(50, ($this->cookieOf)($answer), 'Maroon#123', 'ben@student.edu')->assertOk();
});

it('gives a known browser no more tries than any other', function () {
    $known = ($this->cookieOf)(($this->signIn)(50, null, 'Secret#123')->assertOk());
    foreach (range(1, 4) as $minute) {
        // The sign-in isn't among them: the browser wasn't known yet.
        foreach (range(1, 5) as $n) {
            ($this->signIn)(50 + $n, $known)->assertUnprocessable();
        }
        ($this->signIn)(60, $known, 'Secret#123')->assertTooManyRequests();
        $this->travel(61)->seconds();
    }
    ($this->signIn)(61, $known, 'Secret#123')->assertTooManyRequests()->assertHeader('Retry-After');
    // Its tries aren't counted for the others.
    ($this->signIn)(62, null, 'Secret#123')->assertOk();
});

it('is not kept out by wrong sign-ins from its address', function () {
    $known = ($this->cookieOf)(($this->signIn)(50, null, 'Secret#123')->assertOk());
    foreach (range(1, 100) as $n) {
        RateLimiter::increment(md5('login'.'address|203.0.113.50'), 900);
    }

    ($this->signIn)(50, null, 'Secret#123')->assertTooManyRequests();
    ($this->signIn)(50, $known, 'Secret#123')->assertOk();
});

it('takes no other cookie for a known one', function (Closure $cookie) {
    $known = ($this->cookieOf)(($this->signIn)(50, null, 'Secret#123')->assertOk());
    $this->travel(16)->minutes();
    ($this->block)();

    ($this->signIn)(50, $cookie($this, $known), 'Secret#123')->assertTooManyRequests();
})->with([
    'written by hand' => [fn () => json_encode([hash('sha256', 'ana@student.edu') => ['id' => 'mine', 'at' => now()->getTimestamp()]])],
    'changed' => [fn ($test, $known) => substr($known, 0, -4).'AAAA'],
    'text' => [fn () => 'ana@student.edu'],
    'another shape' => [fn () => Crypt::encryptString('"ana@student.edu"')],
    'no id' => [fn () => Crypt::encryptString(json_encode([hash('sha256', 'ana@student.edu') => 'yes']))],
    'another account\'s' => [function ($test) {
        User::factory()->create(['email' => 'eve@student.edu', 'password' => 'Secret#123']);

        return ($test->cookieOf)(($test->signIn)(60, null, 'Secret#123', 'eve@student.edu')->assertOk());
    }],
]);

it('is known for 180 days from the last sign-in', function () {
    $first = ($this->signIn)(50, null, 'Secret#123')->assertOk();
    $known = ($this->cookieOf)($first);
    $cookie = $first->getCookie(KnownBrowser::COOKIE, false);
    expect($cookie->isHttpOnly())->toBeTrue()
        ->and($cookie->getSameSite())->toBe('lax')
        ->and($cookie->getExpiresTime())->toBe(now()->addDays(180)->getTimestamp())
        ->and($known)->not->toContain('ana');

    $this->travel(179)->days();
    $again = ($this->cookieOf)(($this->signIn)(50, $known, 'Secret#123')->assertOk());
    $this->travel(2)->days();
    ($this->block)();
    ($this->signIn)(50, $known, 'Secret#123')->assertTooManyRequests();
    ($this->signIn)(50, $again, 'Secret#123')->assertOk();
});

it('is known for the last five accounts that signed in', function () {
    $cookie = null;
    foreach (range(1, 6) as $n) {
        User::factory()->create(['email' => "student$n@student.edu", 'password' => 'Secret#123']);
        $cookie = ($this->cookieOf)(($this->signIn)($n, $cookie, 'Secret#123', "student$n@student.edu")->assertOk());
        $this->travel(1)->minutes();
    }

    expect(array_keys(json_decode(Crypt::decryptString($cookie), true)))
        ->toBe(array_map(fn (int $n) => hash('sha256', "student$n@student.edu"), [6, 5, 4, 3, 2]));
});

it('gives a wrong sign-in, or a deactivated account, no cookie', function () {
    expect(($this->cookieOf)(($this->signIn)(1, null)->assertUnprocessable()))->toBeNull();
    $this->ana->forceFill(['status' => 'deactivated'])->save();
    expect(($this->cookieOf)(($this->signIn)(1, null, 'Secret#123')->assertForbidden()))->toBeNull();
});

describe('the activity log', function () {
    it('has one entry for each block, with the address of the last try', function () {
        ($this->block)();
        ($this->signIn)(22, null)->assertTooManyRequests();

        $entry = AuditLog::sole();
        expect($entry->only(['user_id', 'source', 'action', 'subject_type', 'subject_id', 'summary']))->toBe([
            'user_id' => null, 'source' => 'app', 'action' => 'sign-in.blocked', 'subject_type' => 'user',
            'subject_id' => $this->ana->id, 'summary' => 'Too many sign-in tries, the last from 203.0.113.20.',
        ]);

        $this->travel(16)->minutes();
        ($this->block)();
        expect(AuditLog::count())->toBe(2);
    });

    it('has nothing for an email without an account', function () {
        foreach (range(1, 21) as $n) {
            ($this->signIn)($n, null, 'Wrong#123', 'nobody@student.edu');
        }
        expect(AuditLog::count())->toBe(0);
    });
});
