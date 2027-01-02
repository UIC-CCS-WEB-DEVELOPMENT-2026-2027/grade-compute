<?php

namespace Database\Seeders;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use App\Support\ClassMembership;
use App\Support\PrivacyConsent;
use App\Support\Semesters;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The demo roster (spec/data-model.md §5, T-JM-89): a class of Prof. Maria
 * Santos's laid out like the college sheet, with 40 made-up students, to try the
 * class record with a full class. The names, the Prelim scores and the marks are
 * in database/seeders/data/demo-roster.json (production has no Faker), so every
 * run gives the same data. The class is in the semester of the day it is made.
 *
 * Run by `php artisan app:demo-roster` (docker/start.sh, on every start). It
 * only adds what is missing, so what someone typed stays. DatabaseSeeder never
 * calls it: the tests and the end-to-end tests keep the seed data as it is.
 */
class DemoRosterSeeder extends Seeder
{
    public const FILE = __DIR__.'/data/demo-roster.json';

    public const SUBJECT = ['code' => 'CS301', 'name' => 'Systems Analysis and Design'];

    public const SECTION = 'BSCS-3A';

    /** The month each semester starts in (Semesters), to move the file's session dates. */
    private const STARTS_IN = ['first' => 8, 'second' => 1, 'summer' => 6];

    /** Maria's copy of the college template, which the class uses. */
    public const RULE_NAME = "Prof. Santos's College CO Rule";

    public const TEMPLATE_NAME = 'College, outcomes-based (CO1–CO3)';

    /** The roster students' emails: student01@demo.test to student40@demo.test. */
    public const EMAIL_DOMAIN = 'demo.test';

    public const PROFILE = ['program' => 'BS Computer Science', 'year_level' => '3rd Year'];

    /** CO1 to CO3 on the template's three outcome criteria. */
    public const OUTCOMES = [
        ['criterionKey' => 'co1', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70],
        ['criterionKey' => 'co2', 'label' => 'CO2', 'passingMark' => 75, 'target' => 70],
        ['criterionKey' => 'co3', 'label' => 'CO3', 'passingMark' => 75, 'target' => 70],
    ];

