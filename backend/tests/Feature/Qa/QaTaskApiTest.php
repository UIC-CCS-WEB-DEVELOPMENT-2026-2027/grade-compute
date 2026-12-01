<?php

// The QA task panel's routes (F25, spec/api.md §5.9): one open task at a time, in
// order; steps recorded when shown; Done and Skip need words; progress belongs to
// the tester; the expected result never reaches the browser; 404 in production
// and for accounts that aren't a tester's.

use App\Models\QaAssignment;
use App\Models\QaTask;
use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function qaTaskRow(int $position, array $roles = ['student']): QaTask
{
    return QaTask::create([
        'key' => "QA-$position",
        'position' => $position,
        'title' => "Task $position",
        'goal' => "Reach goal $position.",
        'steps' => ["Step one of $position.", "Step two of $position."],
        'roles' => $roles,
        'checkpoint' => 'start',
        'expected' => "SECRET expected result $position",
    ]);
}

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student', 'parent']]);
    $this->student = User::factory()->create(['email' => QaSite::email('reyes', 'student'), 'role' => 'student']);
    qaTaskRow(1);
    qaTaskRow(2, ['student', 'professor']);
    qaTaskRow(3, ['parent']);
});

it('starts with no task open and counts the tasks the tester can do', function () {
    $this->actingAs($this->student)->getJson('/api/qa/task')
        ->assertOk()
        ->assertExactJson(['data' => ['task' => null, 'remaining' => 2]]);
});

it('opens the next task in order, passing over roles the tester does not test', function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next')
        ->assertOk()
        ->assertExactJson(['data' => [
            'task' => ['key' => 'QA-1', 'title' => 'Task 1', 'goal' => 'Reach goal 1.', 'roles' => ['student'], 'stepsShown' => false],
            'remaining' => 2,
        ]]);

    $this->postJson('/api/qa/task/done', ['feedback' => 'Fine.'])->assertOk();

    $this->postJson('/api/qa/task/next')->assertOk()->assertJsonPath('data.task.key', 'QA-3');
});

it('keeps one task open at a time', function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next')->assertOk();

    $this->postJson('/api/qa/task/next')
        ->assertStatus(409)
        ->assertJsonPath('message', 'Finish or skip your current task first.');

    expect(QaAssignment::count())->toBe(1);
});

it('shows the steps only when asked, and records the first time', function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next')->assertJsonMissingPath('data.task.steps');

    $this->postJson('/api/qa/task/steps')
        ->assertOk()
        ->assertJsonPath('data.task.stepsShown', true)
        ->assertJsonPath('data.task.steps', ['Step one of 1.', 'Step two of 1.']);
    $first = QaAssignment::sole()->steps_shown_at;

    $this->travel(5)->minutes();
    $this->postJson('/api/qa/task/steps')->assertOk();
    $this->getJson('/api/qa/task')->assertJsonPath('data.task.steps.0', 'Step one of 1.');

    expect(QaAssignment::sole()->steps_shown_at->equalTo($first))->toBeTrue();
});

it('needs typed feedback to finish a task', function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next');

    $this->postJson('/api/qa/task/done', ['feedback' => '   '])
        ->assertUnprocessable()
        ->assertJsonPath('errors.feedback.0', 'Tell us what was hard, confusing or missing.');

    $this->postJson('/api/qa/task/done', ['feedback' => '  The target was hard to find.  '])
        ->assertOk()
        ->assertExactJson(['data' => ['task' => null, 'remaining' => 1]]);

    $assignment = QaAssignment::sole();
    expect($assignment->status)->toBe('done')
        ->and($assignment->feedback)->toBe('The target was hard to find.')
        ->and($assignment->finished_at)->not->toBeNull();
});

it('needs a reason to skip a task', function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next');

    $this->postJson('/api/qa/task/skip', [])
        ->assertUnprocessable()
        ->assertJsonPath('errors.reason.0', "Tell us why you're skipping this task.");
    $this->postJson('/api/qa/task/skip', ['reason' => str_repeat('a', 2001)])->assertUnprocessable();

    $this->postJson('/api/qa/task/skip', ['reason' => 'No time today.'])->assertOk();

    expect(QaAssignment::sole()->only('status', 'feedback'))->toBe(['status' => 'skipped', 'feedback' => 'No time today.']);
});

it('answers 409 to steps, done and skip with no task open', function (string $path, array $body) {
    $this->actingAs($this->student)->postJson($path, $body)
        ->assertStatus(409)
        ->assertJsonPath('message', 'Ask for a task first.');
})->with([
    'steps' => ['/api/qa/task/steps', []],
    'done' => ['/api/qa/task/done', ['feedback' => 'x']],
    'skip' => ['/api/qa/task/skip', ['reason' => 'x']],
]);

it("shows the same task to every one of the tester's accounts", function () {
    $this->actingAs($this->student)->postJson('/api/qa/task/next');
    $this->postJson('/api/qa/task/steps');
    $parent = User::factory()->create(['email' => QaSite::email('reyes', 'parent'), 'role' => 'parent']);

    $this->actingAs($parent)->getJson('/api/qa/task')
        ->assertOk()
        ->assertJsonPath('data.task.key', 'QA-1')
        ->assertJsonPath('data.task.stepsShown', true);
});

it('says when every task is done', function () {
    $this->actingAs($this->student);
    foreach ([1, 3] as $ignored) {
        $this->postJson('/api/qa/task/next');
        $this->postJson('/api/qa/task/done', ['feedback' => 'ok']);
    }

    $this->postJson('/api/qa/task/next')
        ->assertOk()
        ->assertExactJson(['data' => ['task' => null, 'remaining' => 0]]);
});

it('never sends the expected result', function () {
    $this->actingAs($this->student);
    foreach (['getJson' => '/api/qa/task', 'postJson' => '/api/qa/task/next'] as $method => $path) {
        expect($this->$method($path)->getContent())->not->toContain('SECRET')->not->toContain('expected');
    }
    expect($this->postJson('/api/qa/task/steps')->getContent())->not->toContain('SECRET');
});

it('answers 404 to an account that is not a tester\'s', function (string $method, string $path) {
    $this->actingAs(User::factory()->create(['role' => 'student']))->json($method, $path)->assertNotFound();
})->with([
    ['GET', '/api/qa/task'],
    ['POST', '/api/qa/task/next'],
    ['POST', '/api/qa/task/steps'],
    ['POST', '/api/qa/task/done'],
    ['POST', '/api/qa/task/skip'],
]);

it('answers 404 to every QA route in production, even for a tester', function (string $method, string $path) {
    app()->detectEnvironment(fn () => 'production');
    // In production the test request would also need a CSRF token; this checks the QA guard.
    $this->withoutMiddleware(ValidateCsrfToken::class);

    $this->actingAs($this->student)->json($method, $path, ['feedback' => 'x', 'reason' => 'x'])->assertNotFound();

    expect(QaAssignment::count())->toBe(0);
})->with([
    ['GET', '/api/qa/task'],
    ['POST', '/api/qa/task/next'],
    ['POST', '/api/qa/task/steps'],
    ['POST', '/api/qa/task/done'],
    ['POST', '/api/qa/task/skip'],
]);

it('needs a signed-in account', function () {
    $this->getJson('/api/qa/task')->assertUnauthorized();
});
