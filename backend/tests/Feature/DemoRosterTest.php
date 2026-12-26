<?php

// app:demo-roster (spec/data-model.md §5, T-JM-89): Prof. Maria Santos's CS301
// BSCS-3A with 40 made-up students who can't sign in, laid out like the college
// sheet, with the same Prelim scores on every run. docker/start.sh runs it after
// app:seed-if-empty; DatabaseSeeder never calls it.

use App\Models\AttendanceMark;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\User;
use App\Support\ClassMembership;
use Database\Seeders\DemoRosterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;

uses(RefreshDatabase::class);

function demoClass(): SchoolClass
{
    return DemoRosterSeeder::findClass(User::where('email', 'maria@faculty.edu')->sole());
}

/** Each enrolment's official Prelim scores, by task title, in roster order. */
function demoPrelimScores(SchoolClass $class): array
{
    return $class->enrolments()->with('student')->orderBy('id')->get()
        ->mapWithKeys(fn (Enrolment $enrolment) => [$enrolment->student->email => Score::query()
            ->where('enrolment_id', $enrolment->id)
            ->whereHas('task', fn ($task) => $task->where('term', 'prelim'))
            ->with('task')->get()
            ->mapWithKeys(fn (Score $score) => [$score->task->title => $score->official_score])
            ->sortKeys()->all()])
        ->sortKeys()->all();
}

/**
 * A student's official Prelim grade, worked out as the college template says
 * (spec/grading-rules.md §4): each task score / items × 60 + 40, an empty task
 * counted as 0; each criterion the mean of its tasks; weighted by the rule.
 */
function demoPrelimGrade(SchoolClass $class, Enrolment $enrolment): float
{
    $rule = $class->computationRule;
    $base = $rule->settings['conversionBase'];
    $byLeaf = [];
    foreach ($class->tasks()->where('term', 'prelim')->whereNull('enrolment_id')->get() as $task) {
        $score = $task->scores()->where('enrolment_id', $enrolment->id)->value('official_score') ?? 0;
        $byLeaf[$task->criterion_key][] = $score / $task->max_score * (100 - $base) + $base;
    }
    $sum = 0;
    $weights = 0;
    foreach ($byLeaf as $leaf => $percentages) {
        $weight = $rule->effective_multipliers[$leaf];
        $sum += array_sum($percentages) / count($percentages) * $weight;
        $weights += $weight;
    }

    return $sum / $weights;
}

