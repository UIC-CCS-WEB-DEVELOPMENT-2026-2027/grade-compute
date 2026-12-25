<?php

// Guardian details and the student's side of parent links (spec/api.md §5.2, §5.7;
// spec/roles/parent.md §2).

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
    Profile::factory()->create(['user_id' => $this->student->id, 'program_section' => 'BSIT-2A']);
    $this->parent = User::factory()->parent()->create(['name' => 'Rosa Reyes', 'email' => 'rosa@mail.com']);
});

describe('guardian details', function () {
    it('adds, lists, changes and removes the student\'s own', function () {
        $id = $this->actingAs($this->student)->postJson('/api/guardians', [
            'name' => ' Rosa Reyes ',
            'relationship' => 'Mother',
            'email' => 'Rosa@Mail.com',
        ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Rosa Reyes')
            ->assertJsonPath('data.email', 'rosa@mail.com')
            ->json('data.id');

        $this->actingAs($this->student)->getJson('/api/guardians')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.relationship', 'Mother');

        $this->actingAs($this->student)->patchJson("/api/guardians/$id", ['relationship' => 'Guardian'])
            ->assertOk()
            ->assertJsonPath('data.relationship', 'Guardian')
            ->assertJsonPath('data.name', 'Rosa Reyes');

        $this->actingAs($this->student)->deleteJson("/api/guardians/$id")->assertNoContent();
        expect(StudentGuardian::count())->toBe(0);
    });

    it('checks the fields', function (array $fields, string $field, string $message) {
        $this->actingAs($this->student)->postJson('/api/guardians', array_merge([
            'name' => 'Rosa Reyes', 'relationship' => 'Mother', 'email' => 'rosa@mail.com',
        ], $fields))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        'no name' => [['name' => ''], 'name', 'Full name is required.'],
        'a long name' => [['name' => str_repeat('a', 101)], 'name', 'Use 100 characters or fewer.'],
        'no relationship' => [['relationship' => ''], 'relationship', 'Relationship is required.'],
        'a long relationship' => [['relationship' => str_repeat('a', 31)], 'relationship', 'Use 30 characters or fewer.'],
        'no email' => [['email' => ''], 'email', 'Email is required.'],
        'not an email' => [['email' => 'rosa'], 'email', 'Enter a valid email address.'],
    ]);

    it('hides another student\'s details as 404', function () {
        $theirs = StudentGuardian::factory()->create();

        $this->actingAs($this->student)->patchJson("/api/guardians/{$theirs->id}", ['name' => 'X'])
            ->assertNotFound();
        $this->actingAs($this->student)->deleteJson("/api/guardians/{$theirs->id}")->assertNotFound();
        expect($theirs->fresh()->name)->not->toBe('X');
    });

    it('is for students only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))->getJson('/api/guardians')
            ->assertForbidden();
    })->with(['professor', 'parent']);
});

describe('link codes', function () {
    it('makes a code shown once, stores only its hash, and replaces the old one', function () {
        $first = $this->actingAs($this->student)->postJson('/api/parent-link-codes')
            ->assertCreated()
            ->json('data');

        expect($first['code'])->toMatch('/^[A-HJ-NP-Z2-9]{8}$/')
            ->and(ParentLinkCode::sole()->code_hash)->toBe(ParentLinkCode::hashOf($first['code']))
            ->and(ParentLinkCode::sole()->expires_at->diffInHours(now(), true))->toBeGreaterThan(47.9);

        $second = $this->actingAs($this->student)->postJson('/api/parent-link-codes')->json('data');
        expect(ParentLinkCode::count())->toBe(1)
            ->and(ParentLinkCode::sole()->code_hash)->toBe(ParentLinkCode::hashOf($second['code']))
            ->and($second['code'])->not->toBe($first['code']);
    });

    it('is for students only', function () {
        $this->actingAs($this->parent)->postJson('/api/parent-link-codes')->assertForbidden();
    });
});

describe('the list of links', function () {
    it('shows a student their parents\' names and emails, newest first', function () {
        $older = ParentLink::factory()->approved()->create(['student_id' => $this->student->id]);
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id,
            'student_id' => $this->student->id,
            'relationship' => 'Mother',
            'status' => 'waiting_for_student',
        ]);
        ParentLink::factory()->approved()->create();

        $this->actingAs($this->student)->getJson('/api/parent-links')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.parent', ['name' => 'Rosa Reyes', 'email' => 'rosa@mail.com'])
            ->assertJsonPath('data.0.status', 'waiting_for_student')
            ->assertJsonPath('data.1.id', $older->id)
            ->assertJsonMissingPath('data.0.student');
    });

    it('shows a parent who the student is only once approved, and a rejection\'s note', function () {
        $approved = ParentLink::factory()->approved()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
        ]);
        $other = User::factory()->create(['name' => 'Ben Cruz']);
        Profile::factory()->create(['user_id' => $other->id, 'program_section' => 'BSCS-1A']);
        ParentLink::factory()->create([
            'parent_id' => $this->parent->id, 'student_id' => $other->id,
            'status' => 'rejected', 'note' => 'Ask the student for a new link.',
        ]);
        ParentLink::factory()->create(['parent_id' => $this->parent->id, 'typed_student_number' => '2026-00123']);

        $this->actingAs($this->parent)->getJson('/api/parent-links')
            ->assertOk()
            ->assertJsonPath('data.0.typedStudentNumber', '2026-00123')
            ->assertJsonMissingPath('data.0.student')
            // From before T-JM-169: nothing typed was kept.
            ->assertJsonPath('data.1.typedStudentNumber', null)
            ->assertJsonMissingPath('data.1.student')
            ->assertJsonPath('data.1.note', 'Ask the student for a new link.')
            ->assertDontSee('Ben Cruz')
            ->assertJsonPath('data.2.id', $approved->id)
            ->assertJsonPath('data.2.student', ['id' => $this->student->id, 'name' => 'Ana Reyes', 'programSection' => 'BSIT-2A'])
            ->assertJsonMissingPath('data.0.parent');
    });

    it('is not for professors', function () {
        $this->actingAs(User::factory()->professor()->create())->getJson('/api/parent-links')
            ->assertForbidden();
    });
});

