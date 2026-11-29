<?php

use App\Models\Enrolment;
use App\Models\Score;
use App\Models\Task;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a class task has its class, creator and scores, and no enrolment', function () {
    $task = Task::factory()->create();
    $score = Score::factory()->create(['task_id' => $task->id]);

    expect($task->schoolClass->id)->toBe($task->school_class_id)
        ->and($task->creator->id)->toBe($task->schoolClass->created_by)
        ->and($task->enrolment)->toBeNull()
        ->and($task->scores->modelKeys())->toBe([$score->id]);
});

test('a custom task belongs to one enrolment', function () {
    $enrolment = Enrolment::factory()->create();
    $task = Task::factory()->create([
        'school_class_id' => $enrolment->school_class_id,
        'enrolment_id' => $enrolment->id,
        'sequence_number' => null,
        'created_by' => $enrolment->student_id,
    ]);

    expect($task->enrolment->is($enrolment))->toBeTrue()
        ->and($task->fresh()->sequence_number)->toBeNull();
});

test('numbers come back as integers', function () {
    $task = Task::factory()->create(['sequence_number' => 2, 'max_score' => 50])->fresh();

    expect($task->sequence_number)->toBe(2)->and($task->max_score)->toBe(50);
});

test('every term can be saved', function () {
    foreach (Task::TERMS as $term) {
        expect(Task::factory()->create(['term' => $term])->fresh()->term)->toBe($term);
    }
});
