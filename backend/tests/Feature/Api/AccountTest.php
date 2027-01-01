<?php

// Settings: the password, sessions, export and account deletion (spec/api.md §5.2).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\UserSessions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

const CHROME_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

beforeEach(function () {
    // Sessions live in the database, as configured outside the tests.
    config(['session.driver' => 'database']);
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->user = User::factory()->create(['password' => 'Secret#123']);
});

/** A session row for the user; its id is a valid 40-character session id. */
function sessionOf(User $user, string $userAgent = CHROME_WINDOWS, int $minutesAgo = 0): string
{
    $id = Str::random(40);
    DB::table('sessions')->insert([
        'id' => $id,
        'user_id' => $user->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => $userAgent,
        'payload' => base64_encode(serialize([])),
        'last_activity' => now()->subMinutes($minutesAgo)->getTimestamp(),
    ]);

    return $id;
}

/**
 * Makes the next request come from this session: the session cookie, which a
 * JSON request in a test only sends with withCredentials(), as Axios does.
 */
function fromSession(object $test, string $sessionId): object
{
    return $test->withCredentials()->withCookie(config('session.cookie'), $sessionId);
}

describe('PUT /api/user/password', function () {
    it('changes the password, clears mustChangePassword and signs out the other sessions', function () {
        $this->user->update(['must_change_password' => true]);
        $current = sessionOf($this->user);
        $other = sessionOf($this->user, SAFARI_IPHONE);
        $someoneElse = sessionOf(User::factory()->create());

        $response = fromSession($this, $current)->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => 'Secret#123',
            'password' => 'Better#456',
            'passwordConfirmation' => 'Better#456',
        ])->assertNoContent();

        $user = $this->user->fresh();
        expect(Hash::check('Better#456', $user->password))->toBeTrue()
            ->and($user->must_change_password)->toBeFalse()
            ->and(DB::table('sessions')->where('id', $someoneElse)->exists())->toBeTrue();
        // The browser that asked stays signed in, in a session with a new id.
        $left = DB::table('sessions')->where('user_id', $user->id)->pluck('id')->all();
        expect($left)->toBe([$response->getCookie(config('session.cookie'))->getValue()])
            ->and($left)->not->toContain($current)->not->toContain($other);
    });

    it('refuses the current password as the new one', function () {
        $this->user->update(['password' => 'Recover#2026', 'must_change_password' => true]);

        $this->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => 'Recover#2026',
            'password' => 'Recover#2026',
            'passwordConfirmation' => 'Recover#2026',
        ])->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'Choose a password that is different from the current one.');
        expect($this->user->fresh()->must_change_password)->toBeTrue();
    });

    it('does not say that the new password is the current one when the current one was wrong', function () {
        $this->user->update(['password' => 'Better#456']);

        $this->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => 'Wrong#123',
            'password' => 'Better#456',
            'passwordConfirmation' => 'Better#456',
        ])->assertUnprocessable()->assertJsonMissingPath('errors.password');
    });

    it('keeps the spaces around both passwords', function () {
        $this->user->update(['password' => ' Secret#123 ']);

        $this->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => ' Secret#123 ',
            'password' => ' Better#456 ',
            'passwordConfirmation' => ' Better#456 ',
        ])->assertNoContent();
        expect(Hash::check(' Better#456 ', $this->user->fresh()->password))->toBeTrue();
    });

    it('needs the current password', function () {
        $this->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => 'Wrong#123',
            'password' => 'Better#456',
            'passwordConfirmation' => 'Better#456',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.currentPassword.0', 'The current password is incorrect.');
    });

    it('uses F1\'s password rules', function () {
        $this->actingAs($this->user)->putJson('/api/user/password', [
            'currentPassword' => 'Secret#123',
            'password' => 'short',
            'passwordConfirmation' => 'other',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'Use at least 8 characters.')
            ->assertJsonPath('errors.passwordConfirmation.0', 'Passwords do not match.');
    });

    it('allows 5 tries a minute', function () {
        foreach (range(1, 5) as $n) {
            $this->actingAs($this->user)->putJson('/api/user/password', ['currentPassword' => 'Wrong#123'])
                ->assertUnprocessable();
        }

        $this->actingAs($this->user)->putJson('/api/user/password', ['currentPassword' => 'Wrong#123'])
            ->assertTooManyRequests();
    });
});

