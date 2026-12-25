<?php

// A professor invites students by email, and they join only by accepting
// (spec/api.md §5.3 and §5.6, spec/roles/professor.md §3, F4, T-JM-161).

use App\Http\Middleware\CountTriesFirst;
use App\Models\ClassInvitation;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\User;
use App\Support\ClassMembership;
use App\Support\StudentSubjects;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Santos', 'email' => 'santos@faculty.edu']);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => ComputationRule::factory()->create(['user_id' => $this->professor->id])->id,
    ]);
    $this->student = User::factory()->create(['email' => 'ana@student.edu']);
});

function invite(array $emails)
{
    return test()->actingAs(test()->professor)->postJson('/api/classes/'.test()->class->id.'/invitations', ['emails' => $emails]);
}

/** An invitation already sent to this email. */
function invitationTo(string $email, ?SchoolClass $class = null): ClassInvitation
{
    return ($class ?? test()->class)->invitations()->create(['email' => $email]);
}

describe('sending', function () {
    it('adds nobody to the class, and answers the same whether or not a student has the email', function () {
        User::factory()->parent()->create(['email' => 'mom@family.test']);

        $sent = invite([' ANA@student.edu ', 'nobody@student.edu', 'mom@family.test', 'ana@student.edu'])
            ->assertCreated()->assertJsonPath('data.skipped', [])->json('data.sent');

        expect(collect($sent)->pluck('email')->sort()->values()->all())->toBe(['ana@student.edu', 'mom@family.test', 'nobody@student.edu'])
            ->and(collect($sent)->map(fn ($invitation) => array_keys($invitation))->unique()->all())->toBe([['id', 'email', 'sentAt']])
            ->and(Enrolment::count())->toBe(0);
        $this->getJson("/api/classes/{$this->class->id}/students")->assertJsonCount(0, 'data');
        $this->getJson("/api/classes/{$this->class->id}/invitations")->assertOk()->assertJsonPath('data', $sent);
    });

    it('skips an email in the class, one already invited and one that is not an email', function () {
        ClassMembership::enter($this->class, $this->student);
        invitationTo('ben@student.edu');

        invite(['ana@student.edu', 'ben@student.edu', 'ana at school', 'cara@student.edu'])->assertCreated()
            ->assertJsonCount(1, 'data.sent')->assertJsonPath('data.sent.0.email', 'cara@student.edu')
            ->assertJsonPath('data.skipped', [
                ['email' => 'ana@student.edu', 'reason' => 'in_class'],
                ['email' => 'ben@student.edu', 'reason' => 'invited'],
                ['email' => 'ana at school', 'reason' => 'invalid'],
            ]);
        expect(ClassInvitation::count())->toBe(2);
    });

    it('takes 1 to 100 emails', function (mixed $emails, string $field, string $message) {
        invite($emails)->assertUnprocessable()->assertJsonValidationErrors([$field => $message]);
        expect(ClassInvitation::count())->toBe(0);
    })->with([
        'none' => [[], 'emails', 'Enter at least one email.'],
        'not a list' => [['a' => 'ana@student.edu'], 'emails', 'Enter at least one email.'],
        'not text' => [[['ana@student.edu']], 'emails.0', 'Enter at least one email.'],
        '101' => [array_map(fn ($n) => "s$n@student.edu", range(1, 101)), 'emails', 'Send 100 emails or fewer at a time.'],
    ]);

    it('sends 500 a day at most, over all the classes, and none of a list past it', function () {
        $list = fn (string $name, int $count) => array_map(fn ($n) => "$name$n@student.edu", range(1, $count));
        foreach (['a', 'b', 'c', 'd'] as $name) {
            invite($list($name, 100))->assertCreated();
        }
        invite($list('e', 60))->assertCreated();
        // Already invited: not counted again.
        invite($list('e', 60))->assertCreated()->assertJsonCount(60, 'data.skipped');

        $other = SchoolClass::factory()->forProfessor($this->professor)->create();
        $refused = $this->postJson("/api/classes/{$other->id}/invitations", ['emails' => $list('f', 41)])
            ->assertTooManyRequests()->assertJsonPath('message', 'You can send 40 more invitations today.');
        expect((int) $refused->headers->get('Retry-After'))->toBeGreaterThan(3600)
            ->and($other->invitations()->count())->toBe(0);
        $this->postJson("/api/classes/{$other->id}/invitations", ['emails' => $list('f', 39)])->assertCreated();
        invite(['x@student.edu', 'y@student.edu'])->assertTooManyRequests()
            ->assertJsonPath('message', 'You can send 1 more invitation today.');

        $this->travel(25)->hours();
        invite(['x@student.edu', 'y@student.edu'])->assertCreated();
    });

    it('takes 10 requests a minute', function () {
        foreach (range(1, 10) as $n) {
            invite(["s$n@student.edu"])->assertCreated();
        }
        invite(['s11@student.edu'])->assertTooManyRequests();
    });

    it("is only the class's professor's", function () {
        $id = invitationTo('ana@student.edu')->id;
        $url = "/api/classes/{$this->class->id}/invitations";

        foreach ([[User::factory()->professor()->create(), 404], [$this->student, 403]] as [$user, $status]) {
            $this->actingAs($user)->getJson($url)->assertStatus($status);
            $this->postJson($url, ['emails' => ['x@student.edu']])->assertStatus($status);
            $this->deleteJson($url)->assertStatus($status);
            $this->deleteJson("$url/$id")->assertStatus($status);
        }
        expect(ClassInvitation::count())->toBe(1);
    });
});

