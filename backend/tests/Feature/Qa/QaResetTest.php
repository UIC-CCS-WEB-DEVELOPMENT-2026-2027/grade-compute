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
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\User;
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
    // Neither the dropped subject nor the short course added after the finals.
    $kept = collect(Checkpoints::SCORES)->flatten(1)->reject(fn (array $task) => in_array($task[0], ['QA204', 'QA205'], true));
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
    $this->tester->update(['roles' => ['student', 'parent']]);
    $parent = qaAccount('reyes', 'parent');

    qaReset('reyes', 'finals')->assertSuccessful();

    expect($this->student->linksAsStudent()->sole()->only('parent_id', 'status', 'relationship', 'decided_by'))
        ->toBe(['parent_id' => $parent->id, 'status' => 'approved', 'relationship' => 'Mother', 'decided_by' => $this->student->id]);

    qaReset('reyes', 'guardian')->assertSuccessful();
    expect($this->student->linksAsStudent()->count())->toBe(0);
});

it("needs the parent's account for the parent link", function () {
    $this->tester->update(['roles' => ['student', 'parent']]);

    qaReset('reyes', 'parent-link')->expectsOutputToContain('has no parent account yet')->assertFailed();
});

it("leaves out a role stage the tester doesn't test, even the one named", function () {
    qaReset('reyes', 'parent-link')->assertSuccessful();

    expect($this->student->guardians()->count())->toBe(1)
        ->and($this->student->linksAsStudent()->count())->toBe(0);
});

/** A tester who tests the professor (and the student), with their accounts. */
function qaProfessorTester(object $test): User
{
    $test->tester->update(['roles' => ['student', 'professor']]);

    return qaAccount('reyes', 'professor');
}

/** The professor's QA203 class for a section. */
function qaProfessorClass(User $professor, string $section, string $code = 'QA203'): SchoolClass
{
    return SchoolClass::where('professor_id', $professor->id)->where('program_section', $section)
        ->whereRelation('subject', 'subject_code', $code)
        ->with(['subject', 'computationRule'])->sole();
}

/** A class's professor's tasks in a term: title => [maximum, the student's official score]. */
function qaOfficialScores(SchoolClass $class, string $term): array
{
    return $class->tasks()->whereNull('enrolment_id')->where('term', $term)->with('scores')->orderBy('id')->get()
        ->mapWithKeys(fn (Task $task) => [$task->title => [$task->max_score, $task->scores->sole()->official_score]])
        ->all();
}

it('can restore every role checkpoint', function () {
    expect(Checkpoints::NOT_BUILT)->toBe([]);
});

it("builds the professor's class: Web Lab Rule, the student with official Prelim scores", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'professor-class')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect($class->subject->only('subject_code', 'subject_name'))->toBe(['subject_code' => 'QA203', 'subject_name' => 'Web Development'])
        ->and($class->only('status', 'units', 'created_by', 'grading_periods', 'attendance'))
        ->toBe(['status' => 'verified', 'units' => 3, 'created_by' => $professor->id, 'grading_periods' => 'prelim-midterm-finals', 'attendance' => null])
        ->and($class->join_code)->toMatch('/^['.SchoolClass::JOIN_CODE_CHARACTERS.']{8}$/')
        ->and($class->computationRule->only('rule_name', 'user_id', 'effective_multipliers'))
        ->toBe(['rule_name' => 'Web Lab Rule', 'user_id' => $professor->id, 'effective_multipliers' => ['labs' => 0.6, 'exam' => 0.4]])
        ->and($class->computationRule->settings['passingGrade'])->toBe(75)
        ->and($class->enrolments()->sole()->student_id)->toBe($this->student->id)
        ->and(qaOfficialScores($class, 'prelim'))->toBe(['Lab 1' => [50, 42], 'Prelim Exam' => [100, 81]])
        ->and(Score::whereNotNull('official_score')->where('official_scored_by', $professor->id)->whereNotNull('official_scored_at')->count())->toBe(2)
        ->and(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA203', 'QA204']);
});

