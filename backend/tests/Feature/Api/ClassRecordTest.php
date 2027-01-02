<?php

// The class record's one save, PUT /api/classes/{id}/record (spec/api.md §5.6,
// spec/roles/professor.md §5, T-JM-86): new and changed tasks and official
// scores in one transaction or none, errors by path, a 409 for a task or score
// saved elsewhere, each change to a saved score recorded, and what the student
// sees.

use App\Http\Requests\Professor\SaveClassRecordRequest;
use App\Models\AttendanceMark;
use App\Models\ClassSession;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\Task;
use App\Models\User;
use App\Support\OfficialScores;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Rivera']);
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
    $this->lab = Task::create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'labs', 'sequence_number' => 1,
        'title' => 'Lab 1', 'max_score' => 50, 'created_by' => $this->professor->id,
    ]);
});

function saveRecord(array $body)
{
    return test()->actingAs(test()->professor)->putJson('/api/classes/'.test()->class->id.'/record', [
        'tasks' => [], 'scores' => [], ...$body,
    ]);
}

/** A new task of the save, as the browser sends it. */
function newRecordTask(string $key, array $fields = []): array
{
    return ['id' => null, 'key' => $key, 'term' => 'prelim', 'criterionKey' => 'labs', 'title' => 'Lab 2', 'maxScore' => 20, 'updatedAt' => null, ...$fields];
}

/** A saved task, changed, with the updatedAt it was loaded with. */
function changedRecordTask(Task $task, array $fields = []): array
{
    return [
        'id' => $task->id, 'key' => null, 'term' => $task->term, 'criterionKey' => $task->criterion_key,
        'title' => $task->title, 'maxScore' => $task->max_score, 'updatedAt' => $task->updated_at->toJSON(), ...$fields,
    ];
}

/** A cell of the record: a task's id (or a new task's key) and the student. */
function recordCell(int|string $taskId, ?string $score, ?Enrolment $enrolment = null): array
{
    $enrolment ??= test()->enrolment;
    $row = is_int($taskId) ? Score::where('task_id', $taskId)->where('enrolment_id', $enrolment->id)->first() : null;

    return ['taskId' => $taskId, 'enrolmentId' => $enrolment->id, 'officialScore' => $score, 'updatedAt' => $row?->officialChangedAt()?->toJSON()];
}

/** A saved task to delete (T-JM-96), with the updatedAt it was loaded with. */
function deletedRecordTask(Task $task): array
{
    return ['id' => $task->id, 'updatedAt' => $task->updated_at->toJSON()];
}

it('adds new tasks numbered next in their criterion, with the scores typed under them', function () {
    $response = saveRecord([
        'tasks' => [newRecordTask('new-1'), newRecordTask('new-2', ['criterionKey' => 'exam', 'title' => 'Prelim Exam', 'maxScore' => 100])],
        'scores' => [recordCell('new-1', '18'), recordCell('new-2', '77'), recordCell($this->lab->id, '45')],
    ])->assertOk();

    $lab2 = Task::where('title', 'Lab 2')->sole();
    $exam = Task::where('title', 'Prelim Exam')->sole();
    expect([$lab2->sequence_number, $exam->sequence_number])->toBe([2, 1])
        ->and($lab2->enrolment_id)->toBeNull()
        ->and($lab2->created_by)->toBe($this->professor->id)
        ->and($response->json('data.tasks.0'))->toMatchArray(['id' => $lab2->id, 'key' => 'new-1', 'sequenceNumber' => 2, 'title' => 'Lab 2', 'maxScore' => 20])
        ->and($response->json('data.scores'))->toHaveCount(3)
        ->and($response->json('data.scores.0'))->toMatchArray(['taskId' => $lab2->id, 'officialScore' => 18])
        ->and(Score::where('enrolment_id', $this->enrolment->id)->orderBy('task_id')->pluck('official_score', 'task_id')->all())
        ->toBe([$this->lab->id => 45, $lab2->id => 18, $exam->id => 77]);
});

it('changes a task in place, and keeps its term and criterion', function () {
    saveRecord(['tasks' => [changedRecordTask($this->lab, ['title' => 'TLA.1', 'maxScore' => 40, 'term' => 'finals', 'criterionKey' => 'exam'])]])
        ->assertOk()
        ->assertJsonPath('data.tasks.0.key', null)
        ->assertJsonPath('data.tasks.0.title', 'TLA.1');

    expect($this->lab->fresh()->only('title', 'max_score', 'term', 'criterion_key'))
        ->toBe(['title' => 'TLA.1', 'max_score' => 40, 'term' => 'prelim', 'criterion_key' => 'labs']);
});

