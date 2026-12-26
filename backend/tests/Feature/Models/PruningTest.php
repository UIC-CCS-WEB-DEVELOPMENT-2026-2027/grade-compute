<?php

use App\Models\AuditLog;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\ScoreQuestion;
use App\Models\ScoreQuestionFile;
use App\Models\StudentGuardian;
use App\Models\Subject;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->freezeTime();
});

function pruneUsers(): void
{
    test()->artisan('model:prune', ['--model' => [User::class]])->assertSuccessful();
}

test('students and parents deactivated two years ago or more are deleted', function () {
    $twoYearsAgo = now()->subYears(2);
    $student = User::factory()->deactivated($twoYearsAgo)->create();
    $parent = User::factory()->parent()->deactivated($twoYearsAgo->copy()->subMonth())->create();

    pruneUsers();

    expect(User::find($student->id))->toBeNull()
        ->and(User::find($parent->id))->toBeNull();
});

test('professors, and recent or active accounts are kept', function () {
    $longAgo = now()->subYears(3);
    $kept = new Collection([
        User::factory()->professor()->deactivated($longAgo)->create(),
        User::factory()->deactivated(now()->subYears(2)->addSecond())->create(),
        User::factory()->parent()->create(),
    ]);

    pruneUsers();

    expect(User::whereKey($kept->modelKeys())->count())->toBe($kept->count());
});

test('a pruned student is deleted with everything they own', function () {
    $student = User::factory()->deactivated(now()->subYears(2))->create();
    $profile = Profile::factory()->for($student)->create();

    // Their own class, with their own rule, subject, task, score, plan and request.
    $rule = ComputationRule::factory()->for($student, 'owner')->create();
    $subject = Subject::factory()->create(['created_by' => $student->id]);
    $ownClass = SchoolClass::factory()->create([
        'subject_id' => $subject->id,
        'created_by' => $student->id,
        'computation_rule_id' => $rule->id,
    ]);
    $ownEnrolment = Enrolment::factory()->create([
        'school_class_id' => $ownClass->id,
        'student_id' => $student->id,
    ]);
    $ownTask = Task::factory()->create([
        'school_class_id' => $ownClass->id,
        'enrolment_id' => $ownEnrolment->id,
        'created_by' => $student->id,
    ]);
    $ownScore = Score::factory()->create([
        'task_id' => $ownTask->id,
        'enrolment_id' => $ownEnrolment->id,
        'student_reported_score' => 15,
    ]);
    $plan = TermPlan::factory()->create(['enrolment_id' => $ownEnrolment->id]);
    $request = VerificationRequest::factory()->create(['school_class_id' => $ownClass->id]);

    // Their enrolment in a professor's class, with an official score that was changed.
    $professorClass = SchoolClass::factory()->forProfessor()->create();
    $professorTask = Task::factory()->create(['school_class_id' => $professorClass->id]);
    $enrolment = Enrolment::factory()->create([
        'school_class_id' => $professorClass->id,
        'student_id' => $student->id,
    ]);
    $score = Score::factory()->create([
        'task_id' => $professorTask->id,
        'enrolment_id' => $enrolment->id,
        'official_score' => 18,
    ]);
    $change = ScoreChange::factory()->create(['score_id' => $score->id]);

    // Their parent links, guardian details and link code.
    $link = ParentLink::factory()->approved()->create(['student_id' => $student->id]);
    $guardian = StudentGuardian::factory()->create(['student_id' => $student->id]);
    $code = ParentLinkCode::factory()->create(['student_id' => $student->id]);
    $entry = AuditLog::factory()->create(['subject_type' => 'user', 'subject_id' => $student->id]);

    pruneUsers();

    $gone = [
        [User::class, $student->id],
        [Profile::class, $profile->id],
        [ComputationRule::class, $rule->id],
        [SchoolClass::class, $ownClass->id],
        [Enrolment::class, $ownEnrolment->id],
        [Task::class, $ownTask->id],
        [Score::class, $ownScore->id],
        [TermPlan::class, $plan->id],
        [VerificationRequest::class, $request->id],
        [Enrolment::class, $enrolment->id],
        [Score::class, $score->id],
        [ScoreChange::class, $change->id],
        [ParentLink::class, $link->id],
        [StudentGuardian::class, $guardian->id],
        [ParentLinkCode::class, $code->id],
    ];
    foreach ($gone as [$model, $id]) {
        expect($model::find($id))->toBeNull("{$model} {$id} should be deleted");
    }

    // The shared subject, the professor's class and task, and the log entry stay.
    expect($subject->fresh()->created_by)->toBeNull()
        ->and(SchoolClass::find($professorClass->id))->not->toBeNull()
        ->and(Task::find($professorTask->id))->not->toBeNull()
        ->and(AuditLog::find($entry->id))->not->toBeNull()
        ->and(User::find($link->parent_id))->not->toBeNull();
});

