<?php

use App\Models\Enrolment;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('an enrolment has its class, student, term plans, scores and custom tasks', function () {
    $enrolment = Enrolment::factory()->create();
    $plan = TermPlan::factory()->create(['enrolment_id' => $enrolment->id]);
    $classTask = Task::factory()->create(['school_class_id' => $enrolment->school_class_id]);
    $customTask = Task::factory()->create([
        'school_class_id' => $enrolment->school_class_id,
        'enrolment_id' => $enrolment->id,
        'sequence_number' => null,
    ]);
    $score = Score::factory()->create([
        'task_id' => $classTask->id,
        'enrolment_id' => $enrolment->id,
    ]);

    expect($enrolment->schoolClass->id)->toBe($enrolment->school_class_id)
        ->and($enrolment->student->id)->toBe($enrolment->student_id)
        ->and($enrolment->termPlans->modelKeys())->toBe([$plan->id])
        ->and($enrolment->scores->modelKeys())->toBe([$score->id])
        ->and($enrolment->customTasks->modelKeys())->toBe([$customTask->id]);
});

test('the target comes back with two decimals', function () {
    $enrolment = Enrolment::factory()->create(['desired_final_grade' => 90]);

    expect($enrolment->fresh()->desired_final_grade)->toBe('90.00');
});

test('a student is enrolled in a class once', function () {
    $enrolment = Enrolment::factory()->create();

    expect(fn () => Enrolment::factory()->create([
        'school_class_id' => $enrolment->school_class_id,
        'student_id' => $enrolment->student_id,
    ]))->toThrow(QueryException::class);
});

test('deleting the student deletes the enrolment, its plans, scores and custom tasks', function () {
    $enrolment = Enrolment::factory()->create();
    $plan = TermPlan::factory()->create(['enrolment_id' => $enrolment->id]);
    $customTask = Task::factory()->create([
        'school_class_id' => $enrolment->school_class_id,
        'enrolment_id' => $enrolment->id,
    ]);
    $score = Score::factory()->create([
        'task_id' => $customTask->id,
        'enrolment_id' => $enrolment->id,
    ]);

    $enrolment->student->delete();

    expect(Enrolment::find($enrolment->id))->toBeNull()
        ->and(TermPlan::find($plan->id))->toBeNull()
        ->and(Task::find($customTask->id))->toBeNull()
        ->and(Score::find($score->id))->toBeNull();
});
