<?php

namespace App\Support\Qa;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\QaTester;
use App\Models\SchoolClass;
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\RuleSettings;
use App\Support\Semesters;
use App\Support\StudentSubjects;
use Database\Seeders\ComputationRuleSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * The QA checkpoints (T-JM-45, T-JM-58): a tester's data as each task of the
 * term starts (docs/qa/TASKS.md). `php artisan qa:reset <tester> --from=<QA-n>`
 * restores the one that task starts from. Each checkpoint is named after the
 * last change it holds, and holds every change before it, in this order.
 *
 * A change made by a task that uses other roles than the student's (a role
 * stage, ROLE_STAGES) is part of the chain only for testers who test all of
 * those roles: the others never got that task. A task names the last
 * checkpoint before it, role stage or not, so restoring it gives every tester
 * the term as far as they got.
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
        'quiz-1',
        'lab-day',
        'rule-weights',
        'art-rule',
        'art-subject',
        'week-1-work',
        'prelims',
        'prelims-fixed',
        'professor-class',
        'second-section',
        'midterm-plan',
        'midterm-work',
        'score-corrected',
        'section-fixed',
        'professor-midterm',
        'class-outcomes',
        'attendance',
        'lab-rule-copy',
        'art-rule-gone',
        'dropped',
        'midterms',
        'guardian',
        'parent-link',
        'finals-work',
        'drafts',
        'finals',
        'professor-finals',
        'score-question',
        'under-review',
        'finalized',
        'short-course',
        'short-course-work',
        'short-course-goal',
        'news-class',
        'course-goal',
        'goal-answered',
        'file-rule',
        'imported-scores',
        'imported-attendance',
    ];

    /** The changes made by tasks with other roles: the roles each needs. */
    public const ROLE_STAGES = [
        'professor-class' => ['student', 'professor'],
        'second-section' => ['professor'],
        'score-corrected' => ['student', 'professor'],
        'section-fixed' => ['professor'],
        'professor-midterm' => ['professor'],
        'class-outcomes' => ['professor'],
        'attendance' => ['student', 'professor'],
        'lab-rule-copy' => ['professor'],
        'parent-link' => ['student', 'parent'],
        'professor-finals' => ['student', 'professor'],
        'score-question' => ['student', 'professor'],
        'under-review' => ['student', 'professor'],
        'finalized' => ['student', 'professor'],
        'news-class' => ['student', 'professor'],
        'course-goal' => ['student', 'professor'],
        'goal-answered' => ['student', 'professor'],
        'file-rule' => ['professor'],
        'imported-scores' => ['student', 'professor'],
        'imported-attendance' => ['student', 'professor'],
    ];

    /**
     * Role stages whose workspace isn't built yet, so they can't be restored
     * (docs/qa/WRITING_TASKS.md). Every role's workspace is built (T-JM-78).
     */
    public const NOT_BUILT = [];

    public const PROFILE = [
        'student_number' => '2026-99999',
        'program' => 'BS Information Technology',
        'year_level' => '2nd Year',
        'program_section' => 'BSIT-2A',
    ];

    public const RULE_NAME = 'My Lecture Rule';

    /** The rule's criteria: id, name and share of the grade, as QA-3 makes them. */
    public const RULE_CRITERIA = [
        ['quizzes', 'Quizzes', 0.3],
        ['activities', 'Activities', 0.3],
        ['exam', 'Exam', 0.4],
    ];

    /** The shares after QA-8 (the syllabus's real weights). */
    public const RULE_WEIGHTS = ['quizzes' => 0.25, 'activities' => 0.35, 'exam' => 0.4];

    /** QA-9's copy of the template. */
    public const ART_RULE_NAME = 'Art Rule';

    /** The subjects, by code: name, professor, and the rule (null: the template). */
    public const SUBJECTS = [
        'QA201' => ['name' => 'Data Structures', 'professor' => 'Prof. Ana Lim', 'rule' => self::RULE_NAME],
        'QA202' => ['name' => 'Technical Writing', 'professor' => 'Prof. Ben Cruz', 'rule' => null],
    ];

    /** The subject QA-11 adds and QA-35 drops. */
    public const FORGOTTEN_SUBJECT = ['code' => 'QA204', 'name' => 'Art Appreciation', 'professor' => 'Prof. Carla Diaz'];

    /** The subject QA-59 adds in Simple view, on the template. */
    public const SHORT_COURSE = ['code' => 'QA205', 'name' => 'Basic First Aid', 'professor' => 'Ms. Dina Flores'];

    /** QA-61: My Goal for QA205's Prelim. */
    public const SHORT_COURSE_GOAL = 80;

    public const MIDTERM_TARGET = 88;

    /** What the student expects on QA201's Midterm quizzes and activities (the sandbox). */
    public const MIDTERM_EXPECTED = 90;

    /** QA-15: Quiz 2's score, corrected. */
    public const QUIZ_2_FIXED = 18;

    /** QA-38: the guardian details, for the tester's own parent account. */
    public const GUARDIAN = ['name' => 'Rosa Villanueva', 'relationship' => 'Mother'];

    /** QA-44: the draft score tried for QA201's Quiz 5. */
    public const DRAFT_QUIZ_5 = '20';

    /** QA-16: the professor's class, its subject and its rule. */
    public const PROFESSOR_SUBJECT = ['code' => 'QA203', 'name' => 'Web Development'];

    public const PROFESSOR_RULE_NAME = 'Web Lab Rule';

    /** Web Lab Rule's criteria: id, name and share of the grade. */
    public const PROFESSOR_RULE_CRITERIA = [
        ['labs', 'Labs', 0.6],
        ['exam', 'Exam', 0.4],
    ];

    /** QA-17: the professor's second section of QA203. */
    public const SECOND_SECTION = 'BSIT-2B';

    /** QA-73: the professor's class whose news the student follows. */
    public const NEWS_SUBJECT = ['code' => 'QA206', 'name' => 'Mobile Development'];

    /** QA-74: the student's goal for QA206, and the Midterm target that follows it, before and after Prelim is final. */
    public const COURSE_GOAL = ['goal' => 85, 'from' => 85, 'to' => 86.5];

    /** QA-75: the Finals target the student typed, and what they changed it to. */
    public const TYPED_TARGET = ['from' => 80, 'to' => 85];

    /** QA-77: the professor's rule made from qa-class-record.xlsx. */
    public const FILE_RULE_NAME = 'Skills Rule';

    public const FILE_RULE_CRITERIA = [
        ['quizzes', 'Quizzes', 0.2],
        ['lab-exercises', 'Lab Exercises', 0.4],
        ['term-exam', 'Term Exam', 0.4],
    ];

    /** What the file's formulas show beside the weights. */
    public const FILE_RULE_SETTINGS = [
        'emptyTasks' => 'zero',
        'descriptors' => [['min' => 0, 'label' => 'Failed'], ['min' => 75, 'label' => 'Passed']],
    ];

    /** QA-79: the professor's class whose record comes from that file. */
    public const FILE_SUBJECT = ['code' => 'QA207', 'name' => 'Information Management'];

    /** QA-81: the file's dates, with the student's mark on each: term, date and mark. */
    public const FILE_SESSIONS = [
        ['prelim', '2027-01-05', 'absent'],
        ['prelim', '2027-01-07', 'present'],
        ['midterm', '2027-01-12', 'late'],
        ['midterm', '2027-01-14', 'present'],
    ];

    /**
     * The professor's tasks and the student's official scores, by stage: term,
     * criterion, title, maximum and score.
     */
    public const OFFICIAL_SCORES = [
        'professor-class' => [
            ['prelim', 'labs', 'Lab 1', 50, 42],
            ['prelim', 'exam', 'Prelim Exam', 100, 81],
        ],
        'professor-midterm' => [
            ['midterm', 'labs', 'Lab 2', 50, 47],
            ['midterm', 'exam', 'Midterm Exam', 100, 88],
        ],
        'professor-finals' => [
            ['finals', 'labs', 'Lab 3', 50, 40],
            ['finals', 'exam', 'Final Exam', 100, 84],
        ],
        'news-class' => [
            ['prelim', 'labs', 'Lab 1', 50, 45],
        ],
        'course-goal' => [
            ['prelim', 'exam', 'Prelim Exam', 100, 70],
        ],
        'goal-answered' => [
            ['midterm', 'labs', 'Lab 2', 50, 45],
            ['midterm', 'exam', 'Midterm Exam', 100, 85],
        ],
        'imported-scores' => [
            ['prelim', 'quizzes', 'Quiz 1', 20, 17],
            ['prelim', 'quizzes', 'Quiz 2', 20, 18],
            ['prelim', 'lab-exercises', 'Exercise 1', 50, 44],
            ['prelim', 'lab-exercises', 'Exercise 2', 50, 47],
            ['prelim', 'term-exam', 'Prelim Exam', 60, 51],
            ['midterm', 'quizzes', 'Quiz 3', 20, 16],
            ['midterm', 'lab-exercises', 'Exercise 3', 50, 45],
            ['midterm', 'term-exam', 'Midterm Exam', 60, 48],
        ],
    ];

    /** QA-20: Lab 1 corrected, with the professor's reason. */
    public const LAB_1_CORRECTED = 45;

    public const CORRECTION_REASON = 'Rechecked against the rubric';

    /** QA-53: the student's own count of Lab 3, which QA-56's correction agrees with. */
    public const LAB_3_OWN = 43;

    public const LAB_3_REASON = 'Counted again';

    /** QA-54: the student's question about Lab 3, and QA-56's reply. */
    public const QUESTION = [
        'details' => 'My paper says 43 out of 50. Could you check it?',
        'reply' => "You're right, it's 43. I corrected it.",
    ];

    /** The question's photo: one white pixel, the smallest PNG. */
    private const QUESTION_PHOTO = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

    /** QA-29: BSIT-2A's course outcomes. */
    public const COURSE_OUTCOMES = [
        ['criterionKey' => 'labs', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70],
        ['criterionKey' => 'exam', 'label' => 'CO2', 'passingMark' => 85, 'target' => 60],
    ];

    /** QA-30: BSIT-2A's attendance settings, the usual counts. */
    public const ATTENDANCE = ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6];

    /** QA-31: the professor's 50/50 copy of Web Lab Rule. */
    public const PROFESSOR_RULE_COPY = ['name' => 'Web Lab Rule (50/50)', 'weights' => ['labs' => 0.5, 'exam' => 0.5]];

    /**
     * Each day's tasks and self-reported scores: subject, term, criterion,
     * title, maximum and score.
     */
    public const SCORES = [
        'quiz-1' => [
            ['QA201', 'prelim', 'quizzes', 'Quiz 1', 20, 18],
        ],
        'lab-day' => [
            ['QA202', 'prelim', 'TLA', 'Workshop 1', 10, 9],
            ['QA201', 'prelim', 'quizzes', 'Quiz 2', 20, 16],
        ],
        'week-1-work' => [
            ['QA202', 'prelim', 'AT', 'Essay 1', 50, 40],
            ['QA201', 'prelim', 'activities', 'Activity 1', 50, 45],
            ['QA204', 'prelim', 'AT', 'Reading Quiz 1', 25, 12],
        ],
        'prelims' => [
            ['QA201', 'prelim', 'exam', 'Prelim Exam', 100, 76],
            ['QA202', 'prelim', 'Exam', 'Prelim Exam', 100, 70],
        ],
        'midterm-work' => [
            ['QA201', 'midterm', 'quizzes', 'Quiz 3', 20, 19],
            ['QA201', 'midterm', 'quizzes', 'Quiz 4', 20, 17],
            ['QA201', 'midterm', 'activities', 'Activity 2', 50, 46],
            ['QA202', 'midterm', 'AT', 'Essay 2', 50, 43],
            ['QA202', 'midterm', 'TLA', 'Workshop 2', 10, 8],
        ],
        'midterms' => [
            ['QA201', 'midterm', 'exam', 'Midterm Exam', 100, 84],
            ['QA202', 'midterm', 'Exam', 'Midterm Exam', 100, 75],
        ],
        'finals-work' => [
            ['QA201', 'finals', 'quizzes', 'Quiz 5', 20, 16],
            ['QA201', 'finals', 'activities', 'Activity 3', 50, 40],
            ['QA202', 'finals', 'AT', 'Essay 3', 50, 45],
            ['QA202', 'finals', 'TLA', 'Workshop 3', 10, 10],
        ],
        'finals' => [
            ['QA201', 'finals', 'exam', 'Final Exam', 100, 78],
            ['QA202', 'finals', 'Exam', 'Final Exam', 100, 68],
        ],
        'short-course-work' => [
            ['QA205', 'prelim', 'AT', 'Worksheet 1', 20, 15],
            ['QA205', 'prelim', 'TLA', 'Practice 1', 10, 9],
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
        $until = array_search($name, self::NAMES, true);
        if ($until === false) {
            throw new InvalidArgumentException("\"$name\" isn't a checkpoint.");
        }
        $stages = array_values(array_filter(
            array_slice(self::NAMES, 0, $until + 1),
            fn (string $stage) => self::appliesTo($stage, $tester),
        ));
        foreach ($stages as $stage) {
            if (in_array($stage, self::NOT_BUILT, true)) {
                throw new InvalidArgumentException("\"$stage\" can't be restored yet: its workspace isn't built.");
            }
        }

        DB::transaction(function () use ($tester, $stages) {
            // qa:roster's students aren't part of any checkpoint.
            QaRoster::delete($tester);
            if ($stages === ['start']) {
                self::deleteRegisteredAccounts($tester);

                return;
            }

            $student = $tester->account('student')
                ?? throw new InvalidArgumentException("{$tester->lastname} has no student account yet: they register it in the first task.");
            self::clearProfessor($tester);
            self::clear($student);
            foreach ($stages as $stage) {
                self::build($stage, $tester, $student);
            }
        });
    }

    /** Whether a stage is part of this tester's term: role stages need all their roles. */
    public static function appliesTo(string $stage, QaTester $tester): bool
    {
        return array_diff(self::ROLE_STAGES[$stage] ?? [], $tester->roles) === [];
    }

    private static function build(string $stage, QaTester $tester, User $student): void
    {
        if (array_key_exists($stage, self::SCORES)) {
            self::scores($student, $stage);

            return;
        }
        match ($stage) {
            'profile' => $student->ensureProfile()->update(self::PROFILE),
            'rule' => self::rule($student),
            'subjects' => self::subjects($student),
            'rule-weights' => self::ruleWeights($student),
            'art-rule' => self::artRule($student),
            'art-subject' => self::addSubject($student, self::FORGOTTEN_SUBJECT['code'], self::FORGOTTEN_SUBJECT['name'], self::FORGOTTEN_SUBJECT['professor'], self::rule($student, self::ART_RULE_NAME)),
            'prelims-fixed' => self::fixQuiz2($student),
            'midterm-plan' => self::midtermPlan($student),
            'art-rule-gone' => self::artRuleGone($student),
            'dropped' => self::enrolment($student, self::FORGOTTEN_SUBJECT['code'])->schoolClass->delete(),
            'guardian' => $student->guardians()->create([
                ...self::GUARDIAN,
                'email' => QaSite::email($tester->lastname, 'parent'),
            ]),
            'professor-class' => self::professorClass($tester, $student),
            'second-section' => self::secondSection($tester),
            // Dated on its day, so it is from before Prelim's release.
            'score-corrected' => self::correctScore($tester, 'Lab 1', self::LAB_1_CORRECTED, self::CORRECTION_REASON, self::dayOf($stage)),
            'section-fixed' => self::professorClassOf($tester, self::SECOND_SECTION)
                ->update(['units' => 2, 'join_code' => SchoolClass::newJoinCode()]),
            'professor-midterm' => self::officialScores($tester, $stage),
            'class-outcomes' => self::classOutcomes($tester),
            'attendance' => self::attendance($tester),
            'lab-rule-copy' => self::labRuleCopy($tester),
            'parent-link' => self::parentLink($tester, $student),
            'news-class' => self::newsClass($tester, $student),
            'course-goal' => self::courseGoal($tester, $student),
            'goal-answered' => self::goalAnswered($tester, $student),
            'file-rule' => self::newProfessorRule(self::professor($tester), self::FILE_RULE_NAME, self::FILE_RULE_CRITERIA, self::FILE_RULE_SETTINGS),
            'imported-scores' => self::importedScores($tester, $student),
            'imported-attendance' => self::importedAttendance($tester),
            'drafts' => self::drafts($student),
            'professor-finals' => self::professorFinals($tester),
            'score-question' => self::scoreQuestion($tester),
            'under-review' => self::underReview($tester),
            'finalized' => self::finalized($tester),
            'short-course' => self::addSubject($student, self::SHORT_COURSE['code'], self::SHORT_COURSE['name'], self::SHORT_COURSE['professor'], self::template()),
            'short-course-goal' => self::enrolment($student, self::SHORT_COURSE['code'])->termPlans()->create([
                'term' => 'prelim',
                'desired_final_grade' => self::SHORT_COURSE_GOAL,
            ]),
            default => null, // start and signed-up: the student as just registered
        };
    }

    /** The accounts the tester registered, with what they own. */
    private static function deleteRegisteredAccounts(QaTester $tester): void
    {
        $tester->users()->get()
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
        $student->enrolments()->withEnded()->delete();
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

    /**
     * The professor's account as just registered: no classes or
     * rules. The account itself stays, as the parent's does.
     */
    private static function clearProfessor(QaTester $tester): void
    {
        $professor = $tester->account('professor');
        if ($professor === null) {
            return;
        }
        // `school_classes.computation_rule_id` is restrict: the classes go first.
        $professor->createdClasses()->delete();
        $professor->computationRules()->delete();
    }

    /** The student's rule with this name; My Lecture Rule is made the first time. */
    private static function rule(User $student, string $name = self::RULE_NAME): ComputationRule
    {
        $rule = $student->computationRules()->where('rule_name', $name)->first();
        if ($rule !== null || $name !== self::RULE_NAME) {
            return $rule ?? throw new InvalidArgumentException("The checkpoint has no rule \"$name\".");
        }
        $criteria = self::RULE_CRITERIA;

        return $student->computationRules()->create([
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

    private static function ruleWeights(User $student): void
    {
        $rule = self::rule($student);
        $rule->update([
            'criteria' => array_map(
                fn (array $leaf) => [...$leaf, 'weight' => self::RULE_WEIGHTS[$leaf['id']]],
                $rule->criteria,
            ),
            'effective_multipliers' => self::RULE_WEIGHTS,
        ]);
    }

    private static function template(): ComputationRule
    {
        return ComputationRule::whereNull('user_id')->where('rule_name', ComputationRuleSeeder::TEMPLATE_NAME)->firstOrFail();
    }

    /** QA-9: the template's copy, renamed, reweighted and with Art Project split. */
    private static function artRule(User $student): void
    {
        $student->computationRules()->create([
            'rule_name' => self::ART_RULE_NAME,
            'tags' => ['Undergraduate'],
            'schools' => ['University of the Immaculate Conception'],
            'criteria' => [
                [
                    'id' => 'classwork',
                    'name' => 'Classwork',
                    'weight' => 0.6,
                    'children' => [
                        ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
                        ['id' => 'TLA', 'name' => 'TLA', 'weight' => 0.3, 'children' => []],
                    ],
                ],
                [
                    'id' => 'art-project',
                    'name' => 'Art Project',
                    'weight' => 0.4,
                    'children' => [
                        // Splitting keeps the old id on the first new criterion (spec/grading-rules.md §4).
                        ['id' => 'Exam', 'name' => 'Sketchbook', 'weight' => 0.5, 'children' => []],
                        ['id' => 'final-piece', 'name' => 'Final Piece', 'weight' => 0.5, 'children' => []],
                    ],
                ],
            ],
            'effective_multipliers' => ['AT' => 0.42, 'TLA' => 0.18, 'Exam' => 0.2, 'final-piece' => 0.2],
            'copied_from_rule_id' => self::template()->id,
        ]);
    }

    /** QA-34: Art Rule deleted, its subject moved to the template. */
    private static function artRuleGone(User $student): void
    {
        $art = self::rule($student, self::ART_RULE_NAME);
        SchoolClass::where('computation_rule_id', $art->id)->update(['computation_rule_id' => self::template()->id]);
        $art->delete();
    }

    private static function subjects(User $student): void
    {
        foreach (self::SUBJECTS as $code => $subject) {
            $rule = $subject['rule'] === null ? self::template() : self::rule($student, $subject['rule']);
            self::addSubject($student, $code, $subject['name'], $subject['professor'], $rule);
        }
    }

    private static function addSubject(User $student, string $code, string $name, string $professor, ComputationRule $rule): void
    {
        StudentSubjects::add($student, [
            'subjectCode' => $code,
            'subjectName' => $name,
            'professorName' => $professor,
            'programSection' => self::PROFILE['program_section'],
            'computationRuleId' => $rule->id,
        ]);
    }

    /** When a stage's changes were made: a day apart, in the term's order. */
    private static function dayOf(string $stage): Carbon
    {
        return Carbon::now()->subDays(count(self::NAMES) - array_search($stage, self::NAMES, true));
    }

    /** One day's tasks and scores, a minute apart so the history keeps their order. */
    private static function scores(User $student, string $stage): void
    {
        $at = self::dayOf($stage);
        foreach (self::SCORES[$stage] as [$code, $term, $criterion, $title, $max, $score]) {
            $at = $at->copy()->addMinute();
            $enrolment = self::enrolment($student, $code);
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

    /** QA-15: Quiz 2 corrected; its first score time is kept. */
    private static function fixQuiz2(User $student): void
    {
        self::enrolment($student, 'QA201')->customTasks()->where('title', 'Quiz 2')->sole()
            ->scores()->sole()->update(['student_reported_score' => self::QUIZ_2_FIXED]);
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

    /** QA-44: a draft score for Quiz 5 in QA201's Finals sandbox. */
    private static function drafts(User $student): void
    {
        $enrolment = self::enrolment($student, 'QA201');
        $quiz5 = $enrolment->customTasks()->where('title', 'Quiz 5')->sole();
        $enrolment->termPlans()->updateOrCreate(['term' => 'finals'], [
            'draft_scores' => [(string) $quiz5->id => self::DRAFT_QUIZ_5],
        ]);
    }

    /** QA-39: the tester's parent linked as Mother with the guardian details, allowed by the student. */
    private static function parentLink(QaTester $tester, User $student): void
    {
        $parent = $tester->account('parent')
            ?? throw new InvalidArgumentException("{$tester->lastname} has no parent account yet: they register it in the parent link task.");
        $student->linksAsStudent()->create([
            'parent_id' => $parent->id,
            'relationship' => self::GUARDIAN['relationship'],
            'method' => 'details',
            'typed_student_number' => $student->profile?->student_number,
            'status' => 'approved',
            'decided_by' => $student->id,
            'decided_at' => now(),
        ]);
    }

    /**
     * QA-16: the tester's professor with Web Lab Rule and QA203
     * BSIT-2A, the student in it with the official Prelim scores.
     */
    private static function professorClass(QaTester $tester, User $student): void
    {
        $professor = self::professor($tester);
        $rule = self::newProfessorRule($professor, self::PROFESSOR_RULE_NAME, self::PROFESSOR_RULE_CRITERIA);
        $class = self::newProfessorClass($professor, self::PROFILE['program_section'], $rule, SchoolClass::newJoinCode());
        $class->enrolments()->create([
            'student_id' => $student->id,
            'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
        ]);
        self::officialScores($tester, 'professor-class');
    }

    /**
     * A rule of the professor's, saved from the editor.
     *
     * @param  list<array{string, string, float}>  $criteria  id, name and share of the grade
     * @param  array<string, mixed>  $settings  those that aren't the defaults
     */
    private static function newProfessorRule(User $professor, string $name, array $criteria, array $settings = []): ComputationRule
    {
        return $professor->computationRules()->create([
            'rule_name' => $name,
            'tags' => ['Undergraduate'],
            'schools' => ['University of the Immaculate Conception'],
            'criteria' => array_map(
                fn (array $leaf) => ['id' => $leaf[0], 'name' => $leaf[1], 'weight' => $leaf[2], 'children' => []],
                $criteria,
            ),
            'effective_multipliers' => array_combine(array_column($criteria, 0), array_column($criteria, 2)),
            // A rule saved from the editor has every setting's default (T-JM-63).
            'settings' => RuleSettings::normalize($settings),
        ]);
    }

    /** QA-17: QA203 BSIT-2B, 3 units, Web Lab Rule, joining off, no students. */
    private static function secondSection(QaTester $tester): void
    {
        self::newProfessorClass(self::professor($tester), self::SECOND_SECTION, self::webLabRule($tester), null);
    }

    /** @param  array{code: string, name: string}  $subject */
    private static function newProfessorClass(User $professor, string $section, ComputationRule $rule, ?string $joinCode, array $subject = self::PROFESSOR_SUBJECT): SchoolClass
    {
        return SchoolClass::create([
            'subject_id' => Subject::findOrCreateFor($subject['code'], $subject['name'], $professor)->id,
            'professor_id' => $professor->id,
            'created_by' => $professor->id,
            'program_section' => $section,
            'semester' => Semesters::current()['semester'],
            'academic_year' => Semesters::current()['academicYear'],
            'units' => 3,
            'computation_rule_id' => $rule->id,
            'status' => 'verified',
            'join_code' => $joinCode,
        ]);
    }

    /**
     * A day's professor's tasks in BSIT-2A of QA203, or of another subject, each
     * numbered next in its criterion, with the student's official scores, a minute apart.
     */
    private static function officialScores(QaTester $tester, string $stage, string $code = self::PROFESSOR_SUBJECT['code']): void
    {
        $professor = self::professor($tester);
        $class = self::professorClassOf($tester, self::PROFILE['program_section'], $code);
        $enrolment = $class->enrolments()->sole();
        $at = self::dayOf($stage);
        foreach (self::OFFICIAL_SCORES[$stage] as [$term, $criterion, $title, $max, $score]) {
            $at = $at->copy()->addMinute();
            $task = $class->tasks()->create([
                'term' => $term,
                'criterion_key' => $criterion,
                'sequence_number' => $class->tasks()->where('term', $term)->where('criterion_key', $criterion)->count() + 1,
                'title' => $title,
                'max_score' => $max,
                'created_by' => $professor->id,
            ]);
            $task->scores()->create([
                'enrolment_id' => $enrolment->id,
                'official_score' => $score,
                'official_scored_at' => $at,
                'official_scored_by' => $professor->id,
            ]);
        }
    }

    /** QA-20 and QA-56: an official score of BSIT-2A corrected, the change recorded with its reason. */
    private static function correctScore(QaTester $tester, string $title, int $corrected, string $reason, Carbon $at): void
    {
        $professor = self::professor($tester);
        $score = self::professorClassOf($tester, self::PROFILE['program_section'])
            ->tasks()->where('title', $title)->sole()->scores()->sole();
        ScoreChange::create([
            'score_id' => $score->id,
            'old_score' => $score->official_score,
            'new_score' => $corrected,
            'changed_by' => $professor->id,
            'reason' => $reason,
        ])->forceFill(['created_at' => $at])->save();
        // The first score time is kept (spec/roles/professor.md §5).
        $score->update(['official_score' => $corrected, 'official_scored_by' => $professor->id]);
    }

    /** QA-53: BSIT-2A's Finals scores, with the student's own count of Lab 3. */
    private static function professorFinals(QaTester $tester): void
    {
        self::officialScores($tester, 'professor-finals');
        $score = self::lab3($tester)->scores()->sole();
        $score->update([
            'student_reported_score' => self::LAB_3_OWN,
            'student_scored_at' => $score->official_scored_at->copy()->subHour(),
        ]);
    }

    /** QA-54: the student's question about Lab 3, with a photo, acknowledged by the professor. */
    private static function scoreQuestion(QaTester $tester): void
    {
        $task = self::lab3($tester);
        ScoreQuestion::create([
            'task_id' => $task->id,
            'enrolment_id' => $task->scores()->sole()->enrolment_id,
            'details' => self::QUESTION['details'],
            'included_score' => self::LAB_3_OWN,
            'acknowledged_at' => now(),
        ])->files()->create([
            'name' => 'lab-3.png',
            'type' => 'image/png',
            'size' => strlen(base64_decode(self::QUESTION_PHOTO)),
            'content' => 'data:image/png;base64,'.self::QUESTION_PHOTO,
        ]);
    }

    /**
     * QA-55: BSIT-2A's Prelim and Midterm released and finalized, then Finals
     * released yesterday, to be checked within a week.
     */
    private static function underReview(QaTester $tester): void
    {
        $class = self::professorClassOf($tester, self::PROFILE['program_section']);
        $professor = self::professor($tester);
        // The attendance stage's Midterm sessions, held before Midterm is released.
        foreach ($class->sessions()->where('term', 'midterm')->get() as $session) {
            $session->update(['held_on' => $session->held_on->subDays(4)]);
        }
        // The question about Lab 3, asked and read before Finals is released.
        ScoreQuestion::where('task_id', self::lab3($tester)->id)->sole()
            ->forceFill(['created_at' => now()->subDays(2), 'acknowledged_at' => now()->subDays(2)])->save();
        // Each term's release and finalizing, in days ago.
        foreach (['prelim' => [5, 4], 'midterm' => [3, 2]] as $term => [$released, $finalized]) {
            GradeStatus::release($class, $professor, null, $term);
            self::backDate($class, $term, 'released_at', $released);
            GradeStatus::finalize($class, $professor, $term);
            self::backDate($class, $term, 'finalized_at', $finalized);
        }
        GradeStatus::release($class, $professor, Carbon::now(Semesters::TIMEZONE)->addWeek()->toDateString(), 'finals');
        // Yesterday, so QA-56's correction counts as a change since the release.
        self::backDate($class, 'finals', 'released_at', 1);
        // The class's dates are summed up from its terms'.
        GradeStatus::summarize($class);
    }

    /** Puts a term's move just made, and its history row, back this many days. */
    private static function backDate(SchoolClass $class, string $term, string $column, int $days): void
    {
        $at = now()->subDays($days);
        $class->termGrades()->where('term', $term)->update([$column => $at]);
        $class->gradeStatusChanges()->first()->forceFill(['created_at' => $at])->save();
    }

    /** QA-56: Lab 3 corrected, the question answered and Finals finalized. */
    private static function finalized(QaTester $tester): void
    {
        self::correctScore($tester, 'Lab 3', self::LAB_3_OWN, self::LAB_3_REASON, now());
        ScoreQuestion::where('task_id', self::lab3($tester)->id)->sole()
            ->update(['reply' => self::QUESTION['reply'], 'replied_at' => now()]);
        GradeStatus::finalize(self::professorClassOf($tester, self::PROFILE['program_section']), self::professor($tester), 'finals');
    }

    /** QA-73: QA206 BSIT-2A, with the student in it and the official score of Lab 1. */
    private static function newsClass(QaTester $tester, User $student): void
    {
        self::newProfessorClass(
            self::professor($tester), self::PROFILE['program_section'], self::webLabRule($tester), SchoolClass::newJoinCode(), self::NEWS_SUBJECT,
        )->enrolments()->create([
            'student_id' => $student->id,
            'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
        ]);
        self::officialScores($tester, 'news-class', self::NEWS_SUBJECT['code']);
    }

    /**
     * QA-74: QA206's Prelim finalized after its exam, and the student's goal for the
     * course with the Midterm target that follows it, moved by that final grade as
     * the student's browser moves it (spec/features.md F2a).
     */
    private static function courseGoal(QaTester $tester, User $student): void
    {
        $code = self::NEWS_SUBJECT['code'];
        $professor = self::professor($tester);
        $class = self::professorClassOf($tester, self::PROFILE['program_section'], $code);
        self::officialScores($tester, 'course-goal', $code);
        GradeStatus::release($class, $professor, null, 'prelim');
        GradeStatus::finalize($class, $professor, 'prelim');
        $enrolment = self::enrolment($student, $code);
        $enrolment->update(['course_goal' => self::COURSE_GOAL['goal']]);
        $enrolment->termPlans()->create([
            'term' => 'midterm',
            'sandbox_desired_final_grade' => self::COURSE_GOAL['to'],
            'follows_goal' => true,
            'goal_change' => [
                'changeId' => $class->gradeStatusChanges()->where('to_status', 'finalized')->sole()->id,
                'from' => self::COURSE_GOAL['from'],
                'to' => self::COURSE_GOAL['to'],
                'answer' => 'followed',
            ],
        ]);
    }

    /** QA-75: QA206's Midterm finalized, and the Finals target the student typed changed to what the goal needs. */
    private static function goalAnswered(QaTester $tester, User $student): void
    {
        $code = self::NEWS_SUBJECT['code'];
        $professor = self::professor($tester);
        $class = self::professorClassOf($tester, self::PROFILE['program_section'], $code);
        self::officialScores($tester, 'goal-answered', $code);
        GradeStatus::release($class, $professor, null, 'midterm');
        GradeStatus::finalize($class, $professor, 'midterm');
        self::enrolment($student, $code)->termPlans()->create([
            'term' => 'finals',
            'sandbox_desired_final_grade' => self::TYPED_TARGET['to'],
            'goal_change' => [
                'changeId' => $class->gradeStatusChanges()->where('term', 'midterm')->where('to_status', 'finalized')->sole()->id,
                ...self::TYPED_TARGET,
                'answer' => 'changed',
            ],
        ]);
    }

    /** QA-79: QA207 BSIT-2A on Skills Rule, with the student in it and the file's tasks and scores. */
    private static function importedScores(QaTester $tester, User $student): void
    {
        self::newProfessorClass(
            self::professor($tester), self::PROFILE['program_section'], self::professorRule($tester, self::FILE_RULE_NAME), SchoolClass::newJoinCode(), self::FILE_SUBJECT,
        )->enrolments()->create([
            'student_id' => $student->id,
            'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
        ]);
        self::officialScores($tester, 'imported-scores', self::FILE_SUBJECT['code']);
    }

    /** QA-81: QA207 takes attendance, with the file's dates and the student's marks. */
    private static function importedAttendance(QaTester $tester): void
    {
        $class = self::professorClassOf($tester, self::PROFILE['program_section'], self::FILE_SUBJECT['code']);
        $class->update(['attendance' => self::ATTENDANCE]);
        $enrolment = $class->enrolments()->sole();
        foreach (self::FILE_SESSIONS as [$term, $day, $status]) {
            $class->sessions()->create(['held_on' => $day, 'term' => $term])
                ->marks()->create(['enrolment_id' => $enrolment->id, 'status' => $status]);
        }
    }

    private static function lab3(QaTester $tester): Task
    {
        return self::professorClassOf($tester, self::PROFILE['program_section'])->tasks()->where('title', 'Lab 3')->sole();
    }

    /** QA-29: BSIT-2A at college level with CO1 and CO2; BSIT-2B in three terms. */
    private static function classOutcomes(QaTester $tester): void
    {
        self::professorClassOf($tester, self::PROFILE['program_section'])
            ->update(['school_level' => 'college', 'course_outcomes' => self::COURSE_OUTCOMES]);
        self::professorClassOf($tester, self::SECOND_SECTION)->update(['grading_periods' => 'three-terms']);
    }

    /**
     * QA-30: BSIT-2A takes attendance; the student present yesterday and late
     * today (Manila), on the Midterm's sheet, where the term is (T-JM-87).
     */
    private static function attendance(QaTester $tester): void
    {
        $class = self::professorClassOf($tester, self::PROFILE['program_section']);
        $class->update(['attendance' => self::ATTENDANCE]);
        $enrolment = $class->enrolments()->sole();
        $today = Carbon::now(Semesters::TIMEZONE)->startOfDay();
        foreach ([[$today->copy()->subDay(), 'present'], [$today, 'late']] as [$day, $status]) {
            $class->sessions()->create(['held_on' => $day->toDateString(), 'term' => 'midterm'])
                ->marks()->create(['enrolment_id' => $enrolment->id, 'status' => $status]);
        }
    }

    /** QA-31: the professor's copy of Web Lab Rule at 50/50, saved as a new rule. */
    private static function labRuleCopy(QaTester $tester): void
    {
        $rule = self::webLabRule($tester);
        $weights = self::PROFESSOR_RULE_COPY['weights'];
        self::professor($tester)->computationRules()->create([
            'rule_name' => self::PROFESSOR_RULE_COPY['name'],
            'tags' => $rule->tags,
            'schools' => $rule->schools,
            'criteria' => array_map(fn (array $leaf) => [...$leaf, 'weight' => $weights[$leaf['id']]], $rule->criteria),
            'effective_multipliers' => $weights,
            'settings' => $rule->settings,
            'copied_from_rule_id' => $rule->id,
        ]);
    }

    private static function professor(QaTester $tester): User
    {
        return $tester->account('professor')
            ?? throw new InvalidArgumentException("{$tester->lastname} has no professor account yet: they register it in the task that makes QA203.");
    }

    private static function webLabRule(QaTester $tester): ComputationRule
    {
        return self::professorRule($tester, self::PROFESSOR_RULE_NAME);
    }

    private static function professorRule(QaTester $tester, string $name): ComputationRule
    {
        return self::professor($tester)->computationRules()->where('rule_name', $name)->first()
            ?? throw new InvalidArgumentException("{$tester->lastname}'s professor has no {$name}: it's made by an earlier task with the student and professor roles.");
    }

    /** The professor's class for a section, of QA203 or another subject, which the professor's stages build on. */
    private static function professorClassOf(QaTester $tester, string $section, string $code = self::PROFESSOR_SUBJECT['code']): SchoolClass
    {
        return SchoolClass::where('professor_id', self::professor($tester)->id)
            ->where('program_section', $section)
            ->whereHas('subject', fn ($subject) => $subject->where('subject_code', $code))
            ->first()
            ?? throw new InvalidArgumentException("{$tester->lastname}'s professor has no {$code} {$section}: it's made by an earlier task with the student and professor roles.");
    }

    private static function enrolment(User $student, string $code): Enrolment
    {
        return $student->enrolments()
            ->whereHas('schoolClass.subject', fn ($subject) => $subject->where('subject_code', $code))
            ->with('schoolClass')
            ->firstOrFail();
    }
}
