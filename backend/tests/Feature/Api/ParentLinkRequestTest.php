<?php

// A parent's side of linking (spec/api.md §5.1, §5.7; spec/roles/parent.md §2):
// the variant given at registration, and POST /api/parent-links by variant.

use App\Http\Controllers\ParentLinkController;
use App\Http\Requests\ParentLink\StoreParentLinkRequest;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\StudentGuardian;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/** A parent with the given variant. */
function linkingParent(string $variant, array $attributes = []): User
{
    $parent = User::factory()->parent()->create($attributes);
    Profile::factory()->create(['user_id' => $parent->id, 'parent_link_variant' => $variant]);

    return $parent;
}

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

describe('the variant', function () {
    it('is given to a parent at random when they register', function () {
        $this->postJson('/api/register', [
            'name' => 'Rosa Reyes',
            'email' => 'rosa.new@mail.com',
            'password' => 'Secret#123',
            'passwordConfirmation' => 'Secret#123',
            'role' => 'parent',
        ])->assertCreated();

        $variant = User::where('email', 'rosa.new@mail.com')->sole()->profile->parent_link_variant;
        expect($variant)->toBeIn(ParentLink::METHODS);
    });

    it('is chosen from all three', function () {
        $seen = collect(range(1, 60))->map(fn () => Profile::randomLinkVariant())->unique()->sort()->values();
        expect($seen->all())->toBe(['code', 'details', 'name_number']);
    });

    it('comes with the user, for parents only', function () {
        $parent = linkingParent('details');
        $this->actingAs($parent)->getJson('/api/user')->assertJsonPath('data.linkVariant', 'details');
        $this->actingAs($this->student)->getJson('/api/user')->assertJsonPath('data.linkVariant', null);
    });

    it('is given to an older parent account the first time it is read', function () {
        $parent = linkingParent('code');
        $parent->profile->update(['parent_link_variant' => null]);

        $variant = $this->actingAs($parent)->getJson('/api/user')->json('data.linkVariant');
        expect($variant)->toBeIn(ParentLink::METHODS)
            ->and($parent->profile->fresh()->parent_link_variant)->toBe($variant);
    });
});

describe('A, a link code', function () {
    beforeEach(function () {
        $this->parent = linkingParent('code', ['name' => 'Rosa Reyes']);
        $this->code = ParentLinkCode::issueFor($this->student)['code'];
    });

    it('sends a request to the school and uses up the code', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => ' Mother ',
            'code' => strtolower($this->code),
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.relationship', 'Mother')
            ->assertJsonPath('data.student.name', 'Ana Reyes')
            ->assertJsonPath('data.student.programSection', null);

        $link = ParentLink::sole();
        expect($link->method)->toBe('code')
            ->and($link->student_id)->toBe($this->student->id)
            ->and(ParentLinkCode::count())->toBe(0);
    });

    it('refuses a wrong, expired or used code', function (string $case) {
        $code = $this->code;
        if ($case === 'wrong') {
            $code = 'ZZZZ9999';
        } elseif ($case === 'expired') {
            ParentLinkCode::query()->update(['expires_at' => now()->subMinute()]);
        } else {
            $this->actingAs(linkingParent('code'))->postJson('/api/parent-links', [
                'relationship' => 'Father', 'code' => $code,
            ])->assertCreated();
        }

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'code' => $code,
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.code.0', ParentLinkController::CODE_NOT_VALID);
    })->with(['wrong', 'expired', 'used']);

    it('refuses a second request to the same student, and keeps the code', function () {
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id, 'status' => 'pending',
        ]);

        $this->actingAs($this->parent)->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'code' => $this->code,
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
            'relationship' => 'Mother', 'code' => $this->code,
        ])->assertCreated()->assertJsonPath('data.note', null);
        expect(ParentLink::sole()->status)->toBe('pending');
    });

    it('checks the fields', function (array $fields, string $field, string $message) {
        $this->actingAs($this->parent)->postJson('/api/parent-links', array_merge([
            'relationship' => 'Mother', 'code' => $this->code,
        ], $fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no relationship' => [['relationship' => ''], 'relationship', 'Relationship is required.'],
        'a long relationship' => [['relationship' => str_repeat('a', 31)], 'relationship', 'Use 30 characters or fewer.'],
        'no code' => [['code' => ' '], 'code', 'Enter the link code.'],
    ]);
});

describe('B, guardian details', function () {
    beforeEach(function () {
        $this->parent = linkingParent('details');
        $this->fields = [
            'relationship' => 'Mother',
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
        expect(ParentLink::sole()->method)->toBe('details');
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

describe('C, the student\'s name and number', function () {
    beforeEach(function () {
        $this->parent = linkingParent('name_number');
        $this->fields = ['relationship' => 'Father', 'studentName' => ' ana reyes ', 'studentNumber' => '2026-00123'];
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
        $this->actingAs($this->parent)->postJson('/api/parent-links', ['relationship' => 'Father'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.studentName.0', 'Full name is required.')
            ->assertJsonPath('errors.studentNumber.0', 'Student number is required.');
    });
});

describe('who may ask', function () {
    it('refuses another variant\'s fields with 403', function (string $variant, array $fields) {
        $this->actingAs(linkingParent($variant))
            ->postJson('/api/parent-links', ['relationship' => 'Mother', ...$fields])
            ->assertForbidden()
            ->assertJsonPath('message', StoreParentLinkRequest::OTHER_VARIANT);
        expect(ParentLink::count())->toBe(0);
    })->with([
        'a code from B' => ['details', ['code' => 'ABCD2345']],
        'details from A' => ['code', ['name' => 'Rosa Reyes', 'email' => 'rosa@mail.com']],
        'a name from B' => ['details', ['studentName' => 'Ana Reyes']],
        'a number from A' => ['code', ['studentNumber' => '2026-00123']],
    ]);

    it('is a parent\'s only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))
            ->postJson('/api/parent-links', ['relationship' => 'Mother', 'code' => 'ABCD2345'])
            ->assertForbidden();
    })->with(['student', 'professor', 'admin']);

    it('allows five a minute', function () {
        $parent = linkingParent('code');
        foreach (range(1, 5) as $n) {
            $this->actingAs($parent)->postJson('/api/parent-links', ['relationship' => 'Mother', 'code' => 'ZZZZ999'.$n])
                ->assertUnprocessable();
        }
        $this->actingAs($parent)->postJson('/api/parent-links', ['relationship' => 'Mother', 'code' => 'ZZZZ9990'])
            ->assertTooManyRequests();
    });
});
