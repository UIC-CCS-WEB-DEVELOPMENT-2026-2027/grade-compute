<?php

// Custom tasks, the student's own scores, the score history, targets and the
// sandbox's term plans (spec/api.md §5.4).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create();
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Maria Santos']);
    $rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [
            ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
            ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
        ],
        'effective_multipliers' => ['AT' => 0.7, 'Exam' => 0.3],
    ]);
    $class = SchoolClass::factory()->create([
        'professor_id' => $this->professor->id,
        'professor_name' => null,
        'created_by' => $this->professor->id,
        'computation_rule_id' => $rule->id,
        'status' => 'verified',
    ]);
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id, 'student_id' => $this->student->id, 'desired_final_grade' => 90,
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $class->id, 'criterion_key' => 'AT', 'title' => 'AT 1', 'max_score' => 50,
    ]);
    $this->url = "/api/enrolments/{$this->enrolment->id}";
});

describe('custom tasks', function () {
    it('adds one under a criterion of the class\'s rule', function () {
        $this->actingAs($this->student)->postJson("{$this->url}/tasks", [
            'term' => 'midterm', 'criterionKey' => 'Exam', 'title' => ' Practice exam ', 'maxScore' => 100,
        ])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Practice exam')
            ->assertJsonPath('data.type', 'Exam')
            ->assertJsonPath('data.isCustomTask', true)
            ->assertJsonPath('data.maxScore', 100);

        $task = Task::latest('id')->first();
        expect($task->enrolment_id)->toBe($this->enrolment->id)
            ->and($task->created_by)->toBe($this->student->id);
    });

    it('checks the task', function (array $fields, string $field, string $message) {
        $this->actingAs($this->student)->postJson("{$this->url}/tasks", array_merge([
            'term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz', 'maxScore' => 20,
        ], $fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no title' => [['title' => '  '], 'title', 'Please enter a task name.'],
        'a zero maximum' => [['maxScore' => 0], 'maxScore', 'Please enter a whole-number maximum score greater than zero.'],
        'a decimal maximum' => [['maxScore' => 2.5], 'maxScore', 'Please enter a whole-number maximum score greater than zero.'],
        'a criterion the rule lacks' => [['criterionKey' => 'Lab'], 'criterionKey', "Choose one of this subject's criteria."],
        'no such term' => [['term' => 'summer'], 'term', 'Choose prelim, midterm or finals.'],
    ]);
});

describe('the student\'s own score', function () {
    it('saves a score and keeps when the task was first scored', function () {
        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => '42'])
            ->assertOk()
            ->assertJsonPath('data.studentReportedScore', 42);
        $first = Score::sole()->student_scored_at;

        $this->travel(5)->minutes();
        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => '45'])
            ->assertOk();
        expect(Score::sole()->student_reported_score)->toBe(45)
            ->and(Score::sole()->student_scored_at->equalTo($first))->toBeTrue();
    });

    it('clears a score and its time', function (?string $empty) {
        Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id,
            'student_reported_score' => 30, 'student_scored_at' => now(),
        ]);

        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => $empty])
            ->assertOk()
            ->assertJsonPath('data.studentReportedScore', null)
            ->assertJsonPath('data.studentScoredAt', null);
    })->with(['null' => null, 'empty text' => '']);

    it('checks the score against the task\'s maximum', function (mixed $value) {
        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => $value])
            ->assertUnprocessable()
            ->assertJsonPath('errors.studentReportedScore.0', 'Enter a score between 0 and 50.');
    })->with(['above the maximum' => '51', 'not digits' => 'abc', 'negative' => '-1', 'a decimal' => '12.5', 'too many digits' => '007', 'a number, not text' => 12]);

    it('can\'t change a task with an official score', function () {
        Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 40,
        ]);

        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => '45'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.studentReportedScore.0', 'This task has an official score.');
    });

    it('answers 404 for a task that isn\'t this enrolment\'s, and for someone else\'s enrolment', function () {
        $otherClassTask = Task::factory()->create();
        $classmate = Enrolment::factory()->create(['school_class_id' => $this->enrolment->school_class_id]);
        $classmatesTask = Task::factory()->create([
            'school_class_id' => $this->enrolment->school_class_id, 'enrolment_id' => $classmate->id,
            'created_by' => $classmate->student_id,
        ]);

        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$otherClassTask->id}", ['studentReportedScore' => '1'])
            ->assertNotFound();
        $this->actingAs($this->student)->putJson("{$this->url}/scores/{$classmatesTask->id}", ['studentReportedScore' => '1'])
            ->assertNotFound();
        $this->actingAs($this->student)->putJson("/api/enrolments/{$classmate->id}/scores/{$this->task->id}", ['studentReportedScore' => 'x'])
            ->assertNotFound();
    });
});

