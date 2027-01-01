<?php

// Recent Updates (spec/features.md F2a, spec/api.md §5.3, T-1 and T-2): what
// happened in the student's professors' classes in the last 14 days, and when
// the student last opened it.

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\User;
use App\Support\GradeStatus;
use App\Support\OfficialScores;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-01 02:00:00');
    $this->professor = User::factory()->professor()->create();
    $this->student = User::factory()->create();
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create();
    $this->class->subject->update(['subject_code' => 'IT101']);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
    $this->quiz = updatesTask('Quiz 1');
    $this->travelTo('2026-12-10 02:00:00');
});

/** A task of the class, in Prelim unless a term is given. */
function updatesTask(string $title, string $term = 'prelim'): Task
{
    return Task::factory()->create([
        'school_class_id' => test()->class->id, 'term' => $term, 'criterion_key' => 'AT', 'title' => $title, 'max_score' => 20,
    ]);
}

/** The professor saves this official score in the class record. */
function giveScore(Task $task, ?int $score, ?Enrolment $enrolment = null): void
{
    $enrolment ??= test()->enrolment;
    DB::transaction(fn () => OfficialScores::write(
        $task->id, $enrolment->id, OfficialScores::lock($task->id, $enrolment->id),
        (string) $score, test()->professor, null,
    ));
}

/** GET /api/updates as the student. */
function readUpdates(?User $student = null)
{
    return test()->actingAs($student ?? test()->student)->getJson('/api/updates')->assertOk();
}

/** What the feed answers, each update as "kind term tasks". */
function updateLines(): array
{
    return array_map(
        fn (array $update) => trim(implode(' ', [$update['kind'], $update['term'], implode('+', array_column($update['tasks'], 'title'))])),
        readUpdates()->json('data.updates'),
    );
}

it('has nothing for a new student', function () {
    readUpdates()->assertExactJson(['data' => ['updates' => [], 'unseen' => 0]]);
});

describe('scores', function () {
    it('tells a first official score', function () {
        giveScore($this->quiz, 18);

        readUpdates()->assertExactJson(['data' => [
            'updates' => [[
                'kind' => 'new_scores',
                'at' => '2026-12-10T02:00:00.000000Z',
                'enrolmentId' => $this->enrolment->id,
                'subjectCode' => 'IT101',
                'gradingPeriods' => 'prelim-midterm-finals',
                'term' => 'prelim',
                'tasks' => [['id' => $this->quiz->id, 'title' => 'Quiz 1', 'score' => 18, 'maxScore' => 20]],
                'from' => null,
                'to' => null,
            ]],
            'unseen' => 1,
        ]]);
    });

    it('puts one class\'s scores of one day in Manila together, in the order they were given', function () {
        $exam = updatesTask('Exam', 'midterm');
        $lab = updatesTask('Lab 1');
        // 15:30 and 16:30 UTC are 11:30 PM and 12:30 AM in Manila.
        $this->travelTo('2026-12-10 15:00:00');
        giveScore($exam, 12);
        $this->travelTo('2026-12-10 15:30:00');
        giveScore($this->quiz, 18);
        $this->travelTo('2026-12-10 16:30:00');
        giveScore($lab, 20);

        expect(updateLines())->toBe(['new_scores prelim Lab 1', 'new_scores midterm Exam+Quiz 1']);
        readUpdates()->assertJsonPath('data.updates.1.at', '2026-12-10T15:30:00.000000Z')->assertJsonPath('data.unseen', 2);
    });

    it('tells a changed score, and a removed one', function () {
        giveScore($this->quiz, 15);
        $this->travel(1)->days();
        giveScore($this->quiz, 18);
        $this->travel(1)->days();
        giveScore($this->quiz, null);

        $updates = readUpdates()->json('data.updates');
        // The removed score isn't a new one any more.
        expect(array_map(fn ($update) => [$update['kind'], $update['from'], $update['to']], $updates))
            ->toBe([['changed_score', 18, null], ['changed_score', 15, 18]])
            ->and($updates[1]['tasks'])->toBe([['id' => $this->quiz->id, 'title' => 'Quiz 1', 'score' => 18, 'maxScore' => 20]]);
    });

    it('leaves out what the student did, and a term the class doesn\'t use', function () {
        Score::factory()->create(['task_id' => $this->quiz->id, 'enrolment_id' => $this->enrolment->id,
            'student_reported_score' => 12, 'student_scored_at' => now()]);
        giveScore(updatesTask('Old exam', 'finals'), 9);
        $this->class->update(['grading_periods' => 'whole-course']);

        expect(updateLines())->toBe([]);
    });
});

