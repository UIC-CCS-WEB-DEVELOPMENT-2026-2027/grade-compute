<?php

// The hosted API answers only through Vercel, and counts by the visitor's own
// address (spec/api.md §3; App\Http\Middleware\OnlyThroughVercel).

use Illuminate\Foundation\Testing\RefreshDatabase;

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
