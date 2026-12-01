<?php

namespace App\Support\Qa;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\QaTester;
use App\Models\User;
use App\Support\StudentSubjects;
use Database\Seeders\ComputationRuleSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * The QA checkpoints (T-JM-45): a tester's data as each task of the term starts
 * (docs/qa/TASKS.md). `php artisan qa:reset <tester> --from=<QA-n>` restores the
 * one that task starts from. Each checkpoint holds what the tasks before it made,
 * with the data their goals give; they build on each other in this order.
 */
class Checkpoints
{
    /** The checkpoints, in the order of a real term. */
    public const NAMES = [
        'start',
        'signed-up',
        'profile',
        'rule',
        'subjects',
        'prelims',
        'midterm-plan',
        'midterms',
        'finals',
        'professor-class',
    ];

    /**
     * Checkpoints with a professor's class, which need the professor's workspace
     * (T-JM-9). A task that starts from one can't be reset to yet.
     */
    public const NEEDS_PROFESSOR = ['professor-class'];

    /** The accounts testers register themselves (QaSeeder makes the administrators). */
    public const REGISTERED_ROLES = ['student', 'professor', 'parent'];

    public const PROFILE = [
        'student_number' => '2026-99999',
        'program' => 'BS Information Technology',
        'year_level' => '2nd Year',
        'program_section' => 'BSIT-2A',
    ];

    public const RULE_NAME = 'My Lecture Rule';

    /** The rule's criteria: id, name and share of the grade. */
    public const RULE_CRITERIA = [
        ['quizzes', 'Quizzes', 0.3],
        ['activities', 'Activities', 0.3],
        ['exam', 'Exam', 0.4],
    ];

    /** The subjects, by code: name, professor, and the rule (null: the template). */
    public const SUBJECTS = [
        'QA201' => ['name' => 'Data Structures', 'professor' => 'Prof. Ana Lim', 'rule' => self::RULE_NAME],
        'QA202' => ['name' => 'Technical Writing', 'professor' => 'Prof. Ben Cruz', 'rule' => null],
    ];

    public const MIDTERM_TARGET = 88;

    /** What the student expects on QA201's Midterm quizzes and activities (the sandbox). */
    public const MIDTERM_EXPECTED = 90;

    /**
     * Each term's tasks and self-reported scores, by subject: criterion, title,
     * maximum and score.
     */
    public const SCORES = [
        'prelim' => [
            'QA201' => [
                ['quizzes', 'Quiz 1', 20, 18],
                ['quizzes', 'Quiz 2', 20, 16],
                ['activities', 'Activity 1', 50, 45],
                ['exam', 'Prelim Exam', 100, 76],
            ],
            'QA202' => [
                ['AT', 'Essay 1', 50, 40],
                ['TLA', 'Workshop 1', 10, 9],
                ['Exam', 'Prelim Exam', 100, 70],
            ],
        ],
        'midterm' => [
            'QA201' => [
                ['quizzes', 'Quiz 3', 20, 19],
                ['quizzes', 'Quiz 4', 20, 17],
                ['activities', 'Activity 2', 50, 46],
                ['exam', 'Midterm Exam', 100, 84],
            ],
            'QA202' => [
                ['AT', 'Essay 2', 50, 43],
                ['TLA', 'Workshop 2', 10, 8],
                ['Exam', 'Midterm Exam', 100, 75],
            ],
        ],
        'finals' => [
            'QA201' => [
                ['quizzes', 'Quiz 5', 20, 16],
                ['activities', 'Activity 3', 50, 40],
                ['exam', 'Final Exam', 100, 78],
            ],
            'QA202' => [
                ['AT', 'Essay 3', 50, 45],
                ['TLA', 'Workshop 3', 10, 10],
                ['Exam', 'Final Exam', 100, 68],
            ],
        ],
    ];