describe('grades', function () {
    it('tells each move of a term, and when the last one makes the final grade final', function () {
        foreach (['midterm', 'prelim', 'finals'] as $term) {
            GradeStatus::release($this->class, $this->professor, null, $term);
            $this->travel(1)->hours();
            GradeStatus::finalize($this->class, $this->professor, $term);
            $this->travel(1)->hours();
        }
        GradeStatus::reopen($this->class, $this->professor, 'Lab 6 was graded twice.', 'prelim');
        $this->travel(1)->hours();
        GradeStatus::finalize($this->class, $this->professor, 'prelim');

        $updates = collect(readUpdates()->json('data.updates'))->reverse()->values();
        expect($updates->map(fn ($update) => $update['kind'].' '.$update['term'])->all())->toBe([
            'released midterm', 'finalized midterm', 'released prelim', 'finalized prelim', 'released finals',
            'finalized finals', 'reopened prelim', 'finalized prelim',
        ])
            ->and($updates->where('kind', 'finalized')->pluck('courseFinal')->all())->toBe([false, false, true, true])
            ->and($updates[0])->not->toHaveKey('courseFinal')
            ->and($updates[0]['tasks'])->toBe([]);
    });

    it('names no term for a class with one grading period', function () {
        $this->class->update(['grading_periods' => 'whole-course']);
        GradeStatus::release($this->class, $this->professor, null, 'prelim');
        $this->travel(1)->hours();
        GradeStatus::finalize($this->class, $this->professor, 'prelim');

        readUpdates()->assertJsonPath('data.updates.0.kind', 'finalized')
            ->assertJsonPath('data.updates.0.term', null)
            ->assertJsonPath('data.updates.0.courseFinal', true)
            ->assertJsonPath('data.updates.1.kind', 'released')
            ->assertJsonPath('data.updates.1.term', null);
    });

    it('names no term for a move of the whole class, from before terms had their own status', function () {
        $this->class->gradeStatusChanges()->create([
            'from_status' => 'under_review', 'to_status' => 'finalized', 'changed_by' => $this->professor->id,
        ]);

        readUpdates()->assertJsonPath('data.updates.0.kind', 'finalized')
            ->assertJsonPath('data.updates.0.term', null)
            ->assertJsonPath('data.updates.0.courseFinal', true);
    });

    it('leaves out the moves from before the student joined, and of a term the class doesn\'t use', function () {
        GradeStatus::release($this->class, $this->professor, null, 'midterm');
        $this->travel(1)->hours();
        $joined = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
        readUpdates($joined->student)->assertJsonPath('data.updates', []);

        $this->class->update(['grading_periods' => 'whole-course']);
        readUpdates()->assertJsonPath('data.updates', []);
    });
});

it('tells an answered question, not one only read', function () {
    $question = ScoreQuestion::factory()->create([
        'task_id' => $this->quiz->id, 'enrolment_id' => $this->enrolment->id, 'acknowledged_at' => now(),
    ]);
    expect(updateLines())->toBe([]);

    $question->update(['reply' => 'You are right.', 'replied_at' => now()]);
    expect(updateLines())->toBe(['answered prelim Quiz 1']);
});

