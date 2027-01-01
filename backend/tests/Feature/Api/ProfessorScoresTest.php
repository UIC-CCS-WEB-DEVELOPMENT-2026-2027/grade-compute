<?php

// A class's tasks and official scores (spec/api.md §5.6, spec/roles/professor.md
// §5, T-JM-67): tasks numbered in their criterion, a maximum never below a
// score, scores saved all together or not at all, each change to a saved
// score recorded, a 409 for a cell saved elsewhere, and what the student sees.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Lim']);
    $rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [
            ['id' => 'labs', 'name' => 'Labs', 'weight' => 0.6, 'children' => []],
            ['id' => 'exam', 'name' => 'Exam', 'weight' => 0.4, 'children' => []],
        ],
        'effective_multipliers' => ['labs' => 0.6, 'exam' => 0.4],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $rule->id]);
    $this->student = User::factory()->create();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

function addTask(array $fields = []): Task
{
    // Names don't repeat in a term (T-JM-199): Lab 1, Lab 2 and so on.
    $title = 'Lab '.(Task::count() + 1);
    $id = test()->actingAs(test()->professor)->postJson('/api/classes/'.test()->class->id.'/tasks', [
        'term' => 'prelim', 'criterionKey' => 'labs', 'title' => $title, 'maxScore' => 50, ...$fields,
    ])->assertCreated()->json('data.id');

    return Task::find($id);
}

function saveScores(array $entries)
{
    return test()->actingAs(test()->professor)->putJson('/api/classes/'.test()->class->id.'/official-scores', ['entries' => $entries]);
}

function cell(Task $task, ?string $score, array $extra = []): array
{
    $row = Score::where('task_id', $task->id)->where('enrolment_id', test()->enrolment->id)->first();

    return ['taskId' => $task->id, 'enrolmentId' => test()->enrolment->id, 'officialScore' => $score, 'updatedAt' => $row?->officialChangedAt()?->toJSON(), ...$extra];
}

/** The student's own score for a task, saved as they type it. */
function typeOwnScore(Task $task, string $score): void
{
    test()->actingAs(test()->student)->putJson('/api/enrolments/'.test()->enrolment->id."/scores/{$task->id}", ['studentReportedScore' => $score])->assertOk();
}

describe('tasks', function () {
    it('numbers each task next in its term and criterion, and lists them with the class', function () {
        $first = addTask(['title' => 'Lab 1']);
        $second = addTask(['title' => 'Lab 2', 'description' => '  HTML basics ']);
        $exam = addTask(['criterionKey' => 'exam', 'title' => 'Prelim Exam', 'maxScore' => 100]);

        expect([$first->sequence_number, $second->sequence_number, $exam->sequence_number])->toBe([1, 2, 1])
            ->and($second->description)->toBe('HTML basics')
            ->and($first->enrolment_id)->toBeNull();
        $this->getJson("/api/classes/{$this->class->id}")->assertJsonCount(3, 'data.tasks');
    });

    it('refuses a criterion the rule does not have, and a maximum that is not a whole number above 0', function () {
        $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/tasks", ['term' => 'prelim', 'criterionKey' => 'quizzes', 'title' => 'Q', 'maxScore' => 0])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'criterionKey' => "Choose one of this class's criteria.",
                'maxScore' => 'Please enter a whole-number maximum score greater than zero.',
            ]);
    });

    it('edits a task, refusing a maximum below an official score', function () {
        $task = addTask();
        saveScores([cell($task, '42')])->assertOk();

        $this->patchJson("/api/tasks/{$task->id}", ['maxScore' => 40, 'updatedAt' => $task->fresh()->updated_at->toJSON()])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['maxScore' => 'Some scores are higher than this maximum.']);
        $this->patchJson("/api/tasks/{$task->id}", ['maxScore' => 60, 'title' => 'Lab 1', 'updatedAt' => $task->fresh()->updated_at->toJSON()])
            ->assertOk()
            ->assertJsonPath('data.maxScore', 60)
            ->assertJsonPath('data.title', 'Lab 1');
        $this->patchJson("/api/tasks/{$task->id}", ['title' => 'x', 'updatedAt' => '2020-01-01T00:00:00.000000Z'])
            ->assertStatus(409)->assertJsonPath('current.title', 'Lab 1');
    });

    it('deletes a task with its scores', function () {
        $task = addTask();
        saveScores([cell($task, '42')]);

        $this->deleteJson("/api/tasks/{$task->id}")->assertNoContent();
        expect(Score::count())->toBe(0);
    });

    it("keeps other professors and students' own tasks away", function () {
        $task = addTask();
        $custom = Task::factory()->create(['school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'created_by' => $this->student->id]);
        $this->actingAs($this->professor)->deleteJson("/api/tasks/{$custom->id}")->assertNotFound();
        $this->actingAs(User::factory()->professor()->create())->patchJson("/api/tasks/{$task->id}", ['title' => 'x', 'updatedAt' => 'x'])->assertNotFound();
        $this->deleteJson("/api/tasks/{$task->id}")->assertNotFound();
        $this->postJson("/api/classes/{$this->class->id}/tasks", ['term' => 'prelim', 'criterionKey' => 'labs', 'title' => 'x', 'maxScore' => 5])->assertNotFound();
    });
});

