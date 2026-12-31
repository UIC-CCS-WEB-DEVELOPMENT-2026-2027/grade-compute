<?php

// A grade status for each term of a class (T-JM-209): each term is released,
// finalized and reopened on its own, and the class's own status sums them up.

use App\Models\ClassSession;
use App\Models\ClassTermGrade;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\GradeStatusChange;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreQuestion;
use App\Models\ScoreQuestionFile;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\StudentEdits;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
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

/** A session of the class on the term. */
function sessionIn(string $term, string $heldOn = '2026-12-08'): ClassSession
{
    return test()->class->sessions()->create(['held_on' => $heldOn, 'term' => $term]);
}

/** A class task on the term, without a score. */
function taskIn(string $term): Task
{
    return Task::factory()->create([
        'school_class_id' => test()->class->id, 'term' => $term, 'criterion_key' => 'AT', 'max_score' => 20,
    ]);
}

/** The class's attendance settings, as Class settings sends them. */
function attendanceSettings(): array
{
    return ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6];
}

/** A record save holding only these changes. */
function recordSave(array $changes): array
{
    return ['put', '/classes/'.test()->class->id.'/record', ['tasks' => [], 'scores' => [], ...$changes]];
}

function recordTask(?Task $task, string $term, array $columns = []): array
{
    return [
        'id' => $task?->id, 'term' => $term, 'criterionKey' => 'AT', 'title' => 'Renamed', 'maxScore' => 20,
        'updatedAt' => $task?->fresh()->updated_at->toJSON(), ...$columns,
    ];
}

function scoreCell(int|string $taskId): array
{
    return ['taskId' => $taskId, 'enrolmentId' => test()->enrolment->id, 'officialScore' => '15', 'updatedAt' => null];
}

function markOf(int|string $sessionId): array
{
    return ['sessionId' => $sessionId, 'enrolmentId' => test()->enrolment->id, 'status' => 'late'];
}

function questionIn(string $term): ScoreQuestion
{
    return ScoreQuestion::factory()->create(['task_id' => taskIn($term)->id, 'enrolment_id' => test()->enrolment->id]);
}

/** Every row a write to a term could touch. */
function termRows(): array
{
    return array_map(
        fn (string $table) => DB::table($table)->orderBy('id')->get()->toJson(),
        ['school_classes', 'tasks', 'scores', 'score_changes', 'class_sessions', 'attendance_marks', 'term_plans', 'score_questions'],
    );
}

// Every write a professor can make to one term, each as [method, path, body].
dataset('term writes', [
    'a new task' => [fn (string $term) => ['post', "/classes/{$this->class->id}/tasks", ['term' => $term, 'criterionKey' => 'AT', 'title' => 'New', 'maxScore' => 10]]],
    'a changed task' => [function (string $term) {
        $task = taskIn($term);

        return ['patch', "/tasks/$task->id", ['title' => 'Renamed', 'updatedAt' => $task->fresh()->updated_at->toJSON()]];
    }],
    'a task less' => [fn (string $term) => ['delete', '/tasks/'.taskIn($term)->id, []]],
    'official scores' => [fn (string $term) => ['put', "/classes/{$this->class->id}/official-scores", ['entries' => [scoreCell(taskIn($term)->id)]]]],
    "the record's new task" => [fn (string $term) => recordSave(['tasks' => [recordTask(null, $term, ['key' => 'new'])]])],
    "the record's changed task" => [fn (string $term) => recordSave(['tasks' => [recordTask(taskIn($term), $term)]])],
    "the record's deleted task" => [function (string $term) {
        $task = taskIn($term);

        return recordSave(['deletedTasks' => [['id' => $task->id, 'updatedAt' => $task->fresh()->updated_at->toJSON()]]]);
    }],
    "the record's score" => [fn (string $term) => recordSave(['scores' => [scoreCell(taskIn($term)->id)]])],
    "the record's score of a new task" => [fn (string $term) => recordSave([
        'tasks' => [recordTask(null, $term, ['key' => 'new'])], 'scores' => [scoreCell('new')],
    ])],
    "the record's new session" => [fn (string $term) => recordSave(['sessions' => [['key' => 'day', 'term' => $term, 'heldOn' => '2026-12-09']]])],
    "the record's deleted session" => [fn (string $term) => recordSave(['deletedSessions' => [['id' => sessionIn($term)->id]]])],
    "the record's mark" => [fn (string $term) => recordSave(['marks' => [markOf(sessionIn($term)->id)]])],
    "the record's mark of a new session" => [fn (string $term) => recordSave([
        'sessions' => [['key' => 'day', 'term' => $term, 'heldOn' => '2026-12-09']], 'marks' => [markOf('day')],
    ])],
    'a new session' => [fn (string $term) => ['post', "/classes/{$this->class->id}/sessions", ['heldOn' => '2026-12-09', 'term' => $term]]],
    'a session less' => [fn (string $term) => ['delete', '/class-sessions/'.sessionIn($term)->id, []]],
    'attendance marks' => [fn (string $term) => ['put', '/class-sessions/'.sessionIn($term)->id.'/marks', ['marks' => [
        ['enrolmentId' => $this->enrolment->id, 'status' => 'late'],
    ]]]],
    'an acknowledged question' => [fn (string $term) => ['post', '/score-questions/'.questionIn($term)->id.'/acknowledge', []]],
    'a reply' => [fn (string $term) => ['post', '/score-questions/'.questionIn($term)->id.'/reply', ['reply' => 'Checked.']]],
]);

