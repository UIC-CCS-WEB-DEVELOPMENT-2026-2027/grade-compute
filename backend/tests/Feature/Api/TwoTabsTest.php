<?php

// The same record changed from two tabs, or by two people, at the same moment
// (spec/api.md §5): the later save sees the earlier one, and is refused in words
// instead of undoing it or failing with a server error. `meanwhile` makes the
// other change right after the request's first read of a table.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreQuestion;
use App\Models\Subject;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use Illuminate\Database\Events\TransactionBeginning;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => $this->rule->id,
        'semester' => 'first',
        'academic_year' => '2026-2027',
        'attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6],
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
    $this->student = User::factory()->create();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
});

/** Makes the change once, right after the first read of this table. */
function meanwhile(string $table, Closure $change): void
{
    $done = false;
    DB::listen(function ($query) use ($table, $change, &$done) {
        if (! $done && preg_match('/^select .*from [`"]'.$table.'[`"]/i', $query->sql) === 1) {
            $done = true;
            $change();
        }
    });
}

it('reads the latest saved data inside a save, on MySQL and TiDB', function () {
    // Their default reads the data as it was when the save began, even after
    // waiting for another save to finish.
    expect(config('database.connections.mysql.isolation_level'))->toBe('READ COMMITTED');
});

describe('a question', function () {
    it('keeps the reply already sent, and answers 409 with it', function () {
        $question = ScoreQuestion::factory()->create(['enrolment_id' => $this->enrolment->id, 'task_id' => $this->task->id]);
        $reply = fn (string $text) => $this->actingAs($this->professor)
            ->postJson("/api/score-questions/{$question->id}/reply", ['reply' => $text]);
        $reply("I'll correct it to 18.")->assertOk();
        $this->travel(5)->minutes();

        $reply('The score stands.')->assertConflict()
            ->assertJsonPath('message', 'You already replied to this question.')
            ->assertJsonPath('current.reply', "I'll correct it to 18.")
            ->assertJsonPath('current.status', 'answered');

        expect($question->fresh()->reply)->toBe("I'll correct it to 18.")
            ->and($question->fresh()->replied_at->toDateTimeString())->toBe('2026-12-10 02:00:00');
    });
});

