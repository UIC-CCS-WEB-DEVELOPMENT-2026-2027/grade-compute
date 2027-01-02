<?php

// The course goal and the targets that follow it (spec/features.md F2a and F9,
// spec/api.md §5.3 and §5.4, T-JM-214): the browser works out the numbers, and
// the API keeps them.

use App\Models\Enrolment;
use App\Models\GradeStatusChange;
use App\Models\SchoolClass;
use App\Models\TermPlan;
use App\Models\User;
use App\Support\ClassLinker;
use App\Support\GradeStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->professor = User::factory()->professor()->create();
    $this->student = User::factory()->create();
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create();
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $this->class->id, 'student_id' => $this->student->id, 'desired_final_grade' => 90,
    ]);
    $this->url = "/api/enrolments/{$this->enrolment->id}";
});

/** Finalizes a term and returns the id of that move. */
function finalizeTerm(string $term): int
{
    GradeStatus::release(test()->class, test()->professor, null, $term);
    GradeStatus::finalize(test()->class, test()->professor, $term);

    return GradeStatusChange::query()->latest('id')->value('id');
}

/** PATCH .../terms/finals as the student. */
function planFinals(array $fields): TestResponse
{
    return test()->actingAs(test()->student)->patchJson(test()->url.'/terms/finals', $fields);
}

/** What the subject answers for Finals, and for the goal. */
function savedTargets(): array
{
    return test()->actingAs(test()->student)->getJson(test()->url)->assertOk()->json('data.targetGradeSandbox');
}

describe('the goal', function () {
    it('is null until the student saves one, which leaves the target as it was', function () {
        expect(savedTargets()['courseGoal'])->toBeNull();

        $this->actingAs($this->student)->patchJson($this->url, ['courseGoal' => 85.5])
            ->assertOk()
            ->assertJsonPath('data.targetGradeSandbox.courseGoal', 85.5)
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 90);
        $this->actingAs($this->student)->patchJson($this->url, ['desiredFinalGrade' => 80])->assertOk();

        expect(savedTargets())->toMatchArray(['courseGoal' => 85.5, 'desiredFinalGrade' => 80]);
    });

    it('takes 0 to 100', function (mixed $goal) {
        $this->actingAs($this->student)->patchJson($this->url, ['courseGoal' => $goal])
            ->assertUnprocessable()
            ->assertExactJson(['message' => 'Enter a final grade from 0 to 100.', 'errors' => ['courseGoal' => ['Enter a final grade from 0 to 100.']]]);
    })->with([null, '', 'high', -1, 100.5]);

    it('needs a target or a goal', function () {
        $this->actingAs($this->student)->patchJson($this->url, [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['desiredFinalGrade' => 'Enter a target grade from 0 to 100.']);
    });

    it('goes with the subject when it is linked to a professor\'s class', function () {
        $own = Enrolment::factory()->create([
            'school_class_id' => SchoolClass::factory()->create(['created_by' => $this->student->id])->id,
            'student_id' => $this->student->id, 'desired_final_grade' => 88, 'course_goal' => 85,
        ]);
        $class = SchoolClass::factory()->forProfessor($this->professor)->create();

        expect(ClassLinker::link($own, $class, [])->fresh()->course_goal)->toBe('85.00');
    });

    it('stays when the subject linked to a class left earlier has none', function () {
        $this->enrolment->update(['course_goal' => 82]);
        $this->enrolment->forceFill(['ended_at' => now(), 'ended_by' => 'student'])->save();
        $own = Enrolment::factory()->create([
            'school_class_id' => SchoolClass::factory()->create(['created_by' => $this->student->id])->id,
            'student_id' => $this->student->id,
        ]);

        expect(ClassLinker::link($own, $this->class, [])->fresh()->course_goal)->toBe('82.00');
    });
});

