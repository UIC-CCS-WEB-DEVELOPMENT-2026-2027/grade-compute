<?php

// Joining a professor's class with its code, and linking a student-made subject
// to it (spec/api.md §5.3, spec/roles/professor.md §6, spec/roles/admin.md §5).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Subject;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Models\VerificationRequest;
use App\Support\ClassLinker;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->student = User::factory()->create();
    $this->subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Systems']);

    $professor = User::factory()->professor()->create(['name' => 'Prof. Maria Santos']);
    $rule = ComputationRule::factory()->create([
        'user_id' => $professor->id,
        'rule_name' => 'Standard IT Rule',
        'criteria' => [
            ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
            ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
        ],
        'effective_multipliers' => ['AT' => 0.7, 'Exam' => 0.3],
    ]);
    $this->class = SchoolClass::factory()->create([
        'subject_id' => $this->subject->id,
        'professor_id' => $professor->id,
        'professor_name' => null,
        'created_by' => $professor->id,
        'computation_rule_id' => $rule->id,
        'status' => 'verified',
        'join_code' => 'ABCD2345',
    ]);
    $this->classTask = Task::factory()->create([
        'school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'title' => 'AT 1',
    ]);
});

/**
 * The student's own subject with the same code this semester: two tasks (one
 * under a criterion the professor's rule lacks), a self-reported score, a term
 * plan with a draft score, and a verification request.
 */
function ownSubject(User $student, Subject $subject): Enrolment
{
    $rule = ComputationRule::factory()->create(['user_id' => $student->id, 'rule_name' => 'My rule']);
    $class = SchoolClass::factory()->create([
        'subject_id' => $subject->id,
        'created_by' => $student->id,
        'computation_rule_id' => $rule->id,
    ]);
    $enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id, 'student_id' => $student->id, 'desired_final_grade' => 88,
    ]);
    $quiz = Task::factory()->create([
        'school_class_id' => $class->id, 'enrolment_id' => $enrolment->id, 'criterion_key' => 'AT',
        'title' => 'My quiz', 'created_by' => $student->id,
    ]);
    Task::factory()->create([
        'school_class_id' => $class->id, 'enrolment_id' => $enrolment->id, 'criterion_key' => 'Lab',
        'title' => 'My lab', 'created_by' => $student->id,
    ]);
    Score::factory()->create([
        'task_id' => $quiz->id, 'enrolment_id' => $enrolment->id, 'student_reported_score' => 17,
    ]);
    TermPlan::factory()->create([
        'enrolment_id' => $enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 85,
        'criteria' => ['AT' => ['upcoming' => 2, 'expected' => null], 'Lab' => ['upcoming' => 1, 'expected' => 80]],
        'draft_scores' => [(string) $quiz->id => '19'],
    ]);
    VerificationRequest::factory()->create(['school_class_id' => $class->id]);

    return $enrolment;
}

/** What the join form sends for the student's own tasks: [own task id, action, class task id]. */
function outcomes(array ...$rows): array
{
    return array_map(fn (array $row) => [
        'ownTaskId' => $row[0], 'action' => $row[1], 'taskId' => $row[2] ?? null,
    ], $rows);
}

/** Every task of the student's own subject kept as their own task. */
function keepAll(Enrolment $own): array
{
    return outcomes(...Task::where('enrolment_id', $own->id)->orderBy('id')->get()
        ->map(fn (Task $task) => [$task->id, 'keep'])->all());
}

/** The student's own task with a score, in their own subject. */
function ownTask(Enrolment $own, string $title, int $max, ?int $score, string $term = 'prelim'): Task
{
    $task = Task::factory()->create([
        'school_class_id' => $own->school_class_id, 'enrolment_id' => $own->id, 'term' => $term,
        'criterion_key' => 'AT', 'title' => $title, 'max_score' => $max, 'created_by' => $own->student_id,
    ]);
    if ($score !== null) {
        Score::factory()->create([
            'task_id' => $task->id, 'enrolment_id' => $own->id,
            'student_reported_score' => $score, 'student_scored_at' => '2026-11-20 08:00:00',
        ]);
    }

    return $task;
}