it('refuses a write to a finalized term and changes nothing', function (Closure $write) {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'prelim');
    $before = termRows();

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()
        ->assertJsonPath('message', 'Prelim is finalized. Reopen it to make changes.')
        ->assertJsonPath('terms', ['prelim']);

    expect(termRows())->toBe($before);
})->with('term writes');

it('allows the same write to an open term', function (Closure $write) {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'midterm');

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)->assertSuccessful();
})->with('term writes');

it('refuses a write that was past the first check when its term was finalized', function (Closure $write) {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'under_review', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'prelim');
    // The policy runs after the route's check: another tab finalizes just then.
    $before = null;
    Gate::before(function () use (&$before) {
        if ($before === null) {
            termsAre(['prelim' => 'finalized']);
            $before = termRows();
        }
    });

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()->assertJsonPath('terms', ['prelim']);

    expect($before)->not->toBeNull()->and(termRows())->toBe($before);
})->with('term writes');

it('reads the terms inside the lock, never from a relation loaded before', function () {
    $stale = $this->class->load('termGrades');
    $this->enrolment->load('schoolClass.termGrades');
    $this->class = $stale->fresh();
    termsAre(['prelim' => 'finalized']);
    $written = false;
    $write = function () use (&$written) {
        $written = true;
    };

    expect(fn () => GradeStatus::whileOpen($stale, $write, ['prelim']))->toThrow(HttpResponseException::class)
        ->and(fn () => StudentEdits::whileOpen($this->enrolment, $write, 'prelim'))
        ->toThrow(HttpException::class, "Prelim is finalized, so it can't be changed.")
        ->and($written)->toBeFalse();
});

it('saves nothing of a record that mixes a finalized and an open term', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    $midterm = taskIn('midterm');
    [$method, $path, $body] = recordSave(['scores' => [scoreCell($midterm->id), scoreCell($this->task->id)]]);
    $before = termRows();

    $this->actingAs($this->professor)->putJson('/api'.$path, $body)
        ->assertForbidden()
        ->assertJsonPath('message', 'Prelim is finalized. Reopen it to make changes.')
        ->assertJsonPath('terms', ['prelim']);

    expect(termRows())->toBe($before)->and(Score::where('task_id', $midterm->id)->value('official_score'))->toBeNull();
});

it("names the finalized terms the write touches, in the class's order", function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'entering']);
    [, $path, $body] = recordSave(['scores' => [scoreCell(taskIn('finals')->id), scoreCell(taskIn('midterm')->id), scoreCell($this->task->id)]]);

    $this->actingAs($this->professor)->putJson('/api'.$path, $body)
        ->assertForbidden()
        ->assertJsonPath('message', 'Prelim and Midterm are finalized. Reopen them to make changes.')
        ->assertJsonPath('terms', ['prelim', 'midterm']);
});

