<?php

// Grade computation rules (spec/api.md §5.5, F10).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

const STANDARD_CRITERIA = [
    ['id' => 'classwork', 'name' => 'Classwork', 'weight' => 0.7, 'children' => [
        ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
        ['id' => 'TLA', 'name' => 'TLA', 'weight' => 0.3, 'children' => []],
    ]],
    ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
];
const STANDARD_MULTIPLIERS = ['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3];

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create();
    $this->template = ComputationRule::factory()->template()->create(['rule_name' => 'Standard IT Rule']);
    $this->mine = ComputationRule::factory()->create(['user_id' => $this->student->id, 'rule_name' => 'My rule']);
});

function newRule(array $overrides = []): array
{
    return array_merge([
        'ruleName' => 'Lab heavy',
        'tags' => ['Undergraduate'],
        'schools' => ['UIC'],
        'criteria' => STANDARD_CRITERIA,
        'effectiveMultipliers' => STANDARD_MULTIPLIERS,
    ], $overrides);
}

/** A professor's class using the rule, with the student enrolled. */
function classUsing(ComputationRule $rule, ?User $student = null): SchoolClass
{
    $professor = User::factory()->professor()->create();
    $class = SchoolClass::factory()->create([
        'professor_id' => $professor->id, 'professor_name' => null, 'created_by' => $professor->id,
        'computation_rule_id' => $rule->id, 'status' => 'verified',
    ]);
    if ($student) {
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $student->id]);
    }

    return $class;
}

describe('GET /api/rules', function () {
    it('lists the user\'s own rules, the templates and their classes\' rules, and no others', function () {
        $professorsRule = ComputationRule::factory()->create(['rule_name' => 'Prof rule']);
        $class = classUsing($professorsRule, $this->student);
        ComputationRule::factory()->create(['rule_name' => 'Someone else\'s']);

        $this->actingAs($this->student)->getJson('/api/rules')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.ruleName', 'Standard IT Rule')
            ->assertJsonPath('data.0.isTemplate', true)
            ->assertJsonPath('data.0.canEdit', false)
            ->assertJsonPath('data.1.ruleName', 'My rule')
            ->assertJsonPath('data.1.canEdit', true)
            ->assertJsonPath('data.2.ruleName', 'Prof rule')
            ->assertJsonPath('data.2.canEdit', false)
            ->assertJsonPath('data.2.usage.0.classId', $class->id);
    });

    it('is for students and professors', function (string $role, int $status) {
        $this->actingAs(User::factory()->create(['role' => $role]))->getJson('/api/rules')->assertStatus($status);
    })->with([['professor', 200], ['parent', 403]]);
});

describe('GET /api/rules/{id}', function () {
    it('shows a rule the user can see, and 404 for any other', function () {
        $theirs = ComputationRule::factory()->create();

        $this->actingAs($this->student)->getJson("/api/rules/{$this->template->id}")->assertOk();
        $this->actingAs($this->student)->getJson("/api/rules/{$theirs->id}")->assertNotFound();
    });
});