describe('the score history', function () {
    it('lists the changes to this enrolment\'s official scores, newest first', function () {
        $score = Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 45,
        ]);
        ScoreChange::factory()->create(['score_id' => $score->id, 'old_score' => 30, 'new_score' => 40, 'changed_by' => $this->professor->id]);
        ScoreChange::factory()->create(['score_id' => $score->id, 'old_score' => 40, 'new_score' => 45, 'changed_by' => $this->professor->id, 'reason' => 'Rechecked']);
        ScoreChange::factory()->create();

        $this->actingAs($this->student)->getJson("{$this->url}/score-changes")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.newScore', 45)
            ->assertJsonPath('data.0.reason', 'Rechecked')
            ->assertJsonPath('data.0.taskTitle', 'AT 1')
            ->assertJsonPath('data.0.changedBy', 'Prof. Maria Santos')
            ->assertJsonPath('data.1.oldScore', 30);
    });

    it('is the student\'s own', function () {
        $this->actingAs(User::factory()->create())->getJson("{$this->url}/score-changes")->assertNotFound();
    });
});

describe('targets', function () {
    it('saves the record\'s target', function () {
        $this->actingAs($this->student)->patchJson($this->url, ['desiredFinalGrade' => 87.5])
            ->assertOk()
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 87.5);
    });

    it('takes a target from 0 to 100', function (mixed $value) {
        $this->actingAs($this->student)->patchJson($this->url, ['desiredFinalGrade' => $value])
            ->assertUnprocessable()
            ->assertJsonPath('errors.desiredFinalGrade.0', 'Enter a target grade from 0 to 100.');
    })->with([101, -1, 'abc', null]);

    it('is the student\'s own', function () {
        $this->actingAs(User::factory()->create())->patchJson($this->url, ['desiredFinalGrade' => 50])
            ->assertNotFound();
    });
});

describe('term plans', function () {
    it('changes only the fields sent, merging criteria and draft scores', function () {
        TermPlan::factory()->create([
            'enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 85,
            'criteria' => ['AT' => ['upcoming' => 2, 'expected' => null]],
            'draft_scores' => [(string) $this->task->id => '30'],
        ]);

        $this->actingAs($this->student)->patchJson("{$this->url}/terms/prelim", [
            'sandboxDesiredFinalGrade' => 92,
            'criteria' => ['AT' => ['expected' => 80], 'Exam' => ['upcoming' => 1]],
        ])
            ->assertOk()
            ->assertExactJson(['data' => [
                'term' => 'prelim',
                'desiredFinalGrade' => 85,
                'sandboxDesiredFinalGrade' => 92,
                'followsGoal' => false,
                'goalChange' => null,
                'criteria' => ['AT' => ['upcoming' => 2, 'expected' => 80], 'Exam' => ['upcoming' => 1]],
                'draftScores' => [(string) $this->task->id => '30'],
            ]]);

        $this->actingAs($this->student)->patchJson("{$this->url}/terms/prelim", [
            'draftScores' => [(string) $this->task->id => null],
        ])
            ->assertOk()
            ->assertJsonPath('data.draftScores', null);
    });

    it('starts a term\'s plan the first time', function () {
        $this->actingAs($this->student)->patchJson("{$this->url}/terms/finals", ['desiredFinalGrade' => 95])
            ->assertOk()
            ->assertJsonPath('data.term', 'finals')
            ->assertJsonPath('data.desiredFinalGrade', 95);
        expect(TermPlan::sole()->term)->toBe('finals');
    });

    it('checks what it\'s given', function (array $body, string $field, string $message) {
        // The error keys hold dots (criteria.AT.upcoming), so they're read whole.
        $this->actingAs($this->student)->patchJson("{$this->url}/terms/prelim", $body)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field => $message]);
    })->with([
        'a target over 100' => [['sandboxDesiredFinalGrade' => 120], 'sandboxDesiredFinalGrade', 'Enter a target grade from 0 to 100.'],
        'too many upcoming tasks' => [['criteria' => ['AT' => ['upcoming' => 21]]], 'criteria.AT.upcoming', 'Use a whole number of upcoming tasks from 0 to 20.'],
        'an expected % over 100' => [['criteria' => ['AT' => ['expected' => 101]]], 'criteria.AT.expected', 'Enter an expected percentage from 0 to 100, or leave it empty.'],
        'another task\'s draft' => [['draftScores' => ['999999' => '1']], 'draftScores.999999', "Draft scores are only for this subject's tasks."],
    ]);

    it('checks a draft score against its task\'s maximum', function () {
        $this->actingAs($this->student)->patchJson("{$this->url}/terms/prelim", [
            'draftScores' => [(string) $this->task->id => '99'],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(["draftScores.{$this->task->id}" => 'Enter a score between 0 and 50.']);
    });

    it('answers 404 for a term that doesn\'t exist or someone else\'s enrolment', function () {
        $this->actingAs($this->student)->patchJson("{$this->url}/terms/summer", ['desiredFinalGrade' => 90])
            ->assertNotFound();
        $this->actingAs(User::factory()->create())->patchJson("{$this->url}/terms/prelim", ['desiredFinalGrade' => 90])
            ->assertNotFound();
    });
});
