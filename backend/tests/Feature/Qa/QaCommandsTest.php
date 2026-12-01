<?php

// qa:tasks-load and qa:report (F25, spec/data-model.md §5), and what qa:reset does
// to progress. Each refuses to run in production.

use App\Models\QaAssignment;
use App\Models\QaTask;
use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/** A task list file with these keys, in this order, each starting from `start`. */
function qaListFile(array $keys, string $titlePrefix = 'Task'): string
{
    $markdown = '';
    foreach ($keys as $key) {
        $markdown .= "## $key · $titlePrefix $key\n\n- Roles: student\n- Starts from: start\n\n"
            ."### Goal\n\nGoal of $key.\n\n### Steps\n\n1. Do $key.\n\n### Expected result\n\nExpected of $key.\n\n";
    }
    $path = tempnam(sys_get_temp_dir(), 'qa-list');
    file_put_contents($path, $markdown);

    return $path;
}

beforeEach(fn () => $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student']]));

describe('qa:tasks-load', function () {
    it('loads every task with its fields', function () {
        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1', 'QA-2'])])
            ->expectsOutput('Loaded 2 QA tasks.')
            ->assertSuccessful();

        expect(QaTask::orderBy('position')->get()->map->only('key', 'position', 'title', 'goal', 'steps', 'roles', 'checkpoint', 'expected')->all())
            ->toBe([
                ['key' => 'QA-1', 'position' => 1, 'title' => 'Task QA-1', 'goal' => 'Goal of QA-1.', 'steps' => ['Do QA-1.'], 'roles' => ['student'], 'checkpoint' => 'start', 'expected' => 'Expected of QA-1.'],
                ['key' => 'QA-2', 'position' => 2, 'title' => 'Task QA-2', 'goal' => 'Goal of QA-2.', 'steps' => ['Do QA-2.'], 'roles' => ['student'], 'checkpoint' => 'start', 'expected' => 'Expected of QA-2.'],
            ]);
    });

    it("loads a task's parts and whether it opens the next day", function () {
        $path = tempnam(sys_get_temp_dir(), 'qa-list');
        file_put_contents($path, "## QA-1 · Linked\n\n- Roles: student, parent\n- Starts from: start\n- Opens: the next day\n\n"
            ."### Goal\n\nLinked.\n\n### Parts\n\n1. As your parent: ask.\n2. As your student: allow.\n\n"
            ."### Steps\n\n1. Ask.\n\n### Expected result\n\nLinked.\n");

        $this->artisan('qa:tasks-load', ['path' => $path])->assertSuccessful();

        expect(QaTask::sole()->only('parts', 'opens_next_day'))->toBe([
            'parts' => [['role' => 'parent', 'text' => 'Ask.'], ['role' => 'student', 'text' => 'Allow.']],
            'opens_next_day' => true,
        ]);
    });

    it('updates tasks by key and keeps their progress, in a new order', function () {
        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1', 'QA-2'])])->assertSuccessful();
        $assignment = $this->tester->assignments()->create(['qa_task_id' => QaTask::firstWhere('key', 'QA-1')->id, 'status' => 'open']);

        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-2', 'QA-1'], 'Renamed')])->assertSuccessful();

        expect(QaTask::orderBy('position')->pluck('title', 'key')->all())->toBe(['QA-2' => 'Renamed QA-2', 'QA-1' => 'Renamed QA-1'])
            ->and($assignment->fresh()->task->key)->toBe('QA-1');
    });

    it('removes a task no longer listed, unless a tester started it', function () {
        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1', 'QA-2', 'QA-3'])])->assertSuccessful();
        $this->tester->assignments()->create(['qa_task_id' => QaTask::firstWhere('key', 'QA-2')->id, 'status' => 'done', 'feedback' => 'ok']);

        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1'])])
            ->expectsOutput('Removed: QA-3.')
            ->expectsOutputToContain('kept, because testers started them: QA-2')
            ->assertSuccessful();

        expect(QaTask::orderBy('position')->pluck('position', 'key')->all())->toBe(['QA-1' => 1, 'QA-2' => 2])
            ->and(QaAssignment::sole()->feedback)->toBe('ok');
    });

    it('refuses a broken list and changes nothing', function () {
        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1'])])->assertSuccessful();
        $broken = tempnam(sys_get_temp_dir(), 'qa-list');
        file_put_contents($broken, "## QA-1 · Broken\n\n- Roles: student\n");

        $this->artisan('qa:tasks-load', ['path' => $broken])->expectsOutputToContain('Starts from')->assertFailed();

        expect(QaTask::sole()->title)->toBe('Task QA-1');
    });

    it('reads docs/qa/TASKS.md by default', function () {
        $this->artisan('qa:tasks-load')->assertSuccessful();

        expect(QaTask::orderBy('position')->first()->key)->toBe('QA-1')
            ->and(QaTask::count())->toBeGreaterThan(10);
    });

    it('refuses to run when APP_ENV=production', function () {
        app()->detectEnvironment(fn () => 'production');

        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1'])])
            ->expectsOutputToContain(QaSite::REFUSED)
            ->assertFailed();

        expect(QaTask::count())->toBe(0);
    });
});

describe('qa:report', function () {
    it("shows each tester's accounts, tasks, step use and feedback", function () {
        $this->artisan('qa:tasks-load', ['path' => qaListFile(['QA-1', 'QA-2'])])->assertSuccessful();
        User::factory()->create(['email' => QaSite::email('reyes', 'student'), 'role' => 'student']);
        $this->tester->assignments()->create([
            'qa_task_id' => QaTask::firstWhere('key', 'QA-1')->id,
            'status' => 'done',
            'steps_shown_at' => now(),
            'feedback' => 'The rule editor was confusing.',
            'finished_at' => now(),
        ]);
        $this->tester->assignments()->create(['qa_task_id' => QaTask::firstWhere('key', 'QA-2')->id, 'status' => 'open']);

        $this->artisan('qa:report')
            ->expectsOutputToContain('reyes (student)')
            ->expectsOutputToContain('Accounts: reyes.student@qa.test')
            ->expectsOutputToContain('The rule editor was confusing.')
            ->assertSuccessful();
    });

    it('says when there are no testers', function () {
        $this->artisan('qa:report', ['tester' => 'santos'])->expectsOutput('No QA testers found.')->assertSuccessful();
    });

    it('refuses to run when APP_ENV=production', function () {
        app()->detectEnvironment(fn () => 'production');

        $this->artisan('qa:report')->expectsOutputToContain(QaSite::REFUSED)->assertFailed();
    });
});

describe('qa:reset and progress', function () {
    it('makes the chosen task the next one again, and keeps the earlier ones', function () {
        $this->seed();
        $file = qaListFile(['QA-1', 'QA-2', 'QA-3']);
        config(['qa.tasks_file' => $file]);
        $this->artisan('qa:tasks-load')->assertSuccessful();
        User::factory()->create(['email' => QaSite::email('reyes', 'student'), 'role' => 'student']);
        foreach (['QA-1' => 'done', 'QA-2' => 'skipped', 'QA-3' => 'open'] as $key => $status) {
            $this->tester->assignments()->create(['qa_task_id' => QaTask::firstWhere('key', $key)->id, 'status' => $status]);
        }

        // Every task here starts from `start`, which keeps the administrator only.
        $this->artisan('qa:reset', ['tester' => 'reyes', '--from' => 'QA-2', '--force' => true])->assertSuccessful();

        expect($this->tester->assignments()->with('task')->get()->map(fn ($assignment) => $assignment->task->key)->all())
            ->toBe(['QA-1']);
    });
});
