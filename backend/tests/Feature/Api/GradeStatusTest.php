<?php

// A class's final grades (spec/roles/professor.md §15, spec/api.md §5.10,
// T-JM-120): entering scores, under review, finalized, moved only by the
// class's professor; a finalized class can't be changed until it's reopened.
// The class here has one grading period, so its one term is the whole class
// (TermGradeStatusTest.php has the classes with three).

use App\Models\ClassSession;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\GradeStatusChange;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Support\ClassMembership;
use App\Support\GradeStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpKernel\Exception\HttpException;

uses(RefreshDatabase::class);

const GRADES_CLOSED = 'The grades of this class are finalized. Reopen them to make changes.';
const GRADES_MOVED = "This class's grades have already moved on.";

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Santos']);
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => $this->rule->id,
        'grading_periods' => 'whole-course',
        'attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6],
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
    $this->student = User::factory()->create();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

/** Gives the class the three terms, where one period isn't enough. */
function threeTerms(): void
{
    test()->class->update(['grading_periods' => 'prelim-midterm-finals']);
}

/** Puts the class in this status, as if it had been moved there. */
function gradesAre(string $status): void
{
    test()->class->forceFill([
        'grade_status' => $status,
        'released_at' => $status === 'entering' ? null : now(),
        'finalized_at' => $status === 'finalized' ? now() : null,
    ])->save();
}

/** The professor presses the term's Release, Finalize or Reopen. */
function moveGrades(string $move, array $body = [])
{
    return test()->actingAs(test()->professor)->postJson('/api/classes/'.test()->class->id."/grades/prelim/$move", $body);
}

it('starts with a class entering scores', function () {
    threeTerms();

    $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/grades")->assertOk()
        ->assertExactJson(['data' => [
            'status' => 'entering',
            'releasedAt' => null,
            'reviewUntil' => null,
            'finalizedAt' => null,
            'missingScores' => [['taskId' => $this->task->id, 'title' => 'Quiz 1', 'term' => 'prelim', 'count' => 1]],
            'history' => [],
            'unacknowledgedQuestions' => 0,
            'unansweredQuestions' => 0,
            'terms' => array_map(fn (string $term) => [
                'term' => $term,
                'status' => 'entering',
                'releasedAt' => null,
                'reviewUntil' => null,
                'finalizedAt' => null,
                'missingScores' => $term === 'prelim'
                    ? [['taskId' => $this->task->id, 'title' => 'Quiz 1', 'term' => 'prelim', 'count' => 1]]
                    : [],
                'hasScores' => false,
                'unacknowledgedQuestions' => 0,
                'unansweredQuestions' => 0,
            ], Task::TERMS),
        ]]);
    $this->getJson("/api/classes/{$this->class->id}")->assertJsonPath('data.gradeStatus', 'entering');
});

it('is released, finalized and reopened, each with its time and its history', function () {
    moveGrades('release', ['reviewUntil' => '2026-12-15'])->assertOk()
        ->assertJsonPath('data.status', 'under_review')
        ->assertJsonPath('data.releasedAt', '2026-12-10T02:00:00.000000Z')
        ->assertJsonPath('data.reviewUntil', '2026-12-15')
        ->assertJsonPath('data.finalizedAt', null);

    $this->travelTo('2026-12-12 02:00:00');
    moveGrades('finalize')->assertOk()
        ->assertJsonPath('data.status', 'finalized')
        ->assertJsonPath('data.finalizedAt', '2026-12-12T02:00:00.000000Z');
    $this->getJson("/api/classes/{$this->class->id}")->assertJsonPath('data.gradeStatus', 'finalized');

    $this->travelTo('2026-12-13 02:00:00');
    moveGrades('reopen', ['reason' => '  Lab 6 was graded twice.  '])->assertOk()
        ->assertJsonPath('data.status', 'under_review')
        ->assertJsonPath('data.releasedAt', '2026-12-10T02:00:00.000000Z')
        ->assertJsonPath('data.finalizedAt', null)
        ->assertJsonPath('data.reviewUntil', null)
        ->assertJsonPath('data.history.0', [
            'term' => 'prelim',
            'from' => 'finalized',
            'to' => 'under_review',
            'reason' => 'Lab 6 was graded twice.',
            'changedBy' => 'Prof. Santos',
            'changedAt' => '2026-12-13T02:00:00.000000Z',
        ])
        ->assertJsonPath('data.history.1.to', 'finalized')
        ->assertJsonPath('data.history.2.to', 'under_review')
        ->assertJsonCount(3, 'data.history');
});

