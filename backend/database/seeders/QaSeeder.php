<?php

namespace Database\Seeders;

use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Database\Seeder;
use InvalidArgumentException;

/**
 * The QA testers, on the test site only (SPEC.md §2, spec/data-model.md §5):
 * `php artisan db:seed --class=QaSeeder`. It makes only the testers: they register
 * their own accounts through the normal form. It only adds what is missing, so
 * running it again changes nothing. DatabaseSeeder never calls it.
 */
class QaSeeder extends Seeder
{
    public function run(): void
    {
        QaSite::ensureEnabled();

        $roles = QaSite::list(config('qa.roles'));
        $unknown = array_diff($roles, User::ROLES);
        if ($unknown !== []) {
            throw new InvalidArgumentException('QA_ROLES has an unknown role: '.implode(', ', $unknown).'.');
        }

        foreach (QaSite::list(config('qa.testers')) as $lastname) {
            if (preg_match(QaTester::LASTNAME_PATTERN, $lastname) !== 1) {
                throw new InvalidArgumentException("QA_TESTERS: \"$lastname\" may only use letters, digits and hyphens.");
            }
            $tester = QaTester::firstOrCreate(['lastname' => $lastname], ['roles' => $roles]);
            // A role added to QA_ROLES later reaches every tester; one the app no longer has goes.
            $tester->update(['roles' => array_values(array_intersect(User::ROLES, [...$tester->roles, ...$roles]))]);
        }
    }
}