it('saves nothing when a cell is refused, with each error under its path', function () {
    saveRecord([
        'tasks' => [newRecordTask('new-1', ['title' => '  ', 'maxScore' => 0]), changedRecordTask($this->lab, ['title' => str_repeat('a', 101)])],
        'scores' => [recordCell($this->lab->id, '45'), recordCell($this->lab->id, '51')],
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'tasks.0.title' => 'Please enter a task name.',
        'tasks.0.maxScore' => 'Please enter a whole-number maximum score greater than zero.',
        'tasks.1.title' => 'Use 100 characters or fewer.',
    ]);

    saveRecord(['tasks' => [newRecordTask('new-1')], 'scores' => [recordCell('new-1', '21'), recordCell($this->lab->id, '4.5')]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'scores.0.officialScore' => 'Enter a score between 0 and 20.',
            'scores.1.officialScore' => 'Enter a score between 0 and 50.',
        ]);

    expect(Task::count())->toBe(1)->and(Score::count())->toBe(0);
});

it("checks each score against its task's new maximum", function () {
    saveRecord(['tasks' => [changedRecordTask($this->lab, ['maxScore' => 10])], 'scores' => [recordCell($this->lab->id, '12')]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['scores.0.officialScore' => 'Enter a score between 0 and 10.']);
});

it('refuses a maximum below an official score the task keeps, but not below a student’s own', function () {
    saveRecord(['scores' => [recordCell($this->lab->id, '45')]])->assertOk();

    saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['maxScore' => 40])]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['tasks.0.maxScore' => 'Some scores are higher than this maximum.']);

    // Lowered together with the score it would leave above: allowed.
    saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['maxScore' => 40])], 'scores' => [recordCell($this->lab->id, '38')]])
        ->assertOk();

    Score::where('task_id', $this->lab->id)->update(['student_reported_score' => 39]);
    saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['maxScore' => 30])], 'scores' => [recordCell($this->lab->id, '30')]])
        ->assertOk();
    expect(Score::sole()->student_reported_score)->toBe(39);
});

it('records each change to a saved score with the reason, but not a first score', function () {
    saveRecord(['scores' => [recordCell($this->lab->id, '42')]])->assertOk();
    expect(ScoreChange::count())->toBe(0);
    $first = Score::sole()->official_scored_at;

    $this->travel(5)->minutes();
    saveRecord(['scores' => [recordCell($this->lab->id, '45')], 'reason' => '  Rechecked  '])->assertOk();

    $change = ScoreChange::sole();
    expect($change->only('old_score', 'new_score', 'changed_by', 'reason'))
        ->toBe(['old_score' => 42, 'new_score' => 45, 'changed_by' => $this->professor->id, 'reason' => 'Rechecked'])
        ->and(Score::sole()->official_scored_at->equalTo($first))->toBeTrue();

    saveRecord(['scores' => [recordCell($this->lab->id, null)]])->assertOk();
    expect(Score::sole()->only('official_score', 'official_scored_at'))->toBe(['official_score' => null, 'official_scored_at' => null])
        ->and(ScoreChange::latest('id')->first()->new_score)->toBeNull();
});

it('saves nothing when a task or a score was saved elsewhere, and answers both as they are now', function () {
    saveRecord(['scores' => [recordCell($this->lab->id, '40')]])->assertOk();
    $loadedTask = changedRecordTask($this->lab->fresh(), ['title' => 'Lab one']);
    $loadedCell = recordCell($this->lab->id, '41');
    $this->travel(1)->minutes();
    // Another tab saves the task and the score.
    saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['title' => 'Lab 1A'])], 'scores' => [recordCell($this->lab->id, '44')]])->assertOk();

    $response = saveRecord(['tasks' => [newRecordTask('new-1'), $loadedTask], 'scores' => [$loadedCell]])
        ->assertConflict()
        ->assertJsonPath('message', 'This was changed since you opened it.');

    expect($response->json('current.tasks.0'))->toMatchArray(['id' => $this->lab->id, 'title' => 'Lab 1A'])
        ->and($response->json('current.scores.0'))->toMatchArray(['taskId' => $this->lab->id, 'officialScore' => 44])
        ->and(Task::count())->toBe(1)
        ->and($this->lab->fresh()->title)->toBe('Lab 1A')
        ->and(Score::sole()->official_score)->toBe(44);
});

