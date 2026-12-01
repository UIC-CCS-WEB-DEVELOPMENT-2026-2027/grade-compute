<?php

// php artisan qa:reset <tester> --from=<QA-n> (T-JM-45): restores the checkpoint
// that task starts from (docs/qa/TASKS.md), for one tester only. Never in
// production.

use App\Models\Enrolment;
use App\Models\QaTester;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Support\Qa\Checkpoints;
use App\Support\Qa\QaSite;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/** A task list with one task per checkpoint: QA-1 starts from `start`, and on. */
function qaTaskListFile(): string
{
    $markdown = "# QA tasks\n\n";
    foreach (Checkpoints::NAMES as $index => $checkpoint) {
        $number = $index + 1;
        $markdown .= "## QA-$number · Task $number\n\n- Roles: student\n- Starts from: $checkpoint\n\n"
            ."### Goal\n\nReach goal $number.\n\n### Steps\n\n1. Do it.\n\n### Expected result\n\nIt is done.\n\n";
    }
    $path = tempnam(sys_get_temp_dir(), 'qa-tasks');
    file_put_contents($path, $markdown);

    return $path;
}

/** The task that starts from a checkpoint, in qaTaskListFile()'s list. */
function qaTaskFrom(string $checkpoint): string
{
    return 'QA-'.(array_search($checkpoint, Checkpoints::NAMES, true) + 1);
}

function qaAccount(string $lastname, string $role): User
{
    return User::factory()->create(['email' => QaSite::email($lastname, $role), 'role' => $role]);
}

function qaReset(string $tester, string $checkpoint)
{
    return test()->artisan('qa:reset', ['tester' => $tester, '--from' => qaTaskFrom($checkpoint), '--force' => true]);
}

beforeEach(function () {
    $this->seed();
    config(['qa.tasks_file' => qaTaskListFile()]);
    $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student', 'parent', 'admin']]);
    $this->student = qaAccount('reyes', 'student');
    $this->student->profile()->create(['program_section' => 'New Student']);
});

it('builds the whole term up to the finals', function () {
    qaReset('reyes', 'finals')->expectsOutputToContain('reyes starts again from QA-9')->assertSuccessful();

    $profile = $this->student->profile()->first();
    expect($profile->program_section)->toBe('BSIT-2A')
        ->and($profile->student_number)->toBe('2026-99999')
        ->and($this->student->computationRules()->pluck('rule_name')->all())->toBe(['My Lecture Rule']);

    $enrolments = $this->student->enrolments()->with('schoolClass.subject', 'schoolClass.computationRule', 'schoolClass.verificationRequest')->get();
    $scores = collect(Checkpoints::SCORES)->flatMap(fn (array $subjects) => collect($subjects)->flatten(1));
    expect($enrolments->map(fn (Enrolment $enrolment) => $enrolment->schoolClass->subject->subject_code)->sort()->values()->all())
        ->toBe(['QA201', 'QA202'])
        ->and(Task::whereIn('enrolment_id', $enrolments->pluck('id'))->count())->toBe(20)
        ->and((int) Score::whereIn('enrolment_id', $enrolments->pluck('id'))->sum('student_reported_score'))
        ->toBe($scores->sum(fn (array $task) => $task[3]));

    $qa201 = $enrolments->first(fn (Enrolment $enrolment) => $enrolment->schoolClass->subject->subject_code === 'QA201');
    expect($qa201->schoolClass->computationRule->rule_name)->toBe('My Lecture Rule')
        ->and($qa201->schoolClass->status)->toBe('pending')
        ->and($qa201->schoolClass->verificationRequest)->not->toBeNull()
        ->and((float) $qa201->termPlans()->where('term', 'midterm')->sole()->desired_final_grade)->toBe(88.0);
});

