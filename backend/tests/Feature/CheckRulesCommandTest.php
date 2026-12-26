<?php

// rules:check lists the saved rules the app wouldn't save today, and changes
// nothing (T-JM-162).

use App\Models\ComputationRule;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('finds nothing wrong with the seed data', function () {
    $this->seed(DatabaseSeeder::class);

    $this->artisan('rules:check')->expectsOutputToContain('rules fit in the database')->assertSuccessful();
});

it('lists each rule that doesn\'t fit, with why, and leaves it as it is', function (array $columns, string $why) {
    ComputationRule::factory()->create();
    $rule = ComputationRule::factory()->create(['rule_name' => 'Old rule', ...$columns]);
    $before = $rule->fresh()->getAttributes();

    $this->artisan('rules:check')
        ->expectsOutput("Rule {$rule->id} \"Old rule\" (owned by account {$rule->user_id}, used by 0 classes): $why")
        ->expectsOutputToContain("1 of 2 rules don't fit")
        ->assertFailed();
    expect($rule->fresh()->getAttributes())->toBe($before);
})->with([
    'named criteria' => [
        ['criteria' => ['a' => ['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]], 'effective_multipliers' => ['AT' => 1]],
        'Each criterion needs an id, a name, a weight and its sub-criteria.',
    ],
    'extra parts' => [
        ['criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => [], 'note' => 'x']], 'effective_multipliers' => ['AT' => 1]],
        'A criterion has parts the app does not use.',
    ],
    'other multipliers' => [['effective_multipliers' => ['AT' => 1]], "The multipliers don't match the criteria."],
    'too many schools' => [['schools' => array_map(fn ($n) => "School $n", range(1, 21))], 'It has more than 20 schools.'],
    'an unknown tag' => [['tags' => ['Senior High']], 'It has a tag the app does not use.'],
    'a long school name' => [['schools' => [str_repeat('a', 101)]], "A school's name is longer than 100 characters."],
    'a wrong setting' => [['settings' => ['passingGrade' => 300]], 'Enter a passing grade from 0 to 100.'],
]);