it('adds no term for a task or session that isn\'t the class\'s', function () {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    $other = SchoolClass::factory()->forProfessor($this->professor)->create(['attendance' => attendanceSettings()]);
    $task = Task::factory()->create(['school_class_id' => $other->id, 'term' => 'prelim']);
    $session = $other->sessions()->create(['held_on' => '2026-12-08', 'term' => 'prelim']);
    [, $path, $body] = recordSave([
        'deletedTasks' => [['id' => $task->id, 'updatedAt' => $task->fresh()->updated_at->toJSON()]],
        'deletedSessions' => [['id' => $session->id]],
        'scores' => [scoreCell(taskIn('midterm')->id)],
    ]);
    // Deleting is capped at what this class has.
    taskIn('midterm');
    sessionIn('midterm');

    $this->actingAs($this->professor)->putJson('/api'.$path, $body)->assertSuccessful()
        ->assertJsonPath('data.deletedTasks', [])->assertJsonPath('data.deletedSessions', []);

    expect($task->fresh())->not->toBeNull()->and($session->fresh())->not->toBeNull();
});

it("uses the class's own name for a term", function () {
    $this->class->update(['grading_periods' => 'three-terms']);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);

    $this->actingAs($this->professor)->deleteJson("/api/tasks/{$this->task->id}")
        ->assertForbidden()->assertJsonPath('message', 'Term 1 is finalized. Reopen it to make changes.');
});

it("keeps today's sentence for a class with one period, and once every term is finalized", function (string $periods) {
    $this->class->update(['grading_periods' => $periods]);
    termsAre(array_fill_keys($this->class->terms(), 'finalized'));

    $this->actingAs($this->professor)->deleteJson("/api/tasks/{$this->task->id}")
        ->assertForbidden()->assertJsonPath('message', GradeStatus::CLOSED)->assertJsonMissingPath('terms');
    expect($this->task->fresh())->not->toBeNull();
})->with(['whole-course', 'prelim-midterm-finals']);

it('names no terms once the whole class is finalized', function (string $periods, Closure $write) {
    $this->class->update(['grading_periods' => $periods]);
    [$method, $path, $body] = $write->call($this);
    termsAre(array_fill_keys($this->class->terms(), 'finalized'));

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()->assertJsonPath('message', GradeStatus::CLOSED)->assertJsonMissingPath('terms');
})->with([
    'the record save' => ['prelim-midterm-finals', fn () => recordSave(['scores' => [scoreCell($this->task->id)]])],
    'a task less' => ['prelim-midterm-finals', fn () => ['delete', "/tasks/{$this->task->id}", []]],
    "a hidden term's task" => ['whole-course', fn () => ['delete', '/tasks/'.taskIn('midterm')->id, []]],
]);

it('starts Midterm and Finals entering when a one-period class under review gets three', function (string $periods) {
    $this->class->update(['grading_periods' => 'whole-course']);
    GradeStatus::release($this->class, $this->professor, '2026-12-15');

    changePeriods($periods);

    $class = $this->class->fresh();
    expect(termStatuses())->toBe(['under_review', 'entering', 'entering'])
        ->and($class->grade_status)->toBe('entering')
        ->and($class->termGrade('prelim')['released_at']->toDateString())->toBe('2026-12-10')
        ->and($class->termGrade('prelim')['review_until']->toDateString())->toBe('2026-12-15');

    GradeStatus::finalize($this->class, $this->professor, 'prelim');
    expect(termStatuses())->toBe(['finalized', 'entering', 'entering']);

    GradeStatus::reopen($this->class, $this->professor, 'A mistake.', 'prelim');
    changePeriods('whole-course');
    expect($this->class->fresh()->grade_status)->toBe('under_review');
})->with(['prelim-midterm-finals', 'three-terms']);

