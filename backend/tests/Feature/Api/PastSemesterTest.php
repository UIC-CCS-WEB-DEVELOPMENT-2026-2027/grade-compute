<?php

// What a student and a parent see by grade status, and past semesters
// (spec/features.md F27, spec/api.md §5.10, T-JM-121): a professor's class is
// read-only for its student once its semester has passed or its grades are
// final; the student's own subjects never are.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\Semesters;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

const SEMESTER_ENDED = "This semester has ended, so this subject can't be changed.";
const SUBJECT_FINALIZED = "The grades of this subject are finalized, so it can't be changed.";

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    // 10 December 2026 in Manila: the first semester of 2026-2027.
    $this->travelTo('2026-12-10 02:00:00');
    $this->student = User::factory()->create();
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'max_score' => 20,
    ]);
});

/** Every write a student can make to a subject, as [name, response]. */
function subjectWrites(Enrolment $enrolment, Task $task): array
{
    $url = "/api/enrolments/$enrolment->id";
    test()->actingAs(test()->student);

    return [
        'score' => test()->putJson("$url/scores/$task->id", ['studentReportedScore' => '15']),
        'custom task' => test()->postJson("$url/tasks", ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Mine', 'maxScore' => 10]),
        'target' => test()->patchJson($url, ['desiredFinalGrade' => 80]),
        'term plan' => test()->patchJson("$url/terms/prelim", ['desiredFinalGrade' => 80]),
        'remove' => test()->deleteJson($url),
    ];
}

function expectRefused(string $message): void
{
    $before = [Score::count(), Task::count(), test()->enrolment->fresh()->desired_final_grade];
    foreach (subjectWrites(test()->enrolment, test()->task) as $name => $response) {
        expect([$name, $response->status(), $response->json('message')])->toBe([$name, 403, $message]);
    }
    expect([Score::count(), Task::count(), test()->enrolment->fresh()->desired_final_grade])->toBe($before);
}

function expectAllowed(Enrolment $enrolment, Task $task): void
{
    foreach (subjectWrites($enrolment, $task) as $name => $response) {
        expect([$name, $response->isSuccessful()])->toBe([$name, true]);
    }
}

it('knows when a semester has passed', function (string $at, string $semester, string $year, bool $past) {
    expect(Semesters::isPast($semester, $year, Carbon::parse($at, 'Asia/Manila')))->toBe($past);
})->with([
    'the first, in December' => ['2026-12-31 23:59', 'first', '2026-2027', false],
    'the first, in January' => ['2027-01-01 00:00', 'first', '2026-2027', true],
    'the second, in May' => ['2027-05-31', 'second', '2026-2027', false],
    'the second, in June' => ['2027-06-01', 'second', '2026-2027', true],
    'the summer, in the second semester' => ['2027-02-01', 'summer', '2026-2027', false],
    'the summer, in August' => ['2027-08-01', 'summer', '2026-2027', true],
    'next year\'s first' => ['2027-07-01', 'first', '2027-2028', false],
    'an earlier year\'s summer' => ['2026-12-10', 'summer', '2025-2026', true],
]);

describe('a professor\'s class', function () {
    it('is read-only for its student once its semester has passed', function () {
        $this->travelTo('2027-01-15 02:00:00');

        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")->assertOk()
            ->assertJsonPath('data.canEdit', false)
            ->assertJsonPath('data.class.gradeStatus', 'entering');
        expectRefused(SEMESTER_ENDED);
    });

    it('is read-only for its student once its grades are final, in any semester', function (string $now) {
        $this->class->forceFill(['grade_status' => 'finalized', 'released_at' => now(), 'finalized_at' => now()])->save();
        $this->travelTo($now);

        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")->assertOk()
            ->assertJsonPath('data.canEdit', false);
        expectRefused(SUBJECT_FINALIZED);
    })->with(['its own semester' => '2026-12-11 02:00:00', 'a later one' => '2027-01-15 02:00:00']);

    it('stays open to its student while entering scores and under review', function (string $status) {
        $this->class->forceFill(['grade_status' => $status])->save();

        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")
            ->assertJsonPath('data.canEdit', true);
        expectAllowed($this->enrolment, $this->task);
    })->with(['entering', 'under_review']);

    it('can still be scored by its professor after the semester', function () {
        $this->travelTo('2027-01-15 02:00:00');

        $this->actingAs($this->professor)->putJson("/api/classes/{$this->class->id}/official-scores", ['entries' => [
            ['taskId' => $this->task->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '18', 'updatedAt' => null],
        ]])->assertOk();
        expect(Score::sole()->official_score)->toBe(18);
    });

    it('is a 404 for another student, never a 403', function () {
        $this->travelTo('2027-01-15 02:00:00');
        $this->student = User::factory()->create();

        foreach (subjectWrites($this->enrolment, $this->task) as $name => $response) {
            expect([$name, $response->status()])->toBe([$name, 404]);
        }
    });
});

it('takes a question on an open term of a passed semester, not on a finalized one', function () {
    $midterm = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'midterm', 'criterion_key' => 'AT']);
    $this->class->termGrades()->make()->forceFill(['term' => 'prelim', 'status' => 'finalized'])->save();
    $this->travelTo('2027-02-10 02:00:00');
    $url = "/api/enrolments/{$this->enrolment->id}";
    $this->actingAs($this->student);

    $this->postJson("$url/tasks/{$this->task->id}/questions", ['details' => 'Please check.'])
        ->assertForbidden()->assertJsonPath('message', "Prelim is finalized, so it can't be changed.");
    $this->postJson("$url/tasks/$midterm->id/questions", ['details' => 'Please check.'])->assertCreated();

    // The finalized term is the reason given first, then the semester.
    $this->putJson("$url/scores/{$this->task->id}", ['studentReportedScore' => '15'])
        ->assertForbidden()->assertJsonPath('message', "Prelim is finalized, so it can't be changed.");
    $this->putJson("$url/scores/$midterm->id", ['studentReportedScore' => '15'])
        ->assertForbidden()->assertJsonPath('message', SEMESTER_ENDED);
});

