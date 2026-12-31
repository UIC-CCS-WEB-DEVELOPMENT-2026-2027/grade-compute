<?php

// Leaving a professor's class, or being removed from it, keeps its records, and
// joining again brings them back (spec/features.md F4 and F5, spec/roles/professor.md
// §3 and §16, T-JM-161).

use App\Models\ClassSession;
use App\Models\ComputationRule;
use App\Models\DeletedStudentAccount;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Support\ClassMembership;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173')->withoutMiddleware(ThrottleRequests::class);
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Santos']);
    $this->rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]],
        'effective_multipliers' => ['AT' => 1],
    ]);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => $this->rule->id,
        'attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6],
    ]);
    $this->student = User::factory()->create(['name' => 'Ana Reyes', 'email' => 'ana@student.edu']);
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $this->class->id, 'student_id' => $this->student->id, 'desired_final_grade' => 92,
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
    $this->score = Score::factory()->create([
        'task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 18, 'student_reported_score' => 17,
    ]);
    ScoreChange::factory()->create([
        'score_id' => $this->score->id, 'old_score' => 15, 'new_score' => 18, 'changed_by' => $this->professor->id, 'reason' => 'Counted twice',
    ]);
    $this->question = ScoreQuestion::factory()->create(['enrolment_id' => $this->enrolment->id, 'task_id' => $this->task->id]);
    $this->custom = Task::factory()->create([
        'school_class_id' => $this->class->id, 'enrolment_id' => $this->enrolment->id, 'criterion_key' => 'AT', 'title' => 'My practice',
    ]);
    TermPlan::factory()->create(['enrolment_id' => $this->enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 91]);
    $this->session = $this->class->sessions()->create(['held_on' => '2026-11-20', 'term' => 'prelim']);
    $this->session->marks()->create(['enrolment_id' => $this->enrolment->id, 'status' => 'late']);
});

/** Ends the enrolment through the API, as this person would. */
function leaveAs(string $who): void
{
    $who === 'student'
        ? test()->actingAs(test()->student)->deleteJson('/api/enrolments/'.test()->enrolment->id)->assertNoContent()
        : test()->actingAs(test()->professor)
            ->deleteJson('/api/classes/'.test()->class->id.'/students/'.test()->student->id)->assertNoContent();
}

function joinWithCode()
{
    return test()->actingAs(test()->student)->postJson('/api/enrolments/join', ['joinCode' => test()->class->join_code]);
}

function classGet(string $path)
{
    return test()->actingAs(test()->professor)->getJson('/api/classes/'.test()->class->id.$path)->assertOk();
}

dataset('who ends it', ['the student leaves' => 'student', 'the professor removes them' => 'professor']);

it('shows the student and their parents nothing more of the class', function (string $who) {
    $parent = User::factory()->parent()->create();
    ParentLink::factory()->approved()->create(['parent_id' => $parent->id, 'student_id' => $this->student->id]);
    $file = $this->question->files()->create(['name' => 'a.png', 'type' => 'image/png', 'size' => 1, 'content' => 'x']);

    leaveAs($who);

    $this->actingAs($this->student)->getJson('/api/enrolments')->assertJsonCount(0, 'data');
    foreach (['', '/score-changes', '/attendance', '/questions'] as $path) {
        $this->getJson("/api/enrolments/{$this->enrolment->id}$path")->assertNotFound();
    }
    $this->putJson("/api/enrolments/{$this->enrolment->id}/scores/{$this->task->id}", ['score' => 5])->assertNotFound();
    $this->postJson("/api/enrolments/{$this->enrolment->id}/tasks", [])->assertNotFound();
    $this->deleteJson("/api/enrolments/{$this->enrolment->id}")->assertNotFound();
    $this->getJson("/api/score-question-files/{$file->id}")->assertNotFound();
    expect($this->getJson('/api/user/export')->assertOk()->json('enrolments'))->toBe([]);
    $this->actingAs($parent)->getJson("/api/parent/students/{$this->student->id}/enrolments")->assertOk()->assertJsonCount(0, 'data');
})->with('who ends it');

