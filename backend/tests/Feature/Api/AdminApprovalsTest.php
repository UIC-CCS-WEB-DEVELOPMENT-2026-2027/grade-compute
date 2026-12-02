<?php

// The administrator's overview and professor approvals (spec/api.md §5.8,
// spec/roles/admin.md §2, §3, §9, T-JM-71): what waits, accounts by role, the
// account list's filters, approving and rejecting a pending professor, each
// with its activity log entry in the same transaction. Administrators only.

use App\Models\AuditLog;
use App\Models\ParentLink;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->admin = User::factory()->admin()->create(['name' => 'Ada Admin']);
    $this->pending = User::factory()->professor()->create(['name' => 'Ana Lim', 'email' => 'ana@faculty.edu', 'status' => 'pending']);
});

it('sums up what waits and the accounts by role', function () {
    User::factory()->count(2)->create();
    VerificationRequest::factory()->create(['status' => 'pending']);
    ParentLink::factory()->create(['status' => 'pending']);
    ParentLink::factory()->create(['status' => 'waiting_for_student']);

    $this->actingAs($this->admin)->getJson('/api/admin/summary')
        ->assertOk()
        ->assertJsonPath('data.waitingProfessors', 1)
        ->assertJsonPath('data.waitingRequests', 1)
        ->assertJsonPath('data.waitingParentLinks', 1)
        ->assertJsonPath('data.accountsByRole.admin', 1)
        ->assertJsonPath('data.accountsByRole.professor', 1);
});

it('lists accounts 25 to a page, filtered by role, status and a name or email', function () {
    $student = User::factory()->create(['name' => 'Ysa Ang', 'email' => 'ysa@student.edu']);
    $student->profile()->create(['program_section' => 'BSIT-2A']);
    User::factory()->count(30)->create();

    $this->actingAs($this->admin)->getJson('/api/admin/users')
        ->assertOk()->assertJsonCount(25, 'data')->assertJsonPath('meta.total', 33);
    $this->getJson('/api/admin/users?role=professor&status=pending')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.email', 'ana@faculty.edu');
    $this->getJson('/api/admin/users?search=ysa')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.programSection', 'BSIT-2A')
        ->assertJsonMissingPath('data.0.password');
});

it('approves a pending professor, with its activity log entry', function () {
    $this->actingAs($this->admin)->postJson("/api/admin/users/{$this->pending->id}/approve")
        ->assertOk()->assertJsonPath('data.status', 'active');

    expect(AuditLog::sole()->only('user_id', 'action', 'subject_type', 'subject_id', 'summary'))->toBe([
        'user_id' => $this->admin->id,
        'action' => 'professor.approved',
        'subject_type' => 'user',
        'subject_id' => $this->pending->id,
        'summary' => 'Approved the professor account of Ana Lim (ana@faculty.edu).',
    ]);
});

it('rejects a pending professor, who then cannot sign in', function () {
    $this->actingAs($this->admin)->postJson("/api/admin/users/{$this->pending->id}/reject")
        ->assertOk()->assertJsonPath('data.status', 'deactivated');

    expect($this->pending->fresh()->deactivated_at)->not->toBeNull()
        ->and(AuditLog::sole()->action)->toBe('professor.rejected');
    auth()->forgetGuards();
    $this->postJson('/api/login', ['email' => 'ana@faculty.edu', 'password' => 'password'])
        ->assertForbidden()
        ->assertJsonPath('message', "This account is deactivated. Contact your school's administrator.");
});

it('answers 409 for an account that is not a pending professor, and logs nothing', function () {
    $active = User::factory()->professor()->create();

    $this->actingAs($this->admin)->postJson("/api/admin/users/{$active->id}/approve")
        ->assertStatus(409)->assertJsonPath('message', 'This account is not a professor waiting for approval.');
    expect(AuditLog::count())->toBe(0);
});

it('is for administrators only', function (string $role) {
    $this->actingAs(User::factory()->create(['role' => $role]))->getJson('/api/admin/summary')->assertForbidden();
    $this->postJson("/api/admin/users/{$this->pending->id}/approve")->assertForbidden();
})->with(['student', 'professor', 'parent']);
