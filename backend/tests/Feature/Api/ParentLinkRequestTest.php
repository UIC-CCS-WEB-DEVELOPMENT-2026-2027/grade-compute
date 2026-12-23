<?php

// A parent's side of linking (spec/api.md §5.1, §5.7; spec/roles/parent.md §2):
// POST /api/parent-links by each of the three ways.

use App\Http\Controllers\ParentLinkController;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\StudentGuardian;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create(['name' => 'Ana Reyes']);
    Profile::factory()->create([
        'user_id' => $this->student->id,
        'student_number' => '2026-00123',
        'program_section' => 'BSIT-2A',
    ]);
    StudentGuardian::factory()->create([
        'student_id' => $this->student->id,
        'name' => 'Rosa Reyes',
        'relationship' => 'Mother',
        'email' => 'rosa@mail.com',
    ]);
});

describe('the way of linking', function () {
    it('isn\'t assigned: a parent who registers gets no variant', function () {
        $this->postJson('/api/register', [
            'name' => 'Rosa Reyes',
            'email' => 'rosa.new@mail.com',
            'password' => 'Secret#123',
            'passwordConfirmation' => 'Secret#123',
            'role' => 'parent',
        ])->assertCreated()->assertJsonMissingPath('data.linkVariant');

        $profile = User::where('email', 'rosa.new@mail.com')->sole()->profile;
        expect($profile)->not->toBeNull()
            ->and($profile->parent_link_variant)->toBeNull();
    });

    it('is the parent\'s choice: each one is open to the same parent', function () {
        $parent = User::factory()->parent()->create();
        $post = fn (array $fields) => $this->actingAs($parent)
            ->postJson('/api/parent-links', ['relationship' => 'Mother', ...$fields]);

        $post(['method' => 'name_number', 'studentName' => 'Ana Reyes', 'studentNumber' => '2026-00123'])
            ->assertNoContent(202);
        ParentLink::query()->delete();
        $post(['method' => 'details', 'studentNumber' => '2026-00123', 'name' => 'Rosa Reyes', 'email' => 'rosa@mail.com'])
            ->assertCreated();
        ParentLink::query()->delete();
        $post(['method' => 'code', 'code' => ParentLinkCode::issueFor($this->student)['code']])
            ->assertCreated();
        expect(ParentLink::sole()->method)->toBe('code');
    });

    it('must be one of the three', function (mixed $method) {
        $this->actingAs(User::factory()->parent()->create())->postJson('/api/parent-links', array_filter([
            'relationship' => 'Mother', 'method' => $method, 'code' => 'ABCD2345',
        ]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.method.0', 'Choose how to link.')
            ->assertJsonMissingPath('errors.code');
    })->with(['none' => [null], 'an unknown one' => ['email'], 'a list' => [['code']]]);

    it('ignores another way\'s fields', function () {
        $code = ParentLinkCode::issueFor($this->student)['code'];

        $this->actingAs(User::factory()->parent()->create())->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'code', 'code' => $code,
            'studentNumber' => str_repeat('9', 50), 'email' => 'not an email',
        ])->assertCreated();
    });
});

describe('a link code', function () {
    beforeEach(function () {
        $this->parent = User::factory()->parent()->create(['name' => 'Rosa Reyes']);
        $this->code = ParentLinkCode::issueFor($this->student)['code'];
    });

    it('links at once, with the student as its decider, and uses up the code', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => ' Mother ',
            'method' => 'code',
            'code' => strtolower($this->code),
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.relationship', 'Mother')
            ->assertJsonPath('data.student', [
                'id' => $this->student->id, 'name' => 'Ana Reyes', 'programSection' => 'BSIT-2A',
            ]);

        $link = ParentLink::sole();
        expect($link->method)->toBe('code')
            ->and($link->student_id)->toBe($this->student->id)
            ->and($link->decided_by)->toBe($this->student->id)
            ->and($link->decided_at)->not->toBeNull()
            ->and(ParentLinkCode::count())->toBe(0);
        $this->getJson("/api/parent/students/{$this->student->id}/enrolments")->assertOk();
    });

    it('refuses a wrong, expired or used code', function (string $case) {
        $code = $this->code;
        if ($case === 'wrong') {
            $code = 'ZZZZ9999';
        } elseif ($case === 'expired') {
            ParentLinkCode::query()->update(['expires_at' => now()->subMinute()]);
        } else {
            $this->actingAs(User::factory()->parent()->create())->postJson('/api/parent-links', [
                'relationship' => 'Father', 'method' => 'code', 'code' => $code,
            ])->assertCreated();
        }

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'code', 'code' => $code,
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.code.0', ParentLinkController::CODE_NOT_VALID);
    })->with(['wrong', 'expired', 'used']);

    it('refuses a second request to the same student, and keeps the code', function () {
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id, 'status' => 'pending',
        ]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'code', 'code' => $this->code,
        ])
            ->assertConflict()
            ->assertJsonPath('message', ParentLinkController::ALREADY_LINKED);
        expect(ParentLinkCode::count())->toBe(1);
    });

    it('replaces a rejected request', function () {
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
            'status' => 'rejected', 'note' => 'Not on record.',
        ]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'code', 'code' => $this->code,
        ])->assertCreated()->assertJsonPath('data.note', null);
        expect(ParentLink::sole()->status)->toBe('approved');
    });

    it('checks the fields', function (array $fields, string $field, string $message) {
        $this->actingAs($this->parent)->postJson('/api/parent-links', array_merge([
            'relationship' => 'Mother', 'method' => 'code', 'code' => $this->code,
        ], $fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no relationship' => [['relationship' => ''], 'relationship', 'Relationship is required.'],
        'a long relationship' => [['relationship' => str_repeat('a', 31)], 'relationship', 'Use 30 characters or fewer.'],
        'no code' => [['code' => ' '], 'code', 'Enter the link code.'],
    ]);
});