it("keeps the records for the class's professor", function (string $who) {
    leaveAs($who);

    classGet('/former-students')
        ->assertJsonCount(1, 'data.students')->assertJsonPath('data.deletedAccounts', [])
        ->assertJsonPath('data.students.0.name', 'Ana Reyes')
        ->assertJsonPath('data.students.0.endedAt', now()->startOfSecond()->toJSON())
        ->assertJsonPath('data.students.0.endedBy', $who)
        ->assertJsonPath('data.students.0.grades.prelim.AT.0.officialScore', 18)
        ->assertJsonCount(1, 'data.students.0.grades.prelim.AT')
        ->assertJsonPath('data.students.0.scoreChanges.0.taskTitle', 'Quiz 1')
        ->assertJsonPath('data.students.0.scoreChanges.0.oldScore', 15)
        ->assertJsonPath('data.students.0.scoreChanges.0.changedBy', 'Prof. Santos')
        ->assertJsonPath('data.students.0.attendance', [['heldOn' => '2026-11-20', 'term' => 'prelim', 'status' => 'late']]);
    expect(classGet('/former-students')->getContent())->not->toContain('My practice')->not->toContain('tudentReportedScore');

    $this->actingAs(User::factory()->professor()->create())->getJson("/api/classes/{$this->class->id}/former-students")->assertNotFound();
    $this->postJson("/api/classes/{$this->class->id}/former-students/{$this->student->id}/allow")->assertNotFound();
})->with('who ends it');

it('counts a former student nowhere else', function (string $who) {
    $second = Enrolment::factory()->create(['school_class_id' => $this->class->id]);
    leaveAs($who);

    classGet('/students')->assertJsonCount(1, 'data');
    classGet('')->assertJsonPath('data.studentCount', 1)->assertJsonPath('data.officialScoreCount', 0);
    classGet('/grades')->assertJsonPath('data.missingScores.0.count', 1)
        ->assertJsonPath('data.unacknowledgedQuestions', 0)->assertJsonPath('data.unansweredQuestions', 0);
    classGet('/score-changes')->assertJsonCount(0, 'data');
    expect((array) classGet('/attendance')->json('data.0.marks'))->toBe([])
        ->and($this->class->students()->pluck('users.id')->all())->toBe([$second->student_id]);

    // Nothing can be written for them.
    $entry = ['taskId' => $this->task->id, 'enrolmentId' => $this->enrolment->id, 'officialScore' => '19', 'updatedAt' => null];
    $this->putJson("/api/classes/{$this->class->id}/official-scores", ['entries' => [$entry]])->assertUnprocessable();
    $this->putJson("/api/classes/{$this->class->id}/record", ['tasks' => [], 'scores' => [$entry]])->assertUnprocessable();
    $this->putJson('/api/class-sessions/'.ClassSession::sole()->id.'/marks', [
        'marks' => [['enrolmentId' => $this->enrolment->id, 'status' => 'absent']],
    ])->assertUnprocessable();
    expect($this->score->fresh()->official_score)->toBe(18);

    // The open question doesn't hold up the class.
    foreach ($this->class->terms() as $term) {
        $this->postJson("/api/classes/{$this->class->id}/grades/$term/release")->assertOk();
        $this->postJson("/api/classes/{$this->class->id}/grades/$term/finalize")->assertOk();
    }
})->with('who ends it');

it("keeps their questions on the professor's list, but unanswered", function () {
    leaveAs('student');

    classGet('/questions')->assertJsonCount(1, 'data')->assertJsonPath('data.0.studentName', 'Ana Reyes');
    foreach (['acknowledge' => [], 'reply' => ['reply' => 'It is right.']] as $answer => $body) {
        $this->postJson("/api/score-questions/{$this->question->id}/$answer", $body)
            ->assertForbidden()->assertJsonPath('message', 'This student is no longer in this class.');
    }
    expect($this->question->fresh()->acknowledged_at)->toBeNull();

    joinWithCode()->assertCreated();
    $this->actingAs($this->professor)->postJson("/api/score-questions/{$this->question->id}/reply", ['reply' => 'It is right.'])->assertOk();
});

it('brings everything back when the student joins again', function () {
    leaveAs('student');
    $this->travel(3)->days();

    $this->getJson("/api/classes/join/{$this->class->join_code}")->assertOk()->assertJsonPath('data.wasInClass', true);
    joinWithCode()->assertCreated()
        ->assertJsonPath('data.id', $this->enrolment->id)
        ->assertJsonPath('data.grades.prelim.AT.0.officialScore', 18)
        ->assertJsonPath('data.grades.prelim.AT.0.studentReportedScore', 17)
        ->assertJsonCount(2, 'data.grades.prelim.AT');

    $back = Enrolment::sole();
    expect($back->desired_final_grade)->toEqual('92.00')->and($back->ended_by)->toBeNull()
        ->and($back->termPlans()->sole()->desired_final_grade)->toEqual('91.00');
    classGet('/former-students')->assertJsonCount(0, 'data.students');
    classGet('/score-changes')->assertJsonCount(1, 'data');
    expect(classGet('/attendance')->json('data.0.marks'))->toBe([$this->enrolment->id => 'late']);
    $this->actingAs($this->student)->getJson("/api/enrolments/{$this->enrolment->id}/questions")->assertJsonCount(1, 'data');
});