it('has no move without a term', function (string $status, string $move) {
    gradesAre($status);

    $this->actingAs($this->professor)
        ->postJson("/api/classes/{$this->class->id}/grades/$move", ['reason' => 'A mistake.'])->assertNotFound();

    expect($this->class->fresh()->grade_status)->toBe($status)->and(GradeStatusChange::count())->toBe(0);
})->with([['entering', 'release'], ['under_review', 'finalize'], ['finalized', 'reopen']]);

it("can't be moved without naming a term", function () {
    expect(fn () => GradeStatus::release($this->class, $this->professor, null))->toThrow(ArgumentCountError::class)
        ->and(fn () => GradeStatus::finalize($this->class, $this->professor))->toThrow(ArgumentCountError::class)
        ->and(fn () => GradeStatus::reopen($this->class, $this->professor, 'A mistake.'))->toThrow(ArgumentCountError::class);
});

it('refuses every other move, and writes nothing', function (string $status, string $move) {
    gradesAre($status);

    moveGrades($move, $move === 'reopen' ? ['reason' => 'A mistake.'] : [])
        ->assertConflict()->assertJsonPath('message', GRADES_MOVED);

    expect($this->class->fresh()->grade_status)->toBe($status)->and(GradeStatusChange::count())->toBe(0);
})->with([
    ['entering', 'finalize'], ['entering', 'reopen'],
    ['under_review', 'release'], ['under_review', 'reopen'],
    ['finalized', 'release'], ['finalized', 'finalize'],
]);

it('needs a reason to reopen', function (mixed $reason, string $message) {
    gradesAre('finalized');

    moveGrades('reopen', ['reason' => $reason])->assertUnprocessable()->assertJsonValidationErrors(['reason' => $message]);

    expect($this->class->fresh()->grade_status)->toBe('finalized');
})->with([
    'none' => [null, 'Give the reason. Your students see it.'],
    'only spaces' => ['   ', 'Give the reason. Your students see it.'],
    'too long' => [str_repeat('a', 201), 'Use 200 characters or fewer.'],
]);

it("takes a review date from today on, in Manila's day", function () {
    // 01:00 on the 11th in Manila, still the 10th in UTC.
    $this->travelTo('2026-12-10 17:00:00');

    moveGrades('release', ['reviewUntil' => '2026-12-10'])
        ->assertJsonValidationErrors(['reviewUntil' => 'Choose today or a later date.']);
    moveGrades('release', ['reviewUntil' => 'soon'])
        ->assertJsonValidationErrors(['reviewUntil' => 'Choose today or a later date.']);
    moveGrades('release', ['reviewUntil' => '2026-12-11'])->assertOk()->assertJsonPath('data.reviewUntil', '2026-12-11');
});

it("is only the class's professor's", function () {
    foreach ([['getJson', ''], ['postJson', '/prelim/release'], ['postJson', '/prelim/finalize'], ['postJson', '/prelim/reopen']] as [$call, $path]) {
        $this->actingAs(User::factory()->professor()->create())
            ->{$call}("/api/classes/{$this->class->id}/grades$path", ['reason' => 'Mine now.'])->assertNotFound();
        $this->actingAs($this->student)->{$call}("/api/classes/{$this->class->id}/grades$path")->assertForbidden();
    }
    expect(GradeStatusChange::count())->toBe(0);
});

it('counts the students with no official score, for each task that counts', function () {
    threeTerms();
    $second = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
    Score::factory()->create(['task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 15]);
    // Only the student's own score: still missing.
    Score::factory()->create(['task_id' => $this->task->id, 'enrolment_id' => $second->id, 'official_score' => null, 'student_reported_score' => 12]);
    $exam = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'finals', 'criterion_key' => 'AT', 'title' => 'Finals Exam']);
    $full = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'midterm', 'criterion_key' => 'AT']);
    foreach ([$this->enrolment, $second] as $enrolment) {
        Score::factory()->create(['task_id' => $full->id, 'enrolment_id' => $enrolment->id, 'official_score' => 0]);
    }
    Task::factory()->create(['school_class_id' => $this->class->id, 'enrolment_id' => $second->id, 'criterion_key' => 'AT']);
    Task::factory()->create(['school_class_id' => $this->class->id, 'criterion_key' => 'gone']);

    $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/grades")
        ->assertJsonPath('data.missingScores', [
            ['taskId' => $this->task->id, 'title' => 'Quiz 1', 'term' => 'prelim', 'count' => 1],
            ['taskId' => $exam->id, 'title' => 'Finals Exam', 'term' => 'finals', 'count' => 2],
        ]);
});