describe('a target that follows the goal', function () {
    it('follows until the student types one', function () {
        planFinals(['sandboxDesiredFinalGrade' => 96, 'followsGoal' => true])->assertOk()
            ->assertJsonPath('data.followsGoal', true)->assertJsonPath('data.goalChange', null);
        expect(savedTargets()['terms']['finals'])->toMatchArray(['sandboxDesiredFinalGrade' => 96, 'followsGoal' => true]);

        // Something else of the plan doesn't stop it.
        planFinals(['desiredFinalGrade' => 91, 'criteria' => []])->assertOk()->assertJsonPath('data.followsGoal', true);

        planFinals(['sandboxDesiredFinalGrade' => 90])->assertOk()->assertJsonPath('data.followsGoal', false);
        expect(savedTargets()['terms']['finals'])->not->toHaveKey('followsGoal');
    });

    it('keeps what a final term did to it', function () {
        $changeId = finalizeTerm('midterm');
        $change = ['changeId' => $changeId, 'from' => 96, 'to' => 98.5, 'answer' => 'followed'];
        planFinals(['sandboxDesiredFinalGrade' => 96, 'followsGoal' => true])->assertOk();

        planFinals(['sandboxDesiredFinalGrade' => 98.5, 'followsGoal' => true, 'goalChange' => $change])->assertOk()
            ->assertJsonPath('data.sandboxDesiredFinalGrade', 98.5)
            ->assertJsonPath('data.goalChange', $change);
        expect(savedTargets()['terms']['finals'])->toEqual([
            'sandboxDesiredFinalGrade' => 98.5, 'followsGoal' => true, 'goalChange' => $change,
        ]);
    });

    it('isn\'t moved over what the student set in the meantime', function (array $plan) {
        $changeId = finalizeTerm('midterm');
        TermPlan::factory()->create(['enrolment_id' => $this->enrolment->id, 'term' => 'finals', ...array_map(
            fn ($value) => is_array($value) ? ['changeId' => $changeId, ...$value] : $value, $plan,
        )]);
        $before = savedTargets();

        planFinals([
            'sandboxDesiredFinalGrade' => 98, 'followsGoal' => true,
            'goalChange' => ['changeId' => $changeId, 'from' => 96, 'to' => 98, 'answer' => 'followed'],
        ])->assertOk()->assertJsonPath('data.sandboxDesiredFinalGrade', $plan['sandbox_desired_final_grade']);

        expect(savedTargets())->toEqual($before);
    })->with([
        'a typed target' => [['sandbox_desired_final_grade' => 96, 'follows_goal' => false]],
        'another goal' => [['sandbox_desired_final_grade' => 90, 'follows_goal' => true]],
        'already moved' => [['sandbox_desired_final_grade' => 96, 'follows_goal' => true, 'goal_change' => ['from' => 96, 'to' => 96, 'answer' => 'followed']]],
    ]);

    it('starts no plan for a term without one', function () {
        planFinals([
            'sandboxDesiredFinalGrade' => 98, 'followsGoal' => true,
            'goalChange' => ['changeId' => finalizeTerm('midterm'), 'from' => 96, 'to' => 98, 'answer' => 'followed'],
        ])->assertOk();

        expect(TermPlan::count())->toBe(0);
    });
});

describe('the student\'s answer', function () {
    it('changes the target they typed, or keeps it, and it still doesn\'t follow', function () {
        $changeId = finalizeTerm('midterm');
        planFinals(['sandboxDesiredFinalGrade' => 90])->assertOk();

        $kept = ['changeId' => $changeId, 'from' => 90, 'to' => 98, 'answer' => 'kept'];
        planFinals(['goalChange' => $kept])->assertOk()->assertJsonPath('data.sandboxDesiredFinalGrade', 90);
        $changed = [...$kept, 'answer' => 'changed'];
        planFinals(['sandboxDesiredFinalGrade' => 98, 'goalChange' => $changed])->assertOk();

        expect(savedTargets()['terms']['finals'])->toEqual(['sandboxDesiredFinalGrade' => 98, 'goalChange' => $changed]);
    });

    it('checks what it\'s given', function (array $wrong, string $field) {
        $change = ['changeId' => finalizeTerm('midterm'), 'from' => 90, 'to' => 98, 'answer' => 'kept'];

        planFinals(['goalChange' => [...$change, ...$wrong]])->assertUnprocessable()->assertJsonValidationErrors([$field]);
        planFinals(['goalChange' => null])->assertUnprocessable()->assertJsonValidationErrors(['goalChange']);
        expect(TermPlan::count())->toBe(0);
    })->with([
        'no such move' => [['changeId' => 999_999], 'goalChange.changeId'],
        'no number before' => [['from' => null], 'goalChange.from'],
        'a target over 100' => [['to' => 101], 'goalChange.to'],
        'another answer' => [['answer' => 'maybe'], 'goalChange.answer'],
        'no answer' => [['answer' => null], 'goalChange.answer'],
    ]);

    it('is only about a term of this class that became final', function () {
        $changeId = finalizeTerm('midterm');
        $change = ['from' => 90, 'to' => 98, 'answer' => 'kept'];

        // The release just before it.
        planFinals(['goalChange' => ['changeId' => $changeId - 1, ...$change]])->assertJsonValidationErrors(['goalChange.changeId']);

        $this->class = SchoolClass::factory()->forProfessor($this->professor)->create();
        planFinals(['goalChange' => ['changeId' => finalizeTerm('midterm'), ...$change]])->assertJsonValidationErrors(['goalChange.changeId']);
    });
});

it('tells each move with its id', function () {
    $finalized = finalizeTerm('midterm');
    $this->travel(1)->hours();
    GradeStatus::reopen($this->class, $this->professor, 'Lab 6 was graded twice.', 'midterm');

    $updates = $this->actingAs($this->student)->getJson('/api/updates')->assertOk()->json('data.updates');
    expect(array_column($updates, 'changeId', 'kind'))->toBe([
        'reopened' => $finalized + 1, 'finalized' => $finalized, 'released' => $finalized - 1,
    ]);
});

it('stays between the student and the API', function () {
    $this->enrolment->update(['course_goal' => 85]);

    expect($this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/students")->assertOk()->getContent())
        ->not->toContain('courseGoal')->not->toContain('course_goal');
});