describe("a student's own score (T-JM-165)", function () {
    it('changes nothing the API answers the professor', function (?string $official) {
        $answers = [];
        foreach ([null, '45'] as $own) {
            $this->travelTo('2026-12-10 02:00:00');
            $task = addTask();
            if ($official !== null) {
                saveScores([cell($task, $official)])->assertOk();
            }
            $this->travel(1)->minutes();
            if ($own !== null) {
                Score::updateOrCreate(['task_id' => $task->id, 'enrolment_id' => $this->enrolment->id], ['student_reported_score' => $own, 'student_scored_at' => now()]);
            }
            $this->travel(1)->minutes();

            $this->actingAs($this->professor);
            $steps = [
                $this->getJson("/api/classes/{$this->class->id}/students"),
                $this->patchJson("/api/tasks/{$task->id}", ['maxScore' => 40, 'updatedAt' => $task->fresh()->updated_at->toJSON()]),
                $this->putJson("/api/classes/{$this->class->id}/record", ['scores' => [], 'tasks' => [[
                    'id' => $task->id, 'key' => null, 'term' => 'prelim', 'criterionKey' => 'labs', 'title' => $task->title, 'maxScore' => 30,
                    'updatedAt' => $task->fresh()->updated_at->toJSON(),
                ]]]),
                // A cell loaded before a score elsewhere, then one loaded now.
                saveScores([cell($task, '20', ['updatedAt' => '2026-12-01T00:00:00.000000Z'])]),
                saveScores([cell($task, '20')]),
                saveScores([cell($task, null)]),
                $this->getJson("/api/classes/{$this->class->id}/students"),
            ];
            // The two tasks differ in their ids alone.
            $answers[] = array_map(fn ($answer) => [
                $answer->status(), preg_replace('/"(id|taskId)":'.$task->id.',(?!"studentId")/', '"$1":0,', $answer->getContent()),
            ], $steps);
            $task->delete();
        }

        expect($answers[1])->toBe($answers[0])->and(array_column($answers[0], 0))->toBe([200, 200, 200, 409, 200, 200, 200]);
    })->with(['without an official score' => null, 'under an official score' => '25']);

    it('stays above a lowered maximum, for the student alone', function () {
        $task = addTask();
        typeOwnScore($task, '45');

        $this->actingAs($this->professor)->patchJson("/api/tasks/{$task->id}", ['maxScore' => 40, 'updatedAt' => $task->fresh()->updated_at->toJSON()])->assertOk();

        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")
            ->assertJsonPath('data.grades.prelim.labs.0.maxScore', 40)
            ->assertJsonPath('data.grades.prelim.labs.0.studentReportedScore', 45);
        typeOwnScore($task, '40');
    });

    it('is read once for a whole roster', function () {
        $task = addTask();
        saveScores([cell($task, '42')])->assertOk();
        $count = function () {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/students")->assertOk();

            return count(DB::getQueryLog());
        };
        $one = $count();
        Enrolment::factory()->count(4)->create(['school_class_id' => $this->class->id])
            ->each(fn (Enrolment $enrolment) => Score::factory()->create(['task_id' => $task->id, 'enrolment_id' => $enrolment->id, 'official_score' => 9]));

        expect($count())->toBe($one);
    });
});