describe('waiting', function () {
    it('can be cancelled, one or all', function () {
        $first = invitationTo('ana@student.edu');
        invitationTo('ben@student.edu');
        $elsewhere = invitationTo('ana@student.edu', SchoolClass::factory()->forProfessor($this->professor)->create());
        $this->actingAs($this->professor);

        $this->deleteJson("/api/classes/{$this->class->id}/invitations/{$elsewhere->id}")->assertNotFound();
        $this->deleteJson("/api/classes/{$this->class->id}/invitations/{$first->id}")->assertNoContent();
        expect($this->class->invitations()->pluck('email')->all())->toBe(['ben@student.edu']);
        $this->deleteJson("/api/classes/{$this->class->id}/invitations")->assertNoContent();
        expect(ClassInvitation::sole()->id)->toBe($elsewhere->id);
    });

    it('looks the same to the professor after the student declines', function () {
        $invitation = invitationTo('ana@student.edu');
        $list = fn () => $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/invitations")->json();
        $before = $list();

        $this->actingAs($this->student)->postJson("/api/invitations/{$invitation->id}/decline")->assertNoContent();

        expect($list())->toBe($before);
        invite(['ana@student.edu'])->assertCreated()->assertJsonPath('data.skipped.0.reason', 'invited');
        $this->actingAs($this->student)->getJson('/api/invitations')->assertJsonCount(0, 'data');
        foreach (['getJson' => '', 'postJson' => '/accept'] as $call => $path) {
            $this->{$call}("/api/invitations/{$invitation->id}$path")->assertNotFound();
        }
        // The class code still works.
        $this->postJson('/api/enrolments/join', ['joinCode' => $this->class->join_code])->assertCreated();
        expect(ClassInvitation::count())->toBe(0);
    });
});