it("refuses cells and tasks that aren't the class's, and new tasks without a key of their own", function () {
    $other = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->class->computation_rule_id]);
    $otherTask = Task::create(['school_class_id' => $other->id, 'term' => 'prelim', 'criterion_key' => 'labs', 'sequence_number' => 1, 'title' => 'X', 'max_score' => 10, 'created_by' => $this->professor->id]);
    $outsider = Enrolment::factory()->create(['school_class_id' => $other->id]);
    $custom = Task::create(['school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'criterion_key' => 'labs', 'title' => 'Mine', 'max_score' => 10, 'created_by' => $this->student->id]);

    saveRecord([
        'tasks' => [changedRecordTask($otherTask), newRecordTask('dup'), newRecordTask('dup'), newRecordTask('12')],
        'scores' => [recordCell($otherTask->id, '1'), recordCell($this->lab->id, '1', $outsider), recordCell($custom->id, '1'), recordCell('nope', '1')],
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'tasks.0.id' => 'This task is not in this class.',
        'tasks.2.key' => 'Give each new task its own key.',
        'tasks.3.key' => 'Give each new task its own key.',
        'scores.1.officialScore' => 'This score is not in this class.',
        'scores.2.officialScore' => 'This score is not in this class.',
        'scores.3.officialScore' => 'This score is not in this class.',
    ]);
});