it('still lets the class itself be run while one term is finalized', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    $url = "/api/classes/{$this->class->id}";
    $this->actingAs($this->professor);
    $save = fn (array $changes) => $this->patchJson($url, [...$changes, 'updatedAt' => $this->class->fresh()->updated_at->toJSON()]);

    $save(['programSection' => 'BSIT-2B', 'units' => 5])->assertOk();
    $save(['courseOutcomes' => [['criterionKey' => 'AT', 'label' => 'CO1', 'passingMark' => 75, 'target' => 80]]])->assertOk();
    $this->postJson("$url/join-code")->assertSuccessful();
    $this->postJson("$url/invitations", ['emails' => ['new@student.edu']])->assertSuccessful();
    $this->deleteJson("$url/invitations/{$this->class->invitations()->sole()->id}")->assertSuccessful();
    $this->deleteJson("$url/invitations")->assertSuccessful();
    $this->deleteJson("$url/students/{$this->student->id}")->assertSuccessful();
    $this->postJson("$url/former-students/{$this->student->id}/allow")->assertSuccessful();
    $code = $this->class->fresh()->join_code;
    $this->deleteJson("$url/join-code")->assertSuccessful();
    $this->class->update(['join_code' => $code]);

    $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => $code])->assertSuccessful();
    $enrolment = Enrolment::where('student_id', $this->student->id)->sole();
    $this->patchJson("/api/enrolments/$enrolment->id", ['desiredFinalGrade' => 90])->assertOk();
    $this->deleteJson("/api/enrolments/$enrolment->id")->assertSuccessful();
});

/** Saves the class's settings. */
function saveSettings(array $changes)
{
    return test()->actingAs(test()->professor)->patchJson('/api/classes/'.test()->class->id, [
        ...$changes, 'updatedAt' => test()->class->fresh()->updated_at->toJSON(),
    ]);
}

it('locks the rule, the periods and deleting the class once a term is finalized', function () {
    $other = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
    $this->enrolment->delete();
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);

    saveSettings(['computationRuleId' => $other->id])->assertUnprocessable()->assertJsonValidationErrors([
        'computationRuleId' => "Prelim is finalized, so this class's rule can't be changed. Reopen it first.",
    ]);
    saveSettings(['gradingPeriods' => 'three-terms'])->assertUnprocessable()->assertJsonValidationErrors([
        'gradingPeriods' => "Prelim is finalized, so the grading periods can't be changed. Reopen it first.",
    ]);
    $this->deleteJson("/api/classes/{$this->class->id}")->assertUnprocessable()->assertJsonValidationErrors([
        'class' => "Prelim is finalized, so this class can't be deleted. Reopen it first.",
    ]);
    expect($this->class->fresh())->computation_rule_id->toBe($this->rule->id)->grading_periods->toBe('prelim-midterm-finals');

    termsAre(['midterm' => 'finalized']);
    $this->deleteJson("/api/classes/{$this->class->id}")->assertJsonValidationErrors([
        'class' => "Prelim and Midterm are finalized, so this class can't be deleted. Reopen them first.",
    ]);
});

it('says a finalized term stops the deletion before asking to empty the roster', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);

    $this->actingAs($this->professor)->deleteJson("/api/classes/{$this->class->id}")
        ->assertUnprocessable()->assertJsonValidationErrors([
            'class' => "Prelim is finalized, so this class can't be deleted. Reopen it first.",
        ]);
});

it('locks the attendance settings once a finalized term has a session', function () {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    sessionIn('midterm');

    saveSettings(['attendance' => [...attendanceSettings(), 'dropAfter' => 7]])->assertOk();
    saveSettings(['attendance' => attendanceSettings()])->assertOk();
    sessionIn('prelim', '2026-12-07');
    $message = "Prelim is finalized, so the attendance settings can't be changed. Reopen it first.";
    foreach ([[...attendanceSettings(), 'dropAfter' => 7], null] as $attendance) {
        saveSettings(['attendance' => $attendance])->assertUnprocessable()->assertJsonValidationErrors(['attendance' => $message]);
    }
    expect($this->class->fresh()->attendance)->toEqual(attendanceSettings());
});

it('saves a form that sends the locked settings back unchanged', function () {
    $this->class->update(['attendance' => attendanceSettings(), 'grading_periods' => 'prelim-midterm-finals']);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    sessionIn('prelim');

    saveSettings([
        'programSection' => 'BSIT-2C',
        'computationRuleId' => $this->rule->id,
        'gradingPeriods' => 'prelim-midterm-finals',
        'attendance' => array_reverse(attendanceSettings(), true),
    ])->assertOk()->assertJsonPath('data.programSection', 'BSIT-2C');
});

