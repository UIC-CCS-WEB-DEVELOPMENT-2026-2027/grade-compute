<?php

// Questions about a score, with evidence (spec/features.md F28, spec/api.md
// §5.10, spec/roles/professor.md §16, T-JM-123): a student asks about one of
// the professor's tasks until the grades are final; only that class's
// professor sees it, and must acknowledge it before the grades move on.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreQuestion;
use App\Models\ScoreQuestionFile;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

const FILE_MESSAGE = 'Use a JPG, PNG or PDF of up to 1 MB.';
// A 1 by 1 pixel PNG.
const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo('2026-12-10 02:00:00');
    $this->student = User::factory()->create(['name' => 'Ana Cruz']);
    $this->professor = User::factory()->professor()->create();
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create(['computation_rule_id' => $this->rule->id]);
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
    $this->score = Score::factory()->create([
        'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id,
        'official_score' => 12, 'student_reported_score' => 18,
    ]);
});

function questionClassIs(string $status): void
{
    test()->class->forceFill([
        'grade_status' => $status,
        'released_at' => $status === 'entering' ? null : now(),
        'finalized_at' => $status === 'finalized' ? now() : null,
    ])->save();
}

function ask(array $body = [], ?Task $task = null, ?Enrolment $enrolment = null)
{
    $enrolment ??= test()->enrolment;
    $task ??= test()->task;

    return test()->actingAs(test()->student)->postJson("/api/enrolments/$enrolment->id/tasks/$task->id/questions", [
        'details' => 'Item 4 is marked wrong, but it matches the key.', 'includeScore' => false, 'files' => [], ...$body,
    ]);
}

function pdfOf(int $bytes): string
{
    return 'data:application/pdf;base64,'.base64_encode(str_pad("%PDF-1.7\n", $bytes, 'x'));
}

/** A question already sent, as its columns. */
function questionWith(array $columns = []): ScoreQuestion
{
    return ScoreQuestion::factory()->create([
        'task_id' => test()->task->id, 'enrolment_id' => test()->enrolment->id, ...$columns,
    ]);
}

it("doesn't include a score above a lowered maximum (T-JM-165)", function () {
    $this->task->update(['max_score' => 15]);

    ask(['includeScore' => true])->assertUnprocessable()
        ->assertJsonValidationErrors(['includeScore' => 'Your score is above the new maximum of 15. Check it.']);
    expect(ScoreQuestion::count())->toBe(0);
    ask()->assertCreated()->assertJsonPath('data.includedScore', null);
});

/** A PNG of this size, as far as its header says. */
function pngOf(int $width, int $height): string
{
    $header = pack('NN', $width, $height)."\x08\x06\x00\x00\x00";

    return 'data:image/png;base64,'.base64_encode("\x89PNG\r\n\x1a\n".pack('N', 13).'IHDR'.$header.pack('N', crc32('IHDR'.$header)));
}

