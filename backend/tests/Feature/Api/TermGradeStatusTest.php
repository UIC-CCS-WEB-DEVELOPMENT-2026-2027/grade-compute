<?php

// A grade status for each term of a class (T-JM-209): each term is released,
// finalized and reopened on its own, and the class's own status sums them up.

use App\Models\ClassTermGrade;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\GradeStatusChange;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => $this->rule->id,
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'max_score' => 20,
    ]);
    $this->student = User::factory()->create();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

/**
 * Puts each term in its status, as if it had been moved there, and sums up the class.
 *
 * @param  array<string, string>  $statuses
 */
function termsAre(array $statuses): void
{
    foreach ($statuses as $term => $status) {
        $row = test()->class->termGrades()->where('term', $term)->first()
            ?? test()->class->termGrades()->make()->forceFill(['term' => $term]);
        $row->forceFill([
            'status' => $status,
            'released_at' => $status === 'entering' ? null : now(),
            'finalized_at' => $status === 'finalized' ? now() : null,
        ])->save();
    }
    GradeStatus::summarize(test()->class);
}

/** The status of each of the three terms, as the class answers now. */
function termStatuses(): array
{
    $class = test()->class->fresh();

    return array_map(fn (string $term) => $class->gradeStatusOf($term), Task::TERMS);
}

function questionOn(string $term): void
{
    $task = Task::factory()->create(['school_class_id' => test()->class->id, 'term' => $term, 'criterion_key' => 'AT']);
    ScoreQuestion::factory()->create(['task_id' => $task->id, 'enrolment_id' => test()->enrolment->id]);
}

function changePeriods(string $periods): void
{
    test()->actingAs(test()->professor)->patchJson('/api/classes/'.test()->class->id, [
        'gradingPeriods' => $periods,
        'updatedAt' => test()->class->fresh()->updated_at->toJSON(),
    ])->assertOk();
}

/** A move that must be refused because the grades have moved on. */
function expectMovedOn(Closure $move): void
{
    try {
        $move();
        test()->fail('The move was made.');
    } catch (HttpException $refused) {
        expect($refused->getStatusCode())->toBe(409)->and($refused->getMessage())->toBe(GradeStatus::MOVED);
    }
}

it('moves one term and leaves the others', function () {
    GradeStatus::release($this->class, $this->professor, '2026-12-15', 'prelim');
    GradeStatus::finalize($this->class, $this->professor, 'prelim');

    $class = $this->class->fresh();
    expect($class->gradeStatusOf('prelim'))->toBe('finalized')
        ->and($class->gradeStatusOf('midterm'))->toBe('entering')
        ->and($class->finalizedTerms())->toBe(['prelim'])
        ->and($class->grade_status)->toBe('entering')
        ->and($class->finalized_at)->toBeNull()
        ->and($class->gradeStatusChanges->pluck('term')->all())->toBe(['prelim', 'prelim']);
});

