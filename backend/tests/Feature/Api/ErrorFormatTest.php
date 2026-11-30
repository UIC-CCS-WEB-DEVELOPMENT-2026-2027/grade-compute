<?php

// Every /api error comes back in Laravel's JSON format (spec/api.md §4):
// `message`, plus `errors` for a 422, whatever the Accept header says, and a
// 500 shows no details.

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    // As hosted (APP_DEBUG=false), so no error shows its details.
    config(['app.debug' => false]);

    // Routes that fail on purpose, behind the same middleware as the real API.
    Route::middleware('api')->prefix('api/test-errors')->group(function () {
        Route::get('forbidden', fn () => throw new AuthorizationException);
        Route::get('invalid', fn () => throw ValidationException::withMessages([
            'email' => 'Enter a valid email address.',
        ]));
        Route::get('expired', fn () => throw new TokenMismatchException('CSRF token mismatch.'));
        Route::get('broken', fn () => throw new RuntimeException('secret details'));
    });
});

it('answers 401 in JSON when the caller is not signed in', function () {
    $this->get('/api/user')
        ->assertStatus(401)
        ->assertExactJson(['message' => 'Unauthenticated.']);
});

it('answers 403 in JSON', function () {
    $this->get('/api/test-errors/forbidden')
        ->assertStatus(403)
        ->assertJsonStructure(['message']);
});

it('answers 404 in JSON for an unknown address', function () {
    $this->get('/api/no-such-thing')
        ->assertStatus(404)
        ->assertJsonStructure(['message']);
});

it('answers 419 in JSON when the CSRF token has expired', function () {
    // The CSRF check itself is off while tests run, so this throws what it would.
    $this->get('/api/test-errors/expired')
        ->assertStatus(419)
        ->assertExactJson(['message' => 'CSRF token mismatch.']);
});

it('answers 422 with each field\'s message', function () {
    $this->get('/api/test-errors/invalid')
        ->assertStatus(422)
        ->assertJsonPath('errors.email.0', 'Enter a valid email address.')
        ->assertJsonStructure(['message', 'errors']);
});

it('answers 500 with no details', function () {
    $this->get('/api/test-errors/broken')
        ->assertStatus(500)
        ->assertExactJson(['message' => 'Server Error']);
});
