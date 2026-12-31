<?php

// Verified professors (SPEC.md §6, spec/api.md §5.1 and §5.3, T-JM-171): the school's
// professor code, and what students and parents see of a professor.

use App\Http\Middleware\CountTriesFirst;
use App\Models\AuditLog;
use App\Models\ClassInvitation;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\User;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

const PROFESSOR_CODE = 'Kape-Barako-2026';

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    config(['auth.professor_code' => PROFESSOR_CODE]);
    $this->register = fn (array $fields = []) => $this->postJson('/api/register', [
        'name' => 'Elena Reyes', 'email' => 'elena@faculty.edu', 'password' => 'Maroon#123',
        'passwordConfirmation' => 'Maroon#123', 'role' => 'professor',
        'isMinor' => false, 'privacyAccepted' => true, ...$fields,
    ]);
});

describe('the site\'s code', function () {
    it('is offered only when it is long enough', function (?string $code, bool $isOffered) {
        config(['auth.professor_code' => $code]);

        $this->getJson('/api/register/options')->assertOk()->assertExactJson(['data' => ['professorCode' => $isOffered, 'emailCode' => false]]);
        $this->actingAs(User::factory()->professor()->create())->getJson('/api/user')
            ->assertJsonPath('data.canVerify', $isOffered);
        $this->postJson('/api/user/verification', ['professorCode' => (string) $code])
            ->assertStatus($isOffered ? 200 : 404);
    })->with([
        'none' => [null, false],
        'empty' => ['', false],
        '11 characters' => ['abcdefghijk', false],
        'spaces around 11' => [' abcdefghijk ', false],
        '12 characters' => ['abcdefghijkl', true],
    ]);
});

describe('registering', function () {
    it('verifies a professor with the right code, and writes it down', function () {
        ($this->register)(['professorCode' => ' '.PROFESSOR_CODE.' '])
            ->assertCreated()
            ->assertJsonPath('data.isVerified', true)
            ->assertJsonPath('data.canVerify', true);

        $professor = User::sole();
        $entry = AuditLog::sole();
        expect($professor->verified_at)->not->toBeNull()
            ->and($entry->only(['source', 'action', 'user_id', 'subject_type', 'subject_id']))->toBe([
                'source' => 'app', 'action' => 'professor.verified', 'user_id' => $professor->id,
                'subject_type' => 'user', 'subject_id' => $professor->id,
            ])
            ->and($entry->summary)->not->toContain(PROFESSOR_CODE);
    });

    it('goes on without one', function (array $fields) {
        ($this->register)($fields)->assertCreated()->assertJsonPath('data.isVerified', false);
        $this->getJson('/api/classes')->assertOk();
        expect(AuditLog::count())->toBe(0);
    })->with(['not sent' => [[]], 'empty' => [['professorCode' => '']], 'null' => [['professorCode' => null]]]);

    it('makes no account with a wrong one', function (mixed $code) {
        ($this->register)(['professorCode' => $code])
            ->assertUnprocessable()
            ->assertJsonPath('errors.professorCode.0', "This professor code isn't right. Check it, or leave it empty.");
        expect(User::count())->toBe(0);
    })->with([
        'another' => ['Kape-Barako-2027'], 'in capitals' => ['KAPE-BARAKO-2026'], 'a list' => [[PROFESSOR_CODE]], 'yes' => [true],
    ]);

    it('takes no code when the site has none', function () {
        config(['auth.professor_code' => 'short']);
        ($this->register)(['professorCode' => 'short'])->assertUnprocessable()->assertJsonValidationErrors('professorCode');
    });

    it('allows twenty wrong codes a day from one address, and still registers without one', function () {
        foreach (range(1, 20) as $n) {
            ($this->register)(['professorCode' => "wrong-code-$n"])->assertUnprocessable();
            $this->travel(13)->seconds();
        }
        ($this->register)(['professorCode' => PROFESSOR_CODE])->assertTooManyRequests();
        $this->travel(61)->seconds();
        ($this->register)(['professorCode' => PROFESSOR_CODE])->assertTooManyRequests();
        ($this->register)()->assertCreated();

        $this->app['auth']->forgetGuards();
        $this->travel(1)->days();
        ($this->register)(['professorCode' => PROFESSOR_CODE, 'email' => 'ana@faculty.edu'])->assertCreated();
    });

    it('counts only wrong codes toward the day', function () {
        foreach (range(1, 25) as $n) {
            ($this->register)(['professorCode' => PROFESSOR_CODE, 'email' => 'not an email'])->assertUnprocessable();
            $this->travel(13)->seconds();
        }
        ($this->register)(['professorCode' => PROFESSOR_CODE])->assertCreated();
    });

    it('ignores it for another role', function (string $role) {
        ($this->register)(['role' => $role, 'professorCode' => PROFESSOR_CODE])
            ->assertCreated()
            ->assertJsonMissingPath('data.isVerified')
            ->assertJsonMissingPath('data.canVerify');
        expect(User::sole()->verified_at)->toBeNull();
    })->with(['student', 'parent']);
});

