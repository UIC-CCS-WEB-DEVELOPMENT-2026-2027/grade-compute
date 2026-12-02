<?php

// php artisan qa:roster <tester> (spec/data-model.md §5, T-JM-89): the demo
// roster's 40 made-up students, with Prelim scores, in a tester's first
// professor class. They belong to the tester, can't sign in, aren't part of any
// checkpoint, and qa:reset deletes them. Never in production.

use App\Models\QaTester;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;

uses(RefreshDatabase::class);

function rosterAccount(string $role): User
{
    return User::factory()->create(['email' => QaSite::email('reyes', $role), 'role' => $role]);
}

/** The tester's QA203 BSIT-2A, as the professor-class checkpoint makes it. */
function rosterTesterClass(): SchoolClass
{
    test()->artisan('qa:reset', ['tester' => 'reyes', '--from' => 'QA-2', '--force' => true])->assertSuccessful();

    return SchoolClass::where('professor_id', test()->professor->id)->sole();
}

/** A task list whose QA-2 starts from the professor's class. */
function rosterTaskList(): string
{
    $path = tempnam(sys_get_temp_dir(), 'qa-tasks');
    $markdown = '';
    foreach (['start', 'professor-class'] as $index => $checkpoint) {
        $number = $index + 1;
        $markdown .= "## QA-$number · Task $number\n\n- Roles: student\n- Starts from: $checkpoint\n\n"
            ."### Goal\n\nGoal $number.\n\n### Steps\n\n1. Do it.\n\n### Expected result\n\nDone.\n\n";
    }
    file_put_contents($path, $markdown);

    return $path;
}

beforeEach(function () {
    $this->seed();
    config(['qa.tasks_file' => rosterTaskList()]);
    $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student', 'professor', 'admin']]);
    $this->student = rosterAccount('student');
    $this->student->profile()->create(['program_section' => 'New Student']);
    rosterAccount('admin');
    $this->professor = rosterAccount('professor');
});

it("adds 40 made-up students to the tester's first professor class, with Prelim scores", function () {
    $class = rosterTesterClass();

    $this->artisan('qa:roster', ['tester' => 'Reyes'])
        ->expectsOutput('Added 40 roster students to QA203 BSIT-2A.')
        ->assertSuccessful();

    $roster = User::where('email', 'like', 'reyes.s__@qa.test')->with('profile')->orderBy('email')->get();
    expect($roster)->toHaveCount(40)
        ->and($roster->first()->only('name', 'email', 'role', 'status', 'qa_tester_id'))
        ->toBe(['name' => 'Juan Dela Cruz', 'email' => 'reyes.s01@qa.test', 'role' => 'student', 'status' => 'active', 'qa_tester_id' => $this->tester->id])
        ->and($roster->last()->email)->toBe('reyes.s40@qa.test')
        ->and($roster->first()->profile->program_section)->toBe('BSIT-2A')
        ->and($class->enrolments()->count())->toBe(41);

    // Lab 1 (50) and the Prelim Exam (100) take Juan's first two scores in the
    // file (5 and 4 of 10), scaled to their maximums.
    $juan = $class->enrolments()->where('student_id', $roster->first()->id)->sole();
    expect(Score::where('enrolment_id', $juan->id)->with('task')->get()
        ->mapWithKeys(fn (Score $score) => [$score->task->title => $score->official_score])->sortKeys()->all())
        ->toBe(['Lab 1' => 25, 'Prelim Exam' => 40])
        // The file leaves one or two students out on each of its tasks.
        ->and(Score::whereIn('enrolment_id', $class->enrolments()->where('student_id', '!=', $this->student->id)->pluck('id'))->count())
        ->toBeGreaterThanOrEqual(76)->toBeLessThanOrEqual(78);
});

it('adds nothing on a second run', function () {
    rosterTesterClass();
    $this->artisan('qa:roster', ['tester' => 'reyes'])->assertSuccessful();

    $this->artisan('qa:roster', ['tester' => 'reyes'])
        ->expectsOutput('Added 0 roster students to QA203 BSIT-2A.')
        ->assertSuccessful();

    expect(User::where('email', 'like', 'reyes.s__@qa.test')->count())->toBe(40);
});

it("makes students nobody can sign in as, who don't count as the tester's own accounts", function () {
    rosterTesterClass();
    $this->artisan('qa:roster', ['tester' => 'reyes'])->assertSuccessful();

    foreach (User::where('email', 'like', 'reyes.s__@qa.test')->get() as $student) {
        expect(Auth::validate(['email' => $student->email, 'password' => 'password123']))->toBeFalse();
    }
    expect($this->tester->account('student')->id)->toBe($this->student->id);
});

it('is deleted by qa:reset, which then builds the checkpoint as before', function () {
    rosterTesterClass();
    $this->artisan('qa:roster', ['tester' => 'reyes'])->assertSuccessful();

    $this->artisan('qa:reset', ['tester' => 'reyes', '--from' => 'QA-2', '--force' => true])->assertSuccessful();

    expect(User::where('email', 'like', 'reyes.s__@qa.test')->count())->toBe(0)
        ->and(SchoolClass::where('professor_id', $this->professor->id)->sole()->enrolments()->sole()->student_id)
        ->toBe($this->student->id);
});

it('is deleted by qa:reset to the start too', function () {
    rosterTesterClass();
    $this->artisan('qa:roster', ['tester' => 'reyes'])->assertSuccessful();

    $this->artisan('qa:reset', ['tester' => 'reyes', '--from' => 'QA-1', '--force' => true])->assertSuccessful();

    expect(User::where('email', 'like', 'reyes.s__@qa.test')->count())->toBe(0);
});

it('needs a professor class', function () {
    $this->artisan('qa:roster', ['tester' => 'reyes'])
        ->expectsOutput('reyes has no professor class yet.')
        ->assertFailed();

    $this->professor->delete();
    $this->artisan('qa:roster', ['tester' => 'reyes'])
        ->expectsOutput('reyes has no professor class yet.')
        ->assertFailed();

    expect(User::where('email', 'like', 'reyes.s__@qa.test')->count())->toBe(0);
});

it('explains an unknown tester', function () {
    $this->artisan('qa:roster', ['tester' => 'nobody'])
        ->expectsOutput('There is no QA tester "nobody".')
        ->assertFailed();
});

it('refuses to run when APP_ENV=production, and adds nothing', function () {
    rosterTesterClass();
    app()->detectEnvironment(fn () => 'production');

    $this->artisan('qa:roster', ['tester' => 'reyes'])
        ->expectsOutput(QaSite::REFUSED)
        ->assertFailed();

    expect(User::where('email', 'like', 'reyes.s__@qa.test')->count())->toBe(0);
});