describe('a class', function () {
    it("doesn't overwrite its settings when both tabs loaded the same ones", function () {
        $body = ['units' => 5, 'updatedAt' => $this->class->fresh()->updated_at->toJSON()];
        meanwhile('school_classes', fn () => DB::table('school_classes')->where('id', $this->class->id)
            ->update(['units' => 2, 'updated_at' => '2026-12-10 02:00:30']));

        $this->actingAs($this->professor)->patchJson("/api/classes/{$this->class->id}", $body)
            ->assertConflict()->assertJsonPath('current.units', 2);
        expect($this->class->fresh()->units)->toBe(2);
    });

    it("doesn't overwrite a task when both tabs loaded the same one", function () {
        $body = ['title' => 'Mine', 'updatedAt' => $this->task->fresh()->updated_at->toJSON()];
        meanwhile('tasks', fn () => DB::table('tasks')->where('id', $this->task->id)
            ->update(['title' => 'Theirs', 'updated_at' => '2026-12-10 02:00:30']));

        $this->actingAs($this->professor)->patchJson("/api/tasks/{$this->task->id}", $body)
            ->assertConflict()->assertJsonPath('current.title', 'Theirs');
        expect($this->task->fresh()->title)->toBe('Theirs');
    });

    it("doesn't give a task the name another tab just gave one", function (Closure $save) {
        $begun = false;
        Event::listen(TransactionBeginning::class, function () use (&$begun) {
            if (! $begun) {
                $begun = true;
                Task::factory()->create([
                    'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'TLA.9', 'max_score' => 20,
                ]);
            }
        });

        [$response, $path] = $save->call($this, ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'TLA 9', 'maxScore' => 20]);
        $response->assertUnprocessable()->assertJsonValidationErrors([$path => 'Another task this term is already named TLA.9.']);
        expect(Task::where('title', 'TLA 9')->exists())->toBeFalse();
    })->with([
        'a new task' => [fn (array $task) => [
            $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/tasks", $task), 'title',
        ]],
        'a renamed task' => [fn (array $task) => [
            $this->actingAs($this->professor)->patchJson("/api/tasks/{$this->task->id}", [
                'title' => $task['title'], 'updatedAt' => $this->task->fresh()->updated_at->toJSON(),
            ]), 'title',
        ]],
        'the class record' => [fn (array $task) => [
            $this->actingAs($this->professor)->putJson("/api/classes/{$this->class->id}/record", [
                'tasks' => [['id' => null, 'key' => 'new-1', 'updatedAt' => null, ...$task]], 'scores' => [],
            ]), 'tasks.0.title',
        ]],
    ]);

    it("doesn't lower a task's maximum below a score just entered", function () {
        $body = ['maxScore' => 10, 'updatedAt' => $this->task->fresh()->updated_at->toJSON()];
        meanwhile('scores', fn () => Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 18,
        ]));

        $this->actingAs($this->professor)->patchJson("/api/tasks/{$this->task->id}", $body)
            ->assertUnprocessable()->assertJsonValidationErrors(['maxScore' => 'Some scores are higher than this maximum.']);
        expect($this->task->fresh()->max_score)->toBe(20);
    });

    it("doesn't save an official score above a maximum just lowered", function (string $path, string $list, string $error) {
        $cell = ['taskId' => $this->task->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '18', 'updatedAt' => null];
        meanwhile('enrolments', fn () => DB::table('tasks')->where('id', $this->task->id)->update(['max_score' => 10]));

        $this->actingAs($this->professor)->putJson("/api/classes/{$this->class->id}/$path", ['tasks' => [], $list => [$cell]])
            ->assertUnprocessable()->assertJsonValidationErrors([$error => 'Enter a score between 0 and 10.']);
        expect(Score::count())->toBe(0);
    })->with([
        'the official scores' => ['official-scores', 'entries', 'entries.0.officialScore'],
        'the class record' => ['record', 'scores', 'scores.0.officialScore'],
    ]);

    it("doesn't lower a maximum in the class record below a score just entered", function () {
        $task = [
            'id' => $this->task->id, 'key' => null, 'term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz 1', 'maxScore' => 10,
            'updatedAt' => $this->task->fresh()->updated_at->toJSON(),
        ];
        meanwhile('scores', fn () => Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 18,
        ]));

        $this->actingAs($this->professor)->putJson("/api/classes/{$this->class->id}/record", ['tasks' => [$task], 'scores' => []])
            ->assertUnprocessable()->assertJsonValidationErrors(['tasks.0.maxScore' => 'Some scores are higher than this maximum.']);
        expect($this->task->fresh()->max_score)->toBe(20);
    });
});