test('a pruned parent is deleted with their links and profile', function () {
    $parent = User::factory()->parent()->deactivated(now()->subYears(2))->create();
    $profile = Profile::factory()->for($parent)->create();
    $link = ParentLink::factory()->approved()->create(['parent_id' => $parent->id]);

    pruneUsers();

    expect(Profile::find($profile->id))->toBeNull()
        ->and(ParentLink::find($link->id))->toBeNull()
        ->and(User::find($link->student_id))->not->toBeNull();
});

test('activity log entries two years old or more are deleted', function () {
    $old = AuditLog::factory()->create(['created_at' => now()->subYears(2)]);
    $older = AuditLog::factory()->create(['created_at' => now()->subYears(3)]);
    $recent = AuditLog::factory()->create(['created_at' => now()->subYears(2)->addSecond()]);

    $this->artisan('model:prune', ['--model' => [AuditLog::class]])->assertSuccessful();

    expect(AuditLog::find($old->id))->toBeNull()
        ->and(AuditLog::find($older->id))->toBeNull()
        ->and(AuditLog::find($recent->id))->not->toBeNull();
});

test('a blocked sign-in is deleted after 90 days', function () {
    $old = AuditLog::factory()->create(['action' => AuditLog::SIGN_IN_BLOCKED, 'created_at' => now()->subDays(90)]);
    $recent = AuditLog::factory()->create(['action' => AuditLog::SIGN_IN_BLOCKED, 'created_at' => now()->subDays(90)->addSecond()]);
    $other = AuditLog::factory()->create(['created_at' => now()->subDays(90)]);

    $this->artisan('model:prune', ['--model' => [AuditLog::class]])->assertSuccessful();

    expect(AuditLog::pluck('id')->all())->toBe([$recent->id, $other->id]);
});

test('evidence goes a year after the grades are final, or two years after it was sent', function () {
    $file = function (string $status, $finalizedAt, $sentAt) {
        $class = SchoolClass::factory()->forProfessor()->create();
        $class->forceFill(['grade_status' => $status, 'finalized_at' => $finalizedAt])->save();
        $question = ScoreQuestion::factory()->create(['task_id' => Task::factory()->create(['school_class_id' => $class->id])->id]);

        return ScoreQuestionFile::factory()->create(['score_question_id' => $question->id, 'created_at' => $sentAt])->id;
    };
    $gone = [
        $file('finalized', now()->subYear(), now()->subMonths(13)),
        $file('entering', null, now()->subYears(2)),
        $file('under_review', null, now()->subYears(3)),
    ];
    $kept = [
        $file('finalized', now()->subYear()->addSecond(), now()->subYears(3)),
        $file('entering', null, now()->subYears(2)->addSecond()),
    ];

    $this->artisan('model:prune')->assertSuccessful();

    expect(ScoreQuestionFile::pluck('id')->sort()->values()->all())->toBe($kept)
        ->and(ScoreQuestionFile::whereKey($gone)->exists())->toBeFalse()
        ->and(ScoreQuestion::count())->toBe(5);
});

test('model:prune finds both models by itself', function () {
    $student = User::factory()->deactivated(now()->subYears(2))->create();
    $entry = AuditLog::factory()->create(['created_at' => now()->subYears(2)]);

    $this->artisan('model:prune')->assertSuccessful();

    expect(User::find($student->id))->toBeNull()
        ->and(AuditLog::find($entry->id))->toBeNull();
});