it('lets the maximum go below the score of a student who left, and clears it when they join again', function (string $save, string $who) {
    leaveAs($who);
    $class = $this->class;
    $kept = Task::factory()->create(['school_class_id' => $class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 2', 'max_score' => 10]);
    $keptScore = Score::factory()->create(['task_id' => $kept->id, 'enrolment_id' => $this->enrolment->id, 'official_score' => 10]);
    $task = ['title' => 'Quiz 1', 'maxScore' => 15, 'updatedAt' => $this->task->fresh()->updated_at->toJSON()];

    $this->actingAs($this->professor);
    $save === 'task'
        ? $this->patchJson("/api/tasks/{$this->task->id}", $task)->assertOk()
        : $this->putJson("/api/classes/{$class->id}/record", ['tasks' => [['id' => $this->task->id, 'key' => null, 'term' => 'prelim', 'criterionKey' => 'AT', ...$task]], 'scores' => []])->assertOk();
    expect($this->task->fresh()->max_score)->toBe(15)->and($this->score->fresh()->official_score)->toBe(18);
    classGet('/former-students')->assertJsonPath('data.students.0.grades.prelim.AT.0.officialScore', 18);

    if ($who === 'professor') {
        $this->postJson("/api/classes/{$class->id}/former-students/{$this->student->id}/allow")->assertOk();
    }
    joinWithCode()->assertCreated()->assertJsonPath('data.grades.prelim.AT.0.officialScore', null);

    $change = $this->score->scoreChanges()->latest('id')->first();
    expect($this->score->fresh()->only(['official_score', 'official_scored_at', 'official_scored_by', 'student_reported_score']))
        ->toBe(['official_score' => null, 'official_scored_at' => null, 'official_scored_by' => null, 'student_reported_score' => 17])
        ->and($change->only(['old_score', 'new_score', 'changed_by', 'reason']))
        ->toBe(['old_score' => 18, 'new_score' => null, 'changed_by' => $this->professor->id, 'reason' => 'The maximum was lowered to 15.'])
        ->and($keptScore->fresh()->official_score)->toBe(10)
        ->and($keptScore->scoreChanges()->count())->toBe(0);
})->with(['task', 'record'])->with(['student', 'professor']);

it('still refuses a maximum below the score of a student in the class', function () {
    $this->actingAs($this->professor)->patchJson("/api/tasks/{$this->task->id}", ['maxScore' => 15, 'updatedAt' => $this->task->fresh()->updated_at->toJSON()])
        ->assertUnprocessable()->assertJsonPath('errors.maxScore.0', 'Some scores are higher than this maximum.');
});

it('lets a removed student back only once the professor allows it, or invites them', function (string $how) {
    leaveAs('professor');
    $message = 'Your professor removed you from this class. Ask them to let you back in.';
    joinWithCode()->assertForbidden()->assertJsonPath('message', $message);
    $this->getJson("/api/classes/join/{$this->class->join_code}")->assertForbidden()->assertJsonPath('message', $message);

    if ($how === 'allowed') {
        $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/former-students/{$this->student->id}/allow")
            ->assertOk()->assertJsonPath('data.endedBy', 'allowed')->assertJsonPath('data.scoreChanges.0.newScore', 18);
        expect($this->class->enrolments()->count())->toBe(0);
        joinWithCode()->assertCreated()->assertJsonPath('data.id', $this->enrolment->id);
    } else {
        $invitation = $this->class->invitations()->create(['email' => 'ana@student.edu']);
        $this->getJson("/api/invitations/{$invitation->id}")->assertOk()->assertJsonPath('data.wasInClass', true);
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertCreated()->assertJsonPath('data.id', $this->enrolment->id);
    }
})->with(['allowed', 'invited']);

it("can't allow back a student who is in the class or never was", function () {
    foreach ([$this->student->id, User::factory()->create()->id] as $id) {
        $this->actingAs($this->professor)->postJson("/api/classes/{$this->class->id}/former-students/$id/allow")->assertNotFound();
    }
});

it('replaces the older scores and targets with those of a subject linked while joining again', function () {
    leaveAs('student');
    $own = SchoolClass::factory()->create([
        'subject_id' => $this->class->subject_id, 'created_by' => $this->student->id, 'computation_rule_id' => $this->rule->id,
        'semester' => $this->class->semester, 'academic_year' => $this->class->academic_year,
    ]);
    $enrolment = Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id, 'desired_final_grade' => 80]);
    $quiz = Task::factory()->create([
        'school_class_id' => $own->id, 'enrolment_id' => $enrolment->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'title' => 'Quiz 1', 'max_score' => 20,
    ]);
    Score::factory()->create(['task_id' => $quiz->id, 'enrolment_id' => $enrolment->id, 'student_reported_score' => 12]);
    TermPlan::factory()->create(['enrolment_id' => $enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 77]);

    joinWithCode()->assertUnprocessable()->assertJsonValidationErrors('linkEnrolmentId');
    $this->postJson('/api/enrolments/join', [
        'joinCode' => $this->class->join_code, 'linkEnrolmentId' => $enrolment->id,
        'outcomes' => [['ownTaskId' => $quiz->id, 'action' => 'pair', 'taskId' => $this->task->id]],
    ])->assertCreated()->assertJsonPath('data.id', $this->enrolment->id);

    $back = Enrolment::sole();
    expect($back->desired_final_grade)->toEqual('80.00')
        ->and($back->termPlans()->sole()->desired_final_grade)->toEqual('77.00')
        ->and($this->score->fresh()->student_reported_score)->toBe(12)
        ->and($this->score->fresh()->official_score)->toBe(18)
        ->and(Score::where('task_id', $this->task->id)->count())->toBe(1);
});

