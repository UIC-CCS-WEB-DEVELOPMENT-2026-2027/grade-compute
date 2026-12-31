<?php

// A student changes the grading rule of their own subject (spec/api.md §5.4, F7,
// T-JM-191): the rule and where the tasks count change together, and nothing is deleted.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Support\RuleChange;
use App\Support\StudentSubjects;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

/** A rule whose criteria have these ids, each worth the same. */
function ruleWith(array $ids, array $attributes = []): ComputationRule
{
    return ComputationRule::factory()->template()->create([
        'criteria' => array_map(fn (string $id) => ['id' => $id, 'name' => $id, 'weight' => 1 / count($ids), 'children' => []], $ids),
        'effective_multipliers' => array_fill_keys($ids, 1 / count($ids)),
        ...$attributes,
    ]);
}

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->student = User::factory()->create();
    $this->old = ruleWith(['AT', 'Exam']);
    $this->new = ruleWith(['Quizzes', 'Exam']);
    $this->class = SchoolClass::factory()->create([
        'created_by' => $this->student->id, 'computation_rule_id' => $this->old->id,
    ]);
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $this->class->id, 'student_id' => $this->student->id, 'desired_final_grade' => 90,
    ]);
    $task = fn (string $term, string $key, string $title) => Task::factory()->create([
        'school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'term' => $term,
        'criterion_key' => $key, 'title' => $title, 'sequence_number' => null, 'max_score' => 20, 'created_by' => $this->student->id,
    ]);
    $this->quiz = $task('prelim', 'AT', 'Quiz 1');
    $this->later = $task('midterm', 'AT', 'Quiz 2');
    $this->exam = $task('prelim', 'Exam', 'Prelim Exam');
    Score::factory()->create([
        'task_id' => $this->quiz->id, 'enrolment_id' => $this->enrolment->id,
        'official_score' => null, 'student_reported_score' => '18', 'student_scored_at' => now(),
    ]);
    $this->change = fn (array $body, ?Enrolment $of = null) => $this->actingAs($this->student)
        ->patchJson('/api/enrolments/'.($of ?? $this->enrolment)->id.'/rule', $body);
    $this->keys = fn () => Task::orderBy('id')->pluck('criterion_key')->all();
});

it('changes the rule and moves the tasks of every term, with their scores', function () {
    ($this->change)(['computationRuleId' => $this->new->id, 'moves' => ['AT' => 'Quizzes', 'Exam' => 'Exam']])
        ->assertOk()
        ->assertJsonPath('data.id', $this->enrolment->id)
        ->assertJsonPath('data.rule.id', $this->new->id)
        ->assertJsonPath('data.grades.prelim.Quizzes.0.title', 'Quiz 1')
        ->assertJsonPath('data.grades.prelim.Quizzes.0.studentReportedScore', 18)
        ->assertJsonPath('data.grades.midterm.Quizzes.0.title', 'Quiz 2')
        ->assertJsonMissingPath('data.grades.prelim.AT');

    expect($this->class->fresh()->computation_rule_id)->toBe($this->new->id)
        ->and(($this->keys)())->toBe(['Quizzes', 'Quizzes', 'Exam']);
});

it('can swap two criteria', function () {
    ($this->change)(['computationRuleId' => $this->old->id, 'moves' => ['AT' => 'Exam', 'Exam' => 'AT']])->assertOk();

    expect(($this->keys)())->toBe(['Exam', 'Exam', 'AT']);
});

describe("tasks that don't count", function () {
    it('stay saved with their scores', function () {
        ($this->change)(['computationRuleId' => $this->new->id, 'moves' => ['AT' => null, 'Exam' => 'Exam']])
            ->assertOk()
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', 18);

        expect(($this->keys)())->toBe(['AT', 'AT', 'Exam'])->and(Score::count())->toBe(1);
    });

    // Left as it was, "Exam" would count under the new rule's own Exam.
    it('never land in a criterion of the new rule with the same id, and can come back', function () {
        ($this->change)(['computationRuleId' => $this->new->id, 'moves' => ['AT' => 'Quizzes', 'Exam' => null]])
            ->assertOk()
            ->assertJsonMissingPath('data.grades.prelim.Exam');
        expect(($this->keys)())->toBe(['Quizzes', 'Quizzes', '~Exam']);

        ($this->change)(['computationRuleId' => $this->old->id, 'moves' => ['Quizzes' => 'AT', '~Exam' => null]])->assertOk();
        expect(($this->keys)())->toBe(['AT', 'AT', '~Exam']);

        ($this->change)(['computationRuleId' => $this->old->id, 'moves' => ['AT' => 'AT', '~Exam' => 'Exam']])->assertOk();
        expect(($this->keys)())->toBe(['AT', 'AT', 'Exam']);
    });

    it('fit the column when the id is as long as it can be', function () {
        $id = str_repeat('a', 60);
        $rule = ruleWith([$id]);
        Task::query()->update(['criterion_key' => $id]);

        ($this->change)(['computationRuleId' => $rule->id, 'moves' => [$id => null]])->assertOk();

        expect(($this->keys)())->each->toBe('~'.str_repeat('a', 59));
    });
});

