<?php

use App\Http\Requests\Auth\RegisterRequest;
use App\Models\ComputationRule;
use App\Models\QaAssignment;
use App\Models\QaTester;
use App\Models\Subject;
use App\Models\User;
use App\Support\AccountActions;
use App\Support\AuditTrail;
use App\Support\Qa\Checkpoints;
use App\Support\Qa\QaProgress;
use App\Support\Qa\QaRoster;
use App\Support\Qa\QaSite;
use App\Support\Qa\TaskList;
use App\Support\Qa\TaskLoader;
use App\Support\SavedRules;
use App\Support\WeeklyEmail;
use Database\Seeders\DemoRosterSeeder;
use Illuminate\Console\Command;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Validator;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Hosted, the API answers only what came through Vercel (spec/api.md §3), which it
// can't tell without the secret Vercel sends. Run first by docker/start.sh, so a
// missing secret stops the start instead of leaving the API open.
Artisan::command('app:check-hosting', function () {
    if (! app()->environment('production', 'staging') || trim((string) config('services.vercel.origin_secret')) !== '') {
        return 0;
    }
    $this->error('ORIGIN_SECRET is not set, so the API does not start. See docs/qa/SETUP.md, section 9.');

    return 1;
})->purpose('Stop a hosted start that has no ORIGIN_SECRET');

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

// Account recovery and subject fixes (SPEC.md §6, Server commands, T-JM-114): what
// no role can do in the app. Each says which database it is about to change, asks
// first (--force skips that), and writes the activity log. Run against production as
// docs/DEVELOPER_GUIDE.md §2 describes.

// The account with this email, or null after saying there is none.
$findAccount = function (Command $command): ?User {
    $user = User::where('email', strtolower(trim((string) $command->argument('email'))))->first();
    if ($user === null) {
        $command->error('No account uses this email.');
    }

    return $user;
};

// Whether to go on: --force, or a yes.
$confirmed = function (Command $command, string $question): bool {
    $go = $command->option('force')
        || $command->confirm($question.' in the database '.DB::connection()->getDatabaseName().'?');
    if (! $go) {
        $command->line('Nothing was changed.');
    }

    return $go;
};

Artisan::command('account:deactivate {email} {--force : Deactivate without asking first}', function () use ($findAccount, $confirmed) {
    if (! $user = $findAccount($this)) {
        return 1;
    }
    if ($user->status === 'deactivated') {
        $this->info("{$user->name} ({$user->email}) is already deactivated.");

        return 0;
    }
    if (! $confirmed($this, "Deactivate {$user->name} ({$user->email}, {$user->role})")) {
        return 1;
    }
    DB::transaction(function () use ($user) {
        AccountActions::deactivate($user);
        AuditTrail::command('user.deactivated', $user, "Deactivated the account of {$user->name} ({$user->email}).");
    });
    $this->info("{$user->name} ({$user->email}) is deactivated.");

    return 0;
})->purpose('Deactivate an account and sign it out');

Artisan::command('account:reactivate {email} {--force : Reactivate without asking first}', function () use ($findAccount, $confirmed) {
    if (! $user = $findAccount($this)) {
        return 1;
    }
    if ($user->status === 'active') {
        $this->info("{$user->name} ({$user->email}) is already active.");

        return 0;
    }
    if (! $confirmed($this, "Reactivate {$user->name} ({$user->email}, {$user->role})")) {
        return 1;
    }
    DB::transaction(function () use ($user) {
        AccountActions::reactivate($user);
        AuditTrail::command('user.reactivated', $user, "Reactivated the account of {$user->name} ({$user->email}).");
    });
    $this->info("{$user->name} ({$user->email}) can sign in again.");

    return 0;
})->purpose('Let a deactivated account sign in again');

// The password is typed twice, hidden, and never shown or logged.
Artisan::command('account:temporary-password {email}', function () use ($findAccount) {
    if (! $user = $findAccount($this)) {
        return 1;
    }
    $this->line("A temporary password for {$user->name} ({$user->email}, {$user->role}) in the database ".DB::connection()->getDatabaseName().'.');
    $input = [
        'password' => $this->secret('Temporary password'),
        'passwordConfirmation' => $this->secret('The same password again'),
    ];
    $check = Validator::make($input, RegisterRequest::passwordRules(), RegisterRequest::passwordMessages());
    if ($check->fails()) {
        $this->error($check->errors()->first());

        return 1;
    }
    DB::transaction(function () use ($user, $input) {
        AccountActions::setTemporaryPassword($user, $input['password']);
        AuditTrail::command('user.temporary_password', $user, "Set a temporary password for {$user->name} ({$user->email}).");
    });
    $this->info("Saved. {$user->name} must choose a new password at the next sign-in.");

    return 0;
})->purpose('Set a temporary password the account must change when it signs in');

