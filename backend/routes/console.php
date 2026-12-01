<?php

use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\Checkpoints;
use App\Support\Qa\QaSite;
use App\Support\Qa\TaskList;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// The hosted database gets the seed data once, when it has no accounts yet
// (owner decision, 2026-11-30); later starts leave it as it is. Run by
// docker/start.sh on every start (T-JM-8).
Artisan::command('app:seed-if-empty', function () {
    if (User::query()->exists()) {
        $this->info('Accounts exist: the seed data is not loaded again.');

        return;
    }
    $this->call('db:seed', ['--force' => true]);
})->purpose('Load the seed data into a database with no accounts');

// Deletes activity log entries and deactivated student and parent accounts
// two years on (spec/data-model.md §5, SPEC.md §6). Where Laravel's scheduler
// runs, daily; Render's free plan has none, so docker/start.sh also prunes on
// every start.
Schedule::command('model:prune')->daily();

// QA (SPEC.md §2, docs/qa/README.md): test site and local only. Each command
// refuses to run when APP_ENV=production.

// Restores a tester's data to the checkpoint a task starts from, so they can do
// it again. The only way a tester's data is ever reset.
Artisan::command('qa:reset {tester : The tester\'s last name} {--from= : The task to start again from, for example QA-4} {--force : Reset without asking first}', function () {
    try {
        QaSite::ensureEnabled();
        $tester = QaTester::where('lastname', strtolower((string) $this->argument('tester')))->first()
            ?? throw new InvalidArgumentException("There is no QA tester \"{$this->argument('tester')}\".");
        $from = (string) $this->option('from');
        if ($from === '') {
            throw new InvalidArgumentException('Give the task to start from: --from=QA-n.');
        }
        $task = TaskList::find(TaskList::fromFile(), $from);
        if (! $this->option('force') && ! $this->confirm("Reset {$tester->lastname}'s data to the start of {$task['key']} ({$task['checkpoint']})?", true)) {
            return 1;
        }
        Checkpoints::restore($tester, $task['checkpoint']);
    } catch (InvalidArgumentException|RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }
    $this->info("{$tester->lastname} starts again from {$task['key']}: {$task['title']}.");

    return 0;
})->purpose("Restore a QA tester's data to the checkpoint a task starts from");
