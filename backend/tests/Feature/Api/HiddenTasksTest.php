<?php

// A student's own tasks in a term the class doesn't show (T-JM-147): where they
// go when the subject is linked, and later from Subject Detail (spec/api.md §5.3
// and §5.4, spec/roles/professor.md §6).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use App\Support\ClassLinker;
use App\Support\HiddenTasks;
use App\Support\StudentEdits;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->student = User::factory()->create();
    $this->subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Systems']);
    $professor = User::factory()->professor()->create();
    $this->class = SchoolClass::factory()->create([
        'subject_id' => $this->subject->id,
        'professor_id' => $professor->id,
        'professor_name' => null,
        'created_by' => $professor->id,
        'computation_rule_id' => ComputationRule::factory()->create([
            'user_id' => $professor->id,
            'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
            'effective_multipliers' => ['AT' => 1],
        ])->id,
        'status' => 'verified',
        'join_code' => 'ABCD2345',
        'grading_periods' => 'whole-course',
    ]);
    $this->classTask = Task::factory()->create([
        'school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
});

/** One of the student's own tasks, with a score unless it's null. */
function hiddenTask(Enrolment $enrolment, string $title, ?int $score = 15, string $term = 'midterm'): Task
{
    $task = Task::factory()->create([
        'school_class_id' => $enrolment->school_class_id, 'enrolment_id' => $enrolment->id, 'term' => $term,
        'criterion_key' => 'AT', 'title' => $title, 'max_score' => 50, 'created_by' => $enrolment->student_id,
    ]);
    if ($score !== null) {
        Score::factory()->create(['task_id' => $task->id, 'enrolment_id' => $enrolment->id, 'student_reported_score' => $score]);
    }

    return $task;
}

/** [own task id, action, class task id] as the API takes them. */
function places(array ...$rows): array
{
    return array_map(fn (array $row) => ['ownTaskId' => $row[0], 'action' => $row[1], 'taskId' => $row[2] ?? null], $rows);
}

