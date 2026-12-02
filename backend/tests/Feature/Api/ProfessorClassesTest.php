<?php

// A professor's classes (spec/api.md §5.6, spec/roles/professor.md §2, T-JM-65):
// list by semester, create with a subject reused by code and name, edit with
// updatedAt, delete only without students, and the join code. Another
// professor's class is a 404; students can't use these routes.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use App\Support\Semesters;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create(['user_id' => $this->professor->id, 'rule_name' => 'Web Lab Rule']);
    $this->current = Semesters::current();
});

function newClass(array $overrides = []): array
{
    return [
        'subjectCode' => 'qa203',
        'subjectName' => 'Web Development',
        'programSection' => 'BSIT-2A',
        'semester' => test()->current['semester'],
        'academicYear' => test()->current['academicYear'],
        'units' => 3,
        'computationRuleId' => test()->rule->id,
        ...$overrides,
    ];
}

function professorsClass(User $professor, ComputationRule $rule, array $attributes = []): SchoolClass
{
    return SchoolClass::factory()->forProfessor($professor)->create([
        'computation_rule_id' => $rule->id,
        'semester' => test()->current['semester'],
        'academic_year' => test()->current['academicYear'],
        ...$attributes,
    ]);
}

describe('POST /api/classes', function () {
    it('creates a verified class with a join code and the subject in capitals', function () {
        $response = $this->actingAs($this->professor)->postJson('/api/classes', newClass())
            ->assertCreated()
            ->assertJsonPath('data.subjectCode', 'QA203')
            ->assertJsonPath('data.status', 'verified')
            ->assertJsonPath('data.studentCount', 0)
            ->assertJsonPath('data.rule.ruleName', 'Web Lab Rule');

        expect($response->json('data.joinCode'))->toMatch('/^[A-HJ-NP-Z2-9]{8}$/');
        $class = SchoolClass::find($response->json('data.id'));
        expect($class->professor_id)->toBe($this->professor->id)
            ->and($class->created_by)->toBe($this->professor->id);
    });

    it('reuses a subject with the same code and name, ignoring case', function () {
        $subject = Subject::factory()->create(['subject_code' => 'QA203', 'subject_name' => 'Web Development']);

        $this->actingAs($this->professor)->postJson('/api/classes', newClass(['subjectName' => 'web development']))->assertCreated();

        expect(Subject::count())->toBe(1)
            ->and(SchoolClass::sole()->subject_id)->toBe($subject->id);
    });

    it('refuses what the form would refuse, with its messages', function (array $fields, string $field, string $message) {
        $this->actingAs($this->professor)->postJson('/api/classes', newClass($fields))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field => $message]);
    })->with([
        'no code' => [['subjectCode' => ' '], 'subjectCode', 'Please enter the subject code.'],
        'a long section' => [['programSection' => str_repeat('A', 31)], 'programSection', 'Use 30 characters or fewer.'],
        'an unknown semester' => [['semester' => 'fall'], 'semester', 'Choose a semester.'],
        'years not in a row' => [['academicYear' => '2026-2028'], 'academicYear', 'Enter the academic year as two years in a row, for example 2026-2027.'],
        'no units' => [['units' => 0], 'units', 'Units must be a whole number from 1 to 10.'],
        'too many units' => [['units' => 11], 'units', 'Units must be a whole number from 1 to 10.'],
    ]);

    it("refuses a template or another professor's rule", function () {
        $template = ComputationRule::factory()->template()->create();
        $others = ComputationRule::factory()->create();

        foreach ([$template, $others] as $rule) {
            $this->actingAs($this->professor)->postJson('/api/classes', newClass(['computationRuleId' => $rule->id]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['computationRuleId' => 'Choose one of your own rules. Duplicate a template first to use it.']);
        }
    });

    it('is for professors only', function () {
        $this->actingAs(User::factory()->create())->postJson('/api/classes', newClass())->assertForbidden();
    });
});