it('refuses a task or a cell listed twice, and saves nothing', function () {
    $second = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'labs']);
    $this->class->update(['attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]]);
    $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
    $mark = ['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'late'];

    // The higher maximum last, so the score would fit if only the last one counted.
    saveRecord([
        'tasks' => [changedRecordTask($this->lab, ['maxScore' => 10]), changedRecordTask($this->lab, ['maxScore' => 100])],
        'scores' => [recordCell($this->lab->id, '90')],
    ])->assertUnprocessable()->assertJsonValidationErrors(['tasks.1.id' => 'This task is in this save twice.']);
    saveRecord(['scores' => [recordCell($this->lab->id, '30'), recordCell($this->lab->id, '20')]])
        ->assertUnprocessable()->assertJsonValidationErrors(['scores.1.officialScore' => 'This score is in this save twice.']);
    saveRecord(['tasks' => [newRecordTask('new-1')], 'scores' => [recordCell('new-1', null), recordCell('new-1', '5')]])
        ->assertUnprocessable()->assertJsonValidationErrors(['scores.1.officialScore' => 'This score is in this save twice.']);
    saveRecord(['deletedTasks' => [deletedRecordTask($second), deletedRecordTask($second)]])
        ->assertUnprocessable()->assertJsonValidationErrors(['deletedTasks.1.id' => 'This task is in this save twice.']);
    $this->class->sessions()->create(['held_on' => '2026-08-20', 'term' => 'prelim']);
    saveRecord(['marks' => [$mark, [...$mark, 'status' => 'absent']]])
        ->assertUnprocessable()->assertJsonValidationErrors(['marks.1.status' => 'This mark is in this save twice.']);

    expect(Score::count())->toBe(0)->and(AttendanceMark::count())->toBe(0)
        ->and(Task::count())->toBe(2)->and($this->lab->fresh()->max_score)->toBe(50);
});

it('answers 422 to an id of the wrong type anywhere in the save', function (mixed $id) {
    $this->class->update(['attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]]);
    $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
    $cell = recordCell($this->lab->id, '10');
    $mark = ['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'late'];

    foreach ([
        'tasks.0.id' => ['tasks' => [changedRecordTask($this->lab, ['id' => $id])]],
        'scores.0.taskId' => ['scores' => [[...$cell, 'taskId' => $id]]],
        'scores.0.enrolmentId' => ['scores' => [[...$cell, 'enrolmentId' => $id]]],
        'marks.0.sessionId' => ['marks' => [[...$mark, 'sessionId' => $id]]],
        'marks.0.enrolmentId' => ['marks' => [[...$mark, 'enrolmentId' => $id]]],
        'deletedTasks.0.id' => ['deletedTasks' => [[...deletedRecordTask($this->lab), 'id' => $id]]],
        'deletedSessions.0.id' => ['deletedSessions' => [['id' => $id]]],
    ] as $path => $body) {
        saveRecord($body)->assertUnprocessable()->assertJsonValidationErrors($path);
    }
    expect(Task::count())->toBe(1)->and($this->class->sessions()->count())->toBe(1)->and(Score::count())->toBe(0);
})->with(['a list' => [[1]], 'an object' => [['id' => 1]], 'text' => ['1'], 'true' => [true], 'a decimal' => [1.5]]);

it('refuses a criterion the rule does not have, and more cells than the sheet holds', function () {
    saveRecord(['tasks' => [newRecordTask('new-1', ['criterionKey' => 'quizzes'])]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['tasks.0.criterionKey' => "Choose one of this class's criteria."]);

    // One student and Lab 1, plus one new task: two cells at most.
    saveRecord([
        'tasks' => [newRecordTask('new-1')],
        'scores' => [recordCell($this->lab->id, '1'), recordCell('new-1', '1'), recordCell($this->lab->id, '2')],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['scores' => SaveClassRecordRequest::TOO_MANY_SCORES]);
});

it('saves a whole sheet of 40 students and 50 tasks in one save, with no fixed limit', function () {
    $enrolments = Enrolment::factory()->count(39)->create(['school_class_id' => $this->class->id])
        ->push($this->enrolment);
    $tasks = collect(range(1, 50))->map(fn ($n) => newRecordTask("new-$n", ['title' => 'Lab '.($n + 1), 'maxScore' => 10]));
    $scores = $tasks->flatMap(fn ($task) => $enrolments->map(fn ($enrolment) => [
        'taskId' => $task['key'], 'enrolmentId' => $enrolment->id, 'officialScore' => '7', 'updatedAt' => null,
    ]));

    $started = microtime(true);
    saveRecord(['tasks' => $tasks->all(), 'scores' => $scores->all()])->assertOk();
    $seconds = microtime(true) - $started;

    expect(Score::whereNotNull('official_score')->count())->toBe(2000);
    expect($seconds)->toBeLessThan(10);
});

it("is only for the class's professor", function () {
    $this->actingAs(User::factory()->professor()->create())
        ->putJson("/api/classes/{$this->class->id}/record", ['tasks' => [], 'scores' => []])
        ->assertNotFound();
    $this->actingAs($this->student)
        ->putJson("/api/classes/{$this->class->id}/record", ['tasks' => [], 'scores' => []])
        ->assertForbidden();
});

it('shows the student a saved score at once, locked as official', function () {
    saveRecord(['tasks' => [newRecordTask('new-1')], 'scores' => [recordCell('new-1', '18')]])->assertOk();

    $task = $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}")
        ->assertOk()->json('data.grades.prelim.labs');
    expect(collect($task)->firstWhere('title', 'Lab 2'))->toMatchArray(['officialScore' => 18, 'maxScore' => 20]);
});

describe('task details and deletions in the same save (T-JM-96)', function () {
    it("saves a task's description, clears it, and refuses one too long", function () {
        saveRecord(['tasks' => [
            changedRecordTask($this->lab, ['description' => '  Bring a laptop  ']),
            newRecordTask('new-1', ['description' => 'Pairs']),
        ]])->assertOk()->assertJsonPath('data.tasks.0.description', 'Pairs');
        expect($this->lab->fresh()->description)->toBe('Bring a laptop')
            ->and(Task::where('title', 'Lab 2')->sole()->description)->toBe('Pairs');

        saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['description' => ' '])]])->assertOk();
        expect($this->lab->fresh()->description)->toBeNull();

        // A change without a description keeps the one it has.
        $this->lab->update(['description' => 'Kept']);
        saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['title' => 'Lab one'])]])->assertOk();
        expect($this->lab->fresh()->description)->toBe('Kept');

        saveRecord(['tasks' => [changedRecordTask($this->lab->fresh(), ['description' => str_repeat('a', 256)])]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['tasks.0.description' => 'Use 255 characters or fewer.']);
    });

    it('deletes a task with its scores and their history, with the other changes of the save', function () {
        saveRecord(['scores' => [recordCell($this->lab->id, '40')]])->assertOk();
        saveRecord(['scores' => [recordCell($this->lab->id, '42')]])->assertOk();
        expect(ScoreChange::count())->toBe(1);

        saveRecord([
            'deletedTasks' => [deletedRecordTask($this->lab->fresh())],
            'tasks' => [newRecordTask('new-1')],
            'scores' => [recordCell('new-1', '18')],
        ])->assertOk()
            ->assertJsonPath('data.deletedTasks', [$this->lab->id])
            ->assertJsonPath('data.deletedSessions', []);

        expect(Task::find($this->lab->id))->toBeNull()
            ->and(Score::where('task_id', $this->lab->id)->count())->toBe(0)
            ->and(ScoreChange::count())->toBe(0)
            ->and(Task::sole()->title)->toBe('Lab 2')
            ->and(Score::sole()->official_score)->toBe(18);
    });

    it('answers 409 for a deleted task changed elsewhere, and deletes nothing', function () {
        $loaded = deletedRecordTask($this->lab);
        $this->travel(1)->minutes();
        saveRecord(['tasks' => [changedRecordTask($this->lab, ['title' => 'Lab 1A'])]])->assertOk();

        saveRecord(['deletedTasks' => [$loaded], 'tasks' => [newRecordTask('new-1')]])
            ->assertConflict()
            ->assertJsonPath('current.tasks.0.title', 'Lab 1A');
        expect(Task::count())->toBe(1)->and($this->lab->fresh()->title)->toBe('Lab 1A');
    });

    it('refuses a task that is both changed and deleted, and a score for a deleted task', function () {
        $loaded = deletedRecordTask($this->lab);
        saveRecord([
            'deletedTasks' => [$loaded],
            'tasks' => [changedRecordTask($this->lab, ['title' => 'Lab one'])],
            'scores' => [recordCell($this->lab->id, '40')],
        ])->assertUnprocessable()->assertJsonValidationErrors([
            'tasks.0.id' => SaveClassRecordRequest::TASK_DELETED,
            'scores.0.taskId' => SaveClassRecordRequest::TASK_DELETED,
        ]);
        expect(Task::count())->toBe(1);
    });

    it("skips ids that aren't the class's, so another class's task is never deleted", function () {
        $other = SchoolClass::factory()->create();
        $otherTask = Task::create(['school_class_id' => $other->id, 'term' => 'prelim', 'criterion_key' => 'labs', 'sequence_number' => 1, 'title' => 'X', 'max_score' => 10, 'created_by' => $other->created_by]);
        $custom = Task::create(['school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'criterion_key' => 'labs', 'title' => 'Mine', 'max_score' => 10, 'created_by' => $this->student->id]);

        // One at a time: the class has one task of its own, so one deletion at most.
        foreach ([$otherTask, $custom] as $task) {
            saveRecord(['deletedTasks' => [deletedRecordTask($task)]])
                ->assertOk()
                ->assertJsonPath('data.deletedTasks', []);
        }
        expect(Task::find($otherTask->id))->not->toBeNull()->and(Task::find($custom->id))->not->toBeNull();
    });

    it('saves nothing at all when one cell is refused, the deletions included', function () {
        saveRecord([
            'deletedTasks' => [deletedRecordTask($this->lab)],
            'tasks' => [newRecordTask('new-1')],
            'scores' => [recordCell('new-1', '21')],
        ])->assertUnprocessable()->assertJsonValidationErrors(['scores.0.officialScore' => 'Enter a score between 0 and 20.']);
        expect(Task::sole()->id)->toBe($this->lab->id);
    });

    it('refuses more deletions than the class has tasks or sessions', function () {
        saveRecord(['deletedTasks' => [deletedRecordTask($this->lab), deletedRecordTask($this->lab)]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['deletedTasks' => SaveClassRecordRequest::TOO_MANY_DELETED_TASKS]);
        saveRecord(['deletedSessions' => [['id' => 1]]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['deletedSessions' => SaveClassRecordRequest::TOO_MANY_DELETED_SESSIONS]);
    });

    it('deletes a session with its marks, refuses a mark for it, and frees its date', function () {
        $this->class->update(['attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]]);
        $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
        AttendanceMark::create(['class_session_id' => $session->id, 'enrolment_id' => $this->enrolment->id, 'status' => 'late']);

        saveRecord([
            'deletedSessions' => [['id' => $session->id]],
            'marks' => [['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'absent']],
        ])->assertUnprocessable()->assertJsonValidationErrors(['marks.0.sessionId' => SaveClassRecordRequest::SESSION_DELETED]);

        saveRecord([
            'deletedSessions' => [['id' => $session->id]],
            'sessions' => [['key' => 's-1', 'term' => 'midterm', 'heldOn' => '2026-08-18']],
            'marks' => [['sessionId' => 's-1', 'enrolmentId' => $this->enrolment->id, 'status' => 'present']],
        ])->assertOk()->assertJsonPath('data.deletedSessions', [$session->id]);

        expect(ClassSession::find($session->id))->toBeNull()
            ->and(ClassSession::sole()->term)->toBe('midterm')
            ->and(AttendanceMark::sole()->status)->toBe('present');
    });

    it('refuses deleting a session while attendance is off', function () {
        $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);

        saveRecord(['deletedSessions' => [['id' => $session->id]]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['deletedSessions' => 'Turn attendance on in Class settings first.']);
        expect(ClassSession::count())->toBe(1);
    });
});

describe('attendance in the same save (T-JM-87)', function () {
    beforeEach(fn () => $this->class->update(['attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]]));

    it('adds sessions on their terms and saves marks, a new session by its key', function () {
        $old = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);

        $response = saveRecord([
            'sessions' => [['key' => 's-1', 'term' => 'midterm', 'heldOn' => '2026-10-06']],
            'marks' => [
                ['sessionId' => 's-1', 'enrolmentId' => $this->enrolment->id, 'status' => 'late'],
                ['sessionId' => $old->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'absent'],
            ],
        ])->assertOk();

        $new = $this->class->sessions()->whereDate('held_on', '2026-10-06')->sole();
        expect($new->term)->toBe('midterm')
            ->and($response->json('data.sessions.0'))->toMatchArray(['id' => $new->id, 'key' => 's-1', 'term' => 'midterm', 'heldOn' => '2026-10-06'])
            ->and($response->json('data.marks'))->toBe([
                ['sessionId' => $new->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'late'],
                ['sessionId' => $old->id, 'enrolmentId' => $this->enrolment->id, 'status' => 'absent'],
            ])
            ->and(AttendanceMark::orderBy('class_session_id')->pluck('status')->all())->toBe(['absent', 'late']);

        saveRecord(['marks' => [['sessionId' => $old->id, 'enrolmentId' => $this->enrolment->id, 'status' => null]]])->assertOk();
        expect(AttendanceMark::sole()->status)->toBe('late');
    });

    it('answers 409 for a mark changed, cleared or added elsewhere, and saves nothing', function (?string $was, ?string $now, ?string $new) {
        $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
        if ($now !== null) {
            $session->marks()->create(['enrolment_id' => $this->enrolment->id, 'status' => $now]);
        }
        $mark = ['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => $new, 'was' => $was];

        saveRecord(['marks' => [$mark], 'tasks' => [newRecordTask('new-1')]])
            ->assertConflict()
            ->assertJsonPath('message', OfficialScores::CHANGED)
            ->assertJsonPath('current', ['tasks' => [], 'scores' => [], 'marks' => [
                ['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id, 'status' => $now],
            ]]);
        expect(AttendanceMark::first()?->status)->toBe($now)->and(Task::count())->toBe(1);

        // Saved again from what it is now.
        saveRecord(['marks' => [[...$mark, 'was' => $now]]])->assertOk();
        expect(AttendanceMark::first()?->status)->toBe($new);
    })->with([
        'changed' => ['present', 'late', 'absent'],
        'changed, then cleared here' => ['present', 'late', null],
        'cleared' => ['present', null, 'absent'],
        'added' => [null, 'late', 'absent'],
    ]);

    it('takes a mark that is already what was typed, and one sent without what it was', function () {
        $session = $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
        $session->marks()->create(['enrolment_id' => $this->enrolment->id, 'status' => 'late']);
        $mark = ['sessionId' => $session->id, 'enrolmentId' => $this->enrolment->id];

        saveRecord(['marks' => [[...$mark, 'status' => 'late', 'was' => 'present']]])->assertOk();
        expect(AttendanceMark::sole()->status)->toBe('late');
        saveRecord(['marks' => [[...$mark, 'status' => 'absent']]])->assertOk();
        expect(AttendanceMark::sole()->status)->toBe('absent');
        saveRecord(['marks' => [[...$mark, 'status' => 'late', 'was' => 'tardy']]])
            ->assertUnprocessable()->assertJsonValidationErrors(['marks.0.was' => 'Choose present, late or absent.']);
    });

    it('saves tasks, scores, sessions and marks together, or none of them', function () {
        saveRecord([
            'tasks' => [newRecordTask('new-1')],
            'scores' => [recordCell('new-1', '18')],
            'sessions' => [['key' => 's-1', 'term' => 'prelim', 'heldOn' => '2026-08-20']],
            'marks' => [['sessionId' => 's-1', 'enrolmentId' => $this->enrolment->id, 'status' => 'tardy']],
        ])->assertUnprocessable()->assertJsonValidationErrors(['marks.0.status' => 'Choose present, late or absent.']);

        expect(Task::count())->toBe(1)->and(ClassSession::count())->toBe(0)->and(Score::count())->toBe(0);
    });

    it('refuses a date the class already has, a term it doesn\'t use, and marks outside it', function () {
        $this->class->sessions()->create(['held_on' => '2026-08-18', 'term' => 'prelim']);
        $this->class->update(['grading_periods' => 'whole-course']);
        $outsider = Enrolment::factory()->create();

        saveRecord([
            'sessions' => [
                ['key' => 's-1', 'term' => 'prelim', 'heldOn' => '2026-08-18'],
                ['key' => 's-2', 'term' => 'prelim', 'heldOn' => '2026-08-20'],
                ['key' => 's-3', 'term' => 'prelim', 'heldOn' => '2026-08-20'],
            ],
            'marks' => [
                ['sessionId' => 'nope', 'enrolmentId' => $this->enrolment->id, 'status' => 'present'],
                ['sessionId' => 's-2', 'enrolmentId' => $outsider->id, 'status' => 'present'],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors([
            'sessions.0.heldOn' => 'This class already has a session on that date.',
            'sessions.2.heldOn' => 'This class already has a session on that date.',
            'marks.0.sessionId' => 'This session is not in this class.',
            'marks.1.enrolmentId' => 'This student is not in this class.',
        ]);

        saveRecord(['sessions' => [['key' => 's-1', 'term' => 'finals', 'heldOn' => '2026-12-01']]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sessions.0.term' => "Choose one of the class's terms."]);
    });

    it('takes up to one mark per student and session, with no fixed limit', function () {
        // One student and one new session: one mark at most.
        $mark = ['sessionId' => 's-1', 'enrolmentId' => $this->enrolment->id, 'status' => 'present'];
        saveRecord([
            'sessions' => [['key' => 's-1', 'term' => 'prelim', 'heldOn' => '2026-08-18']],
            'marks' => [$mark, $mark],
        ])->assertUnprocessable()->assertJsonValidationErrors(['marks' => SaveClassRecordRequest::TOO_MANY_MARKS]);

        // 40 students and 20 sessions: 800 marks in one save.
        $enrolments = Enrolment::factory()->count(39)->create(['school_class_id' => $this->class->id])
            ->push($this->enrolment);
        $sessions = collect(range(1, 20))->map(fn ($n) => ['key' => "s-$n", 'term' => 'prelim', 'heldOn' => sprintf('2026-08-%02d', $n)]);
        $marks = $sessions->flatMap(fn ($session) => $enrolments->map(fn ($enrolment) => [
            'sessionId' => $session['key'], 'enrolmentId' => $enrolment->id, 'status' => 'late',
        ]));
        saveRecord(['sessions' => $sessions->all(), 'marks' => $marks->all()])->assertOk();
        expect(AttendanceMark::count())->toBe(800);
    });

    it('takes no sessions or marks while attendance is off', function () {
        $this->class->update(['attendance' => null]);

        saveRecord(['sessions' => [['key' => 's-1', 'term' => 'prelim', 'heldOn' => '2026-08-18']]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sessions' => 'Turn attendance on in Class settings first.']);
    });
});

// T-JM-223: on the hosted database each query is a network trip, so a whole class
// (an imported file) is written many rows at a time.
describe('a whole class in one save (T-JM-223)', function () {
    beforeEach(function () {
        $this->class->update(['attendance' => ['present' => 0, 'late' => 0.5, 'absent' => 1, 'limit' => null]]);
        $this->enrolments = Enrolment::factory()->count(39)->create(['school_class_id' => $this->class->id])
            ->push($this->enrolment);
        $tasks = collect(range(1, 16))->map(fn ($n) => newRecordTask("new-$n", ['title' => 'Quiz '.$n, 'maxScore' => 20]));
        $sessions = collect(range(1, 14))->map(fn ($n) => ['key' => "s-$n", 'term' => 'prelim', 'heldOn' => sprintf('2026-08-%02d', $n)]);
        $this->save = [
            'tasks' => $tasks->all(),
            'scores' => $tasks->flatMap(fn ($task, $column) => $this->enrolments->map(fn ($enrolment, $row) => [
                'taskId' => $task['key'], 'enrolmentId' => $enrolment->id, 'officialScore' => (string) (($column + $row) % 21), 'updatedAt' => null,
            ]))->all(),
            'sessions' => $sessions->all(),
            'marks' => $sessions->flatMap(fn ($session, $column) => $this->enrolments->map(fn ($enrolment, $row) => [
                'sessionId' => $session['key'], 'enrolmentId' => $enrolment->id,
                'status' => AttendanceMark::STATUSES[($column + $row) % 3], 'was' => null,
            ]))->all(),
        ];
    });

    it('takes at most 100 queries, and answers every score and mark as they were sent', function () {
        $queries = 0;
        DB::listen(function (QueryExecuted $query) use (&$queries) {
            $queries++;
        });
        $answer = saveRecord($this->save)->assertOk()->json('data');

        expect($queries)->toBeLessThanOrEqual(100)
            ->and(Score::count())->toBe(640)
            ->and(AttendanceMark::count())->toBe(560);
        $ids = collect($answer['tasks'])->pluck('id', 'key');
        foreach ($this->save['scores'] as $index => $sent) {
            expect($answer['scores'][$index])->toBe([
                'taskId' => $ids[$sent['taskId']], 'enrolmentId' => $sent['enrolmentId'],
                'officialScore' => (int) $sent['officialScore'], 'updatedAt' => now()->startOfSecond()->toJSON(),
            ]);
        }
        $stored = Score::all();
        expect($stored->every(fn (Score $score) => $score->official_scored_by === $this->professor->id
            && $score->official_scored_at->equalTo(now()->startOfSecond())
            && $score->created_at->equalTo(now()->startOfSecond())
            && $score->updated_at->equalTo(now()->startOfSecond())))->toBeTrue();
        $sessionIds = collect($answer['sessions'])->pluck('id', 'key');
        foreach ($this->save['marks'] as $index => $sent) {
            expect($answer['marks'][$index])->toBe([
                'sessionId' => $sessionIds[$sent['sessionId']], 'enrolmentId' => $sent['enrolmentId'], 'status' => $sent['status'],
            ]);
        }

        // Loaded again, nothing differs from what the save answered.
        $roster = $this->getJson('/api/classes/'.$this->class->id.'/students')->assertOk()->json('data');
        $loaded = collect($roster)->flatMap(fn ($entry) => collect($entry['grades']['prelim']['labs'])
            ->mapWithKeys(fn ($task) => [$task['id'].':'.$entry['id'] => [$task['officialScore'], $task['scoreUpdatedAt']]]));
        foreach ($answer['scores'] as $cell) {
            expect($loaded[$cell['taskId'].':'.$cell['enrolmentId']])->toBe([$cell['officialScore'], $cell['updatedAt']]);
        }
    });

    it('numbers the new tasks on from the last one of each criterion and term', function () {
        $tasks = [
            newRecordTask('a', ['title' => 'A']), newRecordTask('b', ['title' => 'B', 'criterionKey' => 'exam']),
            newRecordTask('c', ['title' => 'C']), newRecordTask('d', ['title' => 'D', 'term' => 'midterm']),
        ];
        saveRecord(['tasks' => $tasks])->assertOk();
        expect(Task::whereIn('title', ['A', 'B', 'C', 'D'])->orderBy('title')->pluck('sequence_number')->all())->toBe([2, 1, 3, 1]);
    });

    it('keeps the student’s own score and its time when the official one joins it', function () {
        $this->travel(-2)->days();
        $own = Score::factory()->create([
            'task_id' => $this->lab->id, 'enrolment_id' => $this->enrolment->id,
            'student_reported_score' => 41, 'student_scored_at' => now(),
        ]);
        $this->travelBack();

        saveRecord(['scores' => [recordCell($this->lab->id, '45')]])->assertOk();
        $own = [$own->id, $own->created_at->toJSON(), $own->student_scored_at->toJSON()];
        $score = Score::sole();
        expect([$score->id, $score->created_at->toJSON(), $score->student_scored_at->toJSON()])->toBe($own)
            ->and([$score->student_reported_score, $score->official_score])->toBe([41, 45])
            ->and(ScoreChange::count())->toBe(0);
    });

    it('records only the changes to saved scores, in the same save as first ones', function () {
        saveRecord(['scores' => [recordCell($this->lab->id, '30')]])->assertOk();
        $others = $this->enrolments->take(3);
        $answer = saveRecord(['reason' => 'Checked again', 'scores' => [
            recordCell($this->lab->id, '10', $others[0]), recordCell($this->lab->id, '35'),
            recordCell($this->lab->id, '11', $others[1]), recordCell($this->lab->id, '', $others[2]),
        ]])->assertOk()->json('data.scores');

        expect(array_column($answer, 'officialScore'))->toBe([10, 35, 11, null])
            ->and(array_column($answer, 'enrolmentId'))->toBe([$others[0]->id, $this->enrolment->id, $others[1]->id, $others[2]->id])
            ->and($answer[3]['updatedAt'])->toBeNull()
            ->and(ScoreChange::sole()->only(['old_score', 'new_score', 'reason']))->toBe(['old_score' => 30, 'new_score' => 35, 'reason' => 'Checked again'])
            ->and(Score::count())->toBe(3);
    });

    it('enters a score again after it was cleared, and answers when it last changed', function () {
        saveRecord(['scores' => [recordCell($this->lab->id, '30')]])->assertOk();
        $this->travel(1)->minutes();
        saveRecord(['scores' => [recordCell($this->lab->id, '')]])->assertOk();
        $this->travel(1)->minutes();
        $cell = saveRecord(['scores' => [recordCell($this->lab->id, '33')]])->assertOk()->json('data.scores.0');

        expect($cell['officialScore'])->toBe(33)
            ->and($cell['updatedAt'])->toBe(now()->startOfSecond()->toJSON())
            ->and(ScoreChange::count())->toBe(1);
    });

    it('changes and clears saved marks beside new ones', function () {
        $session = ClassSession::create(['school_class_id' => $this->class->id, 'held_on' => '2026-07-01', 'term' => 'prelim']);
        foreach ($this->enrolments->take(2) as $enrolment) {
            AttendanceMark::create(['class_session_id' => $session->id, 'enrolment_id' => $enrolment->id, 'status' => 'late']);
        }
        $mark = fn (int $row, ?string $status) => ['sessionId' => $session->id, 'enrolmentId' => $this->enrolments[$row]->id, 'status' => $status];
        saveRecord(['marks' => [$mark(0, 'absent'), $mark(1, null), $mark(2, 'present'), $mark(3, null)]])->assertOk();

        expect(AttendanceMark::orderBy('enrolment_id')->pluck('status', 'enrolment_id')->all())
            ->toBe([$this->enrolments[0]->id => 'absent', $this->enrolments[2]->id => 'present']);
    });

    it('writes nothing when the save stops halfway', function () {
        DB::listen(function (QueryExecuted $query) {
            throw_if(str_contains($query->sql, 'into "attendance_marks"'), RuntimeException::class, 'stopped');
        });
        saveRecord($this->save)->assertServerError();

        expect([Score::count(), AttendanceMark::count(), ClassSession::count(), Task::where('title', 'like', 'Quiz%')->count()])->toBe([0, 0, 0, 0]);
    });
});
