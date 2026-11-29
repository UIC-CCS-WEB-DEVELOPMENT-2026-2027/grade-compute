<?php

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a professor class has its subject, professor, creator and rule', function () {
    $professor = User::factory()->professor()->create();
    $class = SchoolClass::factory()->forProfessor($professor)->create();

    expect($class->subject->id)->toBe($class->subject_id)
        ->and($class->professor->is($professor))->toBeTrue()
        ->and($class->creator->is($professor))->toBeTrue()
        ->and($class->computationRule->id)->toBe($class->computation_rule_id)
        ->and($class->status)->toBe('verified');
});

test('a student-made class has no professor', function () {
    $class = SchoolClass::factory()->create(['professor_name' => 'Prof. John Doe']);

    expect($class->professor)->toBeNull()
        ->and($class->professor_name)->toBe('Prof. John Doe')
        ->and($class->join_code)->toBeNull();
});

test('a class has its enrolments, students, tasks and verification request', function () {
    $class = SchoolClass::factory()->create();
    $student = User::factory()->create();
    $enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id,
        'student_id' => $student->id,
    ]);
    $task = Task::factory()->create(['school_class_id' => $class->id]);
    $request = VerificationRequest::factory()->create(['school_class_id' => $class->id]);

    expect($class->enrolments->modelKeys())->toBe([$enrolment->id])
        ->and($class->students->modelKeys())->toBe([$student->id])
        ->and($class->tasks->modelKeys())->toBe([$task->id])
        ->and($class->verificationRequest->is($request))->toBeTrue();
});

test('units default to 3 and come back as a number', function () {
    $attributes = SchoolClass::factory()->raw();
    unset($attributes['units']);

    expect(SchoolClass::create($attributes)->fresh()->units)->toBe(3)
        ->and(SchoolClass::factory()->create(['units' => 4])->fresh()->units)->toBe(4);
});

test('every semester and status can be saved', function () {
    foreach (SchoolClass::SEMESTERS as $semester) {
        foreach (SchoolClass::STATUSES as $status) {
            $class = SchoolClass::factory()->create([
                'semester' => $semester,
                'status' => $status,
            ])->fresh();

            expect($class->semester)->toBe($semester)->and($class->status)->toBe($status);
        }
    }
});

test('a join code is 8 letters and digits without look-alikes', function () {
    $codes = collect(range(1, 50))->map(fn () => SchoolClass::newJoinCode());

    $codes->each(fn (string $code) => expect($code)
        ->toMatch('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/'));
});

test('a join code is unique', function () {
    SchoolClass::factory()->create(['join_code' => 'ABCD2345']);

    expect(fn () => SchoolClass::factory()->create(['join_code' => 'ABCD2345']))
        ->toThrow(QueryException::class);
});

test('a professor who has a class can not be deleted', function () {
    $professor = User::factory()->professor()->create();
    SchoolClass::factory()->forProfessor($professor)->create();

    expect(fn () => $professor->delete())->toThrow(QueryException::class)
        ->and(User::find($professor->id))->not->toBeNull();
});

test('a student who made a class can not be deleted while it exists', function () {
    $class = SchoolClass::factory()->create();

    expect(fn () => $class->creator->delete())->toThrow(QueryException::class);
});

test('deleting a class deletes its enrolments, tasks and request', function () {
    $class = SchoolClass::factory()->create();
    $enrolment = Enrolment::factory()->create(['school_class_id' => $class->id]);
    $task = Task::factory()->create(['school_class_id' => $class->id]);
    $request = VerificationRequest::factory()->create(['school_class_id' => $class->id]);

    $class->delete();

    expect(Enrolment::find($enrolment->id))->toBeNull()
        ->and(Task::find($task->id))->toBeNull()
        ->and(VerificationRequest::find($request->id))->toBeNull();
});