describe("a student's subject", function () {
    dataset('student writes', [
        'a score' => [fn () => ['put', "/enrolments/{$this->enrolment->id}/scores/{$this->task->id}", ['studentReportedScore' => '15']]],
        'a task of their own' => [fn () => ['post', "/enrolments/{$this->enrolment->id}/tasks", ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Mine', 'maxScore' => 10]]],
        'the target' => [fn () => ['patch', "/enrolments/{$this->enrolment->id}", ['desiredFinalGrade' => 80]]],
        'the plan' => [fn () => ['patch', "/enrolments/{$this->enrolment->id}/terms/prelim", ['desiredFinalGrade' => 80]]],
        'removing it' => [fn () => ['delete', "/enrolments/{$this->enrolment->id}", []]],
    ]);

    dataset('student term writes past the first check', [
        'a score' => [fn () => ['put', "/enrolments/{$this->enrolment->id}/scores/{$this->task->id}", ['studentReportedScore' => '15']]],
        'a task of their own' => [fn () => ['post', "/enrolments/{$this->enrolment->id}/tasks", ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Mine', 'maxScore' => 10]]],
        'the plan' => [fn () => ['patch', "/enrolments/{$this->enrolment->id}/terms/prelim", ['desiredFinalGrade' => 80]]],
    ]);

    /** Every row one of those writes could touch. */
    function studentRows(): array
    {
        return array_map(
            fn (string $table) => DB::table($table)->orderBy('id')->get()->toJson(),
            ['enrolments', 'tasks', 'scores', 'term_plans'],
        );
    }

    it('refuses a change already past the first check when the class was finalized', function (Closure $write) {
        [$method, $path, $body] = $write->call($this);
        $before = studentRows();
        meanwhile('school_classes', fn () => DB::table('school_classes')->where('id', $this->class->id)->update(['grade_status' => 'finalized']));

        $this->actingAs($this->student)->{$method.'Json'}('/api'.$path, $body)
            ->assertForbidden()->assertJsonPath('message', "The grades of this subject are finalized, so it can't be changed.");
        expect(studentRows())->toBe($before);
    })->with('student writes');

    it('refuses a change already past the first check when its term was finalized', function (Closure $write) {
        [$method, $path, $body] = $write->call($this);
        $before = studentRows();
        // The first check reads the terms: Prelim is finalized just after it.
        meanwhile('class_term_grades', fn () => DB::table('class_term_grades')->insert([
            'school_class_id' => $this->class->id, 'term' => 'prelim', 'status' => 'finalized',
        ]));

        $this->actingAs($this->student)->{$method.'Json'}('/api'.$path, $body)
            ->assertForbidden()->assertJsonPath('message', "Prelim is finalized, so it can't be changed.");
        expect(studentRows())->toBe($before);
    })->with('student term writes past the first check');

    it('answers 404 to a change when the subject was just removed', function (Closure $write) {
        [$method, $path, $body] = $write->call($this);
        meanwhile('school_classes', fn () => DB::table('enrolments')->where('id', $this->enrolment->id)->delete());

        $this->actingAs($this->student)->{$method.'Json'}('/api'.$path, $body)->assertNotFound();
    })->with('student writes');

    it('keeps an official score entered while the student was saving', function () {
        meanwhile('school_classes', fn () => Score::factory()->create([
            'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 12, 'student_reported_score' => null,
        ]));

        $this->actingAs($this->student)->putJson("/api/enrolments/{$this->enrolment->id}/scores/{$this->task->id}", ['studentReportedScore' => '15'])
            ->assertUnprocessable()->assertJsonValidationErrors(['studentReportedScore' => 'This task has an official score.']);
    });

    it('checks a score against the maximum as it is now', function () {
        meanwhile('school_classes', fn () => DB::table('tasks')->where('id', $this->task->id)->update(['max_score' => 10]));

        $this->actingAs($this->student)->putJson("/api/enrolments/{$this->enrolment->id}/scores/{$this->task->id}", ['studentReportedScore' => '15'])
            ->assertUnprocessable()->assertJsonValidationErrors(['studentReportedScore' => 'Enter a score between 0 and 10.']);
        expect(Score::count())->toBe(0);
    });

    it("adds to a plan another tab just started, and doesn't replace it", function () {
        meanwhile('school_classes', fn () => TermPlan::factory()->create([
            'enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 77, 'criteria' => null, 'draft_scores' => null,
        ]));

        $this->actingAs($this->student)->patchJson("/api/enrolments/{$this->enrolment->id}/terms/prelim", ['criteria' => ['AT' => ['upcoming' => 2]]])
            ->assertOk()->assertJsonPath('data.desiredFinalGrade', 77)->assertJsonPath('data.criteria.AT.upcoming', 2);
    });

    it("isn't added twice", function () {
        $body = ['subjectCode' => 'CS777', 'subjectName' => 'Networks', 'professorName' => 'Prof. X', 'programSection' => 'BSCS 1', 'computationRuleId' => $this->rule->id];
        meanwhile('enrolments', function () use ($body) {
            $class = SchoolClass::factory()->create([
                'subject_id' => Subject::findOrCreateFor($body['subjectCode'], $body['subjectName'], $this->student)->id,
                'professor_id' => null, 'created_by' => $this->student->id, 'semester' => 'first', 'academic_year' => '2026-2027',
            ]);
            Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $this->student->id]);
        });
        $this->rule->update(['user_id' => $this->student->id]);

        $this->actingAs($this->student)->postJson('/api/enrolments', $body)
            ->assertUnprocessable()->assertJsonValidationErrors(['subjectCode' => 'You already have a subject with that code this semester.']);
    });

    it("isn't joined twice", function () {
        $newcomer = User::factory()->create();
        meanwhile('enrolments', fn () => Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $newcomer->id]));

        $this->actingAs($newcomer)->postJson('/api/enrolments/join', ['joinCode' => $this->class->join_code])
            ->assertConflict()->assertJsonPath('message', "You're already in this class.");
    });

    it("isn't joined with a code just replaced", function () {
        $newcomer = User::factory()->create();
        $code = $this->class->join_code;
        meanwhile('enrolments', fn () => DB::table('school_classes')->where('id', $this->class->id)->update(['join_code' => 'NEWCODE9']));

        $this->actingAs($newcomer)->postJson('/api/enrolments/join', ['joinCode' => $code])->assertNotFound();
        expect(Enrolment::where('student_id', $newcomer->id)->exists())->toBeFalse();
    });

    it('is added one at a time, however it is added', function (Closure $add) {
        // SQLite ignores the lock itself, so this checks that each way of adding a
        // subject takes the student's first, before anything else it reads.
        $newcomer = User::factory()->create();
        ComputationRule::whereKey($this->rule->id)->update(['user_id' => $newcomer->id]);
        $reads = null;
        DB::listen(function ($query) use (&$reads) {
            if ($reads !== null) {
                $reads[] = [$query->sql, $query->bindings];
            }
        });
        Event::listen(function (TransactionBeginning $event) use (&$reads) {
            $reads ??= [];
        });

        $add->call($this, $newcomer)->assertCreated();
        expect($reads[0][0])->toStartWith('select "id" from "users"')->and($reads[0][1])->toBe([$newcomer->id]);
    })->with([
        'Add subject' => [fn (User $student) => $this->actingAs($student)->postJson('/api/enrolments', [
            'subjectCode' => 'CS777', 'subjectName' => 'Networks', 'professorName' => 'Prof. X', 'programSection' => 'BSCS 1', 'computationRuleId' => $this->rule->id,
        ])],
        'the join code' => [fn (User $student) => $this->actingAs($student)->postJson('/api/enrolments/join', ['joinCode' => $this->class->join_code])],
        'an invitation' => [fn (User $student) => $this->actingAs($student)
            ->postJson('/api/invitations/'.$this->class->invitations()->create(['email' => $student->email])->id.'/accept')],
    ]);
});