it("needs the professor's account for the professor's class", function () {
    $this->tester->update(['roles' => ['student', 'professor']]);

    qaReset('reyes', 'professor-class')->expectsOutputToContain('has no professor account yet')->assertFailed();
});

it('builds the second section with joining off', function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'second-section')->assertSuccessful();

    $second = qaProfessorClass($professor, 'BSIT-2B');
    expect($second->only('units', 'join_code', 'status'))->toBe(['units' => 3, 'join_code' => null, 'status' => 'verified'])
        ->and($second->computationRule->rule_name)->toBe('Web Lab Rule')
        ->and($second->subject_id)->toBe(qaProfessorClass($professor, 'BSIT-2A')->subject_id)
        ->and($second->enrolments()->count())->toBe(0);
});

it("corrects Lab 1 with a recorded change, keeping the first score's time", function () {
    $professor = qaProfessorTester($this);
    qaReset('reyes', 'midterm-work')->assertSuccessful();
    $firstScored = Score::where('official_score', 42)->sole()->official_scored_at;

    qaReset('reyes', 'score-corrected')->assertSuccessful();

    $lab1 = Score::whereHas('task', fn ($task) => $task->where('title', 'Lab 1'))->sole();
    expect($lab1->official_score)->toBe(45)
        ->and($lab1->official_scored_at->toDateString())->toBe($firstScored->toDateString())
        ->and(ScoreChange::where('score_id', $lab1->id)->sole()->only('old_score', 'new_score', 'changed_by', 'reason'))
        ->toBe(['old_score' => 42, 'new_score' => 45, 'changed_by' => $professor->id, 'reason' => 'Rechecked against the rubric']);
});

it("fixes the second section's units and gives it a code again", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'section-fixed')->assertSuccessful();

    $second = qaProfessorClass($professor, 'BSIT-2B');
    expect($second->units)->toBe(2)
        ->and($second->join_code)->toMatch('/^['.SchoolClass::JOIN_CODE_CHARACTERS.']{8}$/')
        ->and(qaProfessorClass($professor, 'BSIT-2A')->units)->toBe(3);
});

it("adds the professor's Midterm tasks and the student's official scores", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'professor-midterm')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect(qaOfficialScores($class, 'midterm'))->toBe(['Lab 2' => [50, 47], 'Midterm Exam' => [100, 88]])
        ->and(qaOfficialScores($class, 'prelim'))->toBe(['Lab 1' => [50, 45], 'Prelim Exam' => [100, 81]])
        ->and($class->tasks()->where('term', 'midterm')->pluck('sequence_number')->all())->toBe([1, 1]);
});

it("sets BSIT-2A's level and course outcomes, and BSIT-2B's three terms", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'class-outcomes')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect($class->school_level)->toBe('college')
        ->and($class->course_outcomes)->toBe(Checkpoints::COURSE_OUTCOMES)
        ->and($class->grading_periods)->toBe('prelim-midterm-finals')
        ->and(qaProfessorClass($professor, 'BSIT-2B')->grading_periods)->toBe('three-terms');
});

it('takes attendance: the student present yesterday and late today, in Manila, on the Midterm', function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'attendance')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    $today = now('Asia/Manila');
    expect($class->attendance)->toBe(Checkpoints::ATTENDANCE)
        ->and($class->sessions()->with('marks')->get()
            ->map(fn ($session) => [$session->held_on->toDateString(), $session->term, $session->marks->sole()->status])->all())
        ->toBe([[$today->copy()->subDay()->toDateString(), 'midterm', 'present'], [$today->toDateString(), 'midterm', 'late']]);
});

