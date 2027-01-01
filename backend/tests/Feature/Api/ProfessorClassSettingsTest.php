<?php

// A class's settings and course outcomes (spec/roles/professor.md §8, §9,
// T-JM-68): grading periods and school level, outcomes on any criterion of the
// class's rule, the official score count that guards a change, and the
// student's view of the class's periods.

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
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [
            ['id' => 'co1', 'name' => 'CO1', 'weight' => 0.5, 'children' => [
                ['id' => 'co1-at', 'name' => 'AT', 'weight' => 1, 'children' => []],
            ]],
            ['id' => 'exam', 'name' => 'Exam', 'weight' => 0.5, 'children' => []],
        ],
        'effective_multipliers' => ['co1-at' => 0.5, 'exam' => 0.5],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
});

function patchClass(array $fields)
{
    $class = test()->class->fresh();

    return test()->actingAs(test()->professor)->patchJson("/api/classes/{$class->id}", [...$fields, 'updatedAt' => $class->updated_at->toJSON()]);
}

it('starts with Prelim, Midterm and Finals, no level and no outcomes', function () {
    $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}")
        ->assertJsonPath('data.gradingPeriods', 'prelim-midterm-finals')
        ->assertJsonPath('data.schoolLevel', null)
        ->assertJsonPath('data.courseOutcomes', [])
        ->assertJsonPath('data.officialScoreCount', 0);
});

it('saves the grading periods, the school level and outcomes on any criterion', function () {
    patchClass([
        'gradingPeriods' => 'three-terms',
        'schoolLevel' => 'junior-high',
        'courseOutcomes' => [['criterionKey' => 'co1', 'label' => ' CO1 ', 'passingMark' => 85, 'target' => 70]],
    ])->assertOk()
        ->assertJsonPath('data.gradingPeriods', 'three-terms')
        ->assertJsonPath('data.schoolLevel', 'junior-high')
        ->assertJsonPath('data.courseOutcomes', [['criterionKey' => 'co1', 'label' => 'CO1', 'passingMark' => 85, 'target' => 70]]);

    patchClass(['courseOutcomes' => []])->assertOk()->assertJsonPath('data.courseOutcomes', []);
    expect($this->class->fresh()->course_outcomes)->toBeNull();
});