it('uses the subject two people add at the same moment', function () {
    meanwhile('subjects', fn () => DB::table('subjects')->insert([
        'subject_code' => 'NEW1', 'subject_name' => 'New Subject', 'created_by' => $this->student->id,
    ]));

    $subject = Subject::findOrCreateFor('NEW1', 'New Subject', $this->professor);
    expect($subject->created_by)->toBe($this->student->id)->and(Subject::where('subject_code', 'NEW1')->count())->toBe(1);
});

describe('a rule', function () {
    it("doesn't overwrite it when both tabs loaded the same one", function () {
        $rule = ComputationRule::factory()->create(['user_id' => $this->professor->id]);
        $body = [
            'ruleName' => 'Mine', 'tags' => ['Undergraduate'], 'schools' => ['Any'],
            'criteria' => $this->rule->criteria, 'effectiveMultipliers' => $this->rule->effective_multipliers,
            'updatedAt' => $rule->fresh()->updated_at->toJSON(),
        ];
        meanwhile('computation_rules', fn () => DB::table('computation_rules')->where('id', $rule->id)
            ->update(['rule_name' => 'Theirs', 'updated_at' => '2026-12-10 02:00:30']));

        $this->actingAs($this->professor)->putJson("/api/rules/{$rule->id}", $body)
            ->assertConflict()->assertJsonPath('current.ruleName', 'Theirs');
        expect($rule->fresh()->rule_name)->toBe('Theirs');
    });
});

describe('a parent link', function () {
    it('is answered once, whichever tab is first', function (string $answer, string $other) {
        $link = ParentLink::factory()->create(['student_id' => $this->student->id, 'status' => 'waiting_for_student']);
        meanwhile('parent_links', fn () => DB::table('parent_links')->where('id', $link->id)->update(['status' => $other]));

        $this->actingAs($this->student)->postJson("/api/parent-links/{$link->id}/$answer")
            ->assertConflict()->assertJsonPath('message', "This request isn't waiting for your answer.");
        expect($link->fresh()->status)->toBe($other);
    })->with([['allow', 'rejected'], ['decline', 'approved']]);

    it('stays when its parent removes it as the student declines', function () {
        $link = ParentLink::factory()->create(['student_id' => $this->student->id, 'status' => 'waiting_for_student']);
        meanwhile('parent_links', fn () => DB::table('parent_links')->where('id', $link->id)
            ->update(['status' => 'rejected', 'decided_by' => $this->student->id]));

        $this->actingAs($link->parent)->deleteJson("/api/parent-links/{$link->id}")->assertForbidden();
        expect($link->fresh()->isDeclined())->toBeTrue();
    });
});