describe('GET /api/classes', function () {
    it("lists the professor's classes in the current semester, with their students", function () {
        $class = professorsClass($this->professor, $this->rule);
        Enrolment::factory()->count(2)->create(['school_class_id' => $class->id]);
        professorsClass($this->professor, $this->rule, ['academic_year' => '1999-2000']);
        professorsClass(User::factory()->professor()->create(), $this->rule);

        $this->actingAs($this->professor)->getJson('/api/classes')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $class->id)
            ->assertJsonPath('data.0.studentCount', 2);
    });

    it('lists another semester when asked', function () {
        $old = professorsClass($this->professor, $this->rule, ['semester' => 'summer', 'academic_year' => '1999-2000']);

        $this->actingAs($this->professor)->getJson('/api/classes?semester=summer&academicYear=1999-2000')
            ->assertOk()
            ->assertJsonPath('data.0.id', $old->id);
    });
});

describe('one class', function () {
    it('shows the class to its professor and is a 404 to another', function () {
        $class = professorsClass($this->professor, $this->rule);

        $this->actingAs($this->professor)->getJson("/api/classes/{$class->id}")
            ->assertOk()
            ->assertJsonPath('data.rule.criteria', $this->rule->criteria);
        $this->actingAs(User::factory()->professor()->create())->getJson("/api/classes/{$class->id}")->assertNotFound();
        $this->patchJson("/api/classes/{$class->id}", ['units' => 2, 'updatedAt' => 'x'])->assertNotFound();
        $this->deleteJson("/api/classes/{$class->id}")->assertNotFound();
        $this->postJson("/api/classes/{$class->id}/join-code")->assertNotFound();
    });

    it('edits only the fields sent, with the updatedAt it was loaded with', function () {
        $class = professorsClass($this->professor, $this->rule);

        $this->actingAs($this->professor)->patchJson("/api/classes/{$class->id}", [
            'units' => 4,
            'subjectName' => 'Web Development 2',
            'updatedAt' => $class->updated_at->toJSON(),
        ])->assertOk()
            ->assertJsonPath('data.units', 4)
            ->assertJsonPath('data.subjectName', 'Web Development 2')
            ->assertJsonPath('data.programSection', $class->program_section);
    });

    it('answers 409 with the current class when it changed meanwhile', function () {
        $class = professorsClass($this->professor, $this->rule);

        $this->actingAs($this->professor)->patchJson("/api/classes/{$class->id}", ['units' => 4, 'updatedAt' => '2020-01-01T00:00:00.000000Z'])
            ->assertStatus(409)
            ->assertJsonPath('message', 'This class was changed since you opened it.')
            ->assertJsonPath('current.id', $class->id);
        expect($class->fresh()->units)->toBe(3);
    });

    it('deletes a class with no students, and refuses one with students', function () {
        $empty = professorsClass($this->professor, $this->rule);
        $full = professorsClass($this->professor, $this->rule);
        Enrolment::factory()->create(['school_class_id' => $full->id]);

        $this->actingAs($this->professor)->deleteJson("/api/classes/{$full->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Remove the students first, then delete the class.');
        $this->deleteJson("/api/classes/{$empty->id}")->assertNoContent();

        expect(SchoolClass::find($empty->id))->toBeNull()->and(SchoolClass::find($full->id))->not->toBeNull();
    });

    it('makes a new join code, and turns joining off', function () {
        $class = professorsClass($this->professor, $this->rule);
        $old = $class->join_code;

        $new = $this->actingAs($this->professor)->postJson("/api/classes/{$class->id}/join-code")->assertOk()->json('data.joinCode');
        expect($new)->not->toBe($old)->toHaveLength(8);

        $this->deleteJson("/api/classes/{$class->id}/join-code")->assertNoContent();
        expect($class->fresh()->join_code)->toBeNull();
    });

    it('keeps students away from these routes', function () {
        $class = professorsClass($this->professor, $this->rule);
        $student = User::factory()->create();
        Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $student->id]);

        $this->actingAs($student)->getJson("/api/classes/{$class->id}")->assertForbidden();
        $this->getJson('/api/classes')->assertForbidden();
    });
});
