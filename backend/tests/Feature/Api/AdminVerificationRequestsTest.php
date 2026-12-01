<?php

// Verification requests for administrators (spec/roles/admin.md §5, spec/api.md
// §5.8, T-JM-72): the list with waiting ones first, the class search a link is
// picked from, proposing a link (the student then answers) and rejecting with a
// note, each with its activity log entry. Administrators only.

use App\Models\AuditLog;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->admin = User::factory()->admin()->create(['name' => 'Ada Admin']);
    $this->student = User::factory()->create(['name' => 'Ysa Ang']);
    $subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Web Development']);
    $this->own = SchoolClass::factory()->create([
        'subject_id' => $subject->id,
        'created_by' => $this->student->id,
        'program_section' => 'BSIT-2A',
    ]);
    Enrolment::factory()->create(['school_class_id' => $this->own->id, 'student_id' => $this->student->id]);
    $this->request = VerificationRequest::factory()->create([
        'school_class_id' => $this->own->id,
        'requested_by' => $this->student->id,
        'requested_professor_name' => 'Prof. Santos',
    ]);
    $this->professor = User::factory()->professor()->create(['name' => 'Maria Santos']);
    $this->professorsClass = SchoolClass::factory()->forProfessor($this->professor)->create([
        'subject_id' => $subject->id,
        'program_section' => 'BSIT-2A',
    ]);
});

it('lists the requests, waiting ones first, with what the student typed', function () {
    $older = VerificationRequest::factory()->create(['status' => 'rejected', 'note' => 'No such class.']);
    $older->forceFill(['created_at' => now()->addDay()])->save();

    $this->actingAs($this->admin)->getJson('/api/admin/verification-requests')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $this->request->id)
        ->assertJsonPath('data.0.student.name', 'Ysa Ang')
        ->assertJsonPath('data.0.subjectCode', 'IT101')
        ->assertJsonPath('data.0.programSection', 'BSIT-2A')
        ->assertJsonPath('data.0.professorName', 'Prof. Santos')
        ->assertJsonPath('data.1.status', 'rejected');
    $this->getJson('/api/admin/verification-requests?status=rejected')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.note', 'No such class.');
});

it('searches the professors\' classes by code, section or professor', function () {
    $this->actingAs($this->admin)->getJson('/api/admin/classes?kind=professor&search=santos')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->professorsClass->id)
        ->assertJsonPath('data.0.professorName', 'Maria Santos')
        ->assertJsonPath('data.0.kind', 'professor');
    $this->getJson('/api/admin/classes?kind=professor&search=it101')->assertJsonCount(1, 'data');
    $this->getJson('/api/admin/classes?search=BSIT-2A')->assertJsonCount(2, 'data')
        ->assertJsonPath('data.1.studentCount', 1);
    $this->getJson('/api/admin/classes?kind=professor&search=nothing')->assertJsonCount(0, 'data');
});

it('proposes a link to a professor\'s class, which the student can then accept', function () {
    $this->actingAs($this->admin)
        ->postJson("/api/admin/verification-requests/{$this->request->id}/propose-link", ['classId' => $this->professorsClass->id])
        ->assertOk()
        ->assertJsonPath('data.status', 'link_proposed')
        ->assertJsonPath('data.proposedClass.id', $this->professorsClass->id)
        ->assertJsonPath('data.decidedBy', 'Ada Admin');

    $log = AuditLog::sole();
    expect($log->action)->toBe('verification_request.link_proposed')
        ->and($log->subject_type)->toBe('verification_request')
        ->and($log->summary)->toBe("Proposed linking Ysa Ang's IT101 (BSIT-2A) to Maria Santos's IT101 (BSIT-2A).");

    $this->actingAs($this->student)
        ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
        ->assertOk();
    expect($this->request->fresh()->status)->toBe('linked');
});

it('refuses a student-made class, or a class the student is already in', function () {
    $this->actingAs($this->admin)
        ->postJson("/api/admin/verification-requests/{$this->request->id}/propose-link", ['classId' => $this->own->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['classId' => 'Choose a class a professor teaches.']);

    Enrolment::factory()->create(['school_class_id' => $this->professorsClass->id, 'student_id' => $this->student->id]);
    $this->postJson("/api/admin/verification-requests/{$this->request->id}/propose-link", ['classId' => $this->professorsClass->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['classId' => 'This student is already in that class.']);
    expect(AuditLog::count())->toBe(0);
});

it('rejects with a note: the class stays usable, not verified', function () {
    $this->actingAs($this->admin)
        ->postJson("/api/admin/verification-requests/{$this->request->id}/reject", ['note' => '  No IT101 section BSIT-2A this term.  '])
        ->assertOk()
        ->assertJsonPath('data.status', 'rejected')
        ->assertJsonPath('data.note', 'No IT101 section BSIT-2A this term.');

    expect($this->own->fresh()->status)->toBe('rejected')
        ->and(AuditLog::sole()->action)->toBe('verification_request.rejected');

    $this->postJson("/api/admin/verification-requests/{$this->request->id}/reject", ['note' => 'Again.'])
        ->assertStatus(409)
        ->assertJsonPath('message', 'This request is no longer waiting for a decision.');
});

it('asks for a note of up to 200 characters', function () {
    $this->actingAs($this->admin)
        ->postJson("/api/admin/verification-requests/{$this->request->id}/reject", ['note' => str_repeat('a', 201)])
        ->assertJsonValidationErrors(['note' => 'Keep the note to 200 characters or fewer.']);
    $this->postJson("/api/admin/verification-requests/{$this->request->id}/reject", ['note' => ' '])
        ->assertJsonValidationErrors(['note' => 'Write a note for the student.']);
});

it('decides only a waiting request', function () {
    $this->request->update(['status' => 'link_proposed', 'proposed_class_id' => $this->professorsClass->id]);

    $this->actingAs($this->admin)
        ->postJson("/api/admin/verification-requests/{$this->request->id}/propose-link", ['classId' => $this->professorsClass->id])
        ->assertStatus(409);
});

it('is for administrators only', function () {
    $this->actingAs($this->professor)->getJson('/api/admin/verification-requests')->assertForbidden();
    $this->actingAs($this->student)->getJson('/api/admin/classes')->assertForbidden();
});