describe('evidence (T-JM-168)', function () {
    it('takes a photo of up to 4096 pixels on each side', function () {
        foreach ([[4097, 10], [10, 4097], [20000, 20000]] as [$width, $height]) {
            ask(['files' => [['name' => 'a.png', 'dataUrl' => pngOf($width, $height)]]])
                ->assertUnprocessable()
                ->assertJsonPath('errors.files.0', 'Use a photo of up to 4096 pixels on each side.');
        }
        ask(['files' => [['name' => 'a.png', 'dataUrl' => pngOf(4096, 4096)]]])->assertCreated();
    });

    it('cleans a file\'s name and gives it the ending of its real type', function (string $name, string $dataUrl, string $saved) {
        ask(['files' => [['name' => $name, 'dataUrl' => $dataUrl]]])
            ->assertCreated()
            ->assertJsonPath('data.files.0.name', $saved);
    })->with([
        'as it is' => ['Quiz 1 (page-2)_a.png', TINY_PNG, 'Quiz 1 (page-2)_a.png'],
        'its letters are kept' => ['Pagsusulit ñ.PNG', TINY_PNG, 'Pagsusulit ñ.PNG'],
        'another kind of ending' => ['quiz.pdf', TINY_PNG, 'quiz.png'],
        'no ending' => ['quiz', TINY_PNG, 'quiz.png'],
        'an ending no evidence has' => ['quiz.png.html', TINY_PNG, 'quiz.png.html.png'],
        'a path' => ['../../etc/<b>quiz</b>.png', TINY_PNG, 'etcbquizb.png'],
        'a hidden change of direction' => ["quiz\u{202E}gnp.png", TINY_PNG, 'quizgnp.png'],
        'nothing left' => ['???.png', TINY_PNG, 'evidence.png'],
        'a long one' => [str_repeat('a', 300).'.png', TINY_PNG, str_repeat('a', 251).'.png'],
    ]);

    it('keeps up to 20 MB for each student, in every class together', function () {
        $full = fn (int $bytes) => ScoreQuestionFile::factory()->create([
            'score_question_id' => ScoreQuestion::factory()->create([
                'enrolment_id' => Enrolment::factory()->create(['student_id' => $this->student->id, 'ended_at' => now()])->id,
                'task_id' => $this->task->id,
            ])->id,
            'size' => $bytes,
        ]);
        $full(20 * 1024 * 1024 - 2000);
        // Someone else's files don't count.
        ScoreQuestionFile::factory()->create(['size' => 20 * 1024 * 1024]);

        ask(['files' => [['name' => 'a.pdf', 'dataUrl' => pdfOf(2001)]]])
            ->assertUnprocessable()
            ->assertJsonPath('errors.files.0', 'Your evidence files have reached 20 MB. Send this question without a file.');
        expect(ScoreQuestion::where('enrolment_id', $this->enrolment->id)->count())->toBe(0);
        ask(['files' => [['name' => 'a.pdf', 'dataUrl' => pdfOf(2000)]]])->assertCreated();

        ScoreQuestion::where('enrolment_id', $this->enrolment->id)->delete();
        ask()->assertCreated();
    });
});