    /**
     * Restores a checkpoint for one tester, in one transaction.
     *
     * @throws InvalidArgumentException when it can't be restored
     */
    public static function restore(QaTester $tester, string $name): void
    {
        QaSite::ensureEnabled();
        if (! in_array($name, self::NAMES, true)) {
            throw new InvalidArgumentException("\"$name\" isn't a checkpoint.");
        }
        if (in_array($name, self::NEEDS_PROFESSOR, true)) {
            throw new InvalidArgumentException("\"$name\" needs the professor's workspace (T-JM-9), which isn't built yet.");
        }

        DB::transaction(function () use ($tester, $name) {
            if ($name === 'start') {
                self::deleteRegisteredAccounts($tester);

                return;
            }

            $student = $tester->account('student')
                ?? throw new InvalidArgumentException("{$tester->lastname} has no student account yet: they register it in the first task.");
            self::clear($student);

            $stages = [
                'profile' => fn () => $student->ensureProfile()->update(self::PROFILE),
                'rule' => fn () => self::rule($student),
                'subjects' => fn () => self::subjects($student),
                'prelims' => fn () => self::scores($student, 'prelim'),
                'midterm-plan' => fn () => self::midtermPlan($student),
                'midterms' => fn () => self::scores($student, 'midterm'),
                'finals' => fn () => self::scores($student, 'finals'),
            ];
            $until = array_search($name, self::NAMES, true);
            foreach ($stages as $stage => $build) {
                // A checkpoint is named after the last stage it holds: `rule` has the
                // profile and the rule, and no subjects yet.
                if (array_search($stage, self::NAMES, true) > $until) {
                    break;
                }
                $build();
            }
        });
    }

    /** The accounts the tester registered, with what they own; not their administrator. */
    private static function deleteRegisteredAccounts(QaTester $tester): void
    {
        $tester->users()->whereIn('role', self::REGISTERED_ROLES)->get()
            ->each(function (User $user) {
                // `school_classes.created_by` is restrict: the user's own classes go first.
                $user->createdClasses()->delete();
                $user->delete();
            });
    }

    /** The student as just registered: no subjects, rules, guardians or links. */
    private static function clear(User $student): void
    {
        $student->createdClasses()->delete();
        $student->enrolments()->delete();
        $student->computationRules()->delete();
        $student->guardians()->delete();
        $student->parentLinkCode()->delete();
        $student->linksAsStudent()->delete();
        $student->ensureProfile()->update([
            'username' => null,
            'phone' => null,
            'student_number' => null,
            'program' => null,
            'year_level' => null,
            'program_section' => 'New Student',
            'bio' => null,
        ]);
    }

    private static function rule(User $student): void
    {
        $criteria = self::RULE_CRITERIA;
        $student->computationRules()->create([
            'rule_name' => self::RULE_NAME,
            'tags' => ['Undergraduate'],
            'schools' => ['University of the Immaculate Conception'],
            'criteria' => array_map(
                fn (array $leaf) => ['id' => $leaf[0], 'name' => $leaf[1], 'weight' => $leaf[2], 'children' => []],
                $criteria,
            ),
            'effective_multipliers' => array_combine(array_column($criteria, 0), array_column($criteria, 2)),
        ]);
    }

    private static function subjects(User $student): void
    {
        foreach (self::SUBJECTS as $code => $subject) {
            $rule = $subject['rule'] === null
                ? ComputationRule::whereNull('user_id')->where('rule_name', ComputationRuleSeeder::TEMPLATE_NAME)->firstOrFail()
                : $student->computationRules()->where('rule_name', $subject['rule'])->firstOrFail();
            StudentSubjects::add($student, [
                'subjectCode' => $code,
                'subjectName' => $subject['name'],
                'professorName' => $subject['professor'],
                'programSection' => self::PROFILE['program_section'],
                'computationRuleId' => $rule->id,
            ]);
        }
    }

    /** One term's tasks and scores, a minute apart so the history keeps their order. */
    private static function scores(User $student, string $term): void
    {
        $at = Carbon::now()->subDay();
        foreach (self::SCORES[$term] as $code => $tasks) {
            $enrolment = self::enrolment($student, $code);
            foreach ($tasks as [$criterion, $title, $max, $score]) {
                $at = $at->copy()->addMinute();
                $task = $enrolment->customTasks()->create([
                    'school_class_id' => $enrolment->school_class_id,
                    'term' => $term,
                    'criterion_key' => $criterion,
                    'title' => $title,
                    'max_score' => $max,
                    'created_by' => $student->id,
                ]);
                $task->scores()->create([
                    'enrolment_id' => $enrolment->id,
                    'student_reported_score' => $score,
                    'student_scored_at' => $at,
                ]);
            }
        }
    }

    private static function midtermPlan(User $student): void
    {
        self::enrolment($student, 'QA201')->termPlans()->create([
            'term' => 'midterm',
            'desired_final_grade' => self::MIDTERM_TARGET,
            'criteria' => [
                'quizzes' => ['expected' => self::MIDTERM_EXPECTED],
                'activities' => ['expected' => self::MIDTERM_EXPECTED],
            ],
        ]);
    }

    private static function enrolment(User $student, string $code): Enrolment
    {
        return $student->enrolments()
            ->whereHas('schoolClass.subject', fn ($subject) => $subject->where('subject_code', $code))
            ->firstOrFail();
    }
}