describe('sessions', function () {
    it('lists the user\'s sessions, newest first, without their real ids', function () {
        $current = sessionOf($this->user);
        $phone = sessionOf($this->user, SAFARI_IPHONE, 30);
        sessionOf(User::factory()->create());

        $response = fromSession($this, $current)->actingAs($this->user)->getJson('/api/sessions')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', UserSessions::publicId($current))
            ->assertJsonPath('data.0.browser', 'Chrome')
            ->assertJsonPath('data.0.device', 'Windows')
            ->assertJsonPath('data.0.current', true)
            ->assertJsonPath('data.1.id', UserSessions::publicId($phone))
            ->assertJsonPath('data.1.device', 'iPhone')
            ->assertJsonPath('data.1.current', false);

        expect($response->getContent())->not->toContain($current)->not->toContain($phone);
    });

    it('signs out one other session', function () {
        $current = sessionOf($this->user);
        $phone = sessionOf($this->user, SAFARI_IPHONE);

        fromSession($this, $current)->actingAs($this->user)
            ->deleteJson('/api/sessions/'.UserSessions::publicId($phone))
            ->assertNoContent();

        expect(DB::table('sessions')->where('id', $phone)->exists())->toBeFalse()
            ->and(DB::table('sessions')->where('id', $current)->exists())->toBeTrue();
    });

    it('answers 404 for another user\'s session or an unknown one', function () {
        $theirs = sessionOf(User::factory()->create());

        $this->actingAs($this->user)->deleteJson('/api/sessions/'.UserSessions::publicId($theirs))
            ->assertNotFound();
        $this->actingAs($this->user)->deleteJson('/api/sessions/'.hash('sha256', 'nothing'))
            ->assertNotFound();
        expect(DB::table('sessions')->where('id', $theirs)->exists())->toBeTrue();
    });

    it('signs out the session making the request as sign-out does', function () {
        $current = sessionOf($this->user);

        fromSession($this, $current)->actingAs($this->user)
            ->deleteJson('/api/sessions/'.UserSessions::publicId($current))
            ->assertNoContent();

        $this->assertGuest('web');
    });

    it('signs out every other session, and only the user\'s', function () {
        $current = sessionOf($this->user);
        sessionOf($this->user, SAFARI_IPHONE);
        sessionOf($this->user, SAFARI_IPHONE);
        $theirs = sessionOf(User::factory()->create());

        fromSession($this, $current)->actingAs($this->user)->deleteJson('/api/sessions')->assertNoContent();

        expect(DB::table('sessions')->where('user_id', $this->user->id)->pluck('id')->all())->toBe([$current])
            ->and(DB::table('sessions')->where('id', $theirs)->exists())->toBeTrue();
    });
});

describe('GET /api/user/export', function () {
    it('downloads the account and what it owns, and nothing of anyone else\'s', function () {
        Profile::factory()->create(['user_id' => $this->user->id, 'bio' => 'my bio']);
        $rule = ComputationRule::factory()->create(['user_id' => $this->user->id, 'rule_name' => 'My rule']);
        $class = SchoolClass::factory()->create(['created_by' => $this->user->id, 'computation_rule_id' => $rule->id]);
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->user->id]);
        ComputationRule::factory()->create(['rule_name' => 'Someone else\'s rule']);

        $response = $this->actingAs($this->user)->get('/api/user/export')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="compugrade-export-'.now()->toDateString().'.json"')
            ->assertJsonPath('account.email', $this->user->email)
            ->assertJsonPath('profile.bio', 'my bio')
            ->assertJsonPath('rules.0.rule_name', 'My rule')
            ->assertJsonPath('enrolments.0.school_class.id', $class->id)
            ->assertJsonPath('classesCreated.0.id', $class->id);

        expect($response->getContent())
            ->not->toContain('Someone else')
            ->not->toContain($this->user->password);
    });

    it('leaves out the join code of a class the student is in, but not a professor\'s own', function () {
        $professor = User::factory()->professor()->create();
        $class = SchoolClass::factory()->create([
            'professor_id' => $professor->id, 'created_by' => $professor->id, 'join_code' => 'ABCD2345',
        ]);
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->user->id]);

        $export = $this->actingAs($this->user)->get('/api/user/export')
            ->assertOk()
            ->assertJsonPath('enrolments.0.school_class.id', $class->id);
        expect($export->getContent())->not->toContain('ABCD2345')->not->toContain('join_code');

        $this->actingAs($professor)->get('/api/user/export')
            ->assertOk()
            ->assertJsonPath('classesTaught.0.join_code', 'ABCD2345');
    });

    it('holds only what the app shows of a class, its scores and the people in them', function () {
        $professor = User::factory()->professor()->create();
        $class = SchoolClass::factory()->forProfessor($professor)->create([
            'course_outcomes' => ['CO1' => 'Explain'], 'attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6],
        ]);
        $enrolment = Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->user->id]);
        $task = Task::factory()->create(['school_class_id' => $class->id]);
        Score::factory()->create(['task_id' => $task->id, 'enrolment_id' => $enrolment->id, 'official_score' => 7, 'official_scored_by' => $professor->id]);
        ParentLink::factory()->approved()->create(['student_id' => $this->user->id]);

        $file = $this->actingAs($this->user)->get('/api/user/export')->assertOk()->json();
        expect($file['enrolments'][0]['school_class'])->toHaveKeys(['program_section', 'semester', 'units', 'grade_status', 'subject.subject_code'])
            ->not->toHaveKeys(['course_outcomes'])->not->toHaveKeys(['attendance'])
            ->not->toHaveKeys(['professor_id'])->not->toHaveKeys(['created_by'])->not->toHaveKeys(['subject.created_by'])
            ->and($file['enrolments'][0]['scores'][0]['official_score'])->toBe(7)
            ->and($file['enrolments'][0]['scores'][0])->not->toHaveKey('official_scored_by')
            ->and($file['parentLinksAsStudent'][0]['status'])->toBe('approved')
            ->and($file['parentLinksAsStudent'][0])->not->toHaveKeys(['parent_id'])->not->toHaveKeys(['decided_by']);

        // The professor's own class is whole.
        $this->actingAs($professor)->get('/api/user/export')->assertJsonPath('classesTaught.0.course_outcomes.CO1', 'Explain');
    });

    it("holds each term's grade status of every class", function () {
        $this->travelTo('2026-12-10 02:00:00');
        $professor = User::factory()->professor()->create();
        $class = SchoolClass::factory()->forProfessor($professor)->create();
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->user->id]);
        GradeStatus::release($class, $professor, '2026-12-15', 'prelim');
        $entering = ['status' => 'entering', 'released_at' => null, 'review_until' => null, 'finalized_at' => null];
        $terms = [
            ['term' => 'prelim', 'status' => 'under_review', 'released_at' => '2026-12-10T02:00:00.000000Z', 'review_until' => '2026-12-15T00:00:00.000000Z', 'finalized_at' => null],
            ['term' => 'midterm', ...$entering],
            ['term' => 'finals', ...$entering],
        ];

        $this->actingAs($this->user)->get('/api/user/export')->assertOk()
            ->assertJsonPath('enrolments.0.school_class.term_grades', $terms);
        $this->actingAs($professor)->get('/api/user/export')->assertOk()
            ->assertJsonPath('classesTaught.0.term_grades', $terms)
            ->assertJsonPath('classesCreated.0.term_grades', $terms);
    });

    it('gives a parent the student\'s id only on an approved link', function () {
        $parent = User::factory()->parent()->create();
        foreach (ParentLink::STATUSES as $status) {
            ParentLink::factory()->create(['parent_id' => $parent->id, 'status' => $status]);
        }

        $links = collect($this->actingAs($parent)->get('/api/user/export')->assertOk()->json('parentLinksAsParent'));

        expect($links->pluck('status')->sort()->values()->all())->toBe(['approved', 'rejected', 'waiting_for_student'])
            ->and($links->filter(fn (array $link) => array_key_exists('student_id', $link))->pluck('status')->all())
            ->toBe(['approved'])
            // Who answered a link is the student, so it would give the id away.
            ->and($links->filter(fn (array $link) => array_key_exists('decided_by', $link))->all())->toBe([]);
    });
});