// Every write a professor can make to a class, each as [method, path, body].
dataset('class writes', [
    'the settings' => [fn () => ['patch', "/classes/{$this->class->id}", ['units' => 5, 'updatedAt' => $this->class->fresh()->updated_at->toJSON()]]],
    'deleting the class' => [fn () => ['delete', "/classes/{$this->class->id}", []]],
    'a new join code' => [fn () => ['post', "/classes/{$this->class->id}/join-code", []]],
    'no join code' => [fn () => ['delete', "/classes/{$this->class->id}/join-code", []]],
    'new invitations' => [fn () => ['post', "/classes/{$this->class->id}/invitations", ['emails' => ['new@student.edu']]]],
    'an invitation less' => [fn () => ['delete', "/classes/{$this->class->id}/invitations/{$this->class->invitations()->create(['email' => 'a@student.edu'])->id}", []]],
    'no invitations' => [fn () => ['delete', "/classes/{$this->class->id}/invitations", []]],
    'a former student allowed back' => [function () {
        $former = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
        ClassMembership::end($former, 'professor');

        return ['post', "/classes/{$this->class->id}/former-students/{$former->student_id}/allow", []];
    }],
    'a student less' => [fn () => ['delete', "/classes/{$this->class->id}/students/{$this->student->id}", []]],
    'a new task' => [fn () => ['post', "/classes/{$this->class->id}/tasks", ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz 2', 'maxScore' => 10]]],
    'a changed task' => [fn () => ['patch', "/tasks/{$this->task->id}", ['title' => 'Quiz One', 'updatedAt' => $this->task->fresh()->updated_at->toJSON()]]],
    'a task less' => [fn () => ['delete', "/tasks/{$this->task->id}", []]],
    'official scores' => [fn () => ['put', "/classes/{$this->class->id}/official-scores", ['entries' => [
        ['taskId' => $this->task->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '15', 'updatedAt' => null],
    ]]]],
    'the record' => [fn () => ['put', "/classes/{$this->class->id}/record", ['tasks' => [], 'scores' => [
        ['taskId' => $this->task->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '15', 'updatedAt' => null],
    ]]]],
    'a new session' => [fn () => ['post', "/classes/{$this->class->id}/sessions", ['heldOn' => '2026-12-09', 'term' => 'prelim']]],
    'a session less' => [fn () => ['delete', '/class-sessions/'.ClassSession::firstOrFail()->id, []]],
    'attendance marks' => [fn () => ['put', '/class-sessions/'.ClassSession::firstOrFail()->id.'/marks', ['marks' => [
        ['enrolmentId' => $this->enrolment->id, 'status' => 'late'],
    ]]]],
]);

/** Every row a professor's write could touch. */
function classRows(): array
{
    return array_map(
        fn (string $table) => DB::table($table)->orderBy('id')->get()->toJson(),
        ['school_classes', 'enrolments', 'class_invitations', 'tasks', 'scores', 'score_changes', 'class_sessions', 'attendance_marks'],
    );
}

it('refuses every change to a finalized class', function (Closure $write) {
    $this->class->sessions()->create(['held_on' => '2026-12-08', 'term' => 'prelim']);
    gradesAre('finalized');
    [$method, $path, $body] = $write->call($this);
    $before = classRows();

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()->assertJsonPath('message', GRADES_CLOSED);

    expect(classRows())->toBe($before);
})->with('class writes');

it('allows them under review', function (Closure $write) {
    $this->class->sessions()->create(['held_on' => '2026-12-08', 'term' => 'prelim']);
    gradesAre('under_review');
    [$method, $path, $body] = $write->call($this);
    $response = $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body);

    // A class with students can't be deleted, whatever its grades' status.
    $path === "/classes/{$this->class->id}" && $method === 'delete'
        ? $response->assertUnprocessable()
        : $response->assertSuccessful();
})->with('class writes');

it('covers every professor write route', function () {
    $writes = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => array_intersect($route->methods(), ['POST', 'PUT', 'PATCH', 'DELETE']) !== [])
        ->filter(fn ($route) => in_array('role:professor', $route->gatherMiddleware(), true))
        ->filter(fn ($route) => preg_match('/\{(class|task|session)\}/', $route->uri()) === 1)
        ->reject(fn ($route) => str_contains($route->uri(), '/grades/'));

    expect($writes)->toHaveCount(17);
    foreach ($writes as $route) {
        expect($route->gatherMiddleware())->toContain('grades.open');
    }
});

