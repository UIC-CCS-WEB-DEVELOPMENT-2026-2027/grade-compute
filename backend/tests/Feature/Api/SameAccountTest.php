<?php

// A tab names the account it shows (X-Account-Id); when another account is signed
// in on the browser by now, nothing is read or saved (spec/api.md §6, T-JM-166).

use App\Http\Middleware\EnsureSameAccount;
use App\Models\Enrolment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->shown = User::factory()->create();
    $this->signedIn = User::factory()->create(['name' => 'Ben Cruz']);
    $this->signedIn->profile()->create();
    $this->actingAs($this->signedIn);
});

it('refuses a request of a tab that shows another account, and saves nothing', function (string $method, string $path, array $body) {
    $this->withHeader('X-Account-Id', (string) $this->shown->id)
        ->json($method, "/api$path", $body)
        ->assertConflict()
        ->assertJsonPath('message', 'Another account is signed in on this browser. Nothing was saved.');

    expect($this->signedIn->fresh()->name)->toBe('Ben Cruz')
        ->and(Enrolment::count())->toBe(0)
        ->and(User::count())->toBe(2);
    $this->assertAuthenticatedAs($this->signedIn);
})->with([
    'the profile' => ['PATCH', '/profile', ['name' => 'Ana Reyes']],
    'a read' => ['GET', '/enrolments', []],
    // Whatever the record is, or whether it exists.
    'a record' => ['DELETE', '/enrolments/999', []],
    'another role\'s route' => ['GET', '/classes/999', []],
    'deleting the account' => ['DELETE', '/user', ['password' => 'password']],
    'logging out' => ['POST', '/logout', []],
]);

it('refuses a name that is no account', function (string $shown) {
    $this->withHeader('X-Account-Id', $shown)->getJson('/api/profile')->assertConflict();
})->with(['', '0', 'someone', '1 ']);

it('works for the account shown, and for a request that names none', function () {
    $this->getJson('/api/profile')->assertOk();
    $this->withHeader('X-Account-Id', (string) $this->signedIn->id)->getJson('/api/profile')->assertOk();
});

it('says who is signed in, whichever account the tab shows', function () {
    $this->withHeader('X-Account-Id', (string) $this->shown->id)->getJson('/api/user')
        ->assertOk()->assertJsonPath('data.id', $this->signedIn->id);
});

it('checks every route that needs a sign-in, before the role and the record', function () {
    $signedInRoutes = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => in_array('auth:sanctum', $route->gatherMiddleware(), true));

    expect($signedInRoutes)->not->toBeEmpty();
    foreach ($signedInRoutes as $route) {
        expect($route->gatherMiddleware())->toContain(EnsureSameAccount::class);
    }
});