it('builds each checkpoint with the stages up to it and nothing after', function () {
    qaReset('reyes', 'rule')->assertSuccessful();
    expect($this->student->computationRules()->count())->toBe(1)
        ->and($this->student->enrolments()->count())->toBe(0);

    qaReset('reyes', 'prelims')->assertSuccessful();
    expect(Task::whereIn('enrolment_id', $this->student->enrolments()->pluck('id'))->distinct()->pluck('term')->all())
        ->toBe(['prelim']);

    qaReset('reyes', 'profile')->assertSuccessful();
    expect($this->student->profile()->first()->program_section)->toBe('BSIT-2A')
        ->and($this->student->computationRules()->count())->toBe(0);
});

it('takes the student back to a new account at signed-up, links and guardians included', function () {
    qaReset('reyes', 'finals')->assertSuccessful();
    $parent = qaAccount('reyes', 'parent');
    $this->student->guardians()->create(['name' => 'Ana Reyes', 'relationship' => 'Mother', 'email' => 'reyes.parent@qa.test']);
    $this->student->linksAsStudent()->create(['parent_id' => $parent->id, 'relationship' => 'Mother', 'method' => 'details', 'status' => 'pending']);

    qaReset('reyes', 'signed-up')->assertSuccessful();

    $this->student->refresh();
    expect($this->student->enrolments()->count())->toBe(0)
        ->and($this->student->computationRules()->count())->toBe(0)
        ->and($this->student->guardians()->count())->toBe(0)
        ->and($this->student->linksAsStudent()->count())->toBe(0)
        ->and($this->student->profile->program_section)->toBe('New Student')
        ->and($this->student->profile->student_number)->toBeNull()
        ->and(User::whereKey($parent->id)->exists())->toBeTrue();
});

it('removes the accounts the tester registered at start, and keeps their administrator', function () {
    qaReset('reyes', 'finals')->assertSuccessful();
    qaAccount('reyes', 'parent');
    $admin = qaAccount('reyes', 'admin');

    qaReset('reyes', 'start')->assertSuccessful();

    expect($this->tester->users()->pluck('id')->all())->toBe([$admin->id]);
});

it('leaves other testers and the seed data alone', function () {
    QaTester::create(['lastname' => 'santos', 'roles' => ['student']]);
    $other = qaAccount('santos', 'student');
    qaReset('santos', 'subjects')->assertSuccessful();
    $seedEnrolments = Enrolment::whereNotIn('student_id', [$other->id, $this->student->id])->count();

    qaReset('reyes', 'finals')->assertSuccessful();
    qaReset('reyes', 'start')->assertSuccessful();

    expect($other->enrolments()->count())->toBe(2)
        ->and(Enrolment::whereNotIn('student_id', [$other->id])->count())->toBe($seedEnrolments);
});

it('stops when the owner says no', function () {
    $this->artisan('qa:reset', ['tester' => 'reyes', '--from' => qaTaskFrom('finals')])
        ->expectsConfirmation("Reset reyes's data to the start of QA-9 (finals)?", 'no')
        ->assertFailed();

    expect($this->student->enrolments()->count())->toBe(0);
});

it('refuses to run when APP_ENV=production, and changes nothing', function () {
    qaReset('reyes', 'subjects')->assertSuccessful();
    app()->detectEnvironment(fn () => 'production');

    qaReset('reyes', 'start')->expectsOutputToContain(QaSite::REFUSED)->assertFailed();

    expect(User::whereKey($this->student->id)->exists())->toBeTrue()
        ->and($this->student->enrolments()->count())->toBe(2);
});

it('explains what it cannot do', function (array $arguments, string $message) {
    $this->artisan('qa:reset', [...$arguments, '--force' => true])
        ->expectsOutputToContain($message)
        ->assertFailed();
})->with([
    'an unknown tester' => [['tester' => 'santos', '--from' => 'QA-2'], 'There is no QA tester "santos"'],
    'no task' => [['tester' => 'reyes'], '--from=QA-n'],
    'an unknown task' => [['tester' => 'reyes', '--from' => 'QA-99'], 'There is no task QA-99'],
    'a professor class' => [['tester' => 'reyes', '--from' => 'QA-10'], 'needs the professor'],
]);

it('needs the student account for any checkpoint after start', function () {
    $this->student->delete();

    qaReset('reyes', 'rule')->expectsOutputToContain('has no student account yet')->assertFailed();
});