describe('allowing and declining', function () {
    beforeEach(function () {
        $this->request = ParentLink::factory()->create([
            'parent_id' => $this->parent->id,
            'student_id' => $this->student->id,
            'method' => 'details',
            'status' => 'waiting_for_student',
        ]);
    });

    it('links an allowed request at once, with the student as its decider', function (string $method) {
        $this->request->update(['method' => $method]);
        $portal = "/api/parent/students/{$this->student->id}/enrolments";
        $this->actingAs($this->parent)->getJson($portal)->assertNotFound();

        $this->actingAs($this->student)->postJson("/api/parent-links/{$this->request->id}/allow")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $link = $this->request->fresh();
        expect($link->decided_by)->toBe($this->student->id)
            ->and($link->decided_at)->not->toBeNull();
        $this->actingAs($this->parent)->getJson($portal)->assertOk();
    })->with(['details', 'name_number']);

    it('ends a declined request, with the student as its decider and no note', function () {
        $this->actingAs($this->student)->postJson("/api/parent-links/{$this->request->id}/decline")
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.note', null);

        $link = $this->request->fresh();
        expect($link->decided_by)->toBe($this->student->id)
            ->and($link->decided_at)->not->toBeNull();
    });

    it('answers 409 once the request isn\'t waiting for the student', function (string $status) {
        $this->request->update(['status' => $status]);

        $this->actingAs($this->student)->postJson("/api/parent-links/{$this->request->id}/allow")
            ->assertConflict()
            ->assertJsonPath('message', "This request isn't waiting for your answer.");
    })->with(['approved', 'rejected']);

    it('lets only the link\'s student answer', function () {
        $this->actingAs(User::factory()->create())
            ->postJson("/api/parent-links/{$this->request->id}/allow")
            ->assertNotFound();
        $this->actingAs($this->parent)
            ->postJson("/api/parent-links/{$this->request->id}/allow")
            ->assertForbidden();
        expect($this->request->fresh()->status)->toBe('waiting_for_student');
    });
});

describe('removing a link', function () {
    it('lets its student or its parent remove it', function (string $who) {
        $link = ParentLink::factory()->approved()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
        ]);

        $this->actingAs($this->{$who})->deleteJson("/api/parent-links/{$link->id}")->assertNoContent();
        expect(ParentLink::find($link->id))->toBeNull();
    })->with(['student', 'parent']);

    it('lets either remove a waiting request, but neither a declined one', function (string $who) {
        $waiting = ParentLink::factory()->create(['parent_id' => $this->parent->id, 'student_id' => $this->student->id]);
        $this->actingAs($this->{$who})->deleteJson("/api/parent-links/{$waiting->id}")->assertNoContent();

        $declined = ParentLink::factory()->declined()->create([
            'parent_id' => $this->parent->id, 'student_id' => $this->student->id,
        ]);
        $this->actingAs($this->{$who})->deleteJson("/api/parent-links/{$declined->id}")->assertForbidden();
        expect(ParentLink::find($declined->id))->not->toBeNull();
    })->with(['student', 'parent']);

    it('hides someone else\'s link as 404', function () {
        $link = ParentLink::factory()->approved()->create();

        $this->actingAs($this->student)->deleteJson("/api/parent-links/{$link->id}")->assertNotFound();
        expect(ParentLink::find($link->id))->not->toBeNull();
    });
});