describe('whose and how many', function () {
    it('leaves out other students, a class the student left and their own subject', function () {
        $other = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
        giveScore($this->quiz, 11, $other);
        ScoreQuestion::factory()->create([
            'task_id' => $this->quiz->id, 'enrolment_id' => $other->id, 'acknowledged_at' => now(), 'reply' => 'Yes.', 'replied_at' => now(),
        ]);
        expect(updateLines())->toBe([]);

        giveScore($this->quiz, 18);
        GradeStatus::release($this->class, $this->professor, null, 'prelim');
        expect(updateLines())->toHaveCount(2);

        $this->enrolment->forceFill(['ended_at' => now()])->save();
        expect(updateLines())->toBe([]);

        $this->enrolment->forceFill(['ended_at' => null])->save();
        $this->class->update(['professor_id' => null]);
        expect(updateLines())->toBe([]);
    });

    it('goes back 14 days', function () {
        giveScore($this->quiz, 15);
        $this->travel(1)->hours();
        giveScore($this->quiz, 18);
        GradeStatus::release($this->class, $this->professor, null, 'prelim');
        ScoreQuestion::factory()->create([
            'task_id' => $this->quiz->id, 'enrolment_id' => $this->enrolment->id, 'reply' => 'Yes.', 'replied_at' => now(),
        ]);

        $this->travelTo('2026-12-24 01:59:00');
        expect(updateLines())->toHaveCount(4);
        $this->travelTo('2026-12-24 02:30:00');
        expect(updateLines())->toHaveCount(3);
        $this->travelTo('2026-12-24 03:30:00');
        expect(updateLines())->toBe([]);
    });

    it('gives the newest 30', function () {
        giveScore($this->quiz, 1);
        $score = Score::sole();
        foreach (range(1, 31) as $minutes) {
            $change = ScoreChange::factory()->create(['score_id' => $score->id, 'old_score' => $minutes, 'new_score' => 20]);
            $change->forceFill(['created_at' => now()->addMinutes($minutes)])->save();
        }
        $this->travel(1)->hours();

        $updates = readUpdates()->assertJsonPath('data.unseen', 30)->json('data.updates');
        expect(array_column($updates, 'from'))->toBe(range(31, 2));
    });

    it('answers students only', function (string $role) {
        $user = User::factory()->create(['role' => $role]);

        $this->actingAs($user)->getJson('/api/updates')->assertForbidden();
        $this->actingAs($user)->postJson('/api/updates/seen')->assertForbidden();
    })->with(['professor', 'parent']);
});

it('counts what is new since the student last opened it', function () {
    giveScore($this->quiz, 18);
    readUpdates()->assertJsonPath('data.unseen', 1);

    $this->travel(1)->minutes();
    $this->actingAs($this->student)->postJson('/api/updates/seen')->assertNoContent();
    readUpdates()->assertJsonPath('data.unseen', 0)->assertJsonCount(1, 'data.updates');

    $this->travel(1)->minutes();
    GradeStatus::release($this->class, $this->professor, null, 'prelim');
    readUpdates()->assertJsonPath('data.unseen', 1)->assertJsonCount(2, 'data.updates');
});

it('reads them in a fixed number of queries', function () {
    $count = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        readUpdates();

        return count(DB::getQueryLog());
    };
    giveScore($this->quiz, 15);
    giveScore($this->quiz, 18);
    GradeStatus::release($this->class, $this->professor, null, 'prelim');
    ScoreQuestion::factory()->create([
        'task_id' => $this->quiz->id, 'enrolment_id' => $this->enrolment->id, 'reply' => 'Yes.', 'replied_at' => now(),
    ]);
    // The first read makes the student's profile.
    readUpdates();
    $few = $count();

    foreach (['Quiz 2', 'Quiz 3', 'Quiz 4'] as $title) {
        $task = updatesTask($title);
        giveScore($task, 10);
        giveScore($task, 11);
        ScoreQuestion::factory()->create([
            'task_id' => $task->id, 'enrolment_id' => $this->enrolment->id, 'reply' => 'Yes.', 'replied_at' => now(),
        ]);
    }
    expect($count())->toBe($few);
});
