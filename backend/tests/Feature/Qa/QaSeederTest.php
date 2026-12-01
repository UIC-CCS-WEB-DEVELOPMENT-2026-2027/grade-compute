<?php

// QaSeeder (T-JM-45, spec/data-model.md §5): the testers and, for those who test
// the admin role, their administrator accounts. Never in production.

use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Database\Seeders\QaSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(fn () => config([
    'qa.testers' => 'Reyes, dela-cruz ,reyes,',
    'qa.roles' => 'student',
    'qa.password' => 'Qa-secret#2026',
]));

it('adds each tester once, with the roles they test, and no accounts for roles that register', function () {
    $this->seed(QaSeeder::class);

    expect(QaTester::orderBy('lastname')->pluck('lastname')->all())->toBe(['dela-cruz', 'reyes'])
        ->and(QaTester::firstWhere('lastname', 'reyes')->roles)->toBe(['student'])
        ->and(User::count())->toBe(0);
});

it("makes each tester's administrator account with the password from .env", function () {
    config(['qa.roles' => 'student,admin']);

    $this->seed(QaSeeder::class);

    $admin = User::where('email', 'reyes.admin@qa.test')->sole();
    expect($admin->role)->toBe('admin')
        ->and($admin->status)->toBe('active')
        ->and($admin->name)->toBe('Reyes (QA admin)')
        ->and(Hash::check('Qa-secret#2026', $admin->password))->toBeTrue()
        ->and($admin->qaTester->lastname)->toBe('reyes')
        ->and($admin->profile)->not->toBeNull()
        ->and(User::where('role', 'admin')->count())->toBe(2);
});

it('changes nothing when it runs again, and keeps an existing password', function () {
    config(['qa.roles' => 'student,admin']);
    $this->seed(QaSeeder::class);
    $before = User::orderBy('id')->get(['id', 'email', 'password'])->toArray();

    config(['qa.password' => 'Another#2026']);
    $this->seed(QaSeeder::class);

    expect(User::orderBy('id')->get(['id', 'email', 'password'])->toArray())->toBe($before)
        ->and(QaTester::count())->toBe(2);
});

it('gives every tester a role added to QA_ROLES later', function () {
    $this->seed(QaSeeder::class);
    config(['qa.roles' => 'parent']);

    $this->seed(QaSeeder::class);

    expect(QaTester::firstWhere('lastname', 'reyes')->roles)->toBe(['student', 'parent']);
});

it('refuses to run when APP_ENV=production, and writes nothing', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['qa.roles' => 'student,admin']);

    expect(fn () => (new QaSeeder)->run())->toThrow(RuntimeException::class, QaSite::REFUSED)
        ->and(QaTester::count())->toBe(0)
        ->and(User::count())->toBe(0);
});

it('refuses a last name that would break the email', function () {
    config(['qa.testers' => 'de la cruz']);

    expect(fn () => $this->seed(QaSeeder::class))->toThrow(InvalidArgumentException::class);
});

it('refuses an unknown role, and administrator accounts without a password', function () {
    config(['qa.roles' => 'registrar']);
    expect(fn () => $this->seed(QaSeeder::class))->toThrow(InvalidArgumentException::class);

    config(['qa.roles' => 'admin', 'qa.password' => null]);
    expect(fn () => $this->seed(QaSeeder::class))->toThrow(InvalidArgumentException::class, 'QA_PASSWORD');
});

it('is never called by DatabaseSeeder', function () {
    $this->seed();

    expect(QaTester::count())->toBe(0);
});
