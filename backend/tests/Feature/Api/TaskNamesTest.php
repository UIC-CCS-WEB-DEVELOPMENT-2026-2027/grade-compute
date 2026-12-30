<?php

// Task names don't repeat in a term (spec/roles/professor.md §5, spec/api.md
// §5.6, T-JM-199): the three routes that name a class's task refuse a name
// another task of the term has, going by the names the save leaves. The pairs
// of names are the browser's too (tests/data/task-names.json).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\User;
use App\Support\TaskNames;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

const TLA_1_USED = 'Another task this term is already named TLA.1.';

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create();
    $rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [
            ['id' => 'co1', 'name' => 'TLA', 'weight' => 0.6, 'children' => []],
            ['id' => 'co2', 'name' => 'TLA', 'weight' => 0.4, 'children' => []],
        ],
        'effective_multipliers' => ['co1' => 0.6, 'co2' => 0.4],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $rule->id]);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => User::factory()->create()->id]);
    $this->first = namedTask('TLA.1');
    $this->second = namedTask('TLA.2');
    $this->actingAs($this->professor);
});

/** A saved task of the class, in the prelim and CO1 unless told otherwise. */
function namedTask(string $title, array $fields = []): Task
{
    return Task::create([
        'school_class_id' => test()->class->id, 'term' => 'prelim', 'criterion_key' => 'co1',
        'sequence_number' => test()->class->tasks()->count() + 1, 'title' => $title, 'max_score' => 50,
        'created_by' => test()->professor->id, ...$fields,
    ]);
}

/** A task of the record's save: a saved one with changes, or a new one. */
function namedInSave(?Task $task, array $fields = []): array
{
    return [
        'id' => $task?->id, 'key' => $task ? null : 'new-1', 'term' => 'prelim', 'criterionKey' => 'co1',
        'title' => $task?->title, 'maxScore' => 50, 'updatedAt' => $task?->updated_at->toJSON(), ...$fields,
    ];
}

function saveNames(array $tasks, array $more = [])
{
    return test()->putJson('/api/classes/'.test()->class->id.'/record', ['tasks' => $tasks, 'scores' => [], ...$more]);
}

$pairs = json_decode(file_get_contents(__DIR__.'/../../data/task-names.json'), true);

it('calls two spellings one name', function (string $a, string $b) {
    expect(TaskNames::key($a))->toBe(TaskNames::key($b));
})->with($pairs['same']);

it('keeps two names apart', function (string $a, string $b) {
    expect(TaskNames::key($a))->not->toBe(TaskNames::key($b));
})->with($pairs['different']);

it('refuses a used name for a new task, whatever its criterion', function () {
    $new = ['term' => 'prelim', 'criterionKey' => 'co2', 'title' => 'tla 1', 'maxScore' => 10];
    $this->postJson("/api/classes/{$this->class->id}/tasks", $new)
        ->assertUnprocessable()->assertJsonValidationErrors(['title' => TLA_1_USED]);
    saveNames([namedInSave(null, $new)])
        ->assertUnprocessable()->assertJsonValidationErrors(['tasks.0.title' => TLA_1_USED]);
    expect(Task::count())->toBe(2);

    // The next term may use it.
    $this->postJson("/api/classes/{$this->class->id}/tasks", [...$new, 'term' => 'midterm'])->assertCreated();
    saveNames([namedInSave(null, [...$new, 'term' => 'finals'])])->assertOk();
});

it('refuses a rename to a used name, and saves nothing', function () {
    $this->patchJson("/api/tasks/{$this->second->id}", ['title' => 'TLA1', 'updatedAt' => $this->second->updated_at->toJSON()])
        ->assertUnprocessable()->assertJsonValidationErrors(['title' => TLA_1_USED]);
    saveNames([namedInSave($this->second, ['title' => 'TLA1'])])
        ->assertUnprocessable()->assertJsonValidationErrors(['tasks.0.title' => TLA_1_USED]);
    expect($this->second->fresh()->title)->toBe('TLA.2');
});

it('refuses one name given to two tasks of a save, on both', function () {
    saveNames([namedInSave($this->first, ['title' => 'Quiz 1']), namedInSave(null, ['title' => 'quiz.1'])])
        ->assertUnprocessable()->assertJsonValidationErrors([
            'tasks.0.title' => 'Another task this term is already named quiz.1.',
            'tasks.1.title' => 'Another task this term is already named Quiz 1.',
        ]);
});

it('goes by the names the save leaves: a swap, and a deleted task’s name', function () {
    saveNames([namedInSave($this->first, ['title' => 'TLA.2']), namedInSave($this->second, ['title' => 'TLA.1'])])->assertOk();
    expect([$this->first->fresh()->title, $this->second->fresh()->title])->toBe(['TLA.2', 'TLA.1']);

    $second = $this->second->fresh();
    saveNames([namedInSave(null, ['title' => 'TLA.1'])], ['deletedTasks' => [['id' => $second->id, 'updatedAt' => $second->updated_at->toJSON()]]])
        ->assertOk();
    expect(Task::where('title', 'TLA.1')->count())->toBe(1);
});

it('still saves tasks whose names already repeated, until one is renamed', function () {
    $repeat = namedTask('TLA.1', ['criterion_key' => 'co2']);
    saveNames([namedInSave($repeat, ['maxScore' => 40])], [
        'scores' => [['taskId' => $repeat->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '30', 'updatedAt' => null]],
    ])->assertOk();
    $repeat->refresh();
    $this->patchJson("/api/tasks/{$repeat->id}", ['title' => 'TLA.1', 'maxScore' => 45, 'updatedAt' => $repeat->updated_at->toJSON()])->assertOk();
    $repeat->refresh();
    $this->patchJson("/api/tasks/{$repeat->id}", ['title' => 'tla 1', 'updatedAt' => $repeat->updated_at->toJSON()])
        ->assertUnprocessable()->assertJsonValidationErrors(['title' => TLA_1_USED]);
    $this->patchJson("/api/tasks/{$repeat->id}", ['title' => 'TLA.3', 'updatedAt' => $repeat->updated_at->toJSON()])->assertOk();
});

it('leaves a student’s own tasks out of it', function () {
    namedTask('Quiz 1', ['enrolment_id' => $this->enrolment->id]);
    saveNames([namedInSave(null, ['title' => 'Quiz 1'])])->assertOk();
});