describe('guardian details', function () {
    beforeEach(function () {
        $this->parent = User::factory()->parent()->create();
        $this->fields = [
            'relationship' => 'Mother',
            'method' => 'details',
            'studentNumber' => '2026-00123',
            'name' => 'rosa reyes',
            'email' => 'Rosa@Mail.com',
        ];
    });

    it('sends a request that waits for the student', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)
            ->assertCreated()
            ->assertJsonPath('data.status', 'waiting_for_student')
            ->assertJsonPath('data.student.name', 'Ana Reyes');
        expect(ParentLink::sole()->method)->toBe('details')
            ->and(ParentLink::sole()->decided_by)->toBeNull();
        $this->getJson("/api/parent/students/{$this->student->id}/enrolments")->assertNotFound();
    });

    it('refuses details that don\'t match', function (array $fields) {
        $this->actingAs($this->parent)->postJson('/api/parent-links', array_merge($this->fields, $fields))
            ->assertUnprocessable()
            ->assertJsonPath('errors.details.0', ParentLinkController::DETAILS_DONT_MATCH);
        expect(ParentLink::count())->toBe(0);
    })->with([
        'another number' => [['studentNumber' => '2026-00999']],
        'another name' => [['name' => 'Rosa Cruz']],
        'another email' => [['email' => 'rosa@other.com']],
    ]);

    it('refuses a deactivated student', function () {
        $this->student->update(['status' => 'deactivated']);
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)
            ->assertUnprocessable();
    });

    it('refuses a second request to the same student', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertCreated();
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)
            ->assertConflict()
            ->assertJsonPath('message', ParentLinkController::ALREADY_LINKED);
    });

    it('checks the fields', function (array $fields, string $field, string $message) {
        $this->actingAs($this->parent)->postJson('/api/parent-links', array_merge($this->fields, $fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no number' => [['studentNumber' => ''], 'studentNumber', 'Student number is required.'],
        'no name' => [['name' => ''], 'name', 'Full name is required.'],
        'no email' => [['email' => ''], 'email', 'Email is required.'],
        'not an email' => [['email' => 'rosa'], 'email', 'Enter a valid email address.'],
        'a long name' => [['name' => str_repeat('a', 101)], 'name', 'Use 100 characters or fewer.'],
    ]);
});

describe('the student\'s name and number', function () {
    beforeEach(function () {
        $this->parent = User::factory()->parent()->create();
        $this->fields = ['relationship' => 'Father', 'method' => 'name_number', 'studentName' => ' ana reyes ', 'studentNumber' => '2026-00123'];
    });

    it('sends a request that waits for the student', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)
            ->assertStatus(202)
            ->assertNoContent(202);
        $link = ParentLink::sole();
        expect($link->status)->toBe('waiting_for_student')
            ->and($link->method)->toBe('name_number')
            ->and($link->relationship)->toBe('Father');
    });

    it('answers the same when no student matches, and makes nothing', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', [...$this->fields, 'studentName' => 'Nobody Here'])
            ->assertNoContent(202);
        expect(ParentLink::count())->toBe(0);
    });

    it('makes nothing when two students match', function () {
        $twin = User::factory()->create(['name' => 'Ana Reyes']);
        Profile::factory()->create(['user_id' => $twin->id, 'student_number' => '2026-00123']);

        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertNoContent(202);
        expect(ParentLink::count())->toBe(0);
    });

    it('answers the same to a second request, and keeps one', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertNoContent(202);
        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertNoContent(202);
        expect(ParentLink::count())->toBe(1);
    });

    it('checks the fields', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', ['relationship' => 'Father', 'method' => 'name_number'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.studentName.0', 'Full name is required.')
            ->assertJsonPath('errors.studentNumber.0', 'Student number is required.');
    });
});

describe('who may ask', function () {
    it('is a parent\'s only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))
            ->postJson('/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => 'ABCD2345'])
            ->assertForbidden();
    })->with(['student', 'professor', 'admin']);

    it('allows five a minute', function () {
        $parent = User::factory()->parent()->create();
        foreach (range(1, 5) as $n) {
            $this->actingAs($parent)->postJson('/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => 'ZZZZ999'.$n])
                ->assertUnprocessable();
        }
        $this->actingAs($parent)->postJson('/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => 'ZZZZ9990'])
            ->assertTooManyRequests();
    });
});