describe('asking', function () {
    it('sends a question with evidence', function () {
        ask(['details' => '  Item 4 is right.  ', 'includeScore' => true, 'files' => [
            ['name' => 'quiz.png', 'dataUrl' => TINY_PNG],
            ['name' => 'key.pdf', 'dataUrl' => pdfOf(2000)],
        ]])->assertCreated()
            ->assertJsonPath('data.taskId', $this->task->id)
            ->assertJsonPath('data.enrolmentId', $this->enrolment->id)
            ->assertJsonPath('data.details', 'Item 4 is right.')
            ->assertJsonPath('data.includedScore', 18)
            ->assertJsonPath('data.status', 'sent')
            ->assertJsonPath('data.reply', null)
            ->assertJsonPath('data.createdAt', '2026-12-10T02:00:00.000000Z')
            ->assertJsonPath('data.files.0.name', 'quiz.png')
            ->assertJsonPath('data.files.0.type', 'image/png')
            ->assertJsonPath('data.files.1.type', 'application/pdf')
            ->assertJsonPath('data.files.1.size', 2000)
            ->assertJsonMissingPath('data.studentName')
            ->assertJsonMissingPath('data.files.0.content');

        $this->getJson("/api/enrolments/{$this->enrolment->id}/questions")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.files.1.name', 'key.pdf');
    });

    it('is open while entering scores and under review, also after the semester', function (string $status, string $now) {
        questionClassIs($status);
        $this->travelTo($now);

        ask()->assertCreated();
    })->with([
        ['entering', '2026-12-10 02:00:00'],
        ['under_review', '2026-12-10 02:00:00'],
        ['entering', '2027-02-10 02:00:00'],
        ['under_review', '2027-02-10 02:00:00'],
    ]);

    it('is closed once the grades are final, and open again when reopened', function () {
        questionClassIs('finalized');
        ask()->assertForbidden()
            ->assertJsonPath('message', "The grades of this subject are finalized, so it can't be changed.");
        expect(ScoreQuestion::count())->toBe(0);

        questionClassIs('under_review');
        ask()->assertCreated();
    });

    it('closes with its own term, and opens again when the term is reopened', function () {
        $midterm = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'midterm', 'criterion_key' => 'AT']);
        questionWith();
        questionWith(['task_id' => $midterm->id]);
        $statuses = function (string $status) {
            $row = $this->class->termGrades()->firstWhere('term', 'prelim') ?? $this->class->termGrades()->make();
            $row->forceFill(['term' => 'prelim', 'status' => $status])->save();
            $lists = [
                $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/questions")->assertOk(),
                $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/questions")->assertOk(),
            ];

            return array_map(fn ($list) => collect($list->json('data'))->sortBy('id')->pluck('status')->all(), $lists);
        };

        expect($statuses('finalized'))->toBe([['closed', 'sent'], ['closed', 'sent']])
            ->and($statuses('under_review'))->toBe([['sent', 'sent'], ['sent', 'sent']]);
    });

    it('is only about the professor\'s tasks in the student\'s own class', function () {
        $custom = Task::factory()->create(['school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id]);
        ask(task: $custom)->assertNotFound();

        $elsewhere = Task::factory()->create(['school_class_id' => SchoolClass::factory()->forProfessor()->create()->id]);
        ask(task: $elsewhere)->assertNotFound();

        $ownClass = SchoolClass::factory()->create(['created_by' => $this->student->id]);
        $own = Enrolment::factory()->create(['school_class_id' => $ownClass->id, 'student_id' => $this->student->id]);
        ask(task: Task::factory()->create(['school_class_id' => $ownClass->id]), enrolment: $own)->assertNotFound();

        $someoneElses = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
        ask(enrolment: $someoneElses)->assertNotFound();
        $this->getJson("/api/enrolments/$someoneElses->id/questions")->assertNotFound();
        expect(ScoreQuestion::count())->toBe(0);
    });

    it('takes one open question per task', function () {
        ask()->assertCreated();
        ask()->assertConflict()->assertJsonPath('message', 'You already have a question about this score.');
        expect(ScoreQuestion::count())->toBe(1);

        // Another task, and another student, are their own.
        ask(task: Task::factory()->create(['school_class_id' => $this->class->id]))->assertCreated();
        ScoreQuestion::query()->first()->update(['reply' => 'Fixed.', 'replied_at' => now(), 'acknowledged_at' => now()]);
        ask(['details' => 'One more thing.'])->assertCreated();
        $this->getJson("/api/enrolments/{$this->enrolment->id}/questions")
            ->assertJsonPath('data.0.details', 'One more thing.')->assertJsonCount(3, 'data');
    });

    it('needs details of up to 1000 characters', function (mixed $details, string $message) {
        ask(['details' => $details])->assertUnprocessable()->assertJsonPath('errors.details.0', $message);
    })->with([
        ['   ', 'Tell your professor what to check.'],
        [null, 'Tell your professor what to check.'],
        [str_repeat('é', 1001), 'Use 1000 characters or fewer.'],
    ]);

    it('takes details of exactly 1000 characters', function () {
        ask(['details' => str_repeat('é', 1000)])->assertCreated();
    });

    it('refuses files that aren\'t a JPG, PNG or PDF of up to 1 MB, and saves nothing', function (array $files) {
        ask(['files' => $files])->assertUnprocessable()->assertJsonPath('errors.files.0', FILE_MESSAGE);
        expect(ScoreQuestion::count())->toBe(0)->and(ScoreQuestionFile::count())->toBe(0);
    })->with([
        'a fourth file' => [fn () => array_fill(0, 4, ['name' => 'a.png', 'dataUrl' => TINY_PNG])],
        'one over 1 MB' => [fn () => [['name' => 'a.pdf', 'dataUrl' => pdfOf(1024 * 1024 + 1)]]],
        'another type' => [fn () => [['name' => 'a.gif', 'dataUrl' => 'data:image/gif;base64,R0lGODlhAQABAAAAACw=']]],
        'a web page called a PDF' => [fn () => [['name' => 'a.pdf', 'dataUrl' => 'data:application/pdf;base64,'.base64_encode('<html>')]]],
        'a PNG called a JPG' => [fn () => [['name' => 'a.jpg', 'dataUrl' => str_replace('image/png', 'image/jpeg', TINY_PNG)]]],
        'broken text' => [fn () => [['name' => 'a.png', 'dataUrl' => 'data:image/png;base64,***']]],
        'no name' => [fn () => [['dataUrl' => TINY_PNG]]],
        'text instead of a file' => [fn () => ['a.png']],
        'one good and one bad' => [fn () => [['name' => 'a.png', 'dataUrl' => TINY_PNG], ['name' => 'b.png', 'dataUrl' => 'nothing']]],
    ]);

    it('takes a file of exactly 1 MB, and gives it back whole', function () {
        $file = pdfOf(1024 * 1024);
        $id = ask(['files' => [['name' => 'big.pdf', 'dataUrl' => $file]]])->assertCreated()->json('data.files.0.id');

        $this->getJson("/api/score-question-files/$id")->assertOk()
            ->assertExactJson(['data' => ['name' => 'big.pdf', 'dataUrl' => $file]]);
    });

    it('is limited to 10 a minute', function () {
        foreach (range(1, 10) as $try) {
            ask(['details' => ''])->assertUnprocessable();
        }
        ask()->assertTooManyRequests();
    });
});

