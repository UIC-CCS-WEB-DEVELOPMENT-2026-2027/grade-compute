<?php

namespace Database\Seeders;

use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * The QA testers, on the test site only (SPEC.md §2, spec/data-model.md §5):
 * `php artisan db:seed --class=QaSeeder`. It makes only what a real administrator
 * would: the testers and their administrator accounts. Students, professors and
 * parents register themselves through the normal form. It only adds what is
 * missing, so running it again changes nothing. DatabaseSeeder never calls it.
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
        $password = config('qa.password');
        if (in_array('admin', $roles, true) && (! is_string($password) || strlen($password) < 8)) {
            throw new InvalidArgumentException('Set QA_PASSWORD in .env (at least 8 characters).');
        }

        foreach (QaSite::list(config('qa.testers')) as $lastname) {
            if (preg_match(QaTester::LASTNAME_PATTERN, $lastname) !== 1) {
                throw new InvalidArgumentException("QA_TESTERS: \"$lastname\" may only use letters, digits and hyphens.");
            }
            $tester = QaTester::firstOrCreate(['lastname' => $lastname], ['roles' => $roles]);
            // A role added to QA_ROLES later reaches every tester.
            $tester->update(['roles' => array_values(array_unique([...$tester->roles, ...$roles]))]);

            if (in_array('admin', $tester->roles, true)) {
                $this->administrator($tester, $password);
            }
        }
    }

    /**
     * The tester's administrator account, made as an administrator makes one, with
     * made-up details. An existing account keeps its password.
     */
    private function administrator(QaTester $tester, string $password): void
    {
        $email = QaSite::email($tester->lastname, 'admin');
        if (User::where('email', $email)->exists()) {
            return;
        }

        $admin = User::create([
            'name' => Str::headline($tester->lastname).' (QA admin)',
            'email' => $email,
            'password' => $password,
            'role' => 'admin',
            'status' => 'active',
        ]);
        $admin->profile()->create();
    }
}
