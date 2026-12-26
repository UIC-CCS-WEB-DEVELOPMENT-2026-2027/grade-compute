<?php

// A professor's class roster (spec/api.md §5.6, spec/roles/professor.md §3,
// T-JM-66): official scores only. Removing a student is in LeavingClassTest, and
// inviting one in ClassInvitationsTest.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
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
    $this->deleteJson("/api/classes/{$this->class->id}/students/{$this->student->id}")->assertNotFound();
    $this->actingAs($this->student)->getJson("/api/classes/{$this->class->id}/students")->assertForbidden();
});