describe('in Settings', function () {
    beforeEach(fn () => $this->professor = User::factory()->professor()->create(['name' => 'Elena Reyes']));

    it('verifies with the right code, once', function () {
        $this->actingAs($this->professor)->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])
            ->assertOk()->assertJsonPath('data.isVerified', true);
        $first = $this->professor->fresh()->verified_at;
        $this->travel(1)->hours();
        $this->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])->assertOk();

        expect($this->professor->fresh()->verified_at->equalTo($first))->toBeTrue()
            ->and(AuditLog::count())->toBe(1);
    });

    it('refuses anything else', function (mixed $code) {
        $this->actingAs($this->professor)->postJson('/api/user/verification', ['professorCode' => $code])
            ->assertUnprocessable()
            ->assertJsonPath('errors.professorCode.0', "This professor code isn't right.");
        expect($this->professor->fresh()->verified_at)->toBeNull();
    })->with(['wrong' => ['Kape-Barako-2027'], 'empty' => [''], 'none' => [null], 'a list' => [[PROFESSOR_CODE]]]);

    it('is for professors only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))
            ->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])->assertForbidden();
    })->with(['student', 'parent']);

    it('needs a signed-in account', function () {
        $this->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])->assertUnauthorized();
    });

    it('allows five tries a minute and twenty a day', function () {
        $try = fn (string $code) => $this->actingAs($this->professor)->postJson('/api/user/verification', ['professorCode' => $code]);
        foreach (range(1, 4) as $minute) {
            foreach (range(1, 5) as $n) {
                $try("wrong-code-$n")->assertUnprocessable();
            }
            $try(PROFESSOR_CODE)->assertTooManyRequests();
            $this->travel(61)->seconds();
        }
        // The day's tries are used up, whatever the minute.
        $try(PROFESSOR_CODE)->assertTooManyRequests();
        $this->travel(1)->days();
        $try(PROFESSOR_CODE)->assertOk();
    });

    it('stays when the code changes', function () {
        $verified = User::factory()->verified()->create();
        config(['auth.professor_code' => 'another-code-2027']);

        $this->actingAs($verified)->getJson('/api/user')->assertJsonPath('data.isVerified', true);
        $this->actingAs($this->professor)->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])
            ->assertUnprocessable();
    });
});

