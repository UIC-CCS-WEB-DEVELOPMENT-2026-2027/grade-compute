<?php

use App\Models\ScoreChange;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a change has its score and the professor who made it', function () {
    $professor = User::factory()->professor()->create();
    $change = ScoreChange::factory()->create([
        'changed_by' => $professor->id,
        'reason' => 'Late submission accepted',
    ]);

    expect($change->score->id)->toBe($change->score_id)
        ->and($change->changer->is($professor))->toBeTrue()
        ->and($change->reason)->toBe('Late submission accepted');
});

test('old and new scores come back as integers, and a cleared score as null', function () {
    $change = ScoreChange::factory()->create(['old_score' => 15, 'new_score' => null])->fresh();

    expect($change->old_score)->toBe(15)->and($change->new_score)->toBeNull();
});

test('deleting the professor keeps the change', function () {
    $professor = User::factory()->professor()->create();
    $change = ScoreChange::factory()->create(['changed_by' => $professor->id]);

    $professor->delete();

    expect($change->fresh()->changed_by)->toBeNull();
});

test('deleting the score deletes its changes', function () {
    $change = ScoreChange::factory()->create();

    $change->score->delete();

    expect(ScoreChange::find($change->id))->toBeNull();
});
