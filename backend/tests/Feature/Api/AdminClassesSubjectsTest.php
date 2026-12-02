<?php

// Classes and subjects for administrators (spec/roles/admin.md §6, §7,
// spec/api.md §5.8, T-JM-74): the class list's filters, one class with its
// roster and no scores, the subject catalogue, and editing a subject without
// making a duplicate, with its activity log entry.

use App\Models\AuditLog;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->admin = User::factory()->admin()->create();
    $this->subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Web Developmnet']);
    $this->professor = User::factory()->professor()->create(['name' => 'Maria Santos']);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'subject_id' => $this->subject->id,
        'semester' => 'first',
    ]);
    $this->student = User::factory()->create(['name' => 'Ysa Ang', 'email' => 'ysa@student.edu']);
    $this->student->profile()->create(['program_section' => 'BSIT-2A']);
    Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

it('filters the classes by semester and kind', function () {
    SchoolClass::factory()->create(['semester' => 'second']);

    $this->actingAs($this->admin)->getJson('/api/admin/classes?semester=first')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.studentCount', 1);
    $this->getJson('/api/admin/classes?kind=student')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.kind', 'student');
});

it('shows one class with its rule and roster, and no scores', function () {
    $response = $this->actingAs($this->admin)->getJson("/api/admin/classes/{$this->class->id}")
        ->assertOk()
        ->assertJsonPath('data.professorName', 'Maria Santos')
        ->assertJsonPath('data.ruleName', $this->class->computationRule->rule_name)
        ->assertJsonPath('data.roster.0.name', 'Ysa Ang')
        ->assertJsonPath('data.roster.0.email', 'ysa@student.edu')
        ->assertJsonPath('data.roster.0.programSection', 'BSIT-2A');

    expect(array_keys($response->json('data.roster.0')))->toBe(['id', 'name', 'email', 'programSection'])
        ->and($response->json('data'))->not->toHaveKey('tasks');
    $this->getJson('/api/admin/classes/9999')->assertNotFound();
});

it('lists the subject catalogue with a search and each class count', function () {
    Subject::factory()->create(['subject_code' => 'GE101', 'subject_name' => 'Purposive Communication']);

    $this->actingAs($this->admin)->getJson('/api/admin/subjects')
        ->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.subjectCode', 'GE101');
    $this->getJson('/api/admin/subjects?search=web')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.classCount', 1);
});

it('fixes a subject name everywhere, with its activity log entry', function () {
    $this->actingAs($this->admin)->patchJson("/api/admin/subjects/{$this->subject->id}", [
        'subjectCode' => ' it101 ',
        'subjectName' => ' Web Development ',
    ])->assertOk()->assertJsonPath('data.subjectCode', 'IT101')->assertJsonPath('data.subjectName', 'Web Development');

    $this->getJson("/api/admin/classes/{$this->class->id}")->assertJsonPath('data.subjectName', 'Web Development');
    expect(AuditLog::sole()->only('action', 'subject_type', 'summary'))->toBe([
        'action' => 'subject.updated',
        'subject_type' => 'subject',
        'summary' => 'Changed the subject IT101 Web Developmnet to IT101 Web Development.',
    ]);
});

it("won't make two subjects with the same code and name", function () {
    Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Web Development']);

    $this->actingAs($this->admin)->patchJson("/api/admin/subjects/{$this->subject->id}", ['subjectName' => 'web development'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['subjectCode' => 'A subject with this code and name already exists.']);
    $this->patchJson("/api/admin/subjects/{$this->subject->id}", ['subjectCode' => ''])
        ->assertJsonValidationErrors(['subjectCode' => 'Enter the subject code.']);
    expect(AuditLog::count())->toBe(0);
});

it('is for administrators only', function () {
    $this->actingAs($this->professor)->getJson('/api/admin/subjects')->assertForbidden();
    $this->getJson("/api/admin/classes/{$this->class->id}")->assertForbidden();
});