it('copies Web Lab Rule at 50/50 and keeps the original', function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'lab-rule-copy')->assertSuccessful();

    $rules = $professor->computationRules()->get()->keyBy('rule_name');
    expect($rules->keys()->sort()->values()->all())->toBe(['Web Lab Rule', 'Web Lab Rule (50/50)'])
        ->and($rules['Web Lab Rule (50/50)']->effective_multipliers)->toBe(['labs' => 0.5, 'exam' => 0.5])
        ->and($rules['Web Lab Rule (50/50)']->copied_from_rule_id)->toBe($rules['Web Lab Rule']->id)
        ->and($rules['Web Lab Rule']->effective_multipliers)->toBe(['labs' => 0.6, 'exam' => 0.4]);
});

it("takes the professor back to no classes or rules before the professor's class, and keeps the account", function () {
    $professor = qaProfessorTester($this);
    qaReset('reyes', 'finals')->assertSuccessful();
    expect(SchoolClass::where('professor_id', $professor->id)->count())->toBe(2);

    qaReset('reyes', 'prelims-fixed')->assertSuccessful();

    expect(SchoolClass::where('professor_id', $professor->id)->count())->toBe(0)
        ->and($professor->computationRules()->count())->toBe(0)
        ->and(User::whereKey($professor->id)->exists())->toBeTrue()
        ->and(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA204']);
});

it("leaves out the professor's stages for a tester who doesn't test the professor", function () {
    $this->tester->update(['roles' => ['student']]);

    qaReset('reyes', 'lab-rule-copy')->assertSuccessful();

    expect(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA204'])
        ->and(SchoolClass::whereHas('subject', fn ($subject) => $subject->where('subject_code', 'QA203'))->count())->toBe(0);
});

it("explains that a professor's stage needs QA203 when the tester didn't make it", function () {
    // A tester with the professor but not the student never got the task that makes QA203.
    $this->tester->update(['roles' => ['professor']]);
    qaAccount('reyes', 'professor');

    qaReset('reyes', 'second-section')->expectsOutputToContain('has no Web Lab Rule')->assertFailed();
});

/** The student's one question in QA203 BSIT-2A. */
function qaQuestion(SchoolClass $class): ScoreQuestion
{
    return ScoreQuestion::whereIn('task_id', $class->tasks()->select('id'))->with(['task', 'enrolment.schoolClass', 'files'])->sole();
}

it("adds the professor's Finals tasks, with the student's own count of Lab 3 beside the official one", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'professor-finals')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect(qaOfficialScores($class, 'finals'))->toBe(['Lab 3' => [50, 40], 'Final Exam' => [100, 84]])
        ->and($class->tasks()->where('title', 'Lab 3')->sole()->scores()->sole()->student_reported_score)->toBe(43)
        ->and($class->tasks()->where('title', 'Final Exam')->sole()->scores()->sole()->student_reported_score)->toBeNull()
        ->and($class->grade_status)->toBe('entering')
        ->and(ScoreQuestion::whereIn('task_id', $class->tasks()->select('id'))->count())->toBe(0);
});

it('asks about Lab 3 with a photo, and the professor has read it', function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'score-question')->assertSuccessful();

    $question = qaQuestion(qaProfessorClass($professor, 'BSIT-2A'));
    expect($question->task->title)->toBe('Lab 3')
        ->and($question->only('details', 'included_score', 'reply'))
        ->toBe(['details' => 'My paper says 43 out of 50. Could you check it?', 'included_score' => 43, 'reply' => null])
        ->and($question->status())->toBe('seen')
        ->and($question->files->sole()->only('name', 'type'))->toBe(['name' => 'lab-3.png', 'type' => 'image/png']);
});

/** Each term's status, and the history: the term, where it went and how many days ago. */
function qaGradeMoves(SchoolClass $class): array
{
    return [
        array_column($class->termGradeAnswers(), 'gradeStatus'),
        $class->gradeStatusChanges()->reorder('id')->get()
            ->map(fn ($change) => [$change->term, $change->to_status, (int) $change->created_at->diffInDays(now())])->all(),
    ];
}