describe('the student\'s own score', function () {
    it('is nowhere in what the professor reads when it isn\'t included', function () {
        ask(['includeScore' => false])->assertCreated()->assertJsonPath('data.includedScore', null);

        $body = $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/questions")
            ->assertOk()->assertJsonPath('data.0.includedScore', null)->getContent();
        expect($body)->not->toContain('18');
    });

    it('is a copy from when the question was sent', function () {
        ask(['includeScore' => true])->assertCreated();
        $this->score->update(['student_reported_score' => 20]);

        $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/questions")
            ->assertJsonPath('data.0.includedScore', 18);
    });

    it('is nothing when the student has none', function () {
        $this->score->update(['student_reported_score' => null]);
        ask(['includeScore' => true])->assertCreated()->assertJsonPath('data.includedScore', null);
    });
});

describe('the class\'s professor', function () {
    it('reads its questions, those not acknowledged first', function () {
        $seen = questionWith(['acknowledged_at' => now()]);
        $sent = questionWith();
        ScoreQuestion::factory()->create();

        $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/questions")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $sent->id)
            ->assertJsonPath('data.0.studentName', 'Ana Cruz')
            ->assertJsonPath('data.1.id', $seen->id)
            ->assertJsonPath('data.1.status', 'seen');
    });

    it('acknowledges a question once', function () {
        $question = questionWith();
        $this->actingAs($this->professor)->postJson("/api/score-questions/$question->id/acknowledge")->assertOk()
            ->assertJsonPath('data.status', 'seen')->assertJsonPath('data.studentName', 'Ana Cruz');

        $this->travelTo('2026-12-11 02:00:00');
        $this->postJson("/api/score-questions/$question->id/acknowledge")->assertOk();
        expect($question->fresh()->acknowledged_at->toDateTimeString())->toBe('2026-12-10 02:00:00');
    });

    it('replies, which acknowledges it too', function () {
        $question = questionWith();
        $this->actingAs($this->professor)->postJson("/api/score-questions/$question->id/reply", ['reply' => '  You are right.  '])
            ->assertOk()
            ->assertJsonPath('data.status', 'answered')
            ->assertJsonPath('data.reply', 'You are right.')
            ->assertJsonPath('data.repliedAt', '2026-12-10T02:00:00.000000Z');
        expect($question->fresh()->acknowledged_at)->not->toBeNull();

        $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/questions")
            ->assertJsonPath('data.0.reply', 'You are right.');
    });

    it('needs a reply of 1 to 1000 characters', function (string $reply, string $message) {
        $question = questionWith();
        $this->actingAs($this->professor)->postJson("/api/score-questions/$question->id/reply", ['reply' => $reply])
            ->assertUnprocessable()->assertJsonPath('errors.reply.0', $message);
    })->with([[' ', 'Write a reply.'], [str_repeat('a', 1001), 'Use 1000 characters or fewer.']]);

    it('can\'t answer once the grades are final', function () {
        $question = questionWith(['acknowledged_at' => now()]);
        questionClassIs('finalized');
        $this->actingAs($this->professor);

        foreach (['acknowledge', 'reply'] as $action) {
            $this->postJson("/api/score-questions/$question->id/$action", ['reply' => 'Late.'])->assertForbidden()
                ->assertJsonPath('message', 'The grades of this class are finalized. Reopen them to make changes.');
        }
        $this->getJson("/api/classes/{$this->class->id}/questions")->assertOk()->assertJsonPath('data.0.status', 'closed');

        questionClassIs('under_review');
        $this->postJson("/api/score-questions/$question->id/reply", ['reply' => 'Now.'])->assertOk();
    });
});