it("can't be left once its semester has passed or its grades are finalized", function (array $columns) {
    $this->class->forceFill($columns)->save();
    $this->actingAs($this->student)->deleteJson("/api/enrolments/{$this->enrolment->id}")->assertForbidden();
    expect($this->enrolment->fresh()->hasEnded())->toBeFalse();
})->with([
    'finalized' => [['grade_status' => 'finalized']],
    'a past semester' => [['semester' => 'first', 'academic_year' => '2025-2026']],
]);

it('still deletes the student\'s own subject', function () {
    $own = SchoolClass::factory()->create(['created_by' => $this->student->id]);
    $enrolment = Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id]);
    $this->actingAs($this->student)->deleteJson("/api/enrolments/{$enrolment->id}")->assertNoContent();
    expect(Enrolment::withEnded()->find($enrolment->id))->toBeNull()->and(SchoolClass::find($own->id))->toBeNull();
});

it('can delete a class whose students all left, with their records', function () {
    leaveAs('student');
    $this->actingAs($this->professor)->deleteJson("/api/classes/{$this->class->id}")->assertNoContent();
    expect(Enrolment::withEnded()->count())->toBe(0)->and(Score::count())->toBe(0);
});

it('tells the professor a student deleted their account, without the name', function (bool $hadLeft) {
    $own = SchoolClass::factory()->create(['created_by' => $this->student->id]);
    Enrolment::factory()->create(['school_class_id' => $own->id, 'student_id' => $this->student->id]);
    $this->class->forceFill(['grade_status' => $hadLeft ? 'entering' : 'finalized'])->save();
    if ($hadLeft) {
        ClassMembership::end($this->enrolment, 'student');
    }

    $this->actingAs($this->student)->deleteJson('/api/user', ['password' => 'password'])->assertNoContent();

    expect(Enrolment::withEnded()->count())->toBe(0)->and(Score::count())->toBe(0)
        ->and(DeletedStudentAccount::sole()->school_class_id)->toBe($this->class->id);
    $answer = classGet('/former-students')->assertJsonPath('data.students', [])
        ->assertJsonPath('data.deletedAccounts', [now()->startOfSecond()->toJSON()]);
    expect($answer->getContent())->not->toContain('Ana');
})->with(['still in the class' => false, 'had left' => true]);

it('deletes an old account with everything, or changes nothing', function () {
    $own = SchoolClass::factory()->create(['created_by' => $this->student->id]);
    User::deleting(fn () => throw new RuntimeException('The database stopped.'));

    expect(fn () => $this->student->deleteWithRecords())->toThrow(RuntimeException::class);
    expect($own->fresh())->not->toBeNull()->and(DeletedStudentAccount::count())->toBe(0);
});