it('never closes the student\'s own subject', function () {
    $own = SchoolClass::factory()->create(['computation_rule_id' => $this->rule->id, 'created_by' => $this->student->id]);
    $enrolment = Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id]);
    $task = Task::factory()->create([
        'school_class_id' => $own->id, 'enrolment_id' => $enrolment->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'max_score' => 20,
    ]);
    $this->travelTo('2027-08-15 02:00:00');

    $this->actingAs($this->student)->getJson("/api/enrolments/$enrolment->id")
        ->assertJsonPath('data.canEdit', true)
        ->assertJsonPath('data.class.gradeStatus', 'entering');
    expectAllowed($enrolment, $task);
});

describe('what an enrolment says about its grades', function () {
    it('has the status, its dates and the last reopening for the student', function () {
        $this->class->update(['grading_periods' => 'whole-course']);
        $read = fn () => $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")->assertOk();
        $read()->assertJsonPath('data.class.releasedAt', null)
            ->assertJsonPath('data.class.reviewUntil', null)
            ->assertJsonPath('data.class.finalizedAt', null)
            ->assertJsonPath('data.class.reopened', null);

        GradeStatus::release($this->class, $this->professor, '2026-12-15', 'prelim');
        $read()->assertJsonPath('data.class.gradeStatus', 'under_review')
            ->assertJsonPath('data.class.releasedAt', '2026-12-10T02:00:00.000000Z')
            ->assertJsonPath('data.class.reviewUntil', '2026-12-15')
            ->assertJsonPath('data.class.reopened', null);

        foreach (['A wrong exam score', 'One more fix'] as $day => $reason) {
            $this->travelTo('2026-12-'.(16 + $day).' 02:00:00');
            GradeStatus::finalize($this->class, $this->professor, 'prelim');
            GradeStatus::reopen($this->class, $this->professor, $reason, 'prelim');
        }
        GradeStatus::finalize($this->class, $this->professor, 'prelim');
        $read()->assertJsonPath('data.class.gradeStatus', 'finalized')
            ->assertJsonPath('data.class.finalizedAt', '2026-12-17T02:00:00.000000Z')
            ->assertJsonPath('data.class.reopened', ['at' => '2026-12-17T02:00:00.000000Z', 'reason' => 'One more fix']);
    });

    it('has the status only for a parent', function () {
        $this->class->update(['grading_periods' => 'whole-course']);
        $parent = User::factory()->parent()->create();
        ParentLink::factory()->approved()->create(['parent_id' => $parent->id, 'student_id' => $this->student->id]);
        GradeStatus::release($this->class, $this->professor, '2026-12-15', 'prelim');
        GradeStatus::finalize($this->class, $this->professor, 'prelim');
        GradeStatus::reopen($this->class, $this->professor, 'A wrong exam score', 'prelim');

        $response = $this->actingAs($parent)->getJson("/api/parent/students/{$this->student->id}/enrolments")->assertOk()
            ->assertJsonPath('data.0.class.gradeStatus', 'under_review');
        expect($response->getContent())->not->toContain('A wrong exam score')
            ->not->toContain('reopened')->not->toContain('reviewUntil')->not->toContain('canEdit');
    });
});

describe('GET /api/enrolments/semesters', function () {
    it('lists the current semester first, then the student\'s others, newest first', function () {
        foreach ([['second', '2025-2026'], ['summer', '2025-2026'], ['first', '2025-2026'], ['summer', '2025-2026']] as [$semester, $year]) {
            Enrolment::factory()->create([
                'student_id' => $this->student->id,
                'school_class_id' => SchoolClass::factory()->create(['semester' => $semester, 'academic_year' => $year])->id,
            ]);
        }
        // Another student's semester isn't listed.
        Enrolment::factory()->create(['school_class_id' => SchoolClass::factory()->create(['academic_year' => '2024-2025'])->id]);

        $this->actingAs($this->student)->getJson('/api/enrolments/semesters')->assertOk()->assertExactJson(['data' => [
            ['semester' => 'first', 'academicYear' => '2026-2027', 'isCurrent' => true],
            ['semester' => 'summer', 'academicYear' => '2025-2026', 'isCurrent' => false],
            ['semester' => 'second', 'academicYear' => '2025-2026', 'isCurrent' => false],
            ['semester' => 'first', 'academicYear' => '2025-2026', 'isCurrent' => false],
        ]]);
    });

    it('lists the current semester for a student with no subjects', function () {
        $this->actingAs(User::factory()->create())->getJson('/api/enrolments/semesters')->assertOk()
            ->assertExactJson(['data' => [['semester' => 'first', 'academicYear' => '2026-2027', 'isCurrent' => true]]]);
    });

    it('is for students only', function () {
        $this->actingAs($this->professor)->getJson('/api/enrolments/semesters')->assertForbidden();
    });
});