describe('with the seed data', function () {
    beforeEach(fn () => $this->seed());

    it('makes the class on her copy of the college template, with outcomes and attendance', function () {
        $this->artisan('app:demo-roster')
            ->expectsOutput('The demo roster: made CS301 BSCS-3A with 40 students.')
            ->assertSuccessful();

        $class = demoClass()->load('subject', 'computationRule');
        $template = ComputationRule::whereNull('user_id')->where('rule_name', 'College, outcomes-based (CO1–CO3)')->sole();
        expect($class->subject->only('subject_code', 'subject_name'))->toBe(['subject_code' => 'CS301', 'subject_name' => 'Systems Analysis and Design'])
            ->and($class->only('semester', 'academic_year', 'units', 'status'))->toBe(['semester' => 'first', 'academic_year' => '2026-2027', 'units' => 3, 'status' => 'verified'])
            ->and($class->join_code)->toHaveLength(8)
            ->and($class->computationRule->rule_name)->toBe("Prof. Santos's College CO Rule")
            ->and($class->computationRule->user_id)->toBe($class->professor_id)
            ->and($class->computationRule->copied_from_rule_id)->toBe($template->id)
            ->and($class->computationRule->criteria)->toBe($template->criteria)
            ->and($class->computationRule->settings)->toBe($template->settings)
            ->and($class->course_outcomes)->toBe([
                ['criterionKey' => 'co1', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70],
                ['criterionKey' => 'co2', 'label' => 'CO2', 'passingMark' => 75, 'target' => 70],
                ['criterionKey' => 'co3', 'label' => 'CO3', 'passingMark' => 75, 'target' => 70],
            ])
            ->and($class->attendance)->toBe(['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]);
    });

    it('enrols 40 made-up students with their details', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();

        $students = User::where('email', 'like', '%@demo.test')->with('profile')->orderBy('email')->get();
        expect($students)->toHaveCount(40)
            ->and($students->first()->only('name', 'email', 'role', 'status'))->toBe(['name' => 'Juan Dela Cruz', 'email' => 'student01@demo.test', 'role' => 'student', 'status' => 'active'])
            ->and($students->last()->email)->toBe('student40@demo.test')
            ->and($students->first()->profile->only('student_number', 'program', 'year_level', 'program_section'))
            ->toBe(['student_number' => 'DEMO-01', 'program' => 'BS Computer Science', 'year_level' => '3rd Year', 'program_section' => 'BSCS-3A'])
            ->and($students->pluck('name')->filter(fn ($name) => count(explode(' ', $name)) > 2)->count())->toBeGreaterThan(3)
            ->and(demoClass()->enrolments()->count())->toBe(40)
            ->and($students->pluck('qa_tester_id')->filter()->all())->toBe([]);
    });

    it('lays out Prelim like the college sheet, Midterm without scores and Finals empty', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $class = demoClass();

        $layout = fn (string $term) => $class->tasks()->where('term', $term)->orderBy('id')->get()
            ->map(fn ($task) => "{$task->criterion_key} {$task->sequence_number} {$task->title} ({$task->max_score})")->all();
        expect($layout('prelim'))->toBe([
            'co1-tla 1 TLA.1 (10)', 'co1-tla 2 TLA.2 (10)', 'co1-tla 3 TLA.3 (10)', 'co1-at 1 AT.1 (10)', 'co1-at 2 AT.2 (10)',
            'co2-tla 1 TLA.4 (10)', 'co2-tla 2 TLA.5 (10)', 'co2-tla 3 TLA.6 (10)', 'co2-at 1 AT.3 (10)', 'co2-at 2 AT.4 (10)',
            'co3-tla 1 TLA.7 (10)', 'co3-tla 2 TLA.8 (10)', 'co3-tla 3 TLA.9 (10)', 'co3-at 1 AT.5 (10)', 'co3-at 2 AT.6 (10)',
            'exam 1 Prelim Exam (50)',
        ])
            ->and($layout('midterm'))->toBe(str_replace('Prelim Exam', 'Midterm Exam', $layout('prelim')))
            ->and($layout('finals'))->toBe([])
            ->and(Score::whereHas('task', fn ($task) => $task->where('school_class_id', $class->id)->where('term', 'midterm'))->count())->toBe(0);
    });

    it('gives about a quarter of the class a Prelim grade below passing, and leaves one or two scores out on each task', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $class = demoClass()->load('computationRule');

        $grades = $class->enrolments()->with('student')->get()
            ->mapWithKeys(fn (Enrolment $enrolment) => [$enrolment->student->name => demoPrelimGrade($class, $enrolment)]);
        // Worked out by hand from demo-roster.json: Juan Dela Cruz's CO1 TLA (70, 64, 76) 70,
        // AT (76, 70) 73; CO2 76 and 70; CO3 76 and 73; no exam score, so 40.
        expect(round($grades['Juan Dela Cruz'], 4))->toBe(62.8201)
            ->and(round($grades['Jerome Valdez'], 4))->toBe(61.0209)
            ->and(round($grades['Hannah Dela Rosa'], 4))->toBe(90.6804)
            ->and($grades->filter(fn ($grade) => $grade < 75)->count())->toBe(10);

        foreach ($class->tasks()->where('term', 'prelim')->withCount('scores')->get() as $task) {
            expect(40 - $task->scores_count)->toBeIn([1, 2]);
        }
    });

    it('holds six Prelim sessions where both Active and Consult show', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $class = demoClass();

        expect($class->sessions()->get()->map(fn ($session) => $session->held_on->toDateString())->all())
            ->toBe(['2026-08-18', '2026-08-20', '2026-08-25', '2026-08-27', '2026-09-01', '2026-09-03']);
        expect($class->sessions()->pluck('term')->unique()->values()->all())->toBe(['prelim']);
        $marks = AttendanceMark::whereIn('class_session_id', $class->sessions()->pluck('id'))->get()->groupBy('enrolment_id');
        $absences = $marks->map(fn ($own) => $own->sum(fn ($mark) => ['present' => 0, 'late' => 0.5, 'absent' => 1][$mark->status]));
        expect($marks)->toHaveCount(40)
            ->and($marks->map->count()->unique()->values()->all())->toBe([6])
            ->and($absences->filter(fn ($n) => $n > 3)->count())->toBe(3)
            ->and($absences->filter(fn ($n) => $n <= 3)->count())->toBe(37);
    });

    it('changes nothing on a second run, and keeps what was typed', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $score = Score::whereHas('task', fn ($task) => $task->where('title', 'TLA.1'))->firstOrFail();
        $score->update(['official_score' => 0]);
        $before = demoPrelimScores(demoClass());

        $this->artisan('app:demo-roster')
            ->expectsOutput('The demo roster: CS301 BSCS-3A has every student already.')
            ->assertSuccessful();

        expect(SchoolClass::count())->toBe(3)
            ->and(User::where('email', 'like', '%@demo.test')->count())->toBe(40)
            ->and(demoPrelimScores(demoClass()))->toBe($before)
            ->and($score->fresh()->official_score)->toBe(0);
    });

    it('adds back only a student who is missing, with their scores and marks', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $before = demoPrelimScores(demoClass());
        $enrolment = demoClass()->enrolments()->whereHas('student', fn ($s) => $s->where('email', 'student05@demo.test'))->sole();
        $enrolment->delete();

        $this->artisan('app:demo-roster')
            ->expectsOutput('The demo roster: added 1 students to CS301 BSCS-3A.')
            ->assertSuccessful();

        expect(demoPrelimScores(demoClass()))->toBe($before)
            ->and(AttendanceMark::where('enrolment_id', demoClass()->enrolments()->whereHas('student', fn ($s) => $s->where('email', 'student05@demo.test'))->sole()->id)->count())->toBe(6);
    });

    it('leaves out a student who was removed, and still adds a missing one', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $of = fn (string $email) => demoClass()->enrolments()->whereHas('student', fn ($s) => $s->where('email', $email));
        ClassMembership::end($of('student01@demo.test')->sole(), 'professor');
        $of('student05@demo.test')->sole()->delete();

        $this->artisan('app:demo-roster')
            ->expectsOutput('The demo roster: added 1 students to CS301 BSCS-3A.')
            ->assertSuccessful();

        expect($of('student01@demo.test')->exists())->toBeFalse()
            ->and($of('student05@demo.test')->exists())->toBeTrue();
    });

    it('makes the same scores again with --fresh, putting back what was typed', function () {
        $this->artisan('app:demo-roster')->assertSuccessful();
        $first = demoPrelimScores(demoClass());
        Score::whereHas('task', fn ($task) => $task->where('title', 'TLA.1'))->update(['official_score' => 0]);

        $this->artisan('app:demo-roster', ['--fresh' => true])
            ->expectsOutput('The demo roster: made CS301 BSCS-3A with 40 students.')
            ->assertSuccessful();

        expect(demoPrelimScores(demoClass()))->toBe($first)
            ->and(User::where('email', 'like', '%@demo.test')->count())->toBe(40)
            ->and(SchoolClass::count())->toBe(3);
    });

    it("doesn't let anyone sign in as a roster student", function () {
        $this->artisan('app:demo-roster')->assertSuccessful();

        // The password it was made with is random and never kept, so a test can't know
        // it either: it tries a guess and the seed data's demo password on every
        // student, as the sign-in does, and through the sign-in for one of them.
        $students = User::where('email', 'like', '%@demo.test')->get();
        foreach ($students as $student) {
            foreach (['password', 'password123'] as $password) {
                expect(Auth::validate(['email' => $student->email, 'password' => $password]))->toBeFalse();
            }
        }
        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/login', ['email' => 'student01@demo.test', 'password' => 'password123'])
            ->assertStatus(422);
        expect($students->pluck('password')->unique())->toHaveCount(40);
    });

    it('makes the template first on a database from before T-JM-64', function () {
        ComputationRule::whereNull('user_id')->where('rule_name', 'College, outcomes-based (CO1–CO3)')->delete();

        $this->artisan('app:demo-roster')->assertSuccessful();

        expect(demoClass()->computationRule->copiedFrom->rule_name)->toBe('College, outcomes-based (CO1–CO3)');
    });
});