it('puts Finals under review since yesterday, after Prelim and Midterm were finalized', function () {
    $professor = qaProfessorTester($this);
    $this->freezeSecond();

    qaReset('reyes', 'under-review')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect(qaGradeMoves($class))->toBe([
        ['finalized', 'finalized', 'under_review'],
        [
            ['prelim', 'under_review', 5], ['prelim', 'finalized', 4],
            ['midterm', 'under_review', 3], ['midterm', 'finalized', 2],
            ['finals', 'under_review', 1],
        ],
    ])
        ->and($class->grade_status)->toBe('under_review')
        ->and($class->released_at->equalTo(now()->subDay()))->toBeTrue()
        ->and($class->termGrade('midterm')['finalized_at']->equalTo(now()->subDays(2)))->toBeTrue()
        ->and($class->review_until->toDateString())->toBe(now('Asia/Manila')->addWeek()->toDateString())
        ->and($class->finalized_at)->toBeNull()
        ->and($class->gradeStatusChanges->pluck('changed_by')->unique()->all())->toBe([$professor->id])
        // Lab 1 was corrected while Prelim was still open, not after it was final.
        ->and(ScoreChange::sole()->created_at->lessThan($class->termGrade('prelim')['released_at']))->toBeTrue();

    // Midterm's sessions were held before it was released.
    $released = $class->termGrade('midterm')['released_at']->setTimezone('Asia/Manila')->toDateString();
    expect($class->sessions()->where('term', 'midterm')->get()->map(fn ($session) => $session->held_on->toDateString() < $released)->all())
        ->toBe([true, true]);

    // The question about Lab 3 was asked and read before Finals was released.
    $question = qaQuestion($class);
    expect($question->created_at->lessThan($class->released_at))->toBeTrue()
        ->and($question->acknowledged_at->lessThan($class->released_at))->toBeTrue();
});

it('finalizes the grades after Lab 3 is corrected and the question answered', function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'finalized')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    $change = ScoreChange::whereHas('score.task', fn ($task) => $task->where('title', 'Lab 3'))->sole();
    expect($class->grade_status)->toBe('finalized')
        ->and(array_column($class->termGradeAnswers(), 'gradeStatus'))->toBe(['finalized', 'finalized', 'finalized'])
        ->and(qaOfficialScores($class, 'finals'))->toBe(['Lab 3' => [50, 43], 'Final Exam' => [100, 84]])
        ->and($change->only('old_score', 'new_score', 'reason'))->toBe(['old_score' => 40, 'new_score' => 43, 'reason' => 'Counted again'])
        // The student's grade review lists it as changed since the release.
        ->and($change->created_at->greaterThan($class->released_at))->toBeTrue()
        ->and(qaQuestion($class)->status())->toBe('answered')
        ->and(qaQuestion($class)->reply)->toBe("You're right, it's 43. I corrected it.")
        ->and($class->gradeStatusChanges()->count())->toBe(6);
});

it('starts again from an earlier checkpoint after the grades were finalized', function () {
    $professor = qaProfessorTester($this);
    qaReset('reyes', 'finalized')->assertSuccessful();

    qaReset('reyes', 'finals')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect($class->grade_status)->toBe('entering')
        ->and($class->tasks()->where('term', 'finals')->count())->toBe(0)
        ->and(ScoreQuestion::whereIn('task_id', $class->tasks()->select('id'))->count())->toBe(0);
});

it("keeps the professor's class finalized in the stages after it", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'short-course-goal')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect(array_column($class->termGradeAnswers(), 'gradeStatus'))->toBe(['finalized', 'finalized', 'finalized'])
        ->and(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA203', 'QA205']);
});

it("leaves out the end of the professor's class for a tester who tests only the student", function () {
    qaReset('reyes', 'finalized')->assertSuccessful();

    expect(qaCodes($this->student))->toBe(['QA201', 'QA202']);
});