it('doesn\'t tell which criteria someone else\'s rule has', function () {
    $theirs = ComputationRule::factory()->create([
        'criteria' => [['id' => 'secret', 'name' => 'Secret', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['secret' => 1],
    ]);
    $errors = fn (string $key) => patchClass([
        'computationRuleId' => $theirs->id,
        'courseOutcomes' => [['criterionKey' => $key, 'label' => 'CO1', 'passingMark' => 75, 'target' => 70]],
    ])->assertUnprocessable()->json('errors');

    expect($errors('secret'))->toBe($errors('absent'));
});

it('refuses what the form would refuse', function (array $fields, string $field, string $message) {
    patchClass($fields)->assertUnprocessable()->assertJsonValidationErrors([$field => $message]);
})->with([
    'unknown periods' => [['gradingPeriods' => 'quarters'], 'gradingPeriods', 'Choose the grading periods.'],
    'unknown level' => [['schoolLevel' => 'university'], 'schoolLevel', 'Choose a school level.'],
    'a criterion the rule lacks' => [
        ['courseOutcomes' => [['criterionKey' => 'quizzes', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70]]],
        'courseOutcomes.0.criterionKey', "Choose one of the rule's criteria, each once.",
    ],
    'the same criterion twice' => [
        ['courseOutcomes' => [
            ['criterionKey' => 'exam', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70],
            ['criterionKey' => 'exam', 'label' => 'CO2', 'passingMark' => 75, 'target' => 70],
        ]],
        'courseOutcomes.1.criterionKey', "Choose one of the rule's criteria, each once.",
    ],
    'the same name twice' => [
        ['courseOutcomes' => [
            ['criterionKey' => 'exam', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70],
            ['criterionKey' => 'co1', 'label' => 'co1', 'passingMark' => 75, 'target' => 70],
        ]],
        'courseOutcomes.1.label', 'Give each outcome its own name.',
    ],
    'a passing mark above 100' => [
        ['courseOutcomes' => [['criterionKey' => 'exam', 'label' => 'CO1', 'passingMark' => 101, 'target' => 70]]],
        'courseOutcomes.0.passingMark', 'Enter a passing mark from 0 to 100.',
    ],
]);

it('counts the official scores, which the screen uses to ask before a change', function () {
    $enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
    $task = Task::factory()->create(['school_class_id' => $this->class->id, 'created_by' => $this->professor->id]);
    Score::factory()->create(['task_id' => $task->id, 'enrolment_id' => $enrolment->id, 'official_score' => 4]);

    $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}")->assertJsonPath('data.officialScoreCount', 1);
});

it('counts the scored tasks of each term, whichever terms the class shows (T-JM-164)', function () {
    $enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
    $former = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'ended_at' => now(), 'ended_by' => 'student']);
    $task = fn (string $term, array $extra = []) => Task::factory()->create(['school_class_id' => $this->class->id, 'created_by' => $this->professor->id, 'term' => $term, ...$extra]);
    $score = fn (Task $task, Enrolment $of, array $values) => Score::factory()->create(['task_id' => $task->id, 'enrolment_id' => $of->id, ...$values]);
    $score($task('prelim'), $enrolment, ['official_score' => 4]);
    $score($task('midterm'), $enrolment, ['official_score' => 0]);
    $score($task('midterm'), $enrolment, ['official_score' => 5]);
    // None of these counts: no official score, a student's own task, a student who left.
    $score($task('finals'), $enrolment, ['official_score' => null, 'student_reported_score' => 5]);
    $score($task('finals', ['enrolment_id' => $enrolment->id]), $enrolment, ['official_score' => null, 'student_reported_score' => 5]);
    $score($task('finals'), $former, ['official_score' => 5]);

    $expected = ['prelim' => 1, 'midterm' => 2, 'finals' => 0];
    patchClass(['gradingPeriods' => 'whole-course'])->assertOk()->assertJsonPath('data.scoredTasks', $expected);
    $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}")->assertJsonPath('data.scoredTasks', $expected);
});

it('only adds a new task to a term the class shows (T-JM-164)', function () {
    $student = User::factory()->create();
    $enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $student->id]);
    $hidden = Task::factory()->create(['school_class_id' => $this->class->id, 'created_by' => $this->professor->id, 'term' => 'midterm', 'criterion_key' => 'exam', 'max_score' => 10]);
    $task = fn (string $term) => ['term' => $term, 'criterionKey' => 'exam', 'title' => 'Quiz', 'maxScore' => 20];
    $record = fn (array $task) => $this->actingAs($this->professor)->putJson("/api/classes/{$this->class->id}/record", [
        'tasks' => [['id' => null, 'key' => 'new-a', 'updatedAt' => null, ...$task]], 'scores' => [],
    ]);
    $this->class->update(['grading_periods' => 'whole-course']);

    $message = "Choose one of the class's terms.";
    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/tasks", $task('midterm'))
        ->assertUnprocessable()->assertJsonValidationErrors(['term' => $message]);
    $record($task('finals'))->assertUnprocessable()->assertJsonValidationErrors(['tasks.0.term' => $message]);
    $this->actingAs($student)->postJson("/api/enrolments/{$enrolment->id}/tasks", $task('midterm'))
        ->assertUnprocessable()->assertJsonValidationErrors(['term' => $message]);
    expect($this->class->tasks()->pluck('id')->all())->toBe([$hidden->id]);

    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/tasks", $task('prelim'))->assertCreated();
    $record([...$task('prelim'), 'title' => 'Quiz 2'])->assertOk();
    $this->actingAs($student)->postJson("/api/enrolments/{$enrolment->id}/tasks", $task('prelim'))->assertCreated();
});

it("tells the student the class's grading periods", function () {
    $this->class->update(['grading_periods' => 'whole-course']);
    $student = User::factory()->create();
    $enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $student->id]);

    $this->actingAs($student)->getJson("/api/enrolments/{$enrolment->id}")
        ->assertJsonPath('data.class.gradingPeriods', 'whole-course');
});