it('sums up the class from its terms', function (array $terms, string $class) {
    termsAre($terms);

    expect($this->class->fresh()->grade_status)->toBe($class);
})->with([
    [['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'entering'], 'entering'],
    [['prelim' => 'finalized', 'midterm' => 'under_review', 'finals' => 'under_review'], 'under_review'],
    [['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'finalized'], 'finalized'],
]);

it('dates a finalized class by its latest term, until one is reopened', function () {
    GradeStatus::release($this->class, $this->professor, '2026-12-15');
    foreach (['midterm' => '12', 'prelim' => '13', 'finals' => '14'] as $term => $day) {
        $this->travelTo("2026-12-$day 02:00:00");
        GradeStatus::finalize($this->class, $this->professor, $term);
    }
    expect($this->class->fresh())
        ->grade_status->toBe('finalized')
        ->finalized_at->toDateString()->toBe('2026-12-14')
        ->released_at->toDateString()->toBe('2026-12-10');

    GradeStatus::reopen($this->class, $this->professor, 'A wrong exam score.', 'midterm');

    $class = $this->class->fresh();
    expect($class->grade_status)->toBe('under_review')
        ->and($class->finalized_at)->toBeNull()
        ->and($class->finalizedTerms())->toBe(['prelim', 'finals'])
        ->and($class->termGrade('midterm'))->finalized_at->toBeNull()->review_until->toBeNull()
        ->and($class->termGrade('prelim')['finalized_at']->toDateString())->toBe('2026-12-13')
        ->and($class->reopenings()->pluck('term')->all())->toBe(['midterm']);
});

it('refuses a move of a term from any other status, and writes nothing', function (string $status, string $move) {
    termsAre(['prelim' => $status, 'midterm' => 'entering', 'finals' => 'entering']);
    $rows = fn () => [DB::table('school_classes')->get()->toJson(), DB::table('class_term_grades')->get()->toJson()];
    $before = $rows();

    expectMovedOn(fn () => match ($move) {
        'release' => GradeStatus::release($this->class, $this->professor, null, 'prelim'),
        'finalize' => GradeStatus::finalize($this->class, $this->professor, 'prelim'),
        'reopen' => GradeStatus::reopen($this->class, $this->professor, 'A mistake.', 'prelim'),
    });

    expect($rows())->toBe($before)->and(GradeStatusChange::count())->toBe(0);
})->with([
    ['entering', 'finalize'], ['entering', 'reopen'],
    ['under_review', 'release'], ['under_review', 'reopen'],
    ['finalized', 'release'], ['finalized', 'finalize'],
]);

it("refuses to move a term the class doesn't show", function () {
    $this->class->update(['grading_periods' => 'whole-course']);

    expect(fn () => GradeStatus::release($this->class, $this->professor, null, 'midterm'))
        ->toThrow(ValidationException::class, SchoolClass::TERM_NOT_SHOWN);
    expect(GradeStatusChange::count())->toBe(0)->and(ClassTermGrade::count())->toBe(0);
});

it("waits only for the questions on the term's own tasks", function () {
    questionOn('midterm');

    GradeStatus::release($this->class, $this->professor, null, 'prelim');

    expect(fn () => GradeStatus::release($this->class, $this->professor, null, 'midterm'))
        ->toThrow(ValidationException::class, 'Acknowledge 1 question from your students first.');
    expect(GradeStatus::unacknowledgedQuestions($this->class, 'midterm'))->toBe(1)
        ->and(GradeStatus::unansweredQuestions($this->class, 'midterm'))->toBe(1)
        ->and(GradeStatus::unacknowledgedQuestions($this->class, 'prelim'))->toBe(0)
        ->and(GradeStatus::unansweredQuestions($this->class, 'prelim'))->toBe(0)
        ->and(GradeStatus::unacknowledgedQuestions($this->class))->toBe(1);
});

it("isn't held up by a question on a hidden term's task", function () {
    $this->class->update(['grading_periods' => 'whole-course']);
    questionOn('midterm');

    GradeStatus::release($this->class, $this->professor, null);

    expect($this->class->fresh()->grade_status)->toBe('under_review')
        ->and(GradeStatus::unacknowledgedQuestions($this->class))->toBe(0)
        ->and(GradeStatus::unansweredQuestions($this->class))->toBe(0);
});

it('moves every shown term with one history row when no term is named', function () {
    GradeStatus::release($this->class, $this->professor, '2026-12-15');

    expect(termStatuses())->toBe(['under_review', 'under_review', 'under_review'])
        ->and($this->class->fresh()->review_until->toDateString())->toBe('2026-12-15')
        ->and(GradeStatusChange::sole())->term->toBeNull()->from_status->toBe('entering');
});

it('moves none when no term is named and the terms differ', function () {
    termsAre(['prelim' => 'under_review', 'midterm' => 'entering', 'finals' => 'entering']);

    // The class is entering, but Prelim isn't.
    expectMovedOn(fn () => GradeStatus::release($this->class, $this->professor, null));

    expect(termStatuses())->toBe(['under_review', 'entering', 'entering'])->and(GradeStatusChange::count())->toBe(0);
});

it('lets the class decide when its terms no longer add up to it', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'finalized']);
    // As the old version's reopen leaves it.
    DB::table('school_classes')->where('id', $this->class->id)
        ->update(['grade_status' => 'under_review', 'finalized_at' => null]);
    $this->class->refresh();

    expect(termStatuses())->toBe(['under_review', 'under_review', 'under_review'])
        ->and($this->class->fresh()->finalizedTerms())->toBe([]);

    GradeStatus::finalize($this->class, $this->professor);

    expect(ClassTermGrade::pluck('status')->all())->toBe(['finalized', 'finalized', 'finalized'])
        ->and($this->class->fresh()->grade_status)->toBe('finalized');
});

it('has scores in a term only under a criterion of its rule', function () {
    $gone = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'midterm', 'criterion_key' => 'gone']);
    Score::factory()->create(['task_id' => $gone->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 8]);
    $score = Score::factory()->create([
        'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id,
        'official_score' => null, 'student_reported_score' => 12,
    ]);
    expect(GradeStatus::hasScores($this->class, 'prelim'))->toBeFalse()
        ->and(GradeStatus::hasScores($this->class, 'midterm'))->toBeFalse()
        ->and(GradeStatus::hasScores($this->class, 'finals'))->toBeFalse();

    $score->update(['official_score' => 0]);

    expect(GradeStatus::hasScores($this->class, 'prelim'))->toBeTrue();
});

