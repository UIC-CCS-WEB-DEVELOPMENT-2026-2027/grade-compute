<?php

// The hosted API answers only through Vercel, and counts by the visitor's own
// address (spec/api.md §3; App\Http\Middleware\OnlyThroughVercel).

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function throughVercel(string $forwardedFor): array
{
    return ['X-Origin-Secret' => 'the-secret', 'X-Forwarded-For' => $forwardedFor];
}

function tryToRegister(array $headers)
{
    // From the app's site; refused for its empty fields, but still counted.
    return test()->withHeaders([...$headers, 'Origin' => 'http://localhost:5173'])->postJson('/api/register', []);
}

describe('with an origin secret', function () {
    beforeEach(fn () => config(['services.vercel.origin_secret' => 'the-secret']));

    it('refuses a request that did not come through Vercel', function (array $headers, string $path) {
        $this->withHeaders($headers)->get($path)
            ->assertForbidden()
            ->assertExactJson(['message' => 'Open CompUGrade from its website.']);
    })->with([
        'no secret' => [[]],
        'an empty secret' => [['X-Origin-Secret' => '']],
        'a wrong secret' => [['X-Origin-Secret' => 'another-secret']],
        'the name of an unset variable' => [['X-Origin-Secret' => '$ORIGIN_SECRET']],
    ])->with(['/api/user', '/sanctum/csrf-cookie', '/']);

    it('still answers the health check', function () {
        $this->get('/up')->assertOk();
    });

    it('answers a request that came through Vercel', function () {
        $this->withHeaders(throughVercel('203.0.113.7'))->getJson('/api/user')->assertUnauthorized();
        $this->withHeaders(throughVercel('203.0.113.7'))->get('/sanctum/csrf-cookie')->assertNoContent();
    });

    it('limits each visitor on their own, whatever proxies they came through', function () {
        foreach (range(1, 5) as $n) {
            tryToRegister(throughVercel("203.0.113.7, 198.51.100.$n"))->assertUnprocessable();
        }

        tryToRegister(throughVercel('203.0.113.7, 198.51.100.99'))->assertTooManyRequests();
        tryToRegister(throughVercel('203.0.113.8, 198.51.100.1'))->assertUnprocessable();
        tryToRegister(throughVercel('2001:db8::8'))->assertUnprocessable();
    });

    it('uses the connection\'s address when the visitor\'s is missing or not an address', function () {
        foreach (['', 'unknown', 'a, 203.0.113.7', '<b>', '203.0.113.7:80'] as $forwardedFor) {
            tryToRegister(throughVercel($forwardedFor))->assertUnprocessable();
        }

        tryToRegister(throughVercel('something else'))->assertTooManyRequests();
    });
});

it('checks nothing without an origin secret', function (?string $secret) {
    config(['services.vercel.origin_secret' => $secret]);

    $this->getJson('/api/user')->assertUnauthorized();
    $this->get('/sanctum/csrf-cookie')->assertNoContent();
})->with(['not set' => [null], 'empty' => ['']]);

describe('sign-in tries for one account', function () {
    beforeEach(function () {
        // Not the fixed time each wrong sign-in takes: it isn't what these check.
        config(['auth.timebox_duration' => 0]);
        $this->withHeader('Origin', 'http://localhost:5173');
        User::factory()->create(['email' => 'ana@student.edu', 'password' => 'Secret#123']);
        $this->signIn = fn (int $address, string $email, string $password = 'Wrong#123') => $this
            ->withServerVariables(['REMOTE_ADDR' => "203.0.113.$address"])
            ->postJson('/api/login', ['email' => $email, 'password' => $password]);
    });

    it('allows 20 every 15 minutes, from any address', function (string $email) {
        foreach (range(1, 20) as $n) {
            ($this->signIn)($n, $email)->assertUnprocessable();
        }

        ($this->signIn)(21, $email)->assertTooManyRequests()->assertHeader('Retry-After');
        // Nor with the right password, or other capitals.
        ($this->signIn)(22, Str::upper($email), 'Secret#123')->assertTooManyRequests();
        // Another account isn't held back.
        ($this->signIn)(21, 'other@student.edu')->assertUnprocessable();

        $this->travel(14)->minutes();
        ($this->signIn)(23, $email)->assertTooManyRequests();
        $this->travel(2)->minutes();
        ($this->signIn)(23, $email)->assertUnprocessable();
    })->with(['an account' => 'ana@student.edu', 'an email with no account' => 'nobody@student.edu']);

    it('answers with the longer wait when both limits are used up', function () {
        foreach (range(1, 4) as $address) {
            foreach (range(1, 5) as $n) {
                ($this->signIn)($address, 'ana@student.edu')->assertUnprocessable();
            }
        }

        $wait = ($this->signIn)(4, 'ana@student.edu')->assertTooManyRequests()->headers->get('Retry-After');
        expect((int) $wait)->toBeGreaterThan(14 * 60)->toBeLessThanOrEqual(15 * 60);
    });

    it('does not count tries with no email together', function () {
        foreach (range(1, 21) as $n) {
            ($this->signIn)($n, '')->assertUnprocessable();
        }
    });

    it('does not say how many tries are left, or which limit was used up', function () {
        $right = ($this->signIn)(1, 'ana@student.edu', 'Secret#123')->assertOk();
        $wrong = ($this->signIn)(2, 'ana@student.edu')->assertUnprocessable();
        foreach (range(1, 4) as $n) {
            ($this->signIn)(2, 'ana@student.edu')->assertUnprocessable();
        }
        $refused = ($this->signIn)(2, 'ana@student.edu')->assertTooManyRequests()->assertHeader('Retry-After');

        foreach ([$right, $wrong, $refused] as $response) {
            foreach (['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'] as $header) {
                $response->assertHeaderMissing($header);
            }
        }
    });
});

describe('wrong sign-ins from one address', function () {
    beforeEach(function () {
        // Not the fixed time each wrong sign-in takes: it isn't what these check.
        config(['auth.timebox_duration' => 0]);
        $this->withHeader('Origin', 'http://localhost:5173');
        User::factory()->create(['email' => 'ana@student.edu', 'password' => 'Secret#123']);
        $this->signIn = fn (string $email, string $password = 'Wrong#123', string $address = '203.0.113.7') => $this
            ->withServerVariables(['REMOTE_ADDR' => $address])
            ->postJson('/api/login', ['email' => $email, 'password' => $password]);
    });

    it('are limited to 100 every 15 minutes, whichever accounts they were for', function () {
        foreach (range(1, 100) as $n) {
            // Two minutes for the 100, so the general 60 a minute isn't what refuses.
            if ($n === 51) {
                $this->travel(61)->seconds();
            }
            ($this->signIn)("student$n@student.edu")->assertUnprocessable();
        }

        $wait = ($this->signIn)('ana@student.edu', 'Secret#123')->assertTooManyRequests()->headers->get('Retry-After');
        expect((int) $wait)->toBeGreaterThan(13 * 60);
        ($this->signIn)('ana@student.edu', 'Secret#123', '203.0.113.8')->assertOk();
    });

    it('leave out the right ones, so a class can sign in behind one address', function () {
        $counted = fn () => (int) RateLimiter::attempts(md5('login'.'address|203.0.113.7'));

        ($this->signIn)('ana@student.edu', 'Secret#123')->assertOk();
        expect($counted())->toBe(0);
        ($this->signIn)('ana@student.edu')->assertUnprocessable();
        ($this->signIn)('')->assertUnprocessable();
        expect($counted())->toBe(2);
    });
});
