<?php

// The demo classes are in the semester of the day they are made (spec/data-model.md §5,
// T-JM-233): a past semester is closed to students, so a demo class left in one can't
// show a student entering a score.

use App\Models\AttendanceMark;
use App\Models\SchoolClass;
use App\Models\User;
use Database\Seeders\DemoRosterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

// The second semester's is half past midnight in Manila on 1 January.
dataset('a day in each semester', [
    'the first semester' => ['2027-08-02T04:00:00Z', 'first', '2027-2028'],
    'the second semester' => ['2026-12-31T16:30:00Z', 'second', '2026-2027'],
    'the summer' => ['2027-06-15T04:00:00Z', 'summer', '2026-2027'],
]);

function rosterClass(): SchoolClass
{
    return DemoRosterSeeder::findClass(User::where('email', 'maria@faculty.edu')->sole());
}

function rosterDates(): array
{
    return rosterClass()->sessions()->get()->map(fn ($session) => $session->held_on->toDateString())->all();
}

it('puts IT101, GE101 and the demo roster in the semester of the day', function (string $day, string $semester, string $year) {
    $this->travelTo($day);
    $this->seed();
    $this->artisan('app:demo-roster')->assertSuccessful();

    $classes = SchoolClass::with('subject')->get()
        ->mapWithKeys(fn (SchoolClass $class) => [$class->subject->subject_code => [$class->semester, $class->academic_year]]);
    expect($classes->all())->toBe([
        'IT101' => [$semester, $year],
        'GE101' => [$semester, $year],
        'CS301' => [$semester, $year],
    ]);
})->with('a day in each semester');

it('lets the demo student enter a score in IT101', function (string $day) {
    $this->travelTo($day);
    $this->seed();
    $student = User::where('email', 'ysa@student.edu')->sole();
    $class = SchoolClass::where('program_section', 'BSIT-2A')->sole();
    $task = $class->tasks()->where('title', 'TLA 1')->sole();

    $this->actingAs($student)
        ->putJson("/api/enrolments/{$class->enrolments()->sole()->id}/scores/{$task->id}", ['studentReportedScore' => '80'])
        ->assertOk();

    expect($task->scores()->sole()->student_reported_score)->toBe(80);
})->with('a day in each semester');

it("holds the demo roster's sessions on Tuesdays and Thursdays of its own semester", function (string $day, array $dates) {
    $this->travelTo($day);
    $this->seed();

    $this->artisan('app:demo-roster')->assertSuccessful();

    expect(rosterDates())->toBe($dates);
})->with([
    'the first semester' => ['2027-08-02T04:00:00Z', ['2027-08-17', '2027-08-19', '2027-08-24', '2027-08-26', '2027-08-31', '2027-09-02']],
    'the second semester' => ['2026-12-31T16:30:00Z', ['2027-01-19', '2027-01-21', '2027-01-26', '2027-01-28', '2027-02-02', '2027-02-04']],
    'the summer' => ['2027-06-15T04:00:00Z', ['2027-06-15', '2027-06-17', '2027-06-22', '2027-06-24', '2027-06-29', '2027-07-01']],
]);

it('keeps the class in its semester on a later run, and a student added then has every mark', function () {
    $this->travelTo('2027-01-02T04:00:00Z');
    $this->seed();
    $this->artisan('app:demo-roster')->assertSuccessful();
    $dates = rosterDates();
    $fifth = fn () => rosterClass()->enrolments()->whereHas('student', fn ($s) => $s->where('email', 'student05@demo.test'));
    $fifth()->sole()->delete();

    $this->travelTo('2027-08-02T04:00:00Z');
    $this->artisan('app:demo-roster')
        ->expectsOutput('The demo roster: added 1 students to CS301 BSCS-3A.')
        ->assertSuccessful();

    expect(rosterClass()->only('semester', 'academic_year'))->toBe(['semester' => 'second', 'academic_year' => '2026-2027'])
        ->and(rosterDates())->toBe($dates)
        ->and(AttendanceMark::where('enrolment_id', $fifth()->sole()->id)->count())->toBe(6);
});
