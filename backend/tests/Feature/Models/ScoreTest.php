<?php

use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a score has its task, enrolment, scorer and changes', function () {
    $professor = User::factory()->professor()->create();
    $score = Score::factory()->create([
        'official_score' => 18,
        'official_scored_at' => now(),
        'official_scored_by' => $professor->id,
    ]);
    $change = ScoreChange::factory()->create(['score_id' => $score->id]);

    expect($score->task->id)->toBe($score->task_id)
        ->and($score->enrolment->id)->toBe($score->enrolment_id)
        ->and($score->enrolment->school_class_id)->toBe($score->task->school_class_id)
        ->and($score->officialScorer->is($professor))->toBeTrue()
        ->and($score->scoreChanges->modelKeys())->toBe([$change->id]);
});

test('scores and their times are cast', function () {
    $score = Score::factory()->create([
        'official_score' => 18,
        'official_scored_at' => '2026-11-10 08:00:00',
        'student_reported_score' => 45,
        'student_scored_at' => '2026-11-11 09:00:00',
    ])->fresh();

    expect($score->official_score)->toBe(18)
        ->and($score->student_reported_score)->toBe(45)
        ->and($score->official_scored_at)->toBeInstanceOf(CarbonInterface::class)
        ->and($score->student_scored_at->toDateTimeString())->toBe('2026-11-11 09:00:00');
});

test('a task has one score row per student', function () {
    $score = Score::factory()->create();

    expect(fn () => Score::factory()->create([
        'task_id' => $score->task_id,
        'enrolment_id' => $score->enrolment_id,
    ]))->toThrow(QueryException::class);
});

test('deleting the scorer keeps the score', function () {
    $professor = User::factory()->professor()->create();
    $score = Score::factory()->create([
        'official_score' => 18,
        'official_scored_by' => $professor->id,
    ]);

    $professor->delete();

    expect($score->fresh()->official_scored_by)->toBeNull()
        ->and($score->fresh()->official_score)->toBe(18);
});

test('deleting the task deletes its scores', function () {
    $score = Score::factory()->create();

    $score->task->delete();

    expect(Score::find($score->id))->toBeNull();
});
