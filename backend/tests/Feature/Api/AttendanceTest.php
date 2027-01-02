<?php

// Attendance (spec/roles/professor.md §10, T-JM-69): turned on per class with
// its weights and thresholds, sessions on dates, each student's present, late
// or absent, and the student's own view. The grade never changes.

use App\Models\AttendanceMark;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\ClassMembership;
use App\Support\OfficialScores;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

const ATTENDANCE_ON = ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6];

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create();
    $rule = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $rule->id]);
    $this->student = User::factory()->create();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

function turnAttendanceOn(?array $settings = ATTENDANCE_ON)
{
    $class = test()->class->fresh();

    return test()->actingAs(test()->professor)->patchJson("/api/classes/{$class->id}", ['attendance' => $settings, 'updatedAt' => $class->updated_at->toJSON()]);
}

it('is off until the professor turns it on, with its weights and thresholds', function () {
    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])
        ->assertUnprocessable()->assertJsonValidationErrors(['heldOn' => 'Turn attendance on in Class settings first.']);

    turnAttendanceOn()->assertOk()->assertJsonPath('data.attendance', ATTENDANCE_ON);
    turnAttendanceOn(null)->assertOk()->assertJsonPath('data.attendance', null);
});

it('refuses thresholds out of order', function () {
    turnAttendanceOn([...ATTENDANCE_ON, 'dropAfter' => 2])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['attendance.dropAfter' => 'Drop must come after Consult.']);
});

it('adds sessions on dates, once each, marks students and clears a mark', function () {
    turnAttendanceOn();
    $session = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])
        ->assertCreated()->assertJsonPath('data.heldOn', '2026-11-10')->json('data');
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])
        ->assertJsonValidationErrors(['heldOn' => 'This class already has a session on that date.']);

    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'late']]])
        ->assertOk()->assertJsonPath("data.marks.{$this->enrolment->id}", 'late');
    $this->getJson("/api/classes/{$this->class->id}/attendance")->assertJsonPath("data.0.marks.{$this->enrolment->id}", 'late');
    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => null]]])->assertOk();

    expect(AttendanceMark::count())->toBe(0);
    $this->deleteJson("/api/class-sessions/{$session['id']}")->assertNoContent();
});

it('answers 409 for a mark changed elsewhere, and saves none of them', function () {
    turnAttendanceOn();
    $session = $this->class->sessions()->create(['held_on' => '2026-11-10', 'term' => 'prelim']);
    $session->marks()->create(['enrolment_id' => $this->enrolment->id, 'status' => 'late']);
    $other = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
    $save = fn (?string $was) => $this->putJson("/api/class-sessions/{$session->id}/marks", ['marks' => [
        ['enrolmentId' => $other->id, 'status' => 'present', 'was' => null],
        ['enrolmentId' => $this->enrolment->id, 'status' => 'absent', 'was' => $was],
    ]]);

    $save('present')->assertConflict()
        ->assertJsonPath('message', OfficialScores::CHANGED)
        ->assertJsonPath('current.marks', [['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'late']]);
    expect(AttendanceMark::sole()->status)->toBe('late');

    $save('late')->assertOk()->assertJsonPath("data.marks.{$this->enrolment->id}", 'absent');
    expect(AttendanceMark::count())->toBe(2);
});

it("refuses a student who isn't in the class, and other professors", function () {
    turnAttendanceOn();
    $session = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])->json('data');
    $other = Enrolment::factory()->create();

    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $other->id, 'status' => 'absent']]])
        ->assertJsonValidationErrors(['marks.0.enrolmentId' => 'This student is not in this class.']);
    $this->actingAs(User::factory()->professor()->create())->getJson("/api/classes/{$this->class->id}/attendance")->assertNotFound();
    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => []])->assertNotFound();
});

it('refuses a mark for a student who leaves the class while it is saved', function () {
    turnAttendanceOn();
    $session = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])->json('data');
    // They leave after the request's own check, just before the class is held.
    $outside = DB::transactionLevel();
    SchoolClass::retrieved(function () use ($outside) {
        if (DB::transactionLevel() > $outside) {
            ClassMembership::end($this->enrolment, 'student');
        }
    });

    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'late']]])
        ->assertJsonValidationErrors(['marks.0.enrolmentId' => 'This student is not in this class.']);
    expect(AttendanceMark::count())->toBe(0);
});

it('shows the student their own attendance and the settings, and nothing when it is off', function () {
    $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/attendance")
        ->assertOk()->assertExactJson(['data' => ['settings' => null, 'sessions' => []]]);

    turnAttendanceOn();
    $first = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'prelim'])->json('data');
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-12', 'term' => 'midterm']);
    $this->putJson("/api/class-sessions/{$first['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'absent']]]);

    $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/attendance")
        ->assertOk()
        ->assertJsonPath('data.settings', ATTENDANCE_ON)
        ->assertJsonPath('data.sessions', [['heldOn' => '2026-11-10', 'status' => 'absent'], ['heldOn' => '2026-11-12', 'status' => null]]);
    $this->actingAs(User::factory()->create())->getJson("/api/enrolments/{$this->enrolment->id}/attendance")->assertNotFound();
});

it("puts each session on one of the class's terms, and lists it with its term (T-JM-87)", function () {
    turnAttendanceOn();

    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])
        ->assertJsonValidationErrors(['term' => "Choose one of the class's terms."]);
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10', 'term' => 'finals'])
        ->assertCreated()->assertJsonPath('data.term', 'finals');
    $this->getJson("/api/classes/{$this->class->id}/attendance")->assertJsonPath('data.0.term', 'finals');

    // One period for the whole course has only its first term.
    $this->class->update(['grading_periods' => 'whole-course']);
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-11', 'term' => 'midterm'])
        ->assertJsonValidationErrors(['term' => "Choose one of the class's terms."]);
});

it("puts a session made without a term on the class's first term, as the migration did the older ones", function () {
    $session = $this->class->sessions()->create(['held_on' => '2026-08-18']);

    expect($session->fresh()->term)->toBe('prelim');
});
