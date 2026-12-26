<?php

// A student's own subject that uses a professor's rule keeps working on a copy
// of it once the student is no longer in a class with that rule (T-JM-162).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\StudentSubjects;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create();
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create(['user_id' => $this->professor->id, 'rule_name' => 'Prof rule']);
    $this->taught = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->taught->id, 'student_id' => $this->student->id]);
    $this->own = ownSubjectWith($this->student, $this->rule);
});

function ownSubjectWith(User $student, ComputationRule $rule): SchoolClass
{
    $class = SchoolClass::factory()->create([
        'professor_id' => null, 'created_by' => $student->id, 'computation_rule_id' => $rule->id,
    ]);
    Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $student->id]);

    return $class;
}

it('gives the student a copy, for all their own subjects', function (string $who) {
    $second = ownSubjectWith($this->student, $this->rule);

    if ($who === 'student') {
        $this->actingAs($this->student)->deleteJson("/api/enrolments/{$this->enrolment->id}")->assertNoContent();
    } else {
        $this->actingAs($this->professor)
            ->deleteJson("/api/classes/{$this->taught->id}/students/{$this->student->id}")->assertNoContent();
    }

    $copy = ComputationRule::where('user_id', $this->student->id)->sole();
    expect($copy->rule_name)->toBe('Prof rule (Copy)')
        ->and($copy->copied_from_rule_id)->toBe($this->rule->id)
        ->and($copy->criteria)->toEqual($this->rule->criteria)
        ->and($copy->effective_multipliers)->toEqual($this->rule->effective_multipliers)
        ->and($this->own->fresh()->computation_rule_id)->toBe($copy->id)
        ->and($second->fresh()->computation_rule_id)->toBe($copy->id)
        ->and($this->taught->fresh()->computation_rule_id)->toBe($this->rule->id);
    $this->actingAs($this->student)->getJson("/api/rules/{$this->rule->id}")->assertNotFound();
})->with(['the student leaves' => 'student', 'the professor removes them' => 'professor']);

it('refuses the rule for a subject added while the student left the class', function () {
    $this->own->delete();
    $this->enrolment->delete();

    // The request's own check passed before they left, so only the save can refuse it.
    expect(fn () => StudentSubjects::add($this->student, [
        'subjectCode' => 'QA900', 'subjectName' => 'Late', 'professorName' => null,
        'programSection' => 'BSIT-2A', 'computationRuleId' => $this->rule->id,
    ]))->toThrow(ValidationException::class, 'Choose a grading rule for this subject.');
    expect($this->student->enrolments()->count())->toBe(0);
});

it('leaves the rule while the student is in another class with it', function () {
    $other = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    $last = Enrolment::factory()->create(['school_class_id' => $other->id, 'student_id' => $this->student->id]);

    $this->actingAs($this->student)->deleteJson("/api/enrolments/{$this->enrolment->id}")->assertNoContent();
    expect($this->own->fresh()->computation_rule_id)->toBe($this->rule->id);

    $this->actingAs($this->student)->deleteJson("/api/enrolments/{$last->id}")->assertNoContent();
    expect($this->own->fresh()->computation_rule_id)->not->toBe($this->rule->id);
});

it('leaves other students\' subjects, templates and the student\'s own rules alone', function () {
    $classmate = User::factory()->create();
    Enrolment::factory()->create(['school_class_id' => $this->taught->id, 'student_id' => $classmate->id]);
    $theirs = ownSubjectWith($classmate, $this->rule);
    $template = ComputationRule::factory()->template()->create();
    $onTemplate = ownSubjectWith($this->student, $template);
    $mine = ComputationRule::factory()->create(['user_id' => $this->student->id]);
    $onMine = ownSubjectWith($this->student, $mine);

    $this->actingAs($this->student)->deleteJson("/api/enrolments/{$this->enrolment->id}")->assertNoContent();

    expect($theirs->fresh()->computation_rule_id)->toBe($this->rule->id)
        ->and($onTemplate->fresh()->computation_rule_id)->toBe($template->id)
        ->and($onMine->fresh()->computation_rule_id)->toBe($mine->id)
        ->and(ComputationRule::where('user_id', $this->student->id)->count())->toBe(2);
});