describe('GET /api/classes/join/{code}', function () {
    it('shows the class a code opens, in any case', function () {
        $this->actingAs($this->student)->getJson('/api/classes/join/abcd2345')
            ->assertOk()
            ->assertJsonPath('data.classId', $this->class->id)
            ->assertJsonPath('data.subjectCode', 'IT101')
            ->assertJsonPath('data.professorName', 'Prof. Maria Santos')
            ->assertJsonPath('data.ruleName', 'Standard IT Rule')
            ->assertJsonPath('data.tasks', [[
                'id' => $this->classTask->id, 'term' => 'prelim', 'title' => 'AT 1',
                'criterionName' => 'AT', 'maxScore' => 20,
            ]])
            ->assertJsonPath('data.ownSubjects', []);
    });

    it('shows the student\'s own same-code subject, and which of its tasks match', function () {
        $own = ownSubject($this->student, $this->subject);
        $match = ownTask($own, 'at #1', 20, 18);
        [$quiz, $lab] = Task::where('enrolment_id', $own->id)->orderBy('id')->take(2)->pluck('id')->all();

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertOk()
            ->assertJsonPath('data.ownSubjects', [[
                'enrolmentId' => $own->id,
                'subjectCode' => 'IT101',
                'subjectName' => 'Computer Systems',
                'reason' => 'code',
                'ruleFrom' => 'My rule',
                'draftScoresDropped' => true,
                'tasks' => [
                    ['id' => $quiz, 'term' => 'prelim', 'title' => 'My quiz', 'score' => 17, 'maxScore' => 20, 'matchId' => null, 'countsIfKept' => true],
                    ['id' => $lab, 'term' => 'prelim', 'title' => 'My lab', 'score' => null, 'maxScore' => 20, 'matchId' => null, 'countsIfKept' => false],
                    ['id' => $match->id, 'term' => 'prelim', 'title' => 'at #1', 'score' => 18, 'maxScore' => 20, 'matchId' => $this->classTask->id, 'countsIfKept' => true],
                ],
            ]]);
    });

    it('suggests an own subject by code, then by title, and lists the others', function () {
        $other = ownSubject($this->student, Subject::factory()->create(['subject_code' => 'GE1', 'subject_name' => 'Ethics']));
        $title = ownSubject($this->student, Subject::factory()->create(['subject_code' => 'ITX', 'subject_name' => 'COMPUTER-SYSTEMS']));
        $code = ownSubject($this->student, Subject::factory()->create(['subject_code' => 'it 101', 'subject_name' => 'Hardware']));

        $found = $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')->assertOk()->json('data.ownSubjects');

        expect(array_map(fn (array $own) => [$own['enrolmentId'], $own['reason']], $found))
            ->toBe([[$code->id, 'code'], [$title->id, 'title'], [$other->id, null]]);
    });

    it('leaves out another semester\'s subjects, other students\' and professors\' classes', function () {
        ownSubject($this->student, $this->subject)->schoolClass->update(['semester' => 'second']);
        ownSubject(User::factory()->create(), $this->subject);
        $taught = SchoolClass::factory()->create([
            'subject_id' => $this->subject->id, 'professor_id' => $this->class->professor_id, 'professor_name' => null,
        ]);
        Enrolment::factory()->create(['school_class_id' => $taught->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertOk()
            ->assertJsonPath('data.ownSubjects', []);
    });

    it('never shows a classmate\'s custom task', function () {
        $classmate = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
        Task::factory()->create([
            'school_class_id' => $this->class->id, 'enrolment_id' => $classmate->id, 'title' => 'Secret quiz',
        ]);

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertOk()
            ->assertJsonCount(1, 'data.tasks')
            ->assertDontSee('Secret quiz');
    });

    it('answers 404 for a code no professor\'s class has', function () {
        $this->actingAs($this->student)->getJson('/api/classes/join/ZZZZ9999')
            ->assertNotFound()
            ->assertJsonPath('message', "This code isn't valid. Ask your professor for a new one.");
    });

    it('answers 409 when the student is already in the class', function () {
        Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertConflict()
            ->assertJsonPath('message', "You're already in this class.");
    });

    it('allows 5 codes a minute', function () {
        foreach (range(1, 5) as $n) {
            $this->actingAs($this->student)->getJson('/api/classes/join/ZZZZ999'.$n)->assertNotFound();
        }

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')->assertTooManyRequests();
    });
});

describe('POST /api/enrolments/join', function () {
    it('enrols the student in the class', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertCreated()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.class.isProfessorsClass', true)
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 90)
            ->assertJsonPath('data.grades.prelim.AT.0.title', 'AT 1');
    });

    it('asks to confirm the link when the student has the same subject', function (?int $offset) {
        $own = ownSubject($this->student, $this->subject);
        $body = ['joinCode' => 'ABCD2345'];
        if ($offset !== null) {
            $body['linkEnrolmentId'] = $own->id + $offset;
            $body['outcomes'] = keepAll($own);
        }

        $this->actingAs($this->student)->postJson('/api/enrolments/join', $body)
            ->assertUnprocessable()
            ->assertJsonPath('errors.linkEnrolmentId.0', 'Confirm the link to join this class.');
        expect(Enrolment::find($own->id))->not->toBeNull();
    })->with(['no confirmation' => null, 'another subject\'s id' => 1000]);

    it('links the student\'s own subject: its tasks, scores, targets and plans move over', function () {
        $own = ownSubject($this->student, $this->subject);
        $ownClassId = $own->school_class_id;

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', [
                'joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => keepAll($own),
            ])
            ->assertCreated()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 88)
            ->assertJsonPath('data.targetGradeSandbox.terms.prelim.desiredFinalGrade', 85)
            ->assertJsonPath('data.targetGradeSandbox.terms.prelim.criteria', ['AT' => ['upcoming' => 2, 'expected' => null]])
            ->assertJsonMissingPath('data.targetGradeSandbox.terms.prelim.draftScores')
            ->assertJsonPath('data.grades.prelim.AT.0.title', 'AT 1')
            ->assertJsonPath('data.grades.prelim.AT.0.isCustomTask', false)
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz')
            ->assertJsonPath('data.grades.prelim.AT.1.isCustomTask', true)
            ->assertJsonPath('data.grades.prelim.AT.1.studentReportedScore', 17)
            ->assertJsonPath('data.grades.prelim.Lab.0.title', 'My lab')
            ->assertJsonPath('data.verificationRequest.status', 'linked');

        expect(SchoolClass::find($ownClassId))->toBeNull()
            ->and(Enrolment::find($own->id))->toBeNull()
            ->and(Task::where('enrolment_id', '!=', null)->pluck('school_class_id')->unique()->all())
            ->toBe([$this->class->id]);
    });

    it('joins without a link when only the title is the same', function () {
        $own = ownSubject($this->student, Subject::factory()->create(['subject_code' => 'ITX', 'subject_name' => 'Computer Systems']));

        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])->assertCreated();

        expect(Enrolment::find($own->id))->not->toBeNull();
    });

    it('links any own subject of the semester the student picks', function () {
        $own = ownSubject($this->student, Subject::factory()->create(['subject_code' => 'GE1', 'subject_name' => 'Ethics']));

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => keepAll($own)])
            ->assertCreated()
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz');

        expect(Enrolment::find($own->id))->toBeNull();
    });

    it('links a subject with no tasks', function () {
        $own = ownSubject($this->student, $this->subject);
        Task::where('enrolment_id', $own->id)->delete();

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => []])
            ->assertCreated()
            ->assertJsonCount(1, 'data.grades.prelim.AT');
    });

    it('puts a merged score on the class\'s task and removes the student\'s own', function () {
        $own = ownSubject($this->student, $this->subject);
        $match = ownTask($own, 'AT-1', 20, 18);
        [$quiz, $lab] = Task::where('enrolment_id', $own->id)->orderBy('id')->take(2)->pluck('id')->all();

        $enrolmentId = $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', [
                'joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id,
                'outcomes' => outcomes([$quiz, 'keep'], [$lab, 'keep'], [$match->id, 'pair', $this->classTask->id]),
            ])
            ->assertCreated()
            ->assertJsonCount(2, 'data.grades.prelim.AT')
            ->assertJsonPath('data.grades.prelim.AT.0.id', $this->classTask->id)
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', 18)
            ->assertJsonPath('data.grades.prelim.AT.0.officialScore', null)
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz')
            ->json('data.id');

        $score = Score::where('task_id', $this->classTask->id)->sole();
        expect($score->enrolment_id)->toBe($enrolmentId)
            ->and($score->student_scored_at->toDateTimeString())->toBe('2026-11-20 08:00:00')
            ->and(Task::find($match->id))->toBeNull();
    });

    it('keeps, pairs and removes as the student chose', function () {
        $exam = Task::factory()->create([
            'school_class_id' => $this->class->id, 'criterion_key' => 'Exam', 'title' => 'Prelim Exam', 'max_score' => 50,
        ]);
        $own = ownSubject($this->student, $this->subject);
        [$quiz, $lab] = Task::where('enrolment_id', $own->id)->orderBy('id')->pluck('id')->all();
        $paired = ownTask($own, 'My exam', 40, 33);

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', [
                'joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id,
                'outcomes' => outcomes([$quiz, 'remove'], [$lab, 'keep'], [$paired->id, 'pair', $exam->id]),
            ])
            ->assertCreated()
            ->assertJsonCount(1, 'data.grades.prelim.AT')
            ->assertJsonPath('data.grades.prelim.Exam.0.studentReportedScore', 33)
            ->assertJsonCount(1, 'data.grades.prelim.Exam')
            ->assertJsonPath('data.grades.prelim.Lab.0.id', $lab);

        expect(Task::find($quiz))->toBeNull()
            ->and(Score::where('task_id', $quiz)->exists())->toBeFalse()
            ->and(Score::count())->toBe(1);
    });

    it('drops a paired score over the new maximum', function () {
        $own = ownSubject($this->student, $this->subject);
        $high = ownTask($own, 'Long quiz', 25, 22);
        $rows = keepAll($own);
        $rows[2] = ['ownTaskId' => $high->id, 'action' => 'pair', 'taskId' => $this->classTask->id];

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => $rows])
            ->assertCreated()
            ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', null);

        expect(Score::where('task_id', $this->classTask->id)->exists())->toBeFalse()
            ->and(Task::find($high->id))->toBeNull();
    });

    it('saves nothing when the outcomes do not fit the tasks any more', function (Closure $change) {
        $midterm = Task::factory()->create([
            'school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'title' => 'AT 9', 'term' => 'midterm',
        ]);
        $own = ownSubject($this->student, $this->subject);
        $rows = $change->call($this, keepAll($own), $midterm, $own);

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => $rows])
            ->assertUnprocessable()
            ->assertJsonPath('errors.outcomes.0', ClassLinker::CHANGED);

        expect(Enrolment::find($own->id))->not->toBeNull()
            ->and(Score::where('enrolment_id', $own->id)->sole()->student_reported_score)->toBe(17)
            ->and($this->class->enrolments()->count())->toBe(0);
    })->with([
        'a deleted class task' => function (array $rows) {
            $this->classTask->delete();

            return [['ownTaskId' => $rows[0]['ownTaskId'], 'action' => 'pair', 'taskId' => $this->classTask->id], $rows[1]];
        },
        'an own task left out' => fn (array $rows) => [$rows[0]],
        'an own task listed twice' => fn (array $rows) => [$rows[0], $rows[1], $rows[1]],
        'two own tasks on one class task' => fn (array $rows) => [
            ['ownTaskId' => $rows[0]['ownTaskId'], 'action' => 'pair', 'taskId' => $this->classTask->id],
            ['ownTaskId' => $rows[1]['ownTaskId'], 'action' => 'pair', 'taskId' => $this->classTask->id],
        ],
        'a class task of another term' => fn (array $rows, Task $midterm) => [
            ['ownTaskId' => $rows[0]['ownTaskId'], 'action' => 'pair', 'taskId' => $midterm->id], $rows[1],
        ],
        'a class task added since that matches a kept one' => function (array $rows) {
            Task::factory()->create(['school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'title' => 'My Quiz']);

            return $rows;
        },
        'no outcomes at all' => fn () => null,
    ]);

    it('refuses another student\'s subject, and one from another semester', function (Closure $subject) {
        $own = $subject->call($this);

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => keepAll($own)])
            ->assertUnprocessable()
            ->assertJsonPath('errors.outcomes.0', ClassLinker::CHANGED);

        expect(Enrolment::find($own->id))->not->toBeNull()
            ->and($this->class->enrolments()->count())->toBe(0);
    })->with([
        'another student\'s' => fn () => ownSubject(User::factory()->create(), $this->subject),
        'another semester\'s' => function () {
            $own = ownSubject($this->student, $this->subject);
            $own->schoolClass->update(['semester' => 'second']);

            return $own;
        },
    ]);

    it('never shows the professor the student\'s scores', function () {
        $own = ownSubject($this->student, $this->subject);
        $match = ownTask($own, 'AT 1', 20, 18);
        $rows = keepAll($own);
        $rows[2] = ['ownTaskId' => $match->id, 'action' => 'pair', 'taskId' => $this->classTask->id];
        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => $rows])
            ->assertCreated();

        $this->actingAs($this->class->professor)->getJson("/api/classes/{$this->class->id}/students")
            ->assertOk()
            ->assertJsonPath('data.0.grades.prelim.AT.0.officialScore', null)
            ->assertJsonMissingPath('data.0.grades.prelim.AT.0.studentReportedScore')
            ->assertJsonMissingPath('data.0.grades.prelim.AT.1')
            ->assertDontSee('My quiz');
    });

    it('answers 404 and 409 as the preview does', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'NOPE1234'])
            ->assertNotFound();

        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])->assertCreated();
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertConflict();
    });

    it('is for students only', function () {
        $this->actingAs(User::factory()->parent()->create())
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertForbidden();
    });
});