describe('POST /api/enrolments/join, into a class with one grading period', function () {
    beforeEach(function () {
        $ownClass = SchoolClass::factory()->create(['subject_id' => $this->subject->id, 'created_by' => $this->student->id]);
        $this->own = Enrolment::factory()->create(['school_class_id' => $ownClass->id, 'student_id' => $this->student->id]);
        $this->link = fn (array $outcomes) => $this->actingAs($this->student)->postJson('/api/enrolments/join', [
            'joinCode' => 'ABCD2345', 'linkEnrolmentId' => $this->own->id, 'outcomes' => $outcomes,
        ]);
    });

    it('moves, pairs and removes the tasks, and leaves none in a hidden term', function () {
        $moved = hiddenTask($this->own, 'Essay', 40);
        $paired = hiddenTask($this->own, 'First quiz', 18, 'finals');
        $removed = hiddenTask($this->own, 'Old', 10);

        ($this->link)(places([$moved->id, 'move'], [$paired->id, 'pair', $this->classTask->id], [$removed->id, 'remove']))
            ->assertCreated()
            ->assertJsonPath('data.grades.midterm', [])
            ->assertJsonPath('data.grades.finals', [])
            ->assertJsonCount(2, 'data.grades.prelim.AT')
            ->assertJsonPath('data.grades.prelim.AT.0.id', $this->classTask->id)
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', 18)
            ->assertJsonPath('data.grades.prelim.AT.1.id', $moved->id)
            ->assertJsonPath('data.grades.prelim.AT.1.isCustomTask', true)
            ->assertJsonPath('data.grades.prelim.AT.1.studentReportedScore', 40);

        expect(Task::whereKey([$paired->id, $removed->id])->exists())->toBeFalse();
    });

    it('refuses to keep a task there, and saves nothing', function () {
        $task = hiddenTask($this->own, 'Essay');

        ($this->link)(places([$task->id, 'keep']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.outcomes.0', ClassLinker::CHANGED);

        expect($task->fresh())->term->toBe('midterm')->enrolment_id->toBe($this->own->id)
            ->and($this->class->enrolments()->exists())->toBeFalse();
    });

    it("refuses to pair a task with the professor's hidden one that isn't its match", function () {
        $hidden = Task::factory()->create(['school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'term' => 'midterm', 'title' => 'Quiz 2']);
        $task = hiddenTask($this->own, 'Essay');

        ($this->link)(places([$task->id, 'pair', $hidden->id]))->assertUnprocessable();
    });

    it('moves only a task in a term the class hides', function (string $periods, string $term) {
        $this->class->update(['grading_periods' => $periods]);
        $task = hiddenTask($this->own, 'Essay', 15, $term);

        ($this->link)(places([$task->id, 'move']))->assertUnprocessable();
        ($this->link)(places([$task->id, 'keep']))->assertCreated()->assertJsonPath("data.grades.$term.AT.*.title", $term === 'prelim' ? ['Quiz 1', 'Essay'] : ['Essay']);
    })->with([
        'the one period' => ['whole-course', 'prelim'],
        'Term 2' => ['three-terms', 'midterm'],
        'Finals' => ['prelim-midterm-finals', 'finals'],
    ]);
});

describe('POST /api/enrolments/{id}/hidden-tasks', function () {
    beforeEach(function () {
        $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
        $this->place = fn (mixed $outcomes) => $this->actingAs($this->student)
            ->postJson("/api/enrolments/{$this->enrolment->id}/hidden-tasks", ['outcomes' => $outcomes]);
    });

    it('saves every answer together and returns the record', function () {
        $moved = hiddenTask($this->enrolment, 'Essay', 40);
        $paired = hiddenTask($this->enrolment, 'First quiz', 18, 'finals');
        $removed = hiddenTask($this->enrolment, 'Old', null);

        ($this->place)(places([$moved->id, 'move'], [$paired->id, 'pair', $this->classTask->id], [$removed->id, 'remove']))
            ->assertOk()
            ->assertJsonPath('data.id', $this->enrolment->id)
            ->assertJsonPath('data.grades.midterm', [])
            ->assertJsonPath('data.grades.finals', [])
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', 18)
            ->assertJsonPath('data.grades.prelim.AT.1.id', $moved->id)
            ->assertJsonPath('data.grades.prelim.AT.1.studentReportedScore', 40);

        expect(Task::whereKey([$paired->id, $removed->id])->exists())->toBeFalse()
            ->and(Score::count())->toBe(2);
    });

    it('keeps the official score when a task is paired, and drops a score that is too high', function (int $score, ?int $saved) {
        Score::factory()->create([
            'task_id' => $this->classTask->id, 'enrolment_id' => $this->enrolment->id,
            'official_score' => 12, 'student_reported_score' => null,
        ]);
        $task = hiddenTask($this->enrolment, 'First quiz', $score);

        ($this->place)(places([$task->id, 'pair', $this->classTask->id]))
            ->assertOk()
            ->assertJsonPath('data.grades.prelim.AT.0.officialScore', 12)
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', $saved);

        expect(Task::find($task->id))->toBeNull()->and(Score::count())->toBe(1);
    })->with([[18, 18], [21, null]]);

    it("refuses answers that don't fit the tasks as they are now, and saves none", function (Closure $outcomes) {
        $first = hiddenTask($this->enrolment, 'Essay');
        $second = hiddenTask($this->enrolment, 'Report', 30, 'finals');

        ($this->place)($outcomes->call($this, $first->id, $second->id))
            ->assertUnprocessable()
            ->assertJsonPath('errors', fn (array $errors) => array_values($errors)[0] === [HiddenTasks::CHANGED]);

        expect(Task::whereKey([$first->id, $second->id])->pluck('term')->all())->toBe(['midterm', 'finals'])
            ->and(Score::count())->toBe(2);
    })->with([
        'one is missing' => [fn (int $a, int $b) => places([$a, 'move'])],
        'one comes twice' => [fn (int $a, int $b) => places([$a, 'move'], [$a, 'remove'], [$b, 'move'])],
        'two share a task' => [fn (int $a, int $b) => places([$a, 'pair', $this->classTask->id], [$b, 'pair', $this->classTask->id])],
        'kept' => [fn (int $a, int $b) => places([$a, 'keep'], [$b, 'move'])],
        'paired with no task' => [fn (int $a, int $b) => places([$a, 'pair'], [$b, 'move'])],
        'paired with an own task' => [fn (int $a, int $b) => places([$a, 'pair', $b], [$b, 'move'])],
        'not a list' => [fn (int $a, int $b) => 'move'],
        'a task the class shows' => [fn (int $a, int $b) => places([$a, 'move'], [$b, 'move'], [$this->classTask->id, 'remove'])],
    ]);

    it("refuses to pair with a task that has a score of the student's own", function () {
        Score::factory()->create(['task_id' => $this->classTask->id, 'enrolment_id' => $this->enrolment->id, 'student_reported_score' => 9]);
        $task = hiddenTask($this->enrolment, 'First quiz');

        ($this->place)(places([$task->id, 'pair', $this->classTask->id]))->assertUnprocessable();

        expect(Score::where('task_id', $this->classTask->id)->sole()->student_reported_score)->toBe(9);
    });

    it('never touches a classmate\'s tasks', function () {
        $classmate = hiddenTask(Enrolment::factory()->create(['school_class_id' => $this->class->id]), 'Theirs');

        ($this->place)(places([$classmate->id, 'remove']))->assertUnprocessable();
        ($this->place)([])->assertOk();

        expect($classmate->fresh())->not->toBeNull();
    });

    it('is a 403 once the subject is closed', function (Closure $close, string $message) {
        $task = hiddenTask($this->enrolment, 'Essay');
        $close->call($this);

        ($this->place)(places([$task->id, 'move']))->assertForbidden()->assertJsonPath('message', $message);
        expect($task->fresh()->term)->toBe('midterm');
    })->with([
        'finalized' => [fn () => $this->class->forceFill(['grade_status' => 'finalized', 'released_at' => now(), 'finalized_at' => now()])->save(), StudentEdits::FINALIZED],
        'the semester ended' => [fn () => $this->class->update(['academic_year' => '2025-2026']), StudentEdits::SEMESTER_ENDED],
    ]);

    it("is a 404 for someone else's subject, and for students only", function () {
        $url = "/api/enrolments/{$this->enrolment->id}/hidden-tasks";

        $this->actingAs(User::factory()->create())->postJson($url, ['outcomes' => []])->assertNotFound();
        $this->actingAs($this->class->professor)->postJson($url, ['outcomes' => []])->assertForbidden();
    });
});
