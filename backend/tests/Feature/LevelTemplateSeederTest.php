<?php

// Template rules for school levels (spec/grading-rules.md §4, T-JM-64): seeded
// as read-only templates whose criteria the rule editor would make, with their
// settings, and only once.

use App\Models\ComputationRule;
use App\Support\RuleMath;
use App\Support\RuleSettings;
use Database\Seeders\LevelTemplateSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('adds every level template as a template, with valid criteria and settings', function () {
    $this->seed(LevelTemplateSeeder::class);

    $templates = LevelTemplateSeeder::templates();
    expect($templates)->not->toBeEmpty();
    foreach ($templates as $data) {
        $rule = ComputationRule::where('rule_name', $data['ruleName'])->sole();
        expect($rule->user_id)->toBeNull()
            ->and(RuleMath::error($rule->criteria))->toBeNull()
            ->and(RuleMath::multipliersMatch($rule->criteria, $rule->effective_multipliers))->toBeTrue()
            ->and(RuleSettings::errors($data['settings']))->toBe([])
            ->and($rule->settings)->toBe(RuleSettings::normalize($data['settings']))
            ->and(mb_strlen($rule->rule_name))->toBeLessThanOrEqual(100);
    }
});

it('gives the college template its linear base and zero for empty tasks', function () {
    $this->seed(LevelTemplateSeeder::class);

    $settings = ComputationRule::where('rule_name', 'College, outcomes-based (CO1–CO3)')->sole()->settings;
    expect($settings['conversion'])->toBe('linear')
        ->and($settings['conversionBase'])->toBe(40)
        ->and($settings['emptyTasks'])->toBe('zero');
});

it('adds nothing twice', function () {
    $this->seed(LevelTemplateSeeder::class);
    $this->seed(LevelTemplateSeeder::class);

    expect(ComputationRule::whereNull('user_id')->count())->toBe(count(LevelTemplateSeeder::templates()));
});

it('is part of the demo data', function () {
    $this->seed();

    expect(ComputationRule::whereNull('user_id')->count())->toBe(1 + count(LevelTemplateSeeder::templates()));
});