// The present code and name say which subject: one code can have several names.
Artisan::command('subject:rename {code} {name} {--new-code= : The right code} {--new-name= : The right name} {--force : Rename without asking first}', function () use ($confirmed) {
    $find = fn (string $code, string $name) => Subject::where('subject_code', $code)->get()
        ->first(fn (Subject $subject) => mb_strtolower($subject->subject_name) === mb_strtolower($name));
    $fail = function (string $message): int {
        $this->error($message);

        return 1;
    };

    $subject = $find(strtoupper(trim($this->argument('code'))), trim($this->argument('name')));
    $newCode = strtoupper(trim((string) $this->option('new-code')));
    $newName = trim((string) $this->option('new-name'));
    if ($subject === null) {
        return $fail('No subject has this code and name.');
    }
    if ($newCode === '' && $newName === '') {
        return $fail('Give the new code or name: --new-code= or --new-name=.');
    }
    if (mb_strlen($newCode) > 20) {
        return $fail('Use 20 characters or fewer for the code.');
    }
    if (mb_strlen($newName) > 100) {
        return $fail('Use 100 characters or fewer for the name.');
    }

    $code = $newCode === '' ? $subject->subject_code : $newCode;
    $name = $newName === '' ? $subject->subject_name : $newName;
    $before = "{$subject->subject_code} {$subject->subject_name}";
    $other = $find($code, $name);
    if ($other !== null && ! $other->is($subject)) {
        return $fail('Another subject already has this code and name.');
    }
    if ($before === "$code $name") {
        $this->info('The subject already has this code and name.');

        return 0;
    }
    $count = $subject->schoolClasses()->count();
    $classes = $count === 1 ? '1 class' : "$count classes";
    if (! $confirmed($this, "Rename $before to $code $name, on $classes,")) {
        return 1;
    }
    DB::transaction(function () use ($subject, $code, $name, $before) {
        $subject->update(['subject_code' => $code, 'subject_name' => $name]);
        AuditTrail::command('subject.updated', $subject, "Changed the subject $before to $code $name.");
    });
    $this->info("$before is now $code $name.");

    return 0;
})->purpose('Fix the code or name of a subject on every class that uses it');

// Grading rules saved before a check was added (T-JM-162). It only reads: the owner
// decides what to do with each one it lists.
Artisan::command('rules:check', function () {
    $count = 0;
    $wrong = 0;
    foreach (ComputationRule::query()->withCount('schoolClasses')->orderBy('id')->lazy() as $rule) {
        $count++;
        $problem = SavedRules::problem($rule);
        if ($problem === null) {
            continue;
        }
        $wrong++;
        $owner = $rule->user_id === null ? 'a template' : "owned by account {$rule->user_id}";
        $this->warn("Rule {$rule->id} \"{$rule->rule_name}\" ($owner, used by {$rule->school_classes_count} classes): $problem");
    }
    $this->info(($wrong === 0 ? "All $count rules fit" : "$wrong of $count rules don't fit").' in the database '.DB::connection()->getDatabaseName().'.');

    return $wrong === 0 ? 0 : 1;
})->purpose("List the saved grading rules that the app wouldn't save today");

// Deletes activity log entries and deactivated student and parent accounts
// two years on (spec/data-model.md §5, SPEC.md §6). Where Laravel's scheduler
// runs, daily; Render's free plan has none, so docker/start.sh also prunes on
// every start.
Schedule::command('model:prune')->daily();
// Old links for a forgotten password: each row has an email (T-JM-125).
Schedule::command('auth:clear-resets')->daily();

// The weekly email about new scores (spec/roles/parent.md §8, T-JM-196): nobody gets it
// twice in 7 days, however often this runs. docker/start.sh runs it on every start too.
Artisan::command('app:email-parents', function () {
    $this->info('Weekly emails sent: '.WeeklyEmail::send().'.');
})->purpose('Email the parents who have new scores to see');
Schedule::command('app:email-parents')->daily();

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
