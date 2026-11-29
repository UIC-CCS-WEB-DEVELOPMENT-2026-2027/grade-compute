<?php

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('the json columns come back as arrays', function () {
    $criteria = [
        [
            'id' => 'classwork',
            'name' => 'Classwork',
            'weight' => 0.7,
            'children' => [
                ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
                ['id' => 'TLA', 'name' => 'TLA', 'weight' => 0.3, 'children' => []],
            ],
        ],
        ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
    ];
    $rule = ComputationRule::factory()->create([
        'tags' => ['Graduate', 'Undergraduate'],
        'schools' => ['University of the Immaculate Conception'],
        'criteria' => $criteria,
        'effective_multipliers' => ['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3],
    ])->fresh();

    // Lists keep their order. Objects are compared with toEqual, because MySQL's JSON
    // type doesn't keep the order of an object's keys.
    expect($rule->tags)->toBe(['Graduate', 'Undergraduate'])
        ->and($rule->schools)->toBe(['University of the Immaculate Conception'])
        ->and($rule->criteria)->toEqual($criteria)
        ->and(array_column($rule->criteria, 'id'))->toBe(['classwork', 'Exam'])
        ->and(array_column($rule->criteria[0]['children'], 'id'))->toBe(['AT', 'TLA'])
        ->and($rule->effective_multipliers)->toEqual(['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3]);
});

test('a rule belongs to its owner, and a template to nobody', function () {
    $owner = User::factory()->create();
    $rule = ComputationRule::factory()->for($owner, 'owner')->create();
    $template = ComputationRule::factory()->template()->create();

    expect($rule->owner->is($owner))->toBeTrue()
        ->and($template->owner)->toBeNull();
});

test('a copy points to the rule it was duplicated from', function () {
    $template = ComputationRule::factory()->template()->create();
    $copy = ComputationRule::factory()->create(['copied_from_rule_id' => $template->id]);

    expect($copy->copiedFrom->is($template))->toBeTrue()
        ->and($template->copies->modelKeys())->toBe([$copy->id]);
});

test('deleting the source rule keeps the copy', function () {
    $template = ComputationRule::factory()->template()->create();
    $copy = ComputationRule::factory()->create(['copied_from_rule_id' => $template->id]);

    $template->delete();

    expect($copy->fresh()->copied_from_rule_id)->toBeNull();
});

test('a rule has the classes that use it', function () {
    $rule = ComputationRule::factory()->create();
    $class = SchoolClass::factory()->create(['computation_rule_id' => $rule->id]);

    expect($rule->schoolClasses->modelKeys())->toBe([$class->id]);
});

test('a rule a class uses can not be deleted', function () {
    $rule = ComputationRule::factory()->create();
    SchoolClass::factory()->create(['computation_rule_id' => $rule->id]);

    expect(fn () => $rule->delete())->toThrow(QueryException::class);
});

test('deleting the owner deletes their rules', function () {
    $rule = ComputationRule::factory()->create();

    $rule->owner->delete();

    expect(ComputationRule::find($rule->id))->toBeNull();
});