describe('POST /api/rules', function () {
    it('creates a rule owned by the caller, cleaning tags and schools', function () {
        $this->actingAs($this->student)->postJson('/api/rules', newRule([
            'ruleName' => '  Lab heavy ',
            'tags' => ['Undergraduate', 'Undergraduate'],
            'schools' => [' UIC ', 'uic', '', 'Ateneo'],
        ]))
            ->assertCreated()
            ->assertJsonPath('data.ruleName', 'Lab heavy')
            ->assertJsonPath('data.tags', ['Undergraduate'])
            ->assertJsonPath('data.schools', ['UIC', 'Ateneo'])
            ->assertJsonPath('data.effectiveMultipliers', STANDARD_MULTIPLIERS)
            ->assertJsonPath('data.canEdit', true);

        expect(ComputationRule::latest('id')->first()->user_id)->toBe($this->student->id);
    });

    it('refuses a name the owner already sees, ignoring case', function (string $name) {
        $this->actingAs($this->student)->postJson('/api/rules', newRule(['ruleName' => $name]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.ruleName.0', "A rule named \"$name\" already exists.");
    })->with(['their own' => 'MY RULE', 'a template' => 'standard it rule']);

    it('allows a name only another user has', function () {
        ComputationRule::factory()->create(['rule_name' => 'Lab heavy']);

        $this->actingAs($this->student)->postJson('/api/rules', newRule())->assertCreated();
    });

    it('checks the rule as the editor does', function (array $fields, string $field, string $message) {
        $this->actingAs($this->student)->postJson('/api/rules', newRule($fields))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field => $message]);
    })->with([
        'no name' => [['ruleName' => ' '], 'ruleName', 'Enter a rule name.'],
        'a long name' => [['ruleName' => str_repeat('a', 101)], 'ruleName', 'Use 100 characters or fewer.'],
        'an unknown tag' => [['tags' => ['Senior High']], 'tags.0', 'Unknown tag: Senior High.'],
        'not 100%' => [['criteria' => [['id' => 'A', 'name' => 'A', 'weight' => 0.5, 'children' => []]], 'effectiveMultipliers' => ['A' => 0.5]], 'criteria', 'The criteria in Grade must add up to 100%.'],
        'too many schools' => [['schools' => array_map(fn ($n) => "School $n", range(1, 21))], 'schools', 'Add 20 schools or fewer.'],
        'named criteria instead of a list' => [['criteria' => ['a' => STANDARD_CRITERIA[0], 'b' => STANDARD_CRITERIA[1]]], 'criteria', 'Each criterion needs an id, a name, a weight and its sub-criteria.'],
        'an id the app can\'t use' => [['criteria' => [['id' => 'constructor', 'name' => 'Quizzes', 'weight' => 1, 'children' => []]], 'effectiveMultipliers' => ['constructor' => 1]], 'criteria', '"Quizzes" can\'t be saved as it is. Delete it and add it again.'],
        'other multipliers' => [['effectiveMultipliers' => ['AT' => 0.5, 'TLA' => 0.2, 'Exam' => 0.3]], 'effectiveMultipliers', "The multipliers don't match the criteria."],
    ]);
});

it('saves only the parts of a rule the app knows', function () {
    $extra = STANDARD_CRITERIA;
    $extra[0]['color'] = 'red';
    $extra[0]['children'][0]['note'] = ['anything'];

    $this->actingAs($this->student)->postJson('/api/rules', newRule(['criteria' => $extra, 'owner' => 'me']))
        ->assertCreated();

    $rule = ComputationRule::latest('id')->first();
    expect($rule->criteria)->toEqual(STANDARD_CRITERIA)
        ->and($rule->effective_multipliers)->toEqual(STANDARD_MULTIPLIERS);
});

describe('PUT /api/rules/{id}', function () {
    it('saves the owner\'s edit, keeping its own name', function () {
        $this->actingAs($this->student)->putJson("/api/rules/{$this->mine->id}", newRule([
            'ruleName' => 'My rule',
            'updatedAt' => $this->mine->updated_at->toJSON(),
        ]))
            ->assertOk()
            ->assertJsonPath('data.ruleName', 'My rule')
            ->assertJsonPath('data.effectiveMultipliers', STANDARD_MULTIPLIERS);
    });

    it('answers 409 with the current rule when it changed since it was loaded', function () {
        $loaded = $this->mine->updated_at->toJSON();
        $this->travel(1)->minutes();
        $this->mine->update(['rule_name' => 'Renamed meanwhile']);

        $this->actingAs($this->student)->putJson("/api/rules/{$this->mine->id}", newRule(['updatedAt' => $loaded]))
            ->assertConflict()
            ->assertJsonPath('message', 'This was changed since you opened it.')
            ->assertJsonPath('current.ruleName', 'Renamed meanwhile');
        expect($this->mine->fresh()->rule_name)->toBe('Renamed meanwhile');
    });

    it('answers 403 for a rule the user sees but doesn\'t own, and 404 for one they can\'t see', function () {
        $theirs = ComputationRule::factory()->create();

        $this->actingAs($this->student)->putJson("/api/rules/{$this->template->id}", newRule(['updatedAt' => 'x']))
            ->assertForbidden();
        $this->actingAs($this->student)->putJson("/api/rules/{$theirs->id}", newRule(['updatedAt' => 'x']))
            ->assertNotFound();
    });
});

