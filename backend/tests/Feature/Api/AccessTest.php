<?php

// spec/api.md §2's account status and role checks: who may call what before a
// policy looks at the record.

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

beforeEach(function () {
    // As the React app calls the API (SANCTUM_STATEFUL_DOMAINS in phpunit.xml).
    $this->withHeader('Origin', 'http://localhost:5173');

    // Routes behind the same middleware as the real signed-in ones.
    Route::middleware(['api', 'auth:sanctum', 'account'])->prefix('api/test-access')->group(function () {
        Route::get('anything', fn () => ['ok' => true]);
        Route::get('students', fn () => ['ok' => true])->middleware('role:student');
        Route::get('teachers', fn () => ['ok' => true])->middleware('role:student,professor');
    });
});

function account(array $attributes = []): User
{
    return User::factory()->create(array_merge(['role' => 'student', 'status' => 'active'], $attributes));
}

describe('account status', function () {
    it('lets an active account through', function () {
        $this->actingAs(account())->getJson('/api/test-access/anything')->assertOk();
    });

    it('holds an account that must change its password', function () {
        $student = account(['must_change_password' => true]);

        $this->actingAs($student)->getJson('/api/test-access/anything')
            ->assertForbidden()
            ->assertJsonPath('message', 'Choose a new password to continue.');
        $this->actingAs($student)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.mustChangePassword', true);
        $this->actingAs($student)->postJson('/api/logout')->assertNoContent();
    });

    it('stops a deactivated account that still has a session', function () {
        $this->actingAs(account(['status' => 'deactivated']))
            ->getJson('/api/test-access/anything')
            ->assertForbidden()
            ->assertJsonPath('message', 'This account is deactivated. Contact your school.');
    });

    it('lets a deactivated account only sign out', function (bool $mustChangePassword) {
        $user = account(['status' => 'deactivated', 'must_change_password' => $mustChangePassword]);
        $password = $user->password;

        $this->actingAs($user)->getJson('/api/user')
            ->assertForbidden()
            ->assertJsonPath('message', 'This account is deactivated. Contact your school.');
        $this->actingAs($user)->putJson('/api/user/password', [
            'currentPassword' => 'password',
            'password' => 'Another#2026',
            'passwordConfirmation' => 'Another#2026',
        ])->assertForbidden();
        expect($user->fresh()->password)->toBe($password);
        $this->actingAs($user)->postJson('/api/logout')->assertNoContent();
    })->with(['its own password' => false, 'a temporary password' => true]);
});

it('takes only numbers for a record\'s id, on every route', function () {
    // A join code, a session's hash and a term aren't ids.
    $notIds = ['code', 'id', 'term'];
    $open = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => str_starts_with($route->uri(), 'api/') && ! str_starts_with($route->uri(), 'api/test-access'))
        ->flatMap(fn ($route) => collect($route->parameterNames())
            ->reject(fn (string $name) => in_array($name, $notIds, true) || ($route->wheres[$name] ?? null) === '[0-9]+')
            ->map(fn (string $name) => implode('|', $route->methods())." {$route->uri()}: {$name}"));

    expect($open->values()->all())->toBe([]);
    $this->actingAs(account())->getJson('/api/rules/1x')->assertNotFound();
});

describe('role', function () {
    it('lets only the roles a route names call it', function (string $role, bool $students, bool $teachers) {
        $user = account(['role' => $role]);

        $this->actingAs($user)->getJson('/api/test-access/students')
            ->assertStatus($students ? 200 : 403);
        $this->actingAs($user)->getJson('/api/test-access/teachers')
            ->assertStatus($teachers ? 200 : 403);
    })->with([
        'student' => ['student', true, true],
        'professor' => ['professor', false, true],
        'parent' => ['parent', false, false],
    ]);

    it('has no administrator routes for any role', function (string $role) {
        $this->actingAs(account(['role' => $role]))->getJson('/api/admin/summary')->assertNotFound();
    })->with(User::ROLES);

    it('signs out a session whose account was deleted', function () {
        $deleted = account();
        $this->withSession([Auth::guard('web')->getName() => $deleted->id]);
        $this->getJson('/api/user')->assertOk();

        $deleted->delete();
        Auth::forgetGuards();

        $this->getJson('/api/user')->assertUnauthorized();
    });

    it('says why in the one format', function () {
        $this->actingAs(account(['role' => 'parent']))
            ->getJson('/api/test-access/students')
            ->assertForbidden()
            ->assertJsonPath('message', "You don't have access to this.");
    });
});