it('keeps targets and draft scores, and starts the upcoming tasks and expected percentages again', function () {
    $this->enrolment->termPlans()->create([
        'term' => 'prelim', 'desired_final_grade' => 85, 'sandbox_desired_final_grade' => 88,
        'criteria' => ['Exam' => ['upcoming' => 2, 'expected' => 80]], 'draft_scores' => [$this->quiz->id => '19'],
    ]);

    ($this->change)(['computationRuleId' => $this->new->id, 'moves' => ['AT' => 'Quizzes', 'Exam' => 'Exam']])
        ->assertOk()
        ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 90)
        ->assertJsonPath('data.targetGradeSandbox.terms.prelim', [
            'desiredFinalGrade' => 85, 'sandboxDesiredFinalGrade' => 88, 'draftScores' => [$this->quiz->id => '19'],
        ]);

    expect(TermPlan::sole()->criteria)->toBeNull();
});

it('takes no moves for a subject without tasks', function () {
    Task::query()->delete();

    ($this->change)(['computationRuleId' => $this->new->id, 'moves' => (object) []])->assertOk();

    expect($this->class->fresh()->computation_rule_id)->toBe($this->new->id);
});

describe('refuses', function () {
    afterEach(function () {
        expect($this->class->fresh()->computation_rule_id)->toBe($this->old->id)
            ->and(($this->keys)())->toBe(['AT', 'AT', 'Exam']);
    });

    it("a professor's class, whose professor chooses the rule", function (string $gradeStatus) {
        $class = SchoolClass::factory()->forProfessor()->create(['grade_status' => $gradeStatus]);
        $joined = Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->student->id]);

        ($this->change)(['computationRuleId' => $this->new->id, 'moves' => (object) []], $joined)
            ->assertForbidden()->assertJsonPath('message', RuleChange::PROFESSORS_RULE);

        expect($class->fresh()->computation_rule_id)->toBe($class->computation_rule_id);
    })->with(['entering', 'finalized']);

    it("another student's subject, as if it weren't there", function () {
        $this->student = User::factory()->create();

        ($this->change)([])->assertNotFound();
    });

    it("a rule the student can't use, or none", function () {
        $others = ComputationRule::factory()->create();
        $moves = ['AT' => null, 'Exam' => null];

        ($this->change)(['computationRuleId' => $others->id, 'moves' => $moves])
            ->assertUnprocessable()->assertJsonPath('errors.computationRuleId.0', StudentSubjects::CHOOSE_RULE);
        ($this->change)(['moves' => $moves])
            ->assertUnprocessable()->assertJsonPath('errors.computationRuleId.0', 'Please choose a grading rule.');
    });

    it("moves that don't fit the tasks or the rule as they are now", function (mixed $moves) {
        ($this->change)(['computationRuleId' => $this->new->id, 'moves' => $moves])
            ->assertUnprocessable()->assertJsonPath('errors.moves.0', RuleChange::CHANGED);
    })->with([
        'none' => [null],
        'text' => ['AT'],
        'a criterion with tasks left out' => [['AT' => 'Quizzes']],
        'a criterion without tasks' => [['AT' => 'Quizzes', 'Exam' => 'Exam', 'TLA' => null]],
        "a criterion the new rule doesn't have" => [['AT' => 'AT', 'Exam' => 'Exam']],
        'a list in place of a criterion' => [['AT' => ['Quizzes'], 'Exam' => 'Exam']],
    ]);

    it('everything when the tasks can\'t be moved', function () {
        DB::listen(function ($query) {
            if (str_starts_with($query->sql, 'update "tasks"')) {
                throw new RuntimeException('The database stopped.');
            }
        });

        ($this->change)(['computationRuleId' => $this->new->id, 'moves' => ['AT' => 'Quizzes', 'Exam' => 'Exam']])
            ->assertServerError();
    });
});
