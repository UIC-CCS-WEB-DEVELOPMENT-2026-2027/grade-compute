<?php

// The server commands that do what no role can in the app (SPEC.md §6, Server
// commands, T-JM-114): deactivating, reactivating and recovering an account, and
// fixing a subject's code or name. Each asks first and writes the activity log,
// never a password.

use App\Models\AuditLog;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->student = User::factory()->create(['name' => 'Ysa Ang', 'email' => 'ysa@student.edu']);
    DB::table('sessions')->insert([
        'id' => 'session-1', 'user_id' => $this->student->id, 'ip_address' => null,
        'user_agent' => 'test', 'payload' => '', 'last_activity' => now()->getTimestamp(),
    ]);
    $this->database = DB::connection()->getDatabaseName();
});

function sessionsOf(User $user): int
{
    return DB::table('sessions')->where('user_id', $user->id)->count();
}

describe('account:deactivate', function () {
    it('deactivates the account, signs it out and logs it', function () {
        $this->artisan('account:deactivate', ['email' => ' YSA@student.edu '])
            ->expectsConfirmation("Deactivate Ysa Ang (ysa@student.edu, student) in the database {$this->database}?", 'yes')
            ->expectsOutput('Ysa Ang (ysa@student.edu) is deactivated.')
            ->assertSuccessful();

        $student = $this->student->fresh();
        expect($student->status)->toBe('deactivated')
            ->and($student->deactivated_at)->not->toBeNull()
            ->and(sessionsOf($student))->toBe(0);

        $entry = AuditLog::sole();
        expect($entry->only(['user_id', 'source', 'action', 'subject_type', 'subject_id', 'summary']))->toBe([
            'user_id' => null,
            'source' => 'command',
            'action' => 'user.deactivated',
            'subject_type' => 'user',
            'subject_id' => $student->id,
            'summary' => 'Deactivated the account of Ysa Ang (ysa@student.edu).',
        ]);
    });

    it('changes nothing when the answer is no', function () {
        $this->artisan('account:deactivate', ['email' => 'ysa@student.edu'])
            ->expectsConfirmation("Deactivate Ysa Ang (ysa@student.edu, student) in the database {$this->database}?", 'no')
            ->expectsOutput('Nothing was changed.')
            ->assertExitCode(1);

        expect($this->student->fresh()->status)->toBe('active')
            ->and(sessionsOf($this->student))->toBe(1)
            ->and(AuditLog::count())->toBe(0);
    });

    it('does not ask with --force', function () {
        $this->artisan('account:deactivate', ['email' => 'ysa@student.edu', '--force' => true])->assertSuccessful();

        expect($this->student->fresh()->status)->toBe('deactivated');
    });

    it('says so when the account already is', function () {
        $this->student->forceFill(['status' => 'deactivated', 'deactivated_at' => now()->subYear()])->save();
        $since = $this->student->fresh()->deactivated_at;

        $this->artisan('account:deactivate', ['email' => 'ysa@student.edu'])
            ->expectsOutput('Ysa Ang (ysa@student.edu) is already deactivated.')
            ->assertSuccessful();

        expect($this->student->fresh()->deactivated_at->equalTo($since))->toBeTrue()
            ->and(AuditLog::count())->toBe(0);
    });
});

it('reactivates an account', function () {
    $this->student->forceFill(['status' => 'deactivated', 'deactivated_at' => now()])->save();

    $this->artisan('account:reactivate', ['email' => 'ysa@student.edu'])
        ->expectsConfirmation("Reactivate Ysa Ang (ysa@student.edu, student) in the database {$this->database}?", 'yes')
        ->expectsOutput('Ysa Ang (ysa@student.edu) can sign in again.')
        ->assertSuccessful();

    expect($this->student->fresh()->status)->toBe('active')
        ->and($this->student->fresh()->deactivated_at)->toBeNull()
        ->and(AuditLog::sole()->action)->toBe('user.reactivated');

    $this->artisan('account:reactivate', ['email' => 'ysa@student.edu'])
        ->expectsOutput('Ysa Ang (ysa@student.edu) is already active.')
        ->assertSuccessful();
    expect(AuditLog::count())->toBe(1);
});

describe('a browser that chose "remember me"', function () {
    // Signs in with "remember me", then keeps only that cookie, as a browser does
    // once its session has ended.
    beforeEach(function () {
        $this->student->update(['password' => 'Secret#123']);
        $cookie = Auth::guard('web')->getRecallerName();
        $value = $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/login', ['email' => 'ysa@student.edu', 'password' => 'Secret#123', 'remember' => true])
            ->assertOk()
            ->getCookie($cookie)->getValue();
        $this->withCredentials()->withCookie($cookie, $value);
        $this->endSession = function () {
            $this->flushSession();
            Auth::forgetGuards();
        };
        ($this->endSession)();
    });

    it('stays signed in while the account is active', function () {
        $this->getJson('/api/user')->assertOk()->assertJsonPath('data.email', 'ysa@student.edu');
    });

    it('is signed out by account:deactivate, and stays out once reactivated', function () {
        $this->artisan('account:deactivate', ['email' => 'ysa@student.edu', '--force' => true])->assertSuccessful();

        $this->getJson('/api/user')->assertUnauthorized();
        $this->putJson('/api/user/password', [
            'currentPassword' => 'Secret#123',
            'password' => 'Another#2026',
            'passwordConfirmation' => 'Another#2026',
        ])->assertUnauthorized();
        expect(Hash::check('Secret#123', $this->student->fresh()->password))->toBeTrue();

        $this->artisan('account:reactivate', ['email' => 'ysa@student.edu', '--force' => true])->assertSuccessful();
        ($this->endSession)();
        $this->getJson('/api/user')->assertUnauthorized();
    });

    it('is signed out by account:temporary-password', function () {
        $this->artisan('account:temporary-password', ['email' => 'ysa@student.edu'])
            ->expectsQuestion('Temporary password', 'Recover#2026')
            ->expectsQuestion('The same password again', 'Recover#2026')
            ->assertSuccessful();

        $this->getJson('/api/user')->assertUnauthorized();
    });
});

