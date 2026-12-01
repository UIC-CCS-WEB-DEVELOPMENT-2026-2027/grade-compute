<?php

// A professor's class roster (spec/api.md §5.6, spec/roles/professor.md §3,
// T-JM-66): official scores only, adding a student by email with §3's
// messages, removing one with everything in their enrolment.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Support\StudentSubjects;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create();
    $rule = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $rule->id]);
    $this->student = User::factory()->create(['name' => 'Ana Reyes', 'email' => 'ana@student.edu']);
    $this->student->profile()->create(['program_section' => 'BSIT-2A']);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'Exam',
        'title' => 'Prelim Exam', 'max_score' => 100, 'sequence_number' => 1, 'created_by' => $this->professor->id,
    ]);
    Score::factory()->create([
        'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id,
        'official_score' => 81, 'student_reported_score' => 90,
    ]);
});

it('lists the students with their official scores only', function () {
    $custom = Task::factory()->create([
        'school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id,
        'term' => 'prelim', 'criterion_key' => 'Exam', 'title' => 'My own', 'max_score' => 10, 'created_by' => $this->student->id,
    ]);

    $response = $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/students")
        ->assertOk()
        ->assertJsonPath('data.0.name', 'Ana Reyes')
        ->assertJsonPath('data.0.email', 'ana@student.edu')
        ->assertJsonPath('data.0.programSection', 'BSIT-2A')
        ->assertJsonPath('data.0.grades.prelim.Exam.0.officialScore', 81)
        ->assertJsonCount(1, 'data.0.grades.prelim.Exam');

    expect($response->getContent())->not->toContain('studentReportedScore')
        ->not->toContain('My own')
        ->not->toContain('targetGradeSandbox');
});

it("is a 404 for another professor's class, and refuses students", function () {
    $this->actingAs(User::factory()->professor()->create())->getJson("/api/classes/{$this->class->id}/students")->assertNotFound();
    $this->postJson("/api/classes/{$this->class->id}/students", ['email' => 'x@y.z'])->assertNotFound();
    $this->deleteJson("/api/classes/{$this->class->id}/students/{$this->student->id}")->assertNotFound();
    $this->actingAs($this->student)->getJson("/api/classes/{$this->class->id}/students")->assertForbidden();
});

it('adds a registered student by email, in any case', function () {
    $other = User::factory()->create(['email' => 'ben@student.edu']);

    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/students", ['email' => ' BEN@student.edu '])
        ->assertCreated()
        ->assertJsonPath('data.studentId', $other->id)
        ->assertJsonPath('data.grades.prelim.Exam.0.officialScore', null);

    expect($this->class->enrolments()->where('student_id', $other->id)->sole()->desired_final_grade)->toEqual(90);
});

it("answers §3's messages", function () {
    $parent = User::factory()->parent()->create(['email' => 'mom@family.test']);
    $this->actingAs($this->professor);

    $this->postJson("/api/classes/{$this->class->id}/students", ['email' => 'nobody@student.edu'])
        ->assertNotFound()->assertJsonPath('message', 'No student account uses this email.');
    $this->postJson("/api/classes/{$this->class->id}/students", ['email' => $parent->email])
        ->assertNotFound()->assertJsonPath('message', 'No student account uses this email.');
    $this->postJson("/api/classes/{$this->class->id}/students", ['email' => 'ana@student.edu'])
        ->assertStatus(409)->assertJsonPath('message', 'This student is already in this class.');
    $this->postJson("/api/classes/{$this->class->id}/students", ['email' => 'not an email'])
        ->assertUnprocessable()->assertJsonValidationErrors(['email' => 'Enter a valid email address.']);
});

it('refuses a student who added the subject themselves this semester', function () {
    $own = User::factory()->create(['email' => 'cara@student.edu']);
    StudentSubjects::add($own, [
        'subjectCode' => $this->class->subject->subject_code,
        'subjectName' => 'Anything',
        'professorName' => 'Prof. X',
        'programSection' => 'BSIT-2A',
        'computationRuleId' => ComputationRule::factory()->template()->create()->id,
    ]);
    $this->class->update(['semester' => $own->enrolments()->first()->schoolClass->semester, 'academic_year' => $own->enrolments()->first()->schoolClass->academic_year]);

    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/students", ['email' => 'cara@student.edu'])
        ->assertStatus(409)
        ->assertJsonPath('message', 'This student added this subject themselves. Ask them to join with the class code, so they can link it.');
});

it("removes a student with their enrolment's data, and is a 404 for one not in the class", function () {
    TermPlan::factory()->create(['enrolment_id' => $this->enrolment->id, 'term' => 'prelim']);

    $this->actingAs($this->professor)->deleteJson("/api/classes/{$this->class->id}/students/{$this->student->id}")->assertNoContent();

    expect(Enrolment::find($this->enrolment->id))->toBeNull()
        ->and(Score::count())->toBe(0)
        ->and(TermPlan::count())->toBe(0)
        ->and(Task::find($this->task->id))->not->toBeNull();
    $this->deleteJson("/api/classes/{$this->class->id}/students/{$this->student->id}")->assertNotFound();
});