describe('official scores', function () {
    it('saves new scores with their first time, and the student sees them locked', function () {
        $lab = addTask(['maxScore' => 50]);
        $exam = addTask(['criterionKey' => 'exam', 'maxScore' => 100]);

        saveScores([cell($lab, '42'), cell($exam, '81')])
            ->assertOk()
            ->assertJsonPath('data.0.officialScore', 42)
            ->assertJsonPath('data.1.officialScore', 81);

        $score = Score::where('task_id', $lab->id)->sole();
        expect($score->official_scored_at)->not->toBeNull()
            ->and($score->official_scored_by)->toBe($this->professor->id)
            ->and(ScoreChange::count())->toBe(0);
        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")
            ->assertJsonPath('data.grades.prelim.labs.0.officialScore', 42);
        $this->putJson("/api/enrolments/{$this->enrolment->id}/scores/{$lab->id}", ['studentReportedScore' => '10'])
            ->assertUnprocessable();
    });

    it('records each change to a saved score, keeps the first time, and clears it with the score', function () {
        $lab = addTask();
        saveScores([cell($lab, '42')]);
        $first = Score::sole()->official_scored_at;
        $this->travel(1)->minutes();

        saveScores([cell($lab, '45', ['reason' => ' Rechecked against the rubric '])])->assertOk();
        expect(Score::sole()->official_scored_at->equalTo($first))->toBeTrue();
        $this->travel(1)->minutes();
        saveScores([cell($lab, '')])->assertOk()->assertJsonPath('data.0.officialScore', null);

        expect(Score::sole()->official_scored_at)->toBeNull()
            ->and(ScoreChange::orderBy('id')->get()->map->only('old_score', 'new_score', 'reason')->all())->toBe([
                ['old_score' => 42, 'new_score' => 45, 'reason' => 'Rechecked against the rubric'],
                ['old_score' => 45, 'new_score' => null, 'reason' => null],
            ]);
        $this->getJson("/api/classes/{$this->class->id}/score-changes?taskId={$lab->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.changedBy', 'Prof. Lim')
            ->assertJsonPath('data.1.reason', 'Rechecked against the rubric');
        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/score-changes")
            ->assertJsonCount(2, 'data');
    });

    it('saves nothing when one cell is refused, with that cell\'s message', function () {
        $lab = addTask(['maxScore' => 50]);
        $exam = addTask(['criterionKey' => 'exam', 'maxScore' => 100]);

        saveScores([cell($exam, '81'), cell($lab, '51')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['entries.1.officialScore' => 'Enter a score between 0 and 50.']);
        saveScores([cell($exam, '8.5')])
            ->assertJsonValidationErrors(['entries.0.officialScore' => 'Enter a score between 0 and 100.']);

        expect(Score::count())->toBe(0);
    });

    it("isn't stopped by the student's own score, typed since the grid loaded", function (string $loaded) {
        $lab = addTask();
        if ($loaded === 'a score') {
            saveScores([cell($lab, '40')])->assertOk();
        }
        $entry = cell($lab, '45');
        $this->travel(1)->minutes();
        // Typed before there was an official one, or left under it.
        Score::updateOrCreate(['task_id' => $lab->id, 'enrolment_id' => $this->enrolment->id], ['student_reported_score' => 30]);

        saveScores([$entry])->assertOk()->assertJsonPath('data.0.officialScore', 45);
        expect(Score::firstOrFail()->only('official_score', 'student_reported_score'))
            ->toBe(['official_score' => 45, 'student_reported_score' => 30]);
    })->with(['no score', 'a score']);

    it('is stopped by an official score entered, changed or cleared since the grid loaded', function (?string $first, ?string $elsewhere) {
        $lab = addTask();
        if ($first !== null) {
            saveScores([cell($lab, $first)])->assertOk();
        }
        $entry = cell($lab, '45');
        $this->travel(1)->minutes();
        if ($first === null && $elsewhere === null) {
            saveScores([cell($lab, '20')])->assertOk();
        }
        saveScores([cell($lab, $elsewhere)])->assertOk();

        saveScores([$entry])->assertConflict();
        expect(Score::firstOrFail()->official_score)->toBe($elsewhere === null ? null : (int) $elsewhere);
    })->with(['entered' => [null, '20'], 'changed' => ['10', '20'], 'cleared' => ['10', null], 'entered and cleared' => [null, null]]);

    it('saves nothing when a cell was saved elsewhere since the grid loaded (409)', function () {
        $lab = addTask();
        $exam = addTask(['criterionKey' => 'exam', 'maxScore' => 100]);
        saveScores([cell($lab, '42')]);
        $stale = cell($lab, '45', ['updatedAt' => null]);

        saveScores([cell($exam, '81'), $stale])
            ->assertStatus(409)
            ->assertJsonPath('message', 'This was changed since you opened it.')
            ->assertJsonPath('current.0.taskId', $lab->id)
            ->assertJsonPath('current.0.officialScore', 42);

        expect(Score::where('task_id', $exam->id)->exists())->toBeFalse()
            ->and(Score::where('task_id', $lab->id)->sole()->official_score)->toBe(42);
    });

    it('is stopped by a newer score whatever time the save sends', function (string $updatedAt) {
        $lab = addTask();
        saveScores([cell($lab, '42')])->assertOk();

        saveScores([cell($lab, '45', ['updatedAt' => $updatedAt])])->assertConflict();
        expect(Score::sole()->official_score)->toBe(42);
    })->with(['9999-12-31T00:00:00.000000Z', 'tomorrow', '2000-01-01T00:00:00.000000Z', 'not a time']);

    it('refuses a score listed twice, and saves neither', function () {
        $lab = addTask();

        saveScores([cell($lab, '10'), cell($lab, '20')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['entries.1.officialScore' => 'This score is in this save twice.']);
        expect(Score::count())->toBe(0);
    });

    it('refuses ids of the wrong type', function (mixed $id) {
        $lab = addTask();

        saveScores([cell($lab, '10', ['taskId' => $id])])->assertUnprocessable()->assertJsonValidationErrors('entries.0.taskId');
        saveScores([cell($lab, '10', ['enrolmentId' => $id])])->assertUnprocessable()->assertJsonValidationErrors('entries.0.enrolmentId');
    })->with(['a list' => [[1]], 'text' => ['1'], 'true' => [true], 'a decimal' => [1.5]]);

    it('lists the changes by their time, newest first, also when their ids are out of order', function () {
        // TiDB gives each of its servers its own range of ids.
        $lab = addTask();
        saveScores([cell($lab, '10')]);
        $score = Score::sole();
        foreach (['2026-12-02' => 30, '2026-12-01' => 20] as $day => $new) {
            (new ScoreChange)->forceFill(['score_id' => $score->id, 'old_score' => 10, 'new_score' => $new, 'changed_by' => $this->professor->id, 'created_at' => $day, 'updated_at' => $day])->save();
        }

        $this->getJson("/api/classes/{$this->class->id}/score-changes")
            ->assertJsonPath('data.0.newScore', 30)->assertJsonPath('data.1.newScore', 20);
        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/score-changes")
            ->assertJsonPath('data.0.newScore', 30)->assertJsonPath('data.1.newScore', 20);
    });

    it('refuses a cell of another class, and keeps other professors out', function () {
        $other = SchoolClass::factory()->forProfessor($this->professor)->create();
        $foreign = Task::factory()->create(['school_class_id' => $other->id, 'created_by' => $this->professor->id]);

        saveScores([['taskId' => $foreign->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '1', 'updatedAt' => null]])
            ->assertJsonValidationErrors(['entries.0.officialScore' => 'This score is not in this class.']);
        $this->actingAs(User::factory()->professor()->create())
            ->putJson("/api/classes/{$this->class->id}/official-scores", ['entries' => []])->assertNotFound();
        $this->getJson("/api/classes/{$this->class->id}/score-changes")->assertNotFound();
    });
});
