<?php

// Register, sign in, sign out and GET /api/user (spec/api.md §5.1), through
// Sanctum's cookie sign-in as the React app uses it.

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

// The React app's address (SANCTUM_STATEFUL_DOMAINS in phpunit.xml), so the
// requests use the session cookie.
beforeEach(fn () => $this->withHeader('Origin', 'http://localhost:5173'));

function registration(array $overrides = []): array
{
    return array_merge([
        'name' => 'Ana Reyes',
        'email' => 'Ana@Student.edu',
        'password' => 'Maroon#123',
        'passwordConfirmation' => 'Maroon#123',
        'role' => 'student',
        'isMinor' => false,
        'privacyAccepted' => true,
    ], $overrides);
}

describe('register', function () {
    it('creates a signed-in student with a hashed password and a profile', function () {
        $this->postJson('/api/register', registration())
            ->assertCreated()
            ->assertExactJson(['data' => [
                'id' => User::sole()->id,
                'name' => 'Ana Reyes',
                'email' => 'ana@student.edu',
                'emailConfirmed' => true,
                'role' => 'student',
                'status' => 'active',
                'mustChangePassword' => false,
                'consent' => 'given',
                'isMinor' => false,
                'hasPhoto' => false,
            ]]);

        $user = User::with('profile')->sole();
        expect($user->password)->not->toBe('Maroon#123')
            ->and(Hash::check('Maroon#123', $user->password))->toBeTrue()
            ->and($user->profile->program_section)->toBe('New Student');
        $this->assertAuthenticatedAs($user);
    });

    it('makes a professor active, so they can use the app straight away', function () {
        $this->postJson('/api/register', registration(['role' => 'professor']))
            ->assertCreated()
            ->assertJsonPath('data.status', 'active');
        $this->getJson('/api/classes')->assertOk();
        expect(User::with('profile')->sole()->profile->program_section)->toBeNull();
    });

    it('keeps the name on one line', function () {
        $this->postJson('/api/register', registration(['name' => "Ana\tReyes\nCruz"]))
            ->assertCreated()->assertJsonPath('data.name', 'Ana Reyes Cruz');
    });

    it('lets a parent register', function () {
        $this->postJson('/api/register', registration(['role' => 'parent']))
            ->assertCreated()
            ->assertJsonPath('data.role', 'parent')
            ->assertJsonPath('data.status', 'active');
    });

    it('saves how the student wants their screens to look', function () {
        $this->postJson('/api/register', registration(['displayPreferences' => ['view' => 'simple']]))
            ->assertCreated();
        $this->getJson('/api/profile')->assertJsonPath('data.displayPreferences', ['view' => 'simple']);
    });

    it('keeps no display choice when none was made', function (array $fields) {
        $this->postJson('/api/register', registration($fields))->assertCreated();
        expect(User::with('profile')->sole()->profile->display_preferences)->toBeNull();
    })->with([
        'none sent' => [[]],
        'an empty one' => [['displayPreferences' => []]],
        'a cleared one' => [['displayPreferences' => ['view' => null]]],
    ]);

    it('refuses a display setting that isn\'t available, and makes no account', function (mixed $preferences, string $field) {
        $this->postJson('/api/register', registration(['displayPreferences' => $preferences]))
            ->assertUnprocessable()
            ->assertJson(['errors' => [$field => ["This display setting isn't available."]]]);
        expect(User::count())->toBe(0);
    })->with([
        'an unknown value' => [['view' => 'huge'], 'displayPreferences.view'],
        'an unknown setting' => [['colour' => 'red'], 'displayPreferences'],
        'not a list of settings' => ['simple', 'displayPreferences'],
    ]);

    it('keeps the spaces around a password', function () {
        $this->postJson('/api/register', registration([
            'password' => ' Maroon#123 ',
            'passwordConfirmation' => ' Maroon#123 ',
        ]))->assertCreated();
        expect(Hash::check(' Maroon#123 ', User::sole()->password))->toBeTrue();

        $this->postJson('/api/logout')->assertNoContent();
        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123'])
            ->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => ' Maroon#123 '])
            ->assertOk();
    });

    it('refuses a confirmation that differs only by a space', function () {
        $this->postJson('/api/register', registration(['passwordConfirmation' => 'Maroon#123 ']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.passwordConfirmation.0', 'Passwords do not match.');
    });

    it('refuses the administrator role', function () {
        $this->postJson('/api/register', registration(['role' => 'admin']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.role.0', 'Choose Student, Professor or Parent.');
        expect(User::count())->toBe(0);
    });

    it('uses F1\'s messages', function (array $fields, string $field, string $message) {
        $this->postJson('/api/register', registration($fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no name' => [['name' => ''], 'name', 'Full name is required.'],
        'a long name' => [['name' => str_repeat('a', 101)], 'name', 'Use 100 characters or fewer.'],
        'no email' => [['email' => ''], 'email', 'Email is required.'],
        'a bad email' => [['email' => 'ana'], 'email', 'Enter a valid email address.'],
        'no password' => [['password' => ''], 'password', 'Password is required.'],
        'a short password' => [['password' => 'Ab#1'], 'password', 'Use at least 8 characters.'],
        'no uppercase' => [['password' => 'secret#123'], 'password', 'Include an uppercase letter, a number, and a special character.'],
        'no number' => [['password' => 'Secret#abc'], 'password', 'Include an uppercase letter, a number, and a special character.'],
        'no special character' => [['password' => 'Secret1234'], 'password', 'Include an uppercase letter, a number, and a special character.'],
        'more than the hash reads' => [['password' => 'Maroon#1'.str_repeat('a', 65)], 'password', 'Use 72 characters or fewer.'],
        'more than the hash reads, with accents' => [['password' => 'Maroon#1'.str_repeat('ñ', 33)], 'password', 'Use 72 characters or fewer.'],
        'a common one' => [['password' => 'Password123!'], 'password', 'This password is too common. Choose another one.'],
        'no confirmation' => [['passwordConfirmation' => ''], 'passwordConfirmation', 'Please confirm your password.'],
        'a different confirmation' => [['passwordConfirmation' => 'Other#123'], 'passwordConfirmation', 'Passwords do not match.'],
        'no role' => [['role' => ''], 'role', 'Choose Student, Professor or Parent.'],
    ]);

    it('takes a password as long as the hash reads', function () {
        $password = 'Maroon#1'.str_repeat('a', 64);

        $this->postJson('/api/register', registration(['password' => $password, 'passwordConfirmation' => $password]))
            ->assertCreated();
    });

    it('refuses an email that is already registered, in any case', function () {
        User::factory()->create(['email' => 'ana@student.edu']);

        $this->postJson('/api/register', registration(['email' => 'ANA@student.edu']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'This email is already registered. Please log in.');
    });

    it('allows 5 registrations a minute from one address', function () {
        foreach (range(1, 5) as $n) {
            $this->postJson('/api/register', registration(['email' => "ana$n@student.edu"]))
                ->assertCreated();
            $this->postJson('/api/logout');
        }

        $this->postJson('/api/register', registration(['email' => 'ana6@student.edu']))
            ->assertTooManyRequests()
            ->assertHeader('Retry-After');
    });
});

describe('from another site', function () {
    it('refuses to register or sign in, and saves nothing', function (array $headers) {
        $user = User::factory()->create(['email' => 'ysa@student.edu', 'password' => 'Maroon#123']);
        $this->flushHeaders()->withHeaders($headers);

        $this->postJson('/api/register', registration())
            ->assertForbidden()
            ->assertJsonPath('message', 'Open CompUGrade from its website.');
        $this->postJson('/api/login', ['email' => 'ysa@student.edu', 'password' => 'Maroon#123'])
            ->assertForbidden();

        expect(User::pluck('id')->all())->toBe([$user->id]);
        $this->assertGuest('web');
    })->with([
        'no address' => [[]],
        'another address' => [['Origin' => 'http://elsewhere.test']],
        'an address that starts like the app\'s' => [['Origin' => 'http://localhost:5173.elsewhere.test']],
        'another page, whatever the origin says' => [['Referer' => 'http://elsewhere.test/', 'Origin' => 'http://localhost:5173']],
    ]);
});

describe('login', function () {
    beforeEach(function () {
        $this->user = User::factory()->create([
            'email' => 'ana@student.edu',
            'password' => 'Maroon#123',
            'role' => 'student',
            'status' => 'active',
        ]);
    });

    it('signs in with the email in any case', function () {
        $this->postJson('/api/login', ['email' => 'ANA@student.edu', 'password' => 'Maroon#123'])
            ->assertOk()
            ->assertJsonPath('data.id', $this->user->id);
        $this->assertAuthenticatedAs($this->user);
    });

    it('gives one message for a wrong password and an unknown email', function (string $email, string $password) {
        $this->postJson('/api/login', ['email' => $email, 'password' => $password])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'The email or password is incorrect.');
        $this->assertGuest();
    })->with([
        'a wrong password' => ['ana@student.edu', 'Wrong#123'],
        'an unknown email' => ['nobody@student.edu', 'Maroon#123'],
    ]);

    it('does as much work for an unknown email as for a wrong password', function () {
        $checked = 0;
        $hasher = Hash::driver();
        Hash::shouldReceive('check')->andReturnUsing(function (...$with) use (&$checked, $hasher) {
            $checked++;

            return $hasher->check(...$with);
        });
        Hash::shouldReceive('make')->andReturnUsing(function (...$with) use (&$checked, $hasher) {
            $checked++;

            return $hasher->make(...$with);
        });

        foreach (['ana@student.edu', 'nobody@student.edu'] as $n => $email) {
            $this->postJson('/api/login', ['email' => $email, 'password' => 'Wrong#123'])->assertUnprocessable();
            expect($checked)->toBe($n + 1);
        }
    });

    it('doesn\'t remember the browser', function () {
        $response = $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123', 'remember' => true])
            ->assertOk();
        expect($response->getCookie(Auth::guard('web')->getRecallerName()))->toBeNull();
    });

    it('asks for both fields', function () {
        $this->postJson('/api/login', [])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Email is required.')
            ->assertJsonPath('errors.password.0', 'Password is required.');
    });

    it('refuses a deactivated account, after checking its password', function () {
        $this->user->update(['status' => 'deactivated']);

        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123'])
            ->assertForbidden()
            ->assertJsonPath('message', 'This account is deactivated. Contact your school.');
        $this->assertGuest();

        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Wrong#123'])
            ->assertUnprocessable();
    });

    it('allows 5 tries a minute for one email from one address', function () {
        foreach (range(1, 5) as $n) {
            $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Wrong#123'])
                ->assertUnprocessable();
        }

        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123'])
            ->assertTooManyRequests()
            ->assertHeader('Retry-After');
        // Another email isn't held back by those tries.
        $this->postJson('/api/login', ['email' => 'other@student.edu', 'password' => 'Wrong#123'])
            ->assertUnprocessable();
    });

    it('refuses an email that isn\'t text, and counts those tries too', function (mixed $email) {
        foreach (range(1, 5) as $n) {
            $this->postJson('/api/login', ['email' => $email, 'password' => 'Maroon#123'])
                ->assertUnprocessable()
                ->assertJsonValidationErrorFor('email');
        }

        $this->postJson('/api/login', ['email' => $email, 'password' => 'Maroon#123'])
            ->assertTooManyRequests();
        $this->assertGuest();
    })->with([
        'a list' => [['ana@student.edu']],
        'an object' => [['address' => 'ana@student.edu']],
        'a list in a list' => [[['ana@student.edu']]],
        'a number' => [12],
    ]);
});

describe('the signed-in user', function () {
    it('returns the user, and says whether they have a photo', function () {
        $user = User::factory()->create(['role' => 'student', 'status' => 'active']);
        $user->profile()->create(['photo' => 'data:image/jpeg;base64,AAAA']);

        $this->actingAs($user)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.hasPhoto', true)
            ->assertJsonMissingPath('data.password');
    });

    it('signs out', function () {
        $user = User::factory()->create(['role' => 'student', 'status' => 'active']);

        $this->actingAs($user)->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
    });

    it('signs out a caller without a session cookie too', function () {
        $user = User::factory()->create(['role' => 'student', 'status' => 'active']);

        $this->withHeader('Origin', 'http://elsewhere.test')
            ->actingAs($user)->postJson('/api/logout')->assertNoContent();
    });

    it('needs a signed-in user', function () {
        $this->postJson('/api/logout')->assertUnauthorized();
        $this->getJson('/api/user')->assertUnauthorized();
    });
});
