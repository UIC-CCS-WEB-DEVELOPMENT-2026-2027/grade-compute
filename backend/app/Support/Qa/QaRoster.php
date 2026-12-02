<?php

namespace App\Support\Qa;

use App\Models\QaTester;
use App\Models\SchoolClass;
use Database\Seeders\DemoRosterSeeder;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * `php artisan qa:roster <tester>` (spec/data-model.md §5, T-JM-89): the demo
 * roster's 40 made-up students in a tester's first professor class, as
 * `<lastname>.s01@qa.test` to `<lastname>.s40@qa.test`, belonging to the tester
 * and unable to sign in, with made-up official Prelim scores. They aren't part
 * of any checkpoint: qa:reset deletes them (Checkpoints::restore).
 */
class QaRoster
{
    /**
     * Adds the students not yet in the class and their Prelim scores.
     *
     * @return array{class: SchoolClass, added: int}
     *
     * @throws InvalidArgumentException without a professor class
     */
    public static function add(QaTester $tester): array
    {
        QaSite::ensureEnabled();
        $professor = $tester->account('professor');
        $class = $professor === null ? null
            : SchoolClass::where('professor_id', $professor->id)->orderBy('id')->first();
        if ($class === null) {
            throw new InvalidArgumentException("{$tester->lastname} has no professor class yet.");
        }

        $added = DB::transaction(function () use ($tester, $professor, $class) {
            $tasks = DemoRosterSeeder::prelimTasks($class);
            $roster = DemoRosterSeeder::roster();
            $added = 0;
            foreach ($roster['students'] as $index => $entry) {
                $n = $index + 1;
                $enrolment = DemoRosterSeeder::enrol($class, $entry['name'], self::email($tester, $n), [
                    ...DemoRosterSeeder::PROFILE,
                    'student_number' => sprintf('DEMO-%02d', $n),
                    'program_section' => $class->program_section,
                ], $tester->id);
                if ($enrolment === null) {
                    continue;
                }
                // The class's own tasks, not the sheet's: each takes the student's
                // score on the file's task in the same place, scaled to its maximum.
                foreach ($tasks as $i => $task) {
                    $source = $roster['tasks'][$i % count($roster['tasks'])];
                    $score = $entry['scores'][$i % count($roster['tasks'])];
                    DemoRosterSeeder::officialScore($task, $enrolment, $score === null ? null
                        : (int) round($score / $source['maxScore'] * $task->max_score), $professor);
                }
                $added++;
            }

            return $added;
        });

        return ['class' => $class, 'added' => $added];
    }

    /** The tester's roster students, with what they own (qa:reset). */
    public static function delete(QaTester $tester): void
    {
        $tester->users()->whereIn('email', self::emails($tester))->delete();
    }

    public static function email(QaTester $tester, int $n): string
    {
        return sprintf('%s.s%02d@%s', $tester->lastname, $n, QaSite::EMAIL_DOMAIN);
    }

    /** @return list<string> */
    public static function emails(QaTester $tester): array
    {
        return array_map(
            fn (int $n) => self::email($tester, $n),
            range(1, count(DemoRosterSeeder::roster()['students'])),
        );
    }
}