describe('DELETE /api/user', function () {
    it('deletes a student and everything they own, and signs them out', function () {
        $rule = ComputationRule::factory()->create(['user_id' => $this->user->id]);
        $class = SchoolClass::factory()->create(['created_by' => $this->user->id, 'computation_rule_id' => $rule->id]);
        $enrolment = Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->user->id]);
        $current = sessionOf($this->user);
        $other = sessionOf($this->user, SAFARI_IPHONE);
        $someoneElse = User::factory()->create();

        fromSession($this, $current)->actingAs($this->user)
            ->deleteJson('/api/user', ['password' => 'Secret#123'])
            ->assertNoContent();

        expect(User::find($this->user->id))->toBeNull()
            ->and(SchoolClass::find($class->id))->toBeNull()
            ->and(Enrolment::find($enrolment->id))->toBeNull()
            ->and(ComputationRule::find($rule->id))->toBeNull()
            ->and(DB::table('sessions')->where('id', $other)->exists())->toBeFalse()
            ->and(User::find($someoneElse->id))->not->toBeNull();
        $this->assertGuest('web');
    });

    it('lets a parent delete their account', function () {
        $parent = User::factory()->parent()->create(['password' => 'Secret#123']);

        $this->actingAs($parent)->deleteJson('/api/user', ['password' => 'Secret#123'])->assertNoContent();
        expect(User::find($parent->id))->toBeNull();
    });

    it('needs the password', function () {
        $this->actingAs($this->user)->deleteJson('/api/user', ['password' => 'Wrong#123'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'The current password is incorrect.');
        expect(User::find($this->user->id))->not->toBeNull();
    });

    it('allows 5 tries a minute, together with changing the password', function () {
        foreach (range(1, 3) as $n) {
            $this->actingAs($this->user)->deleteJson('/api/user', ['password' => 'Wrong#123'])->assertUnprocessable();
        }
        foreach (range(1, 2) as $n) {
            $this->actingAs($this->user)->putJson('/api/user/password', ['currentPassword' => 'Wrong#123'])
                ->assertUnprocessable();
        }

        $this->actingAs($this->user)->deleteJson('/api/user', ['password' => 'Secret#123'])->assertTooManyRequests();
        $this->actingAs($this->user)->putJson('/api/user/password', ['currentPassword' => 'Secret#123'])
            ->assertTooManyRequests();
        expect(User::find($this->user->id))->not->toBeNull();
    });

    it('is not for professors', function () {
        $user = User::factory()->professor()->create(['password' => 'Secret#123']);

        $this->actingAs($user)->deleteJson('/api/user', ['password' => 'Secret#123'])->assertForbidden();
        expect(User::find($user->id))->not->toBeNull();
    });
});
