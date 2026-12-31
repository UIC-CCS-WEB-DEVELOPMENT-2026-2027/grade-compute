<?php

// Each account records which tester it belongs to (T-JM-45): set when an account
// with the tester's email for a role they test is made, through the real register
// form. Never in production.

use App\Models\QaTester;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->tester = QaTester::create(['lastname' => 'reyes', 'roles' => ['student', 'parent']]);
});

function qaRegistration(string $email, string $role = 'student'): array
{
    return [
        'name' => 'Rica Reyes',
        'email' => $email,
        'password' => 'Maroon#123',
        'passwordConfirmation' => 'Maroon#123',
        'role' => $role,
        'isMinor' => false,
        'privacyAccepted' => true,
    ];
}

it("belongs to the tester when it registers with the tester's email for that role", function () {
    $this->postJson('/api/register', qaRegistration('Reyes.Student@QA.test'))->assertCreated();

    expect(User::sole()->qa_tester_id)->toBe($this->tester->id);
});

it('belongs to no tester when the role, the tester or the domain differs', function (string $email, string $role) {
    $this->postJson('/api/register', qaRegistration($email, $role))->assertCreated();

    expect(User::sole()->qa_tester_id)->toBeNull();
})->with([
    'the email names another role' => ['reyes.parent@qa.test', 'student'],
    'a role the tester does not test' => ['reyes.professor@qa.test', 'professor'],
    'an unknown tester' => ['santos.student@qa.test', 'student'],
    'another domain' => ['reyes.student@qa.example', 'student'],
]);

it('cannot be given a tester through the request', function () {
    $this->postJson('/api/register', [...qaRegistration('ana@student.edu'), 'qa_tester_id' => $this->tester->id])
        ->assertCreated();

    expect(User::sole()->qa_tester_id)->toBeNull();
});

it('belongs to no tester in production', function () {
    // Made directly: in production the test request would also need a CSRF token.
    app()->detectEnvironment(fn () => 'production');

    $user = User::factory()->create(['email' => 'reyes.student@qa.test', 'role' => 'student']);

    expect($user->qa_tester_id)->toBeNull();
});

it("keeps the tester's accounts when the tester is deleted", function () {
    $this->postJson('/api/register', qaRegistration('reyes.student@qa.test'))->assertCreated();

    $this->tester->delete();

    expect(User::sole()->qa_tester_id)->toBeNull();
});