it('lists the missing scores of one term', function () {
    $exam = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'finals', 'criterion_key' => 'AT']);

    expect(array_column(GradeStatus::missingScores($this->class, 'finals'), 'taskId'))->toBe([$exam->id])
        ->and(array_column(GradeStatus::missingScores($this->class), 'taskId'))->toBe([$this->task->id, $exam->id]);
});

it("names each term as the class's grading periods do", function (string $periods, string $term, string $label) {
    $this->class->grading_periods = $periods;

    expect($this->class->termLabel($term))->toBe($label);
})->with([
    ['prelim-midterm-finals', 'prelim', 'Prelim'],
    ['prelim-midterm-finals', 'finals', 'Finals'],
    ['three-terms', 'midterm', 'Term 2'],
    ['whole-course', 'prelim', 'Whole course'],
]);

it('keeps each term\'s status when the grading periods change and change back', function () {
    termsAre(['prelim' => 'under_review', 'midterm' => 'under_review', 'finals' => 'entering']);

    changePeriods('whole-course');
    expect($this->class->fresh()->grade_status)->toBe('under_review');

    changePeriods('prelim-midterm-finals');
    expect($this->class->fresh()->grade_status)->toBe('entering')
        ->and(termStatuses())->toBe(['under_review', 'under_review', 'entering']);
});

it('stays under review when the periods change before any term has a row', function (string $periods) {
    DB::table('school_classes')->where('id', $this->class->id)
        ->update(['grade_status' => 'under_review', 'released_at' => now()]);

    changePeriods($periods);

    expect($this->class->fresh())->grade_status->toBe('under_review')
        ->released_at->toDateString()->toBe('2026-12-10');
})->with(['three-terms', 'whole-course']);

it("finalizes the terms a finalized class doesn't show too", function () {
    $this->class->update(['grading_periods' => 'whole-course']);
    GradeStatus::release($this->class, $this->professor, null);
    GradeStatus::finalize($this->class, $this->professor);

    $class = $this->class->fresh();
    expect($class->gradeStatusOf('midterm'))->toBe('finalized')
        ->and($class->finalizedTerms())->toBe(['prelim']);
});