it('locks the rule itself while any of its classes has a finalized term', function () {
    $other = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
    SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    $this->actingAs($this->professor);

    $this->getJson("/api/rules/{$this->rule->id}")->assertJsonPath('data.isLocked', true);
    expect(collect($this->getJson('/api/rules')->assertOk()->json('data'))->pluck('isLocked', 'id'))
        ->get($this->rule->id)->toBeTrue()
        ->get($other->id)->toBeFalse();
    $this->putJson("/api/rules/{$this->rule->id}", [
        'ruleName' => 'Changed', 'tags' => ['Undergraduate'], 'schools' => ['Any'],
        'criteria' => $this->rule->criteria, 'effectiveMultipliers' => $this->rule->effective_multipliers,
        'updatedAt' => $this->rule->fresh()->updated_at->toJSON(),
    ])->assertUnprocessable()->assertJsonValidationErrors(['rule' => GradeStatus::RULE_LOCKED]);
    $this->deleteJson("/api/rules/{$this->rule->id}", ['replacementRuleId' => $other->id])
        ->assertUnprocessable()->assertJsonValidationErrors(['rule' => GradeStatus::RULE_LOCKED]);
    expect($this->rule->fresh()->rule_name)->toBe($this->rule->rule_name);
});

// Every write a student can make to one term, each as [method, path, body].
dataset('student term writes', [
    'a score' => [fn (string $term) => ['put', "/enrolments/{$this->enrolment->id}/scores/".taskIn($term)->id, ['studentReportedScore' => '15']]],
    'an own task' => [fn (string $term) => ['post', "/enrolments/{$this->enrolment->id}/tasks", ['term' => $term, 'criterionKey' => 'AT', 'title' => 'Mine', 'maxScore' => 10]]],
    "a term's plan" => [fn (string $term) => ['patch', "/enrolments/{$this->enrolment->id}/terms/$term", ['desiredFinalGrade' => 80]]],
    'a question' => [fn (string $term) => ['post', "/enrolments/{$this->enrolment->id}/tasks/".taskIn($term)->id.'/questions', ['details' => 'Please check.']]],
]);

it("refuses a student's write to a finalized term, and allows it to an open one", function (Closure $write) {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'prelim');
    $before = termRows();

    $this->actingAs($this->student)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()->assertJsonPath('message', "Prelim is finalized, so it can't be changed.");
    expect(termRows())->toBe($before);

    [$method, $path, $body] = $write->call($this, 'midterm');
    $this->{$method.'Json'}('/api'.$path, $body)->assertSuccessful();
})->with('student term writes');

it('lets a student join and link after Prelim is finalized, keeping their own Prelim task', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    $newcomer = User::factory()->create();
    $ownClass = SchoolClass::factory()->create([
        'created_by' => $newcomer->id, 'subject_id' => $this->class->subject_id,
        'semester' => $this->class->semester, 'academic_year' => $this->class->academic_year,
    ]);
    $own = Enrolment::factory()->create(['school_class_id' => $ownClass->id, 'student_id' => $newcomer->id]);
    $kept = Task::factory()->create([
        'school_class_id' => $ownClass->id, 'enrolment_id' => $own->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'My quiz',
    ]);

    $this->actingAs($newcomer)->postJson('/api/enrolments/join', [
        'joinCode' => $this->class->join_code, 'linkEnrolmentId' => $own->id,
        'outcomes' => [['ownTaskId' => $kept->id, 'action' => 'keep']],
    ])->assertSuccessful();

    expect($kept->fresh())->school_class_id->toBe($this->class->id)->term->toBe('prelim');
});

it('keeps evidence until a year after the whole class is finalized, not its first term', function () {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    ScoreQuestionFile::factory()->create(['score_question_id' => questionIn('prelim')->id]);

    $this->travelTo('2027-06-01 02:00:00');
    termsAre(['midterm' => 'finalized', 'finals' => 'finalized']);
    // Prelim has been final for over a year, the class for half of one.
    $this->travelTo('2027-12-20 02:00:00');
    expect((new ScoreQuestionFile)->prunable()->count())->toBe(0);

    // Still within two years of the question, so it is the class's year that ends here.
    $this->travelTo('2028-06-02 02:00:00');
    expect((new ScoreQuestionFile)->prunable()->count())->toBe(1);
});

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