    /** Attendance on, with the default counts (spec/roles/professor.md §10). */
    public const ATTENDANCE = ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6];

    /** The marks in the file: P, L and A. */
    public const MARKS = ['P' => 'present', 'L' => 'late', 'A' => 'absent'];

    public function run(bool $fresh = false): void
    {
        $professor = User::where('email', UserSeeder::PROFESSOR_EMAIL)->first();
        if ($professor === null) {
            $this->command?->info('No account '.UserSeeder::PROFESSOR_EMAIL.': the demo roster is not added.');

            return;
        }

        [$made, $added] = DB::transaction(function () use ($professor, $fresh) {
            if ($fresh) {
                self::delete($professor);
            }
            $class = self::findClass($professor);
            $made = $class === null;
            $class ??= self::makeClass($professor);

            $roster = self::roster();
            $tasks = self::prelimTasks($class)->keyBy('title');
            $dates = self::sessionDates($class);
            $sessions = $class->sessions()->get()->keyBy(fn ($session) => $session->held_on->toDateString());
            $added = 0;
            foreach ($roster['students'] as $index => $entry) {
                $n = $index + 1;
                $enrolment = self::enrol($class, $entry['name'], self::email($n), [
                    ...self::PROFILE,
                    'student_number' => sprintf('DEMO-%02d', $n),
                    'program_section' => self::SECTION,
                ]);
                if ($enrolment === null) {
                    continue;
                }
                // By task title and session date: one the professor deleted gets none.
                foreach ($roster['tasks'] as $i => $task) {
                    if (isset($tasks[$task['title']])) {
                        self::officialScore($tasks[$task['title']], $enrolment, $entry['scores'][$i], $professor);
                    }
                }
                foreach ($dates as $i => $heldOn) {
                    $sessions->get($heldOn)?->marks()->create([
                        'enrolment_id' => $enrolment->id,
                        'status' => self::MARKS[$entry['marks'][$i]],
                    ]);
                }
                $added++;
            }

            return [$made, $added];
        });

        $code = self::SUBJECT['code'].' '.self::SECTION;
        $this->command?->info(match (true) {
            $made => "The demo roster: made $code with $added students.",
            $added > 0 => "The demo roster: added $added students to $code.",
            default => "The demo roster: $code has every student already.",
        });
    }

    /** The file's tasks, sessions and students. */
    public static function roster(): array
    {
        return json_decode((string) file_get_contents(self::FILE), true, flags: JSON_THROW_ON_ERROR);
    }

    public static function email(int $n): string
    {
        return sprintf('student%02d@%s', $n, self::EMAIL_DOMAIN);
    }

    /** Maria's CS301 BSCS-3A, if she has it. */
    public static function findClass(User $professor): ?SchoolClass
    {
        return SchoolClass::where('professor_id', $professor->id)
            ->where('program_section', self::SECTION)
            ->whereHas('subject', fn ($subject) => $subject->where('subject_code', self::SUBJECT['code']))
            ->first();
    }

    /** --fresh: the demo class (with its tasks, scores and sessions) and the @demo.test accounts. */
    private static function delete(User $professor): void
    {
        self::findClass($professor)?->delete();
        User::where('email', 'like', '%@'.self::EMAIL_DOMAIN)->delete();
    }

    /**
     * The file's session dates, moved by whole weeks to the class's semester: they
     * are in the third to fifth week of the first semester of 2026-2027. Worked out
     * from the class, not from today, so a later run finds the same sessions.
     *
     * @return list<string>
     */
    private static function sessionDates(SchoolClass $class): array
    {
        $start = Carbon::create(
            (int) $class->academic_year + ($class->semester === 'first' ? 0 : 1),
            self::STARTS_IN[$class->semester],
        );
        $weeks = (int) round(Carbon::create(2026, 8)->diffInWeeks($start));

        return array_map(
            fn (string $heldOn) => Carbon::parse($heldOn)->addWeeks($weeks)->toDateString(),
            self::roster()['sessions'],
        );
    }

    private static function makeClass(User $professor): SchoolClass
    {
        ['semester' => $semester, 'academicYear' => $academicYear] = Semesters::current();
        $class = SchoolClass::create([
            'subject_id' => Subject::findOrCreateFor(self::SUBJECT['code'], self::SUBJECT['name'], $professor)->id,
            'professor_id' => $professor->id,
            'created_by' => $professor->id,
            'program_section' => self::SECTION,
            'semester' => $semester,
            'academic_year' => $academicYear,
            'units' => 3,
            'course_outcomes' => self::OUTCOMES,
            'attendance' => self::ATTENDANCE,
            'computation_rule_id' => self::rule($professor)->id,
            'status' => 'verified',
            'join_code' => SchoolClass::newJoinCode(),
        ]);

        $roster = self::roster();
        // Prelim and Midterm have the same tasks; Finals has none, to try adding them.
        foreach (['prelim' => 'Prelim Exam', 'midterm' => 'Midterm Exam'] as $term => $exam) {
            foreach ($roster['tasks'] as $task) {
                $class->tasks()->create([
                    'term' => $term,
                    'criterion_key' => $task['criterionKey'],
                    'sequence_number' => $class->tasks()->where('term', $term)
                        ->where('criterion_key', $task['criterionKey'])->count() + 1,
                    'title' => $task['criterionKey'] === 'exam' ? $exam : $task['title'],
                    'max_score' => $task['maxScore'],
                    'created_by' => $professor->id,
                ]);
            }
        }
        foreach (self::sessionDates($class) as $heldOn) {
            $class->sessions()->create(['held_on' => $heldOn, 'term' => 'prelim']);
        }

        return $class;
    }

    /**
     * Maria's copy of the college template; a database made before T-JM-64 gets
     * the template first (LevelTemplateSeeder only adds what is missing).
     */
    private static function rule(User $professor): ComputationRule
    {
        $existing = $professor->computationRules()->where('rule_name', self::RULE_NAME)->first();
        if ($existing !== null) {
            return $existing;
        }
        $template = self::template();

        return $professor->computationRules()->create([
            'rule_name' => self::RULE_NAME,
            'tags' => $template->tags,
            'schools' => $template->schools,
            'criteria' => $template->criteria,
            'effective_multipliers' => $template->effective_multipliers,
            'settings' => $template->settings,
            'copied_from_rule_id' => $template->id,
        ]);
    }

    private static function template(): ComputationRule
    {
        $find = fn () => ComputationRule::whereNull('user_id')->where('rule_name', self::TEMPLATE_NAME)->first();
        if ($find() === null) {
            (new LevelTemplateSeeder)->run();
        }

        return $find() ?? throw new RuntimeException('The template "'.self::TEMPLATE_NAME.'" is missing from level-templates.json.');
    }

    /**
     * Enrols a made-up student in the class, making the account if it doesn't
     * exist yet: a random password that is never shown or kept, so nobody can
     * sign in as them. Null when the student is in the class already.
     *
     * @param  array<string, string>  $profile
     */
    public static function enrol(SchoolClass $class, string $name, string $email, array $profile, ?int $qaTesterId = null): ?Enrolment
    {
        $student = User::where('email', $email)->first();
        if ($student === null) {
            $student = new User([
                'name' => $name,
                'email' => $email,
                'password' => Str::password(32),
                'role' => 'student',
                'status' => 'active',
            ]);
            // Set before saving: the creating hook only fills an empty one.
            $student->qa_tester_id = $qaTesterId;
            // Nobody reads a demo account's email (T-JM-177), and it is nobody's (T-JM-128).
            $student->forceFill(['email_verified_at' => now(), ...PrivacyConsent::agreement()]);
            $student->save();
            $student->profile()->create($profile);
        } elseif ($class->enrolments()->withEnded()->where('student_id', $student->id)->exists()) {
            // One who left or was removed stays out, with the records they have.
            return null;
        }

        return ClassMembership::enter($class, $student);
    }

    /** The class's own Prelim tasks (not students' custom tasks), oldest first. */
    public static function prelimTasks(SchoolClass $class): Collection
    {
        return $class->tasks()->whereNull('enrolment_id')->where('term', 'prelim')->orderBy('id')->get();
    }

    public static function officialScore(Task $task, Enrolment $enrolment, ?int $score, User $professor): void
    {
        if ($score === null) {
            return;
        }
        $task->scores()->create([
            'enrolment_id' => $enrolment->id,
            'official_score' => $score,
            'official_scored_at' => now(),
            'official_scored_by' => $professor->id,
        ]);
    }
}