describe('answering', function () {
    it('shows the student who sent it and for which class', function () {
        $invitation = invitationTo('ana@student.edu');

        $this->actingAs($this->student)->getJson('/api/invitations')->assertOk()->assertExactJson(['data' => [[
            'id' => $invitation->id,
            'subjectCode' => $this->class->subject->subject_code,
            'subjectName' => $this->class->subject->subject_name,
            'professorName' => 'Prof. Santos',
            'professorEmail' => 'santos@faculty.edu',
            'professorVerified' => false,
            'programSection' => $this->class->program_section,
            'semester' => $this->class->semester,
            'academicYear' => $this->class->academic_year,
            'sentAt' => $invitation->created_at->toJSON(),
        ]]]);
        // Looking at it puts them nowhere.
        $byCode = $this->getJson("/api/classes/join/{$this->class->join_code}")->assertOk()->json('data');
        $this->getJson("/api/invitations/{$invitation->id}")->assertOk()->assertJsonPath('data', $byCode)
            ->assertJsonPath('data.semesterEnded', false)->assertJsonPath('data.wasInClass', false);
        $this->getJson('/api/enrolments')->assertJsonCount(0, 'data');
    });

    it('also shows it to a student who registers later', function () {
        invitationTo('new@student.edu');
        $this->actingAs(User::factory()->create(['email' => 'New@Student.edu']))
            ->getJson('/api/invitations')->assertJsonCount(1, 'data');
    });

    it('puts the student in the class once they accept, and only then', function () {
        $invitation = invitationTo('ana@student.edu');

        $this->actingAs($this->student)->postJson("/api/invitations/{$invitation->id}/accept")->assertCreated()
            ->assertJsonPath('data.class.subjectCode', $this->class->subject->subject_code);

        expect($this->class->enrolments()->sole()->student_id)->toBe($this->student->id)
            ->and(ClassInvitation::count())->toBe(0);
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertNotFound();
    });

    it('works with the class code turned off, but not twice', function () {
        $this->class->update(['join_code' => null]);
        $invitation = invitationTo('ana@student.edu');
        ClassMembership::enter($this->class, $this->student);
        $again = invitationTo('ana@student.edu');

        $this->actingAs($this->student)->getJson('/api/invitations')->assertJsonCount(0, 'data');
        $this->postJson("/api/invitations/{$again->id}/accept")->assertConflict()->assertJsonPath('message', "You're already in this class.");
        expect(ClassInvitation::find($invitation->id))->toBeNull();
    });

    it('needs the link when the student has the same subject, and links it', function () {
        $own = StudentSubjects::add($this->student, [
            'subjectCode' => $this->class->subject->subject_code, 'subjectName' => 'Mine', 'professorName' => 'Prof. X',
            'programSection' => 'BSIT-2A', 'computationRuleId' => ComputationRule::factory()->template()->create()->id,
        ]);
        $this->class->update(['semester' => $own->schoolClass->semester, 'academic_year' => $own->schoolClass->academic_year]);
        $task = Task::factory()->create(['school_class_id' => $own->school_class_id, 'enrolment_id' => $own->id, 'title' => 'My quiz']);
        $invitation = invitationTo('ana@student.edu');

        $this->actingAs($this->student)->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertUnprocessable()->assertJsonValidationErrors(['linkEnrolmentId' => 'Confirm the link to join this class.']);
        expect(ClassInvitation::count())->toBe(1);
        $this->postJson("/api/invitations/{$invitation->id}/accept", [
            'linkEnrolmentId' => $own->id, 'outcomes' => [['ownTaskId' => $task->id, 'action' => 'keep']],
        ])->assertCreated();
        expect($this->student->enrolments()->sole()->school_class_id)->toBe($this->class->id);
    });

    it("is nobody else's: another student, a cancelled one", function () {
        $invitation = invitationTo('ana@student.edu');
        foreach (['getJson' => '', 'postJson' => '/accept'] as $call => $path) {
            $this->actingAs(User::factory()->create())->{$call}("/api/invitations/{$invitation->id}$path")->assertNotFound();
        }
        $this->postJson("/api/invitations/{$invitation->id}/decline")->assertNotFound();
        expect($invitation->fresh()->declined_at)->toBeNull();

        $invitation->delete();
        $this->actingAs($this->student)->postJson("/api/invitations/{$invitation->id}/accept")->assertNotFound();
    });

    it("isn't shown from a finalized class, or a deactivated professor's, whose code stops too", function () {
        $invitation = invitationTo('ana@student.edu');
        $this->class->forceFill(['grade_status' => 'finalized'])->save();
        $this->actingAs($this->student)->getJson('/api/invitations')->assertJsonCount(0, 'data');
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertForbidden()
            ->assertJsonPath('message', "The grades of this class are finalized, so it can't be joined.");

        $this->class->forceFill(['grade_status' => 'entering'])->save();
        $this->professor->update(['status' => 'deactivated']);
        $this->getJson('/api/invitations')->assertJsonCount(0, 'data');
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertNotFound();
        $this->getJson("/api/classes/join/{$this->class->join_code}")->assertNotFound()
            ->assertJsonPath('message', "This code isn't valid. Ask your professor for a new one.");
        $this->postJson('/api/enrolments/join', ['joinCode' => $this->class->join_code])->assertNotFound();

        $this->professor->update(['status' => 'active']);
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertCreated();
    });

    it('says when the semester has ended', function () {
        $this->withoutMiddleware(CountTriesFirst::class);
        $this->class->update(['semester' => 'first', 'academic_year' => '2025-2026']);
        $this->actingAs($this->student)->getJson("/api/classes/join/{$this->class->join_code}")
            ->assertOk()->assertJsonPath('data.semesterEnded', true);
    });
});