it('refuses an email no account uses', function (string $command) {
    $this->artisan($command, ['email' => 'nobody@student.edu'])
        ->expectsOutput('No account uses this email.')
        ->assertExitCode(1);
})->with(['account:deactivate', 'account:reactivate', 'account:temporary-password']);

describe('account:temporary-password', function () {
    it('sets it, signs the account out and asks for a new one, without showing or logging it', function () {
        $this->artisan('account:temporary-password', ['email' => 'ysa@student.edu'])
            ->expectsOutput("A temporary password for Ysa Ang (ysa@student.edu, student) in the database {$this->database}.")
            ->expectsQuestion('Temporary password', 'Recover#2026')
            ->expectsQuestion('The same password again', 'Recover#2026')
            ->expectsOutput('Saved. Ysa Ang must choose a new password at the next sign-in.')
            ->doesntExpectOutputToContain('Recover#2026')
            ->assertSuccessful();

        $student = $this->student->fresh();
        expect(Hash::check('Recover#2026', $student->password))->toBeTrue()
            ->and($student->must_change_password)->toBeTrue()
            ->and(sessionsOf($student))->toBe(0)
            ->and(AuditLog::sole()->action)->toBe('user.temporary_password')
            ->and(json_encode(DB::table('audit_logs')->get()))->not->toContain('Recover#2026');
    });

    it('refuses a weak password, and two that differ', function (string $first, string $second, string $message) {
        $before = $this->student->fresh()->password;

        $this->artisan('account:temporary-password', ['email' => 'ysa@student.edu'])
            ->expectsQuestion('Temporary password', $first)
            ->expectsQuestion('The same password again', $second)
            ->expectsOutput($message)
            ->assertExitCode(1);

        expect($this->student->fresh()->password)->toBe($before)
            ->and($this->student->fresh()->must_change_password)->toBeFalse()
            ->and(sessionsOf($this->student))->toBe(1)
            ->and(AuditLog::count())->toBe(0);
    })->with([
        'short' => ['Ab#1', 'Ab#1', 'Use at least 8 characters.'],
        'plain' => ['password123', 'password123', 'Include an uppercase letter, a number, and a special character.'],
        'different' => ['Recover#2026', 'Recover#2027', 'Passwords do not match.'],
    ]);
});

describe('subject:rename', function () {
    beforeEach(function () {
        $this->subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Sistems']);
        SchoolClass::factory()->count(2)->create(['subject_id' => $this->subject->id]);
    });

    it('fixes the code and the name on every class, and logs it', function () {
        $this->artisan('subject:rename', [
            'code' => 'it101', 'name' => 'computer sistems', '--new-code' => ' it102 ', '--new-name' => 'Computer Systems',
        ])
            ->expectsConfirmation("Rename IT101 Computer Sistems to IT102 Computer Systems, on 2 classes, in the database {$this->database}?", 'yes')
            ->expectsOutput('IT101 Computer Sistems is now IT102 Computer Systems.')
            ->assertSuccessful();

        expect($this->subject->fresh()->only(['subject_code', 'subject_name']))
            ->toBe(['subject_code' => 'IT102', 'subject_name' => 'Computer Systems'])
            ->and(AuditLog::sole()->only(['source', 'action', 'subject_type', 'summary']))->toBe([
                'source' => 'command', 'action' => 'subject.updated', 'subject_type' => 'subject',
                'summary' => 'Changed the subject IT101 Computer Sistems to IT102 Computer Systems.',
            ]);
    });

    it('changes nothing when it can\'t', function (array $arguments, string $message) {
        Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Systems']);

        $this->artisan('subject:rename', ['code' => 'IT101', 'name' => 'Computer Sistems', '--force' => true, ...$arguments])
            ->expectsOutput($message)
            ->assertExitCode(1);

        expect($this->subject->fresh()->subject_name)->toBe('Computer Sistems')
            ->and(AuditLog::count())->toBe(0);
    })->with([
        'no such subject' => [['name' => 'Physics', '--new-name' => 'X'], 'No subject has this code and name.'],
        'nothing new given' => [[], 'Give the new code or name: --new-code= or --new-name=.'],
        'another subject\'s' => [['--new-name' => 'COMPUTER systems'], 'Another subject already has this code and name.'],
        'too long a code' => [['--new-code' => str_repeat('A', 21)], 'Use 20 characters or fewer for the code.'],
        'too long a name' => [['--new-name' => str_repeat('A', 101)], 'Use 100 characters or fewer for the name.'],
    ]);

    it('says so when the subject already has them', function () {
        $this->artisan('subject:rename', ['code' => 'IT101', 'name' => 'Computer Sistems', '--new-code' => 'it101'])
            ->expectsOutput('The subject already has this code and name.')
            ->assertSuccessful();
        expect(AuditLog::count())->toBe(0);
    });
});

it('keeps the administrators\' entries as theirs', function () {
    $entry = AuditLog::factory()->create();

    expect($entry->fresh()->source)->toBe('admin');
});