it('adds the short course, its scores and its goal after the term, one change at a time', function () {
    qaReset('reyes', 'short-course')->assertSuccessful();
    $course = qaEnrolment($this->student, 'QA205');
    expect(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA205'])
        ->and($course->schoolClass->subject->subject_name)->toBe('Basic First Aid')
        ->and($course->schoolClass->computationRule->rule_name)->toBe(ComputationRuleSeeder::TEMPLATE_NAME)
        ->and($course->customTasks()->count())->toBe(0);

    qaReset('reyes', 'short-course-work')->assertSuccessful();
    $course = qaEnrolment($this->student, 'QA205');
    $scores = $course->customTasks()->with('scores')->get()
        ->mapWithKeys(fn (Task $task) => [$task->title => [$task->term, $task->criterion_key, $task->max_score, $task->scores->sole()->student_reported_score]]);
    expect($scores->all())->toBe(['Worksheet 1' => ['prelim', 'AT', 20, 15], 'Practice 1' => ['prelim', 'TLA', 10, 9]])
        ->and($course->termPlans()->count())->toBe(0);

    qaReset('reyes', 'short-course-goal')->assertSuccessful();
    $course = qaEnrolment($this->student, 'QA205');
    expect((float) $course->termPlans()->where('term', 'prelim')->sole()->desired_final_grade)->toBe(80.0)
        // The sandbox's draft of the finals is still there to go back to.
        ->and(array_values(qaEnrolment($this->student, 'QA201')->termPlans()->where('term', 'finals')->sole()->draft_scores))->toBe(['20']);
});

it("adds QA206 after the term, with the student in it and Lab 1's official score", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'news-class')->assertSuccessful();

    $class = qaEnrolment($this->student, 'QA206')->schoolClass;
    expect(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA203', 'QA205', 'QA206'])
        ->and($class->professor_id)->toBe($professor->id)
        ->and($class->computationRule->rule_name)->toBe('Web Lab Rule')
        ->and($class->join_code)->not->toBeNull()
        ->and($class->grade_status)->toBe('entering')
        ->and(qaOfficialScores($class, 'prelim'))->toBe(['Lab 1' => [50, 45]])
        // QA203 keeps its own end.
        ->and(qaProfessorClass($professor, 'BSIT-2A')->grade_status)->toBe('finalized');
});

it("finalizes QA206's Prelim and moves the Midterm target that follows the student's goal", function () {
    qaProfessorTester($this);

    qaReset('reyes', 'course-goal')->assertSuccessful();

    $enrolment = qaEnrolment($this->student, 'QA206');
    $class = $enrolment->schoolClass;
    $plan = $enrolment->termPlans()->sole();
    expect(array_column($class->termGradeAnswers(), 'gradeStatus'))->toBe(['finalized', 'entering', 'entering'])
        ->and(qaOfficialScores($class, 'prelim'))->toBe(['Lab 1' => [50, 45], 'Prelim Exam' => [100, 70]])
        ->and((float) $enrolment->course_goal)->toBe(85.0)
        ->and($plan->term)->toBe('midterm')
        ->and((float) $plan->sandbox_desired_final_grade)->toBe(86.5)
        ->and($plan->follows_goal)->toBeTrue()
        ->and($plan->goal_change['answer'])->toBe('followed')
        ->and($class->gradeStatusChanges()->whereKey($plan->goal_change['changeId'])->sole()->to_status)->toBe('finalized');
});

it("finalizes QA206's Midterm and keeps the Finals target the student chose", function () {
    qaProfessorTester($this);

    qaReset('reyes', 'goal-answered')->assertSuccessful();

    $enrolment = qaEnrolment($this->student, 'QA206');
    $class = $enrolment->schoolClass;
    $plan = $enrolment->termPlans()->where('term', 'finals')->sole();
    expect(array_column($class->termGradeAnswers(), 'gradeStatus'))->toBe(['finalized', 'finalized', 'entering'])
        ->and(qaOfficialScores($class, 'midterm'))->toBe(['Lab 2' => [50, 45], 'Midterm Exam' => [100, 85]])
        ->and((float) $plan->sandbox_desired_final_grade)->toBe(85.0)
        ->and($plan->follows_goal)->toBeFalse()
        ->and($plan->goal_change['from'])->toBe(80)
        ->and($plan->goal_change['answer'])->toBe('changed')
        ->and($class->gradeStatusChanges()->whereKey($plan->goal_change['changeId'])->sole()->term)->toBe('midterm');
});

