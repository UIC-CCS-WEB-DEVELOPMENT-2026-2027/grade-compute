<?php

use App\Models\QaAssignment;
use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\Checkpoints;
use App\Support\Qa\QaProgress;
use App\Support\Qa\QaRoster;
use App\Support\Qa\QaSite;
use App\Support\Qa\TaskList;
use App\Support\Qa\TaskLoader;
use Database\Seeders\DemoRosterSeeder;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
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

// The demo roster (spec/data-model.md §5, T-JM-89): Prof. Maria Santos's CS301
// BSCS-3A with 40 made-up students, to try the class record with a full class.
// It only adds what is missing; --fresh makes it again. Run by docker/start.sh
// on every start, after the seed data; DatabaseSeeder never calls it.
Artisan::command('app:demo-roster {--fresh : Delete the demo class and the @demo.test accounts, then make them again}', function () {
    (new DemoRosterSeeder)->setContainer(app())->setCommand($this)
        ->__invoke(['fresh' => (bool) $this->option('fresh')]);
})->purpose("Add the demo roster to Prof. Maria Santos's account");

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
        DB::transaction(function () use ($tester, $task) {
            Checkpoints::restore($tester, $task['checkpoint']);
            QaProgress::restartFrom($tester, $task['key']);
        });
    } catch (InvalidArgumentException|RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }
    $this->info("{$tester->lastname} starts again from {$task['key']}: {$task['title']}.");

    return 0;
})->purpose("Restore a QA tester's data to the checkpoint a task starts from");

// Adds the demo roster's 40 made-up students, with Prelim scores, to a tester's
// first professor class (spec/data-model.md §5, T-JM-89). Run it again when a
// task needs them after a qa:reset, which deletes them.
Artisan::command('qa:roster {tester : The tester\'s last name}', function () {
    try {
        QaSite::ensureEnabled();
        $tester = QaTester::where('lastname', strtolower((string) $this->argument('tester')))->first()
            ?? throw new InvalidArgumentException("There is no QA tester \"{$this->argument('tester')}\".");
        $result = QaRoster::add($tester);
    } catch (InvalidArgumentException|RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }
    $class = $result['class']->loadMissing('subject');
    $this->info("Added {$result['added']} roster students to {$class->subject->subject_code} {$class->program_section}.");

    return 0;
})->purpose("Add 40 made-up students with Prelim scores to a QA tester's professor class");

// Loads docs/qa/TASKS.md into the database for the QA task panel (F25). Run it
// again whenever the task list changes.
Artisan::command('qa:tasks-load {path? : The task list, by default docs/qa/TASKS.md}', function () {
    try {
        $result = TaskLoader::load(TaskList::fromFile($this->argument('path')));
    } catch (InvalidArgumentException|RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }
    $this->info("Loaded {$result['loaded']} QA tasks.");
    if ($result['removed'] !== []) {
        $this->line('Removed: '.implode(', ', $result['removed']).'.');
    }
    if ($result['kept'] !== []) {
        $this->warn('No longer in the list but kept, because testers started them: '.implode(', ', $result['kept']).'.');
    }

    return 0;
})->purpose('Load the QA task list into the database');

// The owner's reading of QA progress (F25): each tester's tasks, whether they were
// done or skipped, whether the steps were used, and the feedback.
Artisan::command('qa:report {tester? : One tester\'s last name; every tester when left out}', function () {
    try {
        QaSite::ensureEnabled();
    } catch (RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }
    $testers = QaTester::query()
        ->when($this->argument('tester'), fn ($query, $lastname) => $query->where('lastname', strtolower($lastname)))
        ->with(['users', 'assignments' => fn ($query) => $query->with('task')->orderBy('created_at')->orderBy('id')])
        ->orderBy('lastname')
        ->get();
    if ($testers->isEmpty()) {
        $this->warn('No QA testers found.');

        return 0;
    }
    foreach ($testers as $tester) {
        $this->newLine();
        $this->info("{$tester->lastname} (".implode(', ', $tester->roles).')');
        $this->line('Accounts: '.($tester->users->pluck('email')->implode(', ') ?: 'none yet'));
        $this->table(
            ['Task', 'Status', 'Steps used', 'Asked', 'Finished', 'Feedback'],
            $tester->assignments->map(fn (QaAssignment $assignment) => [
                "{$assignment->task->key} {$assignment->task->title}",
                $assignment->status,
                $assignment->steps_shown_at === null ? 'no' : 'yes',
                $assignment->created_at?->toDateTimeString(),
                $assignment->finished_at?->toDateTimeString() ?? '',
                $assignment->feedback ?? '',
            ])->all(),
        );
    }

    return 0;
})->purpose("Show every QA tester's progress and feedback");
