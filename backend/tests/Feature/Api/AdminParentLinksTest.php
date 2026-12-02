<?php

// Parent links and the activity log for administrators (spec/roles/admin.md
// §8, §9, spec/api.md §5.8, T-JM-75): the waiting list (never a request still
// waiting for the student), approving, rejecting with a note, removing a link,
// and the read-only log with its filters.

use App\Models\AuditLog;
use App\Models\ParentLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->admin = User::factory()->admin()->create(['name' => 'Ada Admin']);
    $this->parent = User::factory()->parent()->create(['name' => 'Rosa Ang', 'email' => 'rosa@family.test']);
    $this->student = User::factory()->create(['name' => 'Ysa Ang', 'email' => 'ysa@student.edu']);
    $this->student->profile()->create(['program_section' => 'BSIT-2A', 'student_number' => '2026-00123']);
    $this->link = ParentLink::factory()->create([
        'parent_id' => $this->parent->id,
        'student_id' => $this->student->id,
        'relationship' => 'Mother',
        'method' => 'details',
        'status' => 'pending',
    ]);
});

it('lists the requests waiting for the school first, never one still waiting for the student', function () {
    $approved = ParentLink::factory()->create(['status' => 'approved']);
    $approved->forceFill(['created_at' => now()->addDay()])->save();
    ParentLink::factory()->create(['status' => 'waiting_for_student']);

    $this->actingAs($this->admin)->getJson('/api/admin/parent-links')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $this->link->id)
        ->assertJsonPath('data.0.parent.email', 'rosa@family.test')
        ->assertJsonPath('data.0.student.studentNumber', '2026-00123')
        ->assertJsonPath('data.0.student.programSection', 'BSIT-2A')
        ->assertJsonPath('data.0.method', 'details')
        ->assertJsonPath('data.1.status', 'approved');
    $this->getJson('/api/admin/parent-links?status=approved')->assertJsonCount(1, 'data');
    $this->getJson('/api/admin/parent-links?status=waiting_for_student')->assertUnprocessable();
});

it('approves a waiting request, with its activity log entry', function () {
    $this->actingAs($this->admin)->postJson("/api/admin/parent-links/{$this->link->id}/approve")
        ->assertOk()->assertJsonPath('data.status', 'approved')->assertJsonPath('data.decidedBy', 'Ada Admin');

    expect(AuditLog::sole()->only('action', 'subject_type', 'summary'))->toBe([
        'action' => 'parent_link.approved',
        'subject_type' => 'parent_link',
        'summary' => 'Approved Rosa Ang (rosa@family.test) as Mother of Ysa Ang (ysa@student.edu).',
    ]);
    $this->postJson("/api/admin/parent-links/{$this->link->id}/reject", ['note' => 'Late.'])
        ->assertStatus(409)->assertJsonPath('message', 'This request was already decided.');
});

it('rejects a waiting request with a note for the parent', function () {
    $this->actingAs($this->admin)->postJson("/api/admin/parent-links/{$this->link->id}/reject", ['note' => ''])
        ->assertJsonValidationErrors(['note' => 'Write a note for the parent.']);
    $this->postJson("/api/admin/parent-links/{$this->link->id}/reject", ['note' => ' Not on the enrolment form. '])
        ->assertOk()->assertJsonPath('data.status', 'rejected')->assertJsonPath('data.note', 'Not on the enrolment form.');

    expect(AuditLog::sole()->action)->toBe('parent_link.rejected');
});

it('won\'t decide a request still waiting for the student', function () {
    $this->link->update(['status' => 'waiting_for_student']);

    $this->actingAs($this->admin)->postJson("/api/admin/parent-links/{$this->link->id}/approve")->assertStatus(409);
});

it('removes a link, recording who it linked', function () {
    $this->link->update(['status' => 'approved']);

    $this->actingAs($this->admin)->deleteJson("/api/admin/parent-links/{$this->link->id}")->assertNoContent();

    expect(ParentLink::count())->toBe(0)
        ->and(AuditLog::sole()->only('action', 'subject_id'))->toBe(['action' => 'parent_link.removed', 'subject_id' => $this->link->id]);
    $this->deleteJson("/api/admin/parent-links/{$this->link->id}")->assertNotFound();
});

it('reads the activity log newest first, filtered by administrator, action and Manila day', function () {
    $other = User::factory()->admin()->create(['name' => 'Ben Admin']);
    AuditLog::create(['user_id' => $this->admin->id, 'action' => 'professor.approved', 'subject_type' => 'user', 'subject_id' => 1, 'summary' => 'Old'])
        ->forceFill(['created_at' => '2026-11-09 16:30:00'])->save(); // Nov 10, 00:30 in Manila
    AuditLog::create(['user_id' => $other->id, 'action' => 'subject.updated', 'subject_type' => 'subject', 'subject_id' => 2, 'summary' => 'New'])
        ->forceFill(['created_at' => '2026-11-11 02:00:00'])->save();

    $this->actingAs($this->admin)->getJson('/api/admin/audit-logs')
        ->assertOk()
        ->assertJsonPath('data.0.summary', 'New')
        ->assertJsonPath('data.0.adminName', 'Ben Admin')
        ->assertJsonPath('data.1.action', 'professor.approved');
    $this->getJson("/api/admin/audit-logs?userId={$this->admin->id}")->assertJsonCount(1, 'data');
    $this->getJson('/api/admin/audit-logs?action=subject.updated')->assertJsonCount(1, 'data');
    $this->getJson('/api/admin/audit-logs?from=2026-11-10&to=2026-11-10')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.summary', 'Old');
    $this->getJson('/api/admin/audit-logs?from=2026-11-11&to=2026-11-10')
        ->assertJsonValidationErrors(['to' => 'The end date must be on or after the start date.']);
});

it('is for administrators only', function () {
    $this->actingAs($this->parent)->getJson('/api/admin/parent-links')->assertForbidden();
    $this->getJson('/api/admin/audit-logs')->assertForbidden();
});
