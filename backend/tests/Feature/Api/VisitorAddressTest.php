<?php

// The hosted API answers only through Vercel, and counts by the visitor's own
// address (spec/api.md §3; App\Http\Middleware\OnlyThroughVercel).

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function throughVercel(string $forwardedFor): array
{
    return ['X-Origin-Secret' => 'the-secret', 'X-Forwarded-For' => $forwardedFor];
}

function tryToRegister(array $headers)
{
    // Refused for its empty fields, but still counted.
    return test()->withHeaders($headers)->postJson('/api/register', []);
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
});
