<?php

// A rule's settings for every school level (spec/grading-rules.md §4, T-JM-63):
// stored with their defaults, refused with the editor's messages, copied by
// Duplicate, and sent with the rule wherever the rule goes.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\RuleSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create();
});

/** A new rule's body, with these settings when given. */
function settingsRuleBody(array $extra = []): array
{
    return [
        'ruleName' => 'Lab heavy',
        'tags' => ['Undergraduate'],
        'schools' => ['UIC'],
        'criteria' => [
            ['id' => 'lab', 'name' => 'Lab', 'weight' => 0.6, 'children' => []],
            ['id' => 'exam', 'name' => 'Exam', 'weight' => 0.4, 'children' => []],
        ],
        'effectiveMultipliers' => ['lab' => 0.6, 'exam' => 0.4],
        ...$extra,
    ];
}

function ruleWithSettings(?array $settings): array
{
    return settingsRuleBody(['settings' => $settings]);
}

it('keeps a rule without settings at today\'s behaviour (null)', function () {
    $this->actingAs($this->student)->postJson('/api/rules', settingsRuleBody())
        ->assertCreated()
        ->assertJsonPath('data.settings', null);

    expect(ComputationRule::firstWhere('rule_name', 'Lab heavy')->settings)->toBeNull();
});

it('stores each setting, with the defaults for the rest', function () {
    $this->actingAs($this->student)->postJson('/api/rules', ruleWithSettings([
        'conversion' => 'linear',
        'conversionBase' => 40,
        'emptyTasks' => 'zero',
        'descriptors' => [['min' => 0, 'label' => ' No Credit '], ['min' => 85, 'label' => 'Passed']],
        'unknown' => 'dropped',
    ]))->assertCreated()
        ->assertJsonPath('data.settings', [
            ...RuleSettings::DEFAULTS,
            'conversion' => 'linear',
            'conversionBase' => 40,
            'emptyTasks' => 'zero',
            'descriptors' => [['min' => 0, 'label' => 'No Credit'], ['min' => 85, 'label' => 'Passed']],
        ]);
});

it('stores a conversion table and a grade scale, and forgets the base of another conversion', function () {
    $table = [['min' => 0, 'grade' => 60], ['min' => 60, 'grade' => 75], ['min' => 98.4, 'grade' => 100]];
    $this->actingAs($this->student)->postJson('/api/rules', ruleWithSettings([
        'conversion' => 'table',
        'conversionBase' => 40,
        'conversionTable' => $table,
        'componentTotals' => true,
        'rounding' => 'whole',
        'passingGrade' => 80,
        'gradeScale' => [['min' => 0, 'value' => '2.0'], ['min' => 99, 'value' => '1.0']],
    ]))->assertCreated();

    $settings = ComputationRule::firstWhere('rule_name', 'Lab heavy')->settings;
    expect($settings['conversionBase'])->toBeNull()
        ->and($settings['conversionTable'])->toBe($table)
        ->and($settings['componentTotals'])->toBeTrue()
        ->and($settings['rounding'])->toBe('whole')
        ->and($settings['passingGrade'])->toBe(80)
        ->and($settings['gradeScale'][1])->toBe(['min' => 99, 'value' => '1.0']);
});

it('refuses each setting the editor would refuse, with its message', function (array $settings, string $field, string $message) {
    $this->actingAs($this->student)->postJson('/api/rules', ruleWithSettings($settings))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(["settings.$field" => $message]);
})->with([
    'an unknown conversion' => [['conversion' => 'cubic'], 'conversion', 'Choose a conversion.'],
    'a base of 100' => [['conversion' => 'linear', 'conversionBase' => 100], 'conversionBase', 'Enter a base from 0 to 99.'],
    'a base as text' => [['conversion' => 'linear', 'conversionBase' => '40'], 'conversionBase', 'Enter a base from 0 to 99.'],
    'a table with no rows' => [['conversion' => 'table'], 'conversionTable', "Add the table's rows, starting from 0."],
    'a table out of order' => [
        ['conversion' => 'table', 'conversionTable' => [['min' => 0, 'grade' => 60], ['min' => 0, 'grade' => 70]]],
        'conversionTable', 'Each row starts above the one before it, from 0 to 100.',
    ],
    'a table that starts above 0' => [
        ['conversion' => 'table', 'conversionTable' => [['min' => 10, 'grade' => 60]]],
        'conversionTable', 'Each row starts above the one before it, from 0 to 100.',
    ],
    'component totals as text' => [['componentTotals' => 'yes'], 'componentTotals', 'Choose whether criteria add up their scores.'],
    'an unknown empty-task rule' => [['emptyTasks' => 'half'], 'emptyTasks', 'Choose how empty tasks count.'],
    'an unknown rounding' => [['rounding' => 'tenths'], 'rounding', 'Choose a rounding.'],
    'a passing grade of 101' => [['passingGrade' => 101], 'passingGrade', 'Enter a passing grade from 0 to 100.'],
    'a grade scale row with no value' => [
        ['gradeScale' => [['min' => 0, 'value' => ' ']]],
        'gradeScale', 'Give each row a value, and start the first row at 0.',
    ],
    'a descriptor too long' => [
        ['descriptors' => [['min' => 0, 'label' => str_repeat('a', 31)]]],
        'descriptors', 'Give each row a word, and start the first row at 0.',
    ],
]);

it('saves settings on an edit, and clears them with null', function () {
    $rule = ComputationRule::factory()->create(['user_id' => $this->student->id]);
    $body = fn (?array $settings) => [...ruleWithSettings($settings), 'updatedAt' => $rule->fresh()->updated_at->toJSON()];

    $this->actingAs($this->student)->putJson("/api/rules/{$rule->id}", $body(['rounding' => 'whole']))
        ->assertOk()
        ->assertJsonPath('data.settings.rounding', 'whole');
    $this->travel(1)->seconds();
    $this->putJson("/api/rules/{$rule->id}", $body(null))->assertOk()->assertJsonPath('data.settings', null);
});

it('copies the settings with Duplicate', function () {
    $template = ComputationRule::factory()->template()->create(['settings' => [...RuleSettings::DEFAULTS, 'rounding' => 'whole']]);

    $this->actingAs($this->student)->postJson("/api/rules/{$template->id}/duplicate")
        ->assertCreated()
        ->assertJsonPath('data.settings.rounding', 'whole');
});

it("sends the settings with a class's rule in the student's records", function () {
    $rule = ComputationRule::factory()->create(['settings' => [...RuleSettings::DEFAULTS, 'passingGrade' => 85]]);
    $class = SchoolClass::factory()->create(['computation_rule_id' => $rule->id]);
    Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->student->id]);

    $this->actingAs($this->student)->getJson('/api/enrolments')
        ->assertOk()
        ->assertJsonPath('data.0.rule.settings.passingGrade', 85);
});
