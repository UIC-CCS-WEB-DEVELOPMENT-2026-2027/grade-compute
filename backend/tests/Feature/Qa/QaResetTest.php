<?php

// php artisan qa:reset <tester> --from=<QA-n> (T-JM-45, T-JM-58): restores the
// checkpoint that task starts from (docs/qa/TASKS.md), for one tester only. A
// role stage is part of the term only for testers who test its roles. Never in
// production.

use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\QaTester;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Models\VerificationRequest;
use App\Support\Qa\Checkpoints;
use App\Support\Qa\QaSite;
use Database\Seeders\ComputationRuleSeeder;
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

/** The student's enrolment in a subject, by code. */
function qaEnrolment(User $student, string $code): Enrolment
{
    return $student->enrolments()->whereHas('schoolClass.subject', fn ($subject) => $subject->where('subject_code', $code))
        ->with('schoolClass.computationRule')->sole();
}

function qaCodes(User $student): array
{
    return $student->enrolments()->with('schoolClass.subject')->get()
        ->map(fn (Enrolment $enrolment) => $enrolment->schoolClass->subject->subject_code)->sort()->values()->all();
}

beforeEach(function () {
    $this->seed();
    config(['qa.tasks_file' => qaTaskListFile()]);
    $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student']]);
    $this->student = qaAccount('reyes', 'student');
    $this->student->profile()->create(['program_section' => 'New Student']);
});

it('builds the whole term up to the finals', function () {
    qaReset('reyes', 'finals')->expectsOutputToContain('reyes starts again from '.qaTaskFrom('finals'))->assertSuccessful();

    $profile = $this->student->profile()->first();
    expect($profile->program_section)->toBe('BSIT-2A')
        ->and($profile->student_number)->toBe('2026-99999')
        ->and($this->student->computationRules()->pluck('rule_name')->all())->toBe(['My Lecture Rule'])
        ->and(qaCodes($this->student))->toBe(['QA201', 'QA202']);

    $enrolments = $this->student->enrolments()->pluck('id');
    $kept = collect(Checkpoints::SCORES)->flatten(1)->reject(fn (array $task) => $task[0] === 'QA204');
    expect(Task::whereIn('enrolment_id', $enrolments)->count())->toBe($kept->count())
        ->and((int) Score::whereIn('enrolment_id', $enrolments)->sum('student_reported_score'))
        ->toBe($kept->sum(fn (array $task) => $task[5]) + Checkpoints::QUIZ_2_FIXED - 16);

    $qa201 = qaEnrolment($this->student, 'QA201');
    expect($qa201->schoolClass->computationRule->effective_multipliers)->toBe(Checkpoints::RULE_WEIGHTS)
        ->and($qa201->schoolClass->status)->toBe('pending')
        ->and((float) $qa201->termPlans()->where('term', 'midterm')->sole()->desired_final_grade)->toBe(88.0)
        ->and(array_values($qa201->termPlans()->where('term', 'finals')->sole()->draft_scores))->toBe(['20'])
        ->and($this->student->guardians()->sole()->only('name', 'relationship', 'email'))
        ->toBe(['name' => 'Rosa Villanueva', 'relationship' => 'Mother', 'email' => 'reyes.parent@qa.test'])
        ->and(ParentLink::count())->toBe(1); // only the seed data's
});