it('still hides a finalized class from other professors, and lets its own read it', function () {
    gradesAre('finalized');

    $this->actingAs(User::factory()->professor()->create())
        ->postJson("/api/classes/{$this->class->id}/join-code")->assertNotFound();
    foreach (['', '/students', '/former-students', '/invitations', '/attendance', '/score-changes', '/grades'] as $path) {
        $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}$path")->assertOk();
    }
});

it('stops a save that was on its way when the class was finalized', function () {
    // The request's own copy of the class was read before.
    $loaded = SchoolClass::find($this->class->id);
    gradesAre('finalized');

    expect(fn () => GradeStatus::ensureOpen($loaded))
        ->toThrow(HttpException::class, GRADES_CLOSED);
});

it('refuses a change already past the first check when the class was finalized', function (Closure $write) {
    $this->class->sessions()->create(['held_on' => '2026-12-08', 'term' => 'prelim']);
    gradesAre('under_review');
    [$method, $path, $body] = $write->call($this);
    // The policy runs after the route's check: another tab finalizes just then.
    $before = null;
    Gate::before(function () use (&$before) {
        if ($before === null) {
            DB::table('school_classes')->where('id', $this->class->id)->update(['grade_status' => 'finalized']);
            $before = classRows();
        }
    });

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()->assertJsonPath('message', GRADES_CLOSED);

    expect($before)->not->toBeNull()->and(classRows())->toBe($before);
})->with('class writes');

it("can't be joined once finalized, nor shown by its code", function () {
    $newcomer = User::factory()->create();
    gradesAre('under_review');
    $this->actingAs($newcomer)->getJson("/api/classes/join/{$this->class->join_code}")->assertOk();

    gradesAre('finalized');
    $message = "The grades of this class are finalized, so it can't be joined.";
    $this->getJson("/api/classes/join/{$this->class->join_code}")->assertForbidden()->assertJsonPath('message', $message);
    $this->postJson('/api/enrolments/join', ['joinCode' => $this->class->join_code])->assertForbidden()->assertJsonPath('message', $message);

    expect(Enrolment::where('student_id', $newcomer->id)->count())->toBe(0);
});

it('locks the rule a finalized class uses, for every class that shares it', function () {
    SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    $other = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
    $edit = fn () => [
        'ruleName' => 'Changed', 'tags' => ['Undergraduate'], 'schools' => ['Any'],
        'criteria' => $this->rule->criteria, 'effectiveMultipliers' => $this->rule->effective_multipliers,
        'updatedAt' => $this->rule->fresh()->updated_at->toJSON(),
    ];
    $message = 'A finalized class uses this rule. Duplicate it to make changes.';
    gradesAre('finalized');

    $this->actingAs($this->professor)->getJson("/api/rules/{$this->rule->id}")->assertJsonPath('data.isLocked', true);
    $this->getJson("/api/rules/{$other->id}")->assertJsonPath('data.isLocked', false);
    $this->putJson("/api/rules/{$this->rule->id}", $edit())->assertUnprocessable()->assertJsonValidationErrors(['rule' => $message]);
    $this->deleteJson("/api/rules/{$this->rule->id}", ['replacementRuleId' => $other->id])
        ->assertUnprocessable()->assertJsonValidationErrors(['rule' => $message]);
    $this->postJson("/api/rules/{$this->rule->id}/duplicate")->assertCreated()->assertJsonPath('data.isLocked', false);
    expect($this->rule->fresh()->rule_name)->toBe($this->rule->rule_name);

    moveGrades('reopen', ['reason' => 'A mistake.'])->assertOk();
    $this->getJson("/api/rules/{$this->rule->id}")->assertJsonPath('data.isLocked', false);
    $this->putJson("/api/rules/{$this->rule->id}", $edit())->assertOk()->assertJsonPath('data.ruleName', 'Changed');
});