it('keeps a question and its files from everyone else', function () {
    $question = questionWith();
    $file = ScoreQuestionFile::factory()->create(['score_question_id' => $question->id]);
    $classmate = User::factory()->create();
    Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $classmate->id]);
    $parent = User::factory()->parent()->create();
    ParentLink::factory()->approved()->create(['parent_id' => $parent->id, 'student_id' => $this->student->id]);
    $otherProfessor = User::factory()->professor()->create();

    foreach ([$this->student, $this->professor] as $reader) {
        $this->actingAs($reader)->getJson("/api/score-question-files/$file->id")->assertOk()
            ->assertJsonPath('data.name', $file->name);
    }
    foreach ([$classmate, $parent, $otherProfessor] as $stranger) {
        $this->actingAs($stranger)->getJson("/api/score-question-files/$file->id")->assertNotFound();
    }
    $this->actingAs($otherProfessor)->getJson("/api/classes/{$this->class->id}/questions")->assertNotFound();
    $this->postJson("/api/score-questions/$question->id/acknowledge")->assertNotFound();
    $this->postJson("/api/score-questions/$question->id/reply", ['reply' => 'Hi.'])->assertNotFound();
    $this->actingAs($this->student)->postJson("/api/score-questions/$question->id/acknowledge")->assertForbidden();
    expect($question->fresh()->acknowledged_at)->toBeNull();
});

describe('moving the grades on', function () {
    it('waits until every question is acknowledged', function (string $from, string $move) {
        questionClassIs($from);
        $question = questionWith();
        $url = "/api/classes/{$this->class->id}/grades/prelim";
        $this->actingAs($this->professor)->postJson("$url/$move")->assertUnprocessable()
            ->assertJsonPath('errors.questions.0', 'Acknowledge 1 question from your students first.');
        questionWith(['task_id' => Task::factory()->create(['school_class_id' => $this->class->id])->id]);
        $this->postJson("$url/$move")->assertJsonPath('errors.questions.0', 'Acknowledge 2 questions from your students first.');
        expect($this->class->fresh()->grade_status)->toBe($from);

        ScoreQuestion::query()->update(['acknowledged_at' => now()]);
        $this->postJson("$url/$move")->assertOk()
            ->assertJsonPath('data.unacknowledgedQuestions', 0)
            ->assertJsonPath('data.unansweredQuestions', 2);
        expect($question->fresh())->not->toBeNull();
    })->with([['entering', 'release'], ['under_review', 'finalize']]);

    it('says how many wait', function () {
        questionWith();
        questionWith(['acknowledged_at' => now()]);
        questionWith(['acknowledged_at' => now(), 'reply' => 'Done.', 'replied_at' => now()]);
        ScoreQuestion::factory()->create();

        $this->actingAs($this->professor)->getJson("/api/classes/{$this->class->id}/grades")
            ->assertJsonPath('data.unacknowledgedQuestions', 1)
            ->assertJsonPath('data.unansweredQuestions', 2);
    });
});

it('goes with its task', function () {
    $file = ScoreQuestionFile::factory()->create(['score_question_id' => questionWith()->id]);
    $this->actingAs($this->professor)->deleteJson("/api/tasks/{$this->task->id}")->assertNoContent();

    expect(ScoreQuestion::count())->toBe(0)->and(ScoreQuestionFile::find($file->id))->toBeNull();
});

it('is in the student\'s export with its files\' names, without their content', function () {
    ScoreQuestionFile::factory()->create(['score_question_id' => questionWith(['details' => 'Check item 4.'])->id, 'name' => 'quiz.png']);

    $response = $this->actingAs($this->student)->get('/api/user/export')->assertOk()
        ->assertJsonPath('enrolments.0.score_questions.0.details', 'Check item 4.')
        ->assertJsonPath('enrolments.0.score_questions.0.files.0.name', 'quiz.png');
    expect($response->getContent())->not->toContain('base64');
});