it('builds each checkpoint with the changes up to it and nothing after', function () {
    qaReset('reyes', 'rule')->assertSuccessful();
    expect($this->student->computationRules()->count())->toBe(1)
        ->and($this->student->enrolments()->count())->toBe(0);

    qaReset('reyes', 'art-subject')->assertSuccessful();
    expect(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA204'])
        ->and(qaEnrolment($this->student, 'QA204')->schoolClass->computationRule->rule_name)->toBe('Art Rule')
        ->and(Task::whereIn('enrolment_id', $this->student->enrolments()->pluck('id'))->pluck('title')->sort()->values()->all())
        ->toBe(['Quiz 1', 'Quiz 2', 'Workshop 1']);

    qaReset('reyes', 'art-rule-gone')->assertSuccessful();
    expect(qaEnrolment($this->student, 'QA204')->schoolClass->computationRule->rule_name)->toBe(ComputationRuleSeeder::TEMPLATE_NAME)
        ->and($this->student->computationRules()->pluck('rule_name')->all())->toBe(['My Lecture Rule']);

    qaReset('reyes', 'dropped')->assertSuccessful();
    expect(qaCodes($this->student))->toBe(['QA201', 'QA202']);

    qaReset('reyes', 'profile')->assertSuccessful();
    expect($this->student->profile()->first()->program_section)->toBe('BSIT-2A')
        ->and($this->student->computationRules()->count())->toBe(0);
});

it('keeps the mistyped score until the checkpoint that fixes it', function () {
    $quiz2 = fn () => Score::whereHas('task', fn ($task) => $task->where('title', 'Quiz 2'))->sole()->student_reported_score;

    qaReset('reyes', 'prelims')->assertSuccessful();
    expect($quiz2())->toBe(16);

    qaReset('reyes', 'prelims-fixed')->assertSuccessful();
    expect($quiz2())->toBe(Checkpoints::QUIZ_2_FIXED);
});

it('adds a role stage only for testers who test its roles', function () {
    $this->tester->update(['roles' => ['student', 'parent', 'admin']]);
    $parent = qaAccount('reyes', 'parent');
    $admin = qaAccount('reyes', 'admin');

    qaReset('reyes', 'finals')->assertSuccessful();

    expect($this->student->linksAsStudent()->sole()->only('parent_id', 'status', 'relationship', 'decided_by'))
        ->toBe(['parent_id' => $parent->id, 'status' => 'approved', 'relationship' => 'Mother', 'decided_by' => $admin->id]);

    qaReset('reyes', 'guardian')->assertSuccessful();
    expect($this->student->linksAsStudent()->count())->toBe(0);
});

it("rejects QA204's request for a tester who tests the administrator", function () {
    $this->tester->update(['roles' => ['student', 'admin']]);
    $admin = qaAccount('reyes', 'admin');

    qaReset('reyes', 'art-not-verified')->assertSuccessful();
    $class = SchoolClass::whereHas('subject', fn ($subject) => $subject->where('subject_code', 'QA204'))
        ->with('verificationRequest')->sole();
    expect($class->status)->toBe('rejected')
        ->and($class->verificationRequest->only('status', 'note', 'decided_by'))
        ->toBe(['status' => 'rejected', 'note' => Checkpoints::ART_NOTE, 'decided_by' => $admin->id]);

    $this->tester->update(['roles' => ['student']]);
    qaReset('reyes', 'art-not-verified')->assertSuccessful();
    expect(VerificationRequest::where('status', 'rejected')->count())->toBe(0);
});

it("needs the parent's account for the parent link", function () {
    $this->tester->update(['roles' => ['student', 'parent', 'admin']]);
    qaAccount('reyes', 'admin');

    qaReset('reyes', 'parent-link')->expectsOutputToContain('has no parent account yet')->assertFailed();
});

it("leaves out a role stage the tester doesn't test, even the one named", function () {
    qaReset('reyes', 'parent-link')->assertSuccessful();

    expect($this->student->guardians()->count())->toBe(1)
        ->and($this->student->linksAsStudent()->count())->toBe(0);
});

it("can't build the professor's stages before the professor's workspace", function () {
    $this->tester->update(['roles' => ['student', 'professor', 'admin']]);

    qaReset('reyes', 'midterm-plan')->expectsOutputToContain("needs the professor's workspace")->assertFailed();
    qaReset('reyes', 'prelims-fixed')->assertSuccessful();
});

it('takes the student back to a new account at signed-up, links and guardians included', function () {
    qaReset('reyes', 'finals')->assertSuccessful();
    $parent = qaAccount('reyes', 'parent');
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
    $this->tester->update(['roles' => ['student', 'parent', 'admin']]);
    // QaSeeder makes the administrator before any reset.
    $admin = qaAccount('reyes', 'admin');
    qaReset('reyes', 'guardian')->assertSuccessful();
    qaAccount('reyes', 'parent');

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
    $task = qaTaskFrom('finals');
    $this->artisan('qa:reset', ['tester' => 'reyes', '--from' => $task])
        ->expectsConfirmation("Reset reyes's data to the start of $task (finals)?", 'no')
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
]);

it('needs the student account for any checkpoint after start', function () {
    $this->student->delete();

    qaReset('reyes', 'rule')->expectsOutputToContain('has no student account yet')->assertFailed();
});
