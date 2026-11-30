<?php

// spec/api.md §2's account status and role checks: who may call what before a
// policy looks at the record.

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    it('holds a pending professor to their user, password and sign-out', function () {
        $professor = account(['role' => 'professor', 'status' => 'pending']);

        $this->actingAs($professor)->getJson('/api/test-access/anything')
            ->assertForbidden()
            ->assertJsonPath('message', "Your professor account is waiting for an administrator's approval.");
        $this->actingAs($professor)->getJson('/api/user')->assertOk();
        $this->actingAs($professor)->postJson('/api/logout')->assertNoContent();
    });

    it('holds an account that must change its password', function () {
        $student = account(['must_change_password' => true]);

        $this->actingAs($student)->getJson('/api/test-access/anything')
            ->assertForbidden()
            ->assertJsonPath('message', 'Choose a new password to continue.');
        $this->actingAs($student)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.mustChangePassword', true);
    });

    it('stops a deactivated account that still has a session', function () {
        $this->actingAs(account(['status' => 'deactivated']))
            ->getJson('/api/test-access/anything')
            ->assertForbidden()
            ->assertJsonPath('message', "This account is deactivated. Contact your school's administrator.");
    });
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
        'admin' => ['admin', false, false],
        'parent' => ['parent', false, false],
    ]);

    it('says why in the one format', function () {
        $this->actingAs(account(['role' => 'parent']))
            ->getJson('/api/test-access/students')
            ->assertForbidden()
            ->assertJsonPath('message', "You don't have access to this.");
    });
});
