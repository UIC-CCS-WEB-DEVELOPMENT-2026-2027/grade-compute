<?php

use App\Models\Enrolment;
use App\Models\Task;
use App\Models\TermPlan;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a term plan belongs to its enrolment', function () {
    $enrolment = Enrolment::factory()->create();
    $plan = TermPlan::factory()->create(['enrolment_id' => $enrolment->id]);

    expect($plan->enrolment->is($enrolment))->toBeTrue();
});

test('targets, criteria and draft scores are cast', function () {
    $plan = TermPlan::factory()->create([
        'desired_final_grade' => 85.5,
        'sandbox_desired_final_grade' => 90,
        'criteria' => ['AT' => ['upcoming' => 2, 'expected' => 80]],
        'draft_scores' => ['12' => '18'],
    ])->fresh();

    // toEqual, not toBe: MySQL's JSON type doesn't keep the order of an object's keys.
    expect($plan->desired_final_grade)->toBe('85.50')
        ->and($plan->sandbox_desired_final_grade)->toBe('90.00')
        ->and($plan->criteria)->toEqual(['AT' => ['upcoming' => 2, 'expected' => 80]])
        ->and($plan->draft_scores)->toEqual([12 => '18']);
});

test('the optional columns can be empty', function () {
    $plan = TermPlan::factory()->create()->fresh();

    expect($plan->desired_final_grade)->toBeNull()
        ->and($plan->criteria)->toBeNull()
        ->and($plan->draft_scores)->toBeNull();
});

test('an enrolment has one plan per term', function () {
    $enrolment = Enrolment::factory()->create();
    foreach (Task::TERMS as $term) {
        TermPlan::factory()->create(['enrolment_id' => $enrolment->id, 'term' => $term]);
    }

    expect($enrolment->termPlans)->toHaveCount(3)
        ->and(fn () => TermPlan::factory()->create([
            'enrolment_id' => $enrolment->id,
            'term' => 'prelim',
        ]))->toThrow(QueryException::class);
});
