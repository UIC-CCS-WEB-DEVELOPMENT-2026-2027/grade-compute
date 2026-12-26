<?php

// The parent portal (spec/api.md §5.7, spec/roles/parent.md §3–§5):
// GET /api/parent/students/{studentId}/enrolments, official data only.

use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->student = User::factory()->create(['name' => 'Ana Reyes']);
    Profile::factory()->create(['user_id' => $this->student->id, 'program_section' => 'BSIT-2A']);
    $this->parent = User::factory()->parent()->create();
    $this->link = ParentLink::factory()->approved()->create([
        'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
    ]);

    // A professor's class this semester, with an official score, a task with
    // none, the student's own custom task and self-reported score.
    $this->class = SchoolClass::factory()->forProfessor()->create();
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $this->class->id,
        'student_id' => $this->student->id,
        'desired_final_grade' => 95,
    ]);
    $quiz = Task::factory()->create(['school_class_id' => $this->class->id, 'title' => 'Quiz 1']);
    Score::factory()->create([
        'task_id' => $quiz->id, 'enrolment_id' => $this->enrolment->id,
        'official_score' => 18, 'student_reported_score' => 19,
    ]);
    Task::factory()->create(['school_class_id' => $this->class->id, 'title' => 'Quiz 2', 'sequence_number' => 2]);
    $custom = Task::factory()->create([
        'school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'title' => 'My practice',
    ]);
    Score::factory()->create(['task_id' => $custom->id, 'enrolment_id' => $this->enrolment->id, 'student_reported_score' => 10]);
    TermPlan::create(['enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 90]);
});

function portalUrl(int $studentId, string $query = ''): string
{
    return "/api/parent/students/$studentId/enrolments$query";
}

it('shows nothing of a deactivated student until the account is active again', function () {
    $this->student->update(['status' => 'deactivated']);
    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id))->assertForbidden()
        ->assertJsonPath('message', "This student's account is deactivated, so their grades aren't shown.")
        ->assertJsonMissingPath('data');
    expect($this->link->fresh()->status)->toBe('approved');

    $this->student->update(['status' => 'active']);
    $this->getJson(portalUrl($this->student->id))->assertOk()->assertJsonCount(1, 'data');
});

it('gives a linked parent the student\'s official subjects with official scores only', function () {
    $response = $this->actingAs($this->parent)->getJson(portalUrl($this->student->id))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->enrolment->id)
        ->assertJsonPath('data.0.class.subjectCode', $this->class->subject->subject_code)
        ->assertJsonPath('data.0.class.semester', 'first')
        ->assertJsonPath('data.0.rule.ruleName', $this->class->computationRule->rule_name)
        ->assertJsonPath('data.0.grades.prelim.classwork.0.title', 'Quiz 1')
        ->assertJsonPath('data.0.grades.prelim.classwork.0.officialScore', 18)
        ->assertJsonPath('data.0.grades.prelim.classwork.1.title', 'Quiz 2')
        ->assertJsonPath('data.0.grades.prelim.classwork.1.officialScore', null)
        ->assertJsonCount(2, 'data.0.grades.prelim.classwork');

    $json = $response->getContent();
    expect($json)->not->toContain('studentReportedScore')
        ->not->toContain('My practice')
        ->not->toContain('targetGradeSandbox')
        ->not->toContain('desiredFinalGrade')
        ->not->toContain('verificationRequest');
});

it('leaves out the student\'s own subjects and other semesters', function () {
    $own = SchoolClass::factory()->create(['created_by' => $this->student->id]);
    Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id]);
    $later = SchoolClass::factory()->forProfessor()->create(['semester' => 'second']);
    $laterEnrolment = Enrolment::factory()->create(['school_class_id' => $later->id, 'student_id' => $this->student->id]);

    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id))
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->enrolment->id);
    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id, '?semester=second&academicYear=2026-2027'))
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $laterEnrolment->id);
});

it('is a 404 for a student who isn\'t linked, or whose link isn\'t approved', function (string $status) {
    $this->link->update(['status' => $status]);

    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id))->assertNotFound();
})->with(['waiting_for_student', 'rejected']);

it('is a 404 once the link is removed, and for another parent', function () {
    $this->actingAs(User::factory()->parent()->create())->getJson(portalUrl($this->student->id))->assertNotFound();

    $this->link->delete();
    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id))->assertNotFound();
});

it('is a parent\'s only', function (string $role) {
    $this->actingAs(User::factory()->create(['role' => $role]))
        ->getJson(portalUrl($this->student->id))
        ->assertForbidden();
})->with(['student', 'professor']);

it('checks the semester', function () {
    $this->actingAs($this->parent)->getJson(portalUrl($this->student->id, '?semester=fourth'))
        ->assertUnprocessable()
        ->assertJsonPath('errors.semester.0', 'Choose first, second or summer.');
});

it('lets a parent remove the link, and then sees nothing', function () {
    $this->actingAs($this->parent)->deleteJson("/api/parent-links/{$this->link->id}")->assertNoContent();

    expect(ParentLink::count())->toBe(0);
    $this->actingAs($this->parent)->getJson('/api/parent-links')->assertJsonCount(0, 'data');
});
