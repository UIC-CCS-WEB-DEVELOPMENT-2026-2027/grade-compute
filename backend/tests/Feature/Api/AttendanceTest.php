<?php

// Attendance (spec/roles/professor.md §10, T-JM-69): turned on per class with
// its weights and thresholds, sessions on dates, each student's present, late
// or absent, and the student's own view. The grade never changes.

use App\Models\AttendanceMark;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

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
    $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])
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
    $session = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])
        ->assertCreated()->assertJsonPath('data.heldOn', '2026-11-10')->json('data');
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])
        ->assertJsonValidationErrors(['heldOn' => 'This class already has a session on that date.']);

    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'late']]])
        ->assertOk()->assertJsonPath("data.marks.{$this->enrolment->id}", 'late');
    $this->getJson("/api/classes/{$this->class->id}/attendance")->assertJsonPath("data.0.marks.{$this->enrolment->id}", 'late');
    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => null]]])->assertOk();

    expect(AttendanceMark::count())->toBe(0);
    $this->deleteJson("/api/class-sessions/{$session['id']}")->assertNoContent();
});

it("refuses a student who isn't in the class, and other professors", function () {
    turnAttendanceOn();
    $session = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])->json('data');
    $other = Enrolment::factory()->create();

    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => [['enrolmentId' => $other->id, 'status' => 'absent']]])
        ->assertJsonValidationErrors(['marks.0.enrolmentId' => 'This student is not in this class.']);
    $this->actingAs(User::factory()->professor()->create())->getJson("/api/classes/{$this->class->id}/attendance")->assertNotFound();
    $this->putJson("/api/class-sessions/{$session['id']}/marks", ['marks' => []])->assertNotFound();
});

it('shows the student their own attendance and the settings, and nothing when it is off', function () {
    $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/attendance")
        ->assertOk()->assertExactJson(['data' => ['settings' => null, 'sessions' => []]]);

    turnAttendanceOn();
    $first = $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-10'])->json('data');
    $this->postJson("/api/classes/{$this->class->id}/sessions", ['heldOn' => '2026-11-12']);
    $this->putJson("/api/class-sessions/{$first['id']}/marks", ['marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'absent']]]);

    $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/attendance")
        ->assertOk()
        ->assertJsonPath('data.settings', ATTENDANCE_ON)
        ->assertJsonPath('data.sessions', [['heldOn' => '2026-11-10', 'status' => 'absent'], ['heldOn' => '2026-11-12', 'status' => null]]);
    $this->actingAs(User::factory()->create())->getJson("/api/enrolments/{$this->enrolment->id}/attendance")->assertNotFound();
});