describe('a link an administrator proposed', function () {
    beforeEach(function () {
        $this->own = ownSubject($this->student, $this->subject);
        $this->request = VerificationRequest::where('school_class_id', $this->own->school_class_id)->sole();
        $this->request->update(['status' => 'link_proposed', 'proposed_class_id' => $this->class->id]);
    });

    it('is linked when the student accepts', function () {
        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertOk()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz')
            ->assertJsonPath('data.verificationRequest.status', 'linked');

        expect($this->request->fresh()->school_class_id)->toBe($this->class->id)
            ->and(Enrolment::find($this->own->id))->toBeNull();
    });

    it('goes back to the waiting list when the student declines', function () {
        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/decline-link")
            ->assertOk()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.proposedClassId', null);

        expect(Enrolment::find($this->own->id))->not->toBeNull();
    });

    it('answers 409 when no link is proposed', function () {
        $this->request->update(['status' => 'pending', 'proposed_class_id' => null]);

        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertConflict()
            ->assertJsonPath('message', 'This link is no longer waiting for your answer.');
    });

    it('hides another student\'s request as 404', function () {
        $this->actingAs(User::factory()->create())
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertNotFound();
        expect($this->request->fresh()->status)->toBe('link_proposed');
    });
});

describe('after a link, each enrolment shows only its own request', function () {
    beforeEach(function () {
        $own = ownSubject($this->student, $this->subject);
        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id, 'outcomes' => keepAll($own)])
            ->assertCreated();
        $this->classmate = User::factory()->create();
        $this->actingAs($this->classmate)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertCreated();
    });

    it('gives a classmate who joined with the code no request', function () {
        $this->actingAs($this->classmate)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest', null);
        $enrolment = Enrolment::where('student_id', $this->classmate->id)->sole();
        $this->actingAs($this->classmate)->getJson("/api/enrolments/{$enrolment->id}")
            ->assertOk()
            ->assertJsonPath('data.verificationRequest', null);
    });

    it('keeps the linked student\'s own request', function () {
        $request = VerificationRequest::where('requested_by', $this->student->id)->sole();
        $this->actingAs($this->student)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest.id', $request->id)
            ->assertJsonPath('data.0.verificationRequest.status', 'linked');
    });

    it('gives each of two linked students their own request', function () {
        $second = User::factory()->create();
        $theirs = ownSubject($second, $this->subject);
        $this->actingAs($second)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $theirs->id, 'outcomes' => keepAll($theirs)])
            ->assertCreated();
        $request = VerificationRequest::where('requested_by', $second->id)->sole();

        $this->actingAs($second)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest.id', $request->id);
    });
});