it("does nothing without Maria's account", function () {
    $this->artisan('app:demo-roster')
        ->expectsOutput('No account maria@faculty.edu: the demo roster is not added.')
        ->assertSuccessful();

    expect(SchoolClass::count())->toBe(0)
        ->and(User::count())->toBe(0);
});

it("isn't part of the seed data", function () {
    $this->seed();

    expect(User::where('email', 'like', '%@demo.test')->exists())->toBeFalse()
        ->and(SchoolClass::count())->toBe(2);
});

describe('docker/start.sh', function () {
    it('runs it after the seed data', function () {
        $script = file_get_contents(base_path('docker/start.sh'));

        expect(strpos($script, "\nartisan app:demo-roster"))->toBeGreaterThan(strpos($script, "\nartisan app:seed-if-empty"));
    });

    it('runs every step before Apache as www-data, not root', function () {
        $script = file_get_contents(base_path('docker/start.sh'));

        expect($script)->toContain('runuser -u www-data -- php artisan "$@"')
            ->and($script)->not->toMatch('/^\s*php artisan/m');
    });

    it('adds the roster after an empty database is seeded', function () {
        $this->artisan('app:seed-if-empty')->assertSuccessful();
        $this->artisan('app:demo-roster')->assertSuccessful();

        expect(demoClass()->enrolments()->count())->toBe(40);
    });

    it('adds it to a database that already has the seed data, once', function () {
        $this->seed();
        foreach (range(1, 2) as $start) {
            $this->artisan('app:seed-if-empty')->assertSuccessful();
            $this->artisan('app:demo-roster')->assertSuccessful();
        }

        expect(demoClass()->enrolments()->count())->toBe(40)
            ->and(User::count())->toBe(43);
    });
});
