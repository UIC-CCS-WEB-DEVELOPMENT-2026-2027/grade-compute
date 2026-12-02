<?php

// Accounts for administrators (spec/roles/admin.md §4, spec/api.md §5.8,
// T-JM-73): one account with its parent links, deactivating and reactivating
// (not yourself, not the last administrator, sessions signed out), a temporary
// password that must be changed, and a new administrator. Each writes the
// activity log, never a password.

use App\Models\AuditLog;
use App\Models\ParentLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->admin = User::factory()->admin()->create(['name' => 'Ada Admin']);
    $this->student = User::factory()->create(['name' => 'Ysa Ang', 'email' => 'ysa@student.edu']);
});

function accountsSession(User $user): void
{
    DB::table('sessions')->insert([
        'id' => 'session-'.$user->id,
        'user_id' => $user->id,
        'ip_address' => null,
        'user_agent' => 'test',
        'payload' => '',
        'last_activity' => now()->getTimestamp(),
    ]);
}

it('shows one account with its parent links', function () {
    $parent = User::factory()->parent()->create(['name' => 'Rosa Ang']);
    ParentLink::factory()->create([
        'parent_id' => $parent->id,
        'student_id' => $this->student->id,
        'relationship' => 'Mother',
        'status' => 'approved',
    ]);

    $this->actingAs($this->admin)->getJson("/api/admin/users/{$this->student->id}")
        ->assertOk()
        ->assertJsonPath('data.name', 'Ysa Ang')
        ->assertJsonPath('data.parentLinks.0.otherName', 'Rosa Ang')
        ->assertJsonPath('data.parentLinks.0.relationship', 'Mother')
        ->assertJsonPath('data.parentLinks.0.status', 'approved');
    $this->getJson("/api/admin/users/{$parent->id}")
        ->assertJsonPath('data.parentLinks.0.otherName', 'Ysa Ang');
    $this->getJson('/api/admin/users/9999')->assertNotFound();
});

it('deactivates an account and signs out its sessions, then reactivates it', function () {
    accountsSession($this->student);

    $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->student->id}", ['status' => 'deactivated'])
        ->assertOk()->assertJsonPath('data.status', 'deactivated');
    expect(DB::table('sessions')->where('user_id', $this->student->id)->count())->toBe(0)
        ->and($this->student->fresh()->deactivated_at)->not->toBeNull();

    $this->patchJson("/api/admin/users/{$this->student->id}", ['status' => 'active'])
        ->assertOk()->assertJsonPath('data.status', 'active');
    expect($this->student->fresh()->deactivated_at)->toBeNull()
        ->and(AuditLog::orderBy('id')->pluck('action')->all())->toBe(['user.deactivated', 'user.reactivated'])
        ->and(AuditLog::first()->summary)->toBe('Deactivated the account of Ysa Ang (ysa@student.edu).');
});

it("won't deactivate your own account, and keeps an administrator active", function () {
    $this->actingAs($this->admin)->patchJson("/api/admin/users/{$this->admin->id}", ['status' => 'deactivated'])
        ->assertJsonValidationErrors(['status' => "You can't deactivate your own account."]);

    // Another active administrator may be deactivated: this one stays.
    $other = User::factory()->admin()->create();
    $this->patchJson("/api/admin/users/{$other->id}", ['status' => 'deactivated'])->assertOk();
    expect(User::where('role', 'admin')->where('status', 'active')->pluck('id')->all())->toBe([$this->admin->id]);
});

it('leaves a professor waiting for approval to the approvals', function () {
    $pending = User::factory()->professor()->create(['status' => 'pending']);

    $this->actingAs($this->admin)->patchJson("/api/admin/users/{$pending->id}", ['status' => 'active'])
        ->assertJsonValidationErrors(['status' => 'This professor is waiting for approval. Approve or reject them first.']);
});

it('sets a temporary password that must be changed, and signs the person out', function () {
    accountsSession($this->student);

    $this->actingAs($this->admin)
        ->putJson("/api/admin/users/{$this->student->id}/temporary-password", ['password' => 'Temp#2026'])
        ->assertNoContent();

    $student = $this->student->fresh();
    expect(Hash::check('Temp#2026', $student->password))->toBeTrue()
        ->and($student->must_change_password)->toBeTrue()
        ->and(DB::table('sessions')->where('user_id', $student->id)->count())->toBe(0)
        ->and(AuditLog::sole()->action)->toBe('user.temporary_password')
        ->and(AuditLog::sole()->summary)->not->toContain('Temp#2026');

    $this->putJson("/api/admin/users/{$this->student->id}/temporary-password", ['password' => 'short'])
        ->assertJsonValidationErrors(['password' => 'Use at least 8 characters.']);
});

it('creates an administrator who must choose a new password', function () {
    $this->actingAs($this->admin)->postJson('/api/admin/users', [
        'name' => ' Ben Cruz ',
        'email' => 'Ben@CompUGrade.edu',
        'temporaryPassword' => 'Temp#2026',
    ])
        ->assertCreated()
        ->assertJsonPath('data.role', 'admin')
        ->assertJsonPath('data.email', 'ben@compugrade.edu')
        ->assertJsonPath('data.mustChangePassword', true);

    expect(AuditLog::sole()->summary)->toBe('Created the administrator account of Ben Cruz (ben@compugrade.edu).');

    $this->postJson('/api/admin/users', ['name' => 'X', 'email' => 'ysa@student.edu', 'temporaryPassword' => 'password'])
        ->assertJsonValidationErrors([
            'email' => 'An account already uses this email.',
            'temporaryPassword' => 'Include an uppercase letter, a number, and a special character.',
        ]);
});

it('is for administrators only', function () {
    $this->actingAs($this->student)->getJson("/api/admin/users/{$this->student->id}")->assertForbidden();
    $this->patchJson("/api/admin/users/{$this->admin->id}", ['status' => 'deactivated'])->assertForbidden();
});
