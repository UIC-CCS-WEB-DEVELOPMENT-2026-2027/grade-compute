<?php

// QaSeeder (T-JM-45, spec/data-model.md §5): the testers, who register
// their own accounts. Never in production.

use App\Models\QaTester;
use App\Models\User;
use App\Support\Qa\QaSite;
use Database\Seeders\QaSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(fn () => config([
    'qa.testers' => 'Reyes, dela-cruz ,reyes,',
    'qa.roles' => 'student',
]));

it('adds each tester once, with the roles they test, and no accounts', function () {
    $this->seed(QaSeeder::class);

    expect(QaTester::orderBy('lastname')->pluck('lastname')->all())->toBe(['dela-cruz', 'reyes'])
        ->and(QaTester::firstWhere('lastname', 'reyes')->roles)->toBe(['student'])
        ->and(User::count())->toBe(0);
});

it('gives every tester a role added to QA_ROLES later', function () {
    $this->seed(QaSeeder::class);
    config(['qa.roles' => 'parent']);

    $this->seed(QaSeeder::class);

    expect(QaTester::firstWhere('lastname', 'reyes')->roles)->toBe(['student', 'parent']);
});

it('takes away a role the app no longer has', function () {
    QaTester::create(['lastname' => 'reyes', 'roles' => ['student', 'professor', 'admin', 'parent']]);

    $this->seed(QaSeeder::class);

    expect(QaTester::firstWhere('lastname', 'reyes')->roles)->toBe(['student', 'professor', 'parent'])
        ->and(QaTester::count())->toBe(2);
});

it('refuses to run when APP_ENV=production, and writes nothing', function () {
    app()->detectEnvironment(fn () => 'production');

    expect(fn () => (new QaSeeder)->run())->toThrow(RuntimeException::class, QaSite::REFUSED)
        ->and(QaTester::count())->toBe(0)
        ->and(User::count())->toBe(0);
});

it('refuses a last name that would break the email', function () {
    config(['qa.testers' => 'de la cruz']);

    expect(fn () => $this->seed(QaSeeder::class))->toThrow(InvalidArgumentException::class);
});

it('refuses an unknown role', function () {
    config(['qa.roles' => 'registrar']);
    expect(fn () => $this->seed(QaSeeder::class))->toThrow(InvalidArgumentException::class);
});

it('is never called by DatabaseSeeder', function () {
    $this->seed();

    expect(QaTester::count())->toBe(0);
});
