<?php

// A parent's side of linking (spec/api.md §5.1, §5.7; spec/roles/parent.md §2):
// POST /api/parent-links by each of the two ways.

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
            'password' => 'Maroon#123',
            'passwordConfirmation' => 'Maroon#123',
            'role' => 'parent',
            'privacyAccepted' => true,
        ])->assertCreated()->assertJsonMissingPath('data.linkVariant');

        expect(User::where('email', 'rosa.new@mail.com')->sole()->profile)->not->toBeNull();
    });

    it('is the parent\'s choice: each one is open to the same parent', function () {
        $parent = User::factory()->parent()->create();
        $post = fn (array $fields) => $this->actingAs($parent)
            ->postJson('/api/parent-links', ['relationship' => 'Mother', ...$fields]);

        $post(['method' => 'details', 'studentNumber' => '2026-00123', 'name' => 'Rosa Reyes', 'email' => 'rosa@mail.com'])
            ->assertCreated();
        ParentLink::query()->delete();
        $post(['method' => 'code', 'code' => ParentLinkCode::issueFor($this->student)['code']])
            ->assertCreated();
        expect(ParentLink::sole()->method)->toBe('code');
    });

    it('must be one of the two', function (mixed $method) {
        $this->actingAs(User::factory()->parent()->create())->postJson('/api/parent-links', array_filter([
            'relationship' => 'Mother', 'method' => $method, 'code' => 'ABCD2345',
        ]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.method.0', 'Choose how to link.')
            ->assertJsonMissingPath('errors.code');
    })->with(['none' => [null], 'an unknown one' => ['email'], 'the removed one' => ['name_number'], 'a list' => [['code']]]);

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
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id, 'status' => 'waiting_for_student',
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

    it('links after the student declined a request', function () {
        ParentLink::factory()->declined()->create(['parent_id' => $this->parent->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'code', 'code' => $this->code,
        ])->assertCreated()->assertJsonPath('data.student.name', 'Ana Reyes');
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
            // Only what the parent typed, until the student agrees.
            ->assertJsonPath('data.typedStudentNumber', '2026-00123')
            ->assertJsonMissingPath('data.student')
            ->assertDontSee('Ana Reyes');
        expect(ParentLink::sole()->method)->toBe('details')
            ->and(ParentLink::sole()->typed_student_number)->toBe('2026-00123')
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

    it('refuses another request after the student declined one, and keeps the declined one', function () {
        $declined = ParentLink::factory()->declined()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
        ]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)
            ->assertConflict()
            ->assertJsonPath('message', "This student didn't approve your request. Ask them for a link code.");
        expect(ParentLink::sole()->id)->toBe($declined->id)
            ->and(ParentLink::sole()->status)->toBe('rejected');
    });

    it('still lets another parent of the same student ask', function () {
        ParentLink::factory()->declined()->create(['student_id' => $this->student->id]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertCreated();
    });

    it('replaces a request rejected when the approval step was removed', function () {
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
            'status' => 'rejected', 'note' => 'The school approval step was removed. Ask the student for a new link.',
        ]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', $this->fields)->assertCreated();
        expect(ParentLink::sole()->status)->toBe('waiting_for_student');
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

describe('who may ask', function () {
    it('is a parent\'s only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))
            ->postJson('/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => 'ABCD2345'])
            ->assertForbidden();
    })->with(['student', 'professor']);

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