describe('POST /api/rules/{id}/duplicate', function () {
    it('copies a rule the user can see, as theirs, named as getCopyName does', function () {
        $this->actingAs($this->student)->postJson("/api/rules/{$this->template->id}/duplicate")
            ->assertCreated()
            ->assertJsonPath('data.ruleName', 'Standard IT Rule (Copy)')
            ->assertJsonPath('data.canEdit', true)
            ->assertJsonPath('data.copiedFromRuleId', $this->template->id);
        $this->actingAs($this->student)->postJson("/api/rules/{$this->template->id}/duplicate")
            ->assertCreated()
            ->assertJsonPath('data.ruleName', 'Standard IT Rule (Copy 2)');
    });

    it('keeps a long name\'s copy within 100 characters', function () {
        $this->mine->update(['rule_name' => str_repeat('a', 100)]);

        $name = $this->actingAs($this->student)->postJson("/api/rules/{$this->mine->id}/duplicate")
            ->assertCreated()
            ->json('data.ruleName');
        expect(mb_strlen($name))->toBe(100)->and($name)->toEndWith(' (Copy)');
    });

    it('answers 404 for a rule the user can\'t see', function () {
        $this->actingAs($this->student)
            ->postJson('/api/rules/'.ComputationRule::factory()->create()->id.'/duplicate')
            ->assertNotFound();
    });
});

describe('DELETE /api/rules/{id}', function () {
    it('deletes a rule nothing uses', function () {
        $this->actingAs($this->student)->deleteJson("/api/rules/{$this->mine->id}")->assertNoContent();
        expect(ComputationRule::find($this->mine->id))->toBeNull();
    });

    it('moves the classes of a rule in use to its replacement', function () {
        $class = SchoolClass::factory()->create([
            'created_by' => $this->student->id, 'computation_rule_id' => $this->mine->id,
        ]);
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->student)->deleteJson("/api/rules/{$this->mine->id}")
            ->assertUnprocessable()
            ->assertJsonPath('errors.replacementRuleId.0', 'Choose the rule these subjects will use next.');
        $this->actingAs($this->student)
            ->deleteJson("/api/rules/{$this->mine->id}", ['replacementRuleId' => $this->mine->id])
            ->assertUnprocessable()
            ->assertJsonPath('errors.replacementRuleId.0', 'Choose a different rule that still exists.');
        $this->actingAs($this->student)
            ->deleteJson("/api/rules/{$this->mine->id}", ['replacementRuleId' => ComputationRule::factory()->create()->id])
            ->assertUnprocessable();

        $this->actingAs($this->student)
            ->deleteJson("/api/rules/{$this->mine->id}", ['replacementRuleId' => $this->template->id])
            ->assertNoContent();
        expect($class->fresh()->computation_rule_id)->toBe($this->template->id);
    });

    it('refuses a replacement that isn\'t an id', function () {
        SchoolClass::factory()->create(['created_by' => $this->student->id, 'computation_rule_id' => $this->mine->id]);

        $this->actingAs($this->student)
            ->deleteJson("/api/rules/{$this->mine->id}", ['replacementRuleId' => [$this->template->id]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('replacementRuleId');
    });

    it('is the owner\'s only', function () {
        $this->actingAs($this->student)->deleteJson("/api/rules/{$this->template->id}")->assertForbidden();
        expect(ComputationRule::find($this->template->id))->not->toBeNull();
    });
});

it('gives a professor each class using the rule with its number of students (T-JM-70)', function () {
    $professor = User::factory()->professor()->create();
    $rule = ComputationRule::factory()->create(['user_id' => $professor->id]);
    $class = SchoolClass::factory()->forProfessor($professor)->create(['computation_rule_id' => $rule->id]);
    Enrolment::factory()->count(2)->create(['school_class_id' => $class->id]);

    $this->actingAs($professor)->getJson("/api/rules/{$rule->id}")
        ->assertOk()
        ->assertJsonPath('data.usage.0.classId', $class->id)
        ->assertJsonPath('data.usage.0.studentCount', 2);
});