describe('a new name', function () {
    beforeEach(fn () => $this->professor = User::factory()->verified()->create(['name' => 'Elena Reyes']));

    it('has to be verified again', function () {
        $this->actingAs($this->professor)->patchJson('/api/profile', ['name' => 'Elena Cruz'])->assertOk();

        expect($this->professor->fresh()->verified_at)->toBeNull()
            ->and(AuditLog::sole()->action)->toBe('professor.unverified')
            ->and(AuditLog::sole()->user_id)->toBe($this->professor->id);
        $this->postJson('/api/user/verification', ['professorCode' => PROFESSOR_CODE])->assertOk();
        expect($this->professor->fresh()->verified_at)->not->toBeNull();
    });

    it('keeps the verification when the name stays, or something else changes', function (array $fields) {
        $this->actingAs($this->professor)->patchJson('/api/profile', $fields)->assertOk();
        expect($this->professor->fresh()->verified_at)->not->toBeNull()
            ->and(AuditLog::count())->toBe(0);
    })->with([
        'the same name' => [['name' => ' Elena Reyes ']],
        'the bio' => [['bio' => 'Teaches loops.']],
    ]);

    it('writes nothing for someone who isn\'t verified', function () {
        $this->actingAs(User::factory()->create())->patchJson('/api/profile', ['name' => 'New Name'])->assertOk();
        $this->actingAs(User::factory()->professor()->create())->patchJson('/api/profile', ['name' => 'New Name'])->assertOk();
        expect(AuditLog::count())->toBe(0);
    });

    it('can\'t be sent with the verification', function () {
        $this->professor->forceFill(['verified_at' => null])->save();
        $this->actingAs($this->professor)->patchJson('/api/profile', [
            'bio' => 'Hi', 'verified_at' => '2026-12-25', 'verifiedAt' => '2026-12-25', 'isVerified' => true,
        ])->assertOk();
        expect($this->professor->fresh()->verified_at)->toBeNull();
    });
});

describe('what students and parents see', function () {
    beforeEach(function () {
        $this->professor = User::factory()->professor()->create(['name' => 'Elena Reyes', 'email' => 'elena@faculty.edu']);
        $this->student = User::factory()->create();
        $this->class = SchoolClass::factory()->create([
            'professor_id' => $this->professor->id, 'professor_name' => null, 'created_by' => $this->professor->id,
            'join_code' => 'ABCD2345', 'semester' => 'first', 'academic_year' => '2026-2027',
        ]);
        $this->travelTo('2026-11-11 10:00');
    });

    it('is the email and whether they are verified, wherever the name is', function (bool $isVerified) {
        $this->withoutMiddleware(CountTriesFirst::class);
        $this->professor->forceFill(['verified_at' => $isVerified ? now() : null])->save();
        $details = ['professorName' => 'Elena Reyes', 'professorEmail' => 'elena@faculty.edu', 'professorVerified' => $isVerified];
        $shows = fn ($response, string $path) => expect(array_intersect_key((array) $response->assertOk()->json($path), $details))->toBe($details);

        $this->actingAs($this->student);
        $shows($this->getJson('/api/classes/join/ABCD2345'), 'data');
        $invitation = ClassInvitation::create(['school_class_id' => $this->class->id, 'email' => $this->student->email]);
        $shows($this->getJson('/api/invitations'), 'data.0');
        $shows($this->getJson("/api/invitations/{$invitation->id}"), 'data');

        $enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
        $shows($this->getJson('/api/enrolments'), 'data.0.class');
        $shows($this->getJson("/api/enrolments/{$enrolment->id}"), 'data.class');

        $link = ParentLink::factory()->approved()->create(['student_id' => $this->student->id]);
        $this->actingAs($link->parent);
        $shows($this->getJson("/api/parent/students/{$this->student->id}/enrolments"), 'data.0.class');
    })->with(['verified' => [true], 'not verified' => [false]]);

    it('is neither on a student\'s own subject', function () {
        $own = SchoolClass::factory()->create(['created_by' => $this->student->id, 'professor_name' => 'Elena Reyes']);
        $enrolment = Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->student)->getJson("/api/enrolments/{$enrolment->id}")->assertOk()
            ->assertJsonPath('data.class.professorName', 'Elena Reyes')
            ->assertJsonPath('data.class.professorEmail', null)
            ->assertJsonPath('data.class.professorVerified', null);
    });
});

it('verifies the seeded professor', function () {
    $this->seed(UserSeeder::class);
    expect(User::where('email', UserSeeder::PROFESSOR_EMAIL)->sole()->verified_at)->not->toBeNull();
});