it("adds the rule from the file, then QA207 with the file's scores, then its attendance", function () {
    $professor = qaProfessorTester($this);

    qaReset('reyes', 'file-rule')->assertSuccessful();
    $rule = $professor->computationRules()->where('rule_name', 'Skills Rule')->sole();
    expect($rule->effective_multipliers)->toBe(['quizzes' => 0.2, 'lab-exercises' => 0.4, 'term-exam' => 0.4])
        ->and($rule->settings['emptyTasks'])->toBe('zero')
        ->and(qaCodes($this->student))->not->toContain('QA207');

    qaReset('reyes', 'imported-scores')->assertSuccessful();
    $class = qaEnrolment($this->student, 'QA207')->schoolClass;
    expect($class->computationRule->rule_name)->toBe('Skills Rule')
        ->and($class->attendance)->toBeNull()
        ->and($class->sessions()->count())->toBe(0)
        ->and(qaOfficialScores($class, 'prelim'))->toBe([
            'Quiz 1' => [20, 17], 'Quiz 2' => [20, 18], 'Exercise 1' => [50, 44], 'Exercise 2' => [50, 47], 'Prelim Exam' => [60, 51],
        ])
        ->and(qaOfficialScores($class, 'midterm'))->toBe(['Quiz 3' => [20, 16], 'Exercise 3' => [50, 45], 'Midterm Exam' => [60, 48]]);

    qaReset('reyes', 'imported-attendance')->assertSuccessful();
    $class = qaEnrolment($this->student, 'QA207')->schoolClass;
    $marks = $class->sessions()->with('marks')->orderBy('held_on')->get()
        ->mapWithKeys(fn ($session) => [$session->held_on->toDateString() => [$session->term, $session->marks->sole()->status]]);
    expect($class->attendance)->toBe(Checkpoints::ATTENDANCE)
        ->and($marks->all())->toBe([
            '2027-01-05' => ['prelim', 'absent'],
            '2027-01-07' => ['prelim', 'present'],
            '2027-01-12' => ['midterm', 'late'],
            '2027-01-14' => ['midterm', 'present'],
        ]);
});

it('builds the whole term for a tester who tests every role', function () {
    $this->tester->update(['roles' => ['student', 'professor', 'parent']]);
    $professor = qaAccount('reyes', 'professor');
    $parent = qaAccount('reyes', 'parent');

    qaReset('reyes', 'finals')->assertSuccessful();

    $class = qaProfessorClass($professor, 'BSIT-2A');
    expect(qaCodes($this->student))->toBe(['QA201', 'QA202', 'QA203'])
        ->and($class->tasks()->whereNull('enrolment_id')->count())->toBe(4)
        ->and($class->sessions()->count())->toBe(2)
        ->and($this->student->linksAsStudent()->sole()->only('parent_id', 'decided_by'))
        ->toBe(['parent_id' => $parent->id, 'decided_by' => $this->student->id]);
});

it('takes the student back to a new account at signed-up, links and guardians included', function () {
    qaReset('reyes', 'finals')->assertSuccessful();
    $parent = qaAccount('reyes', 'parent');
    $this->student->linksAsStudent()->create(['parent_id' => $parent->id, 'relationship' => 'Mother', 'method' => 'details', 'status' => 'waiting_for_student']);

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

it('removes the accounts the tester registered at start', function () {
    $this->tester->update(['roles' => ['student', 'parent']]);
    qaReset('reyes', 'guardian')->assertSuccessful();
    qaAccount('reyes', 'parent');

    qaReset('reyes', 'start')->assertSuccessful();

    expect($this->tester->users()->count())->toBe(0);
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
