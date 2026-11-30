<?php

// Every role against every kind of record (T-JM-4; OWASP A01:2025, Broken Access
// Control). The expectations are SPEC.md §6's table, "Who may read and write
// what", with spec/api.md §2's two refusals: 404 for a record the user may not
// see, 403 for one they may see but not change.
//
// Each row gives one answer per account, in this order:
//   student A, student B, professor A, professor B, admin, parent A, parent B
// where A = allowed, 3 = refused with 403, 4 = refused with 404.
//
// The world: student A takes professor A's class and has a student-made class
// of their own. Parent A has an approved link to student A; parent B's link to
// student A is still pending. Student B and professor B have nothing to do
// with any of it.

use App\Models\AuditLog;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\StudentGuardian;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;

uses(RefreshDatabase::class);

const ACTORS = ['studentA', 'studentB', 'professorA', 'professorB', 'admin', 'parentA', 'parentB'];

beforeEach(function () {
    $w = [];
    $w['studentA'] = User::factory()->create();
    $w['studentB'] = User::factory()->create();
    $w['professorA'] = User::factory()->professor()->create();
    $w['professorB'] = User::factory()->professor()->create();
    $w['admin'] = User::factory()->admin()->create();
    $w['parentA'] = User::factory()->parent()->create();
    $w['parentB'] = User::factory()->parent()->create();

    $w['subject'] = Subject::factory()->create(['created_by' => $w['professorA']->id]);
    $w['templateRule'] = ComputationRule::factory()->template()->create();
    $w['studentRule'] = ComputationRule::factory()->create(['user_id' => $w['studentA']->id]);
    $w['professorRule'] = ComputationRule::factory()->create(['user_id' => $w['professorA']->id]);

    $w['professorClass'] = SchoolClass::factory()->create([
        'subject_id' => $w['subject']->id,
        'professor_id' => $w['professorA']->id,
        'professor_name' => null,
        'created_by' => $w['professorA']->id,
        'computation_rule_id' => $w['professorRule']->id,
        'status' => 'verified',
    ]);
    $w['ownClass'] = SchoolClass::factory()->create([
        'created_by' => $w['studentA']->id,
        'computation_rule_id' => $w['studentRule']->id,
    ]);
    $w['professorEnrolment'] = Enrolment::factory()->create([
        'school_class_id' => $w['professorClass']->id,
        'student_id' => $w['studentA']->id,
    ]);
    $w['ownEnrolment'] = Enrolment::factory()->create([
        'school_class_id' => $w['ownClass']->id,
        'student_id' => $w['studentA']->id,
    ]);

    $w['classTask'] = Task::factory()->create(['school_class_id' => $w['professorClass']->id]);
    $w['customTask'] = Task::factory()->create([
        'school_class_id' => $w['ownClass']->id,
        'enrolment_id' => $w['ownEnrolment']->id,
        'sequence_number' => null,
        'created_by' => $w['studentA']->id,
    ]);
    $score = Score::factory()->create([
        'task_id' => $w['classTask']->id,
        'enrolment_id' => $w['professorEnrolment']->id,
        'official_score' => 18,
        'official_scored_by' => $w['professorA']->id,
    ]);
    $w['scoreChange'] = ScoreChange::factory()->create([
        'score_id' => $score->id,
        'changed_by' => $w['professorA']->id,
    ]);

    $w['request'] = VerificationRequest::factory()->create(['school_class_id' => $w['ownClass']->id]);
    $w['approvedLink'] = ParentLink::factory()->approved()->create([
        'parent_id' => $w['parentA']->id,
        'student_id' => $w['studentA']->id,
    ]);
    ParentLink::factory()->create([
        'parent_id' => $w['parentB']->id,
        'student_id' => $w['studentA']->id,
        'status' => 'pending',
    ]);
    $w['guardian'] = StudentGuardian::factory()->create(['student_id' => $w['studentA']->id]);
    $w['linkCode'] = ParentLinkCode::factory()->create(['student_id' => $w['studentA']->id]);
    $w['profile'] = Profile::factory()->create(['user_id' => $w['studentA']->id]);
    $w['auditLog'] = AuditLog::factory()->create(['user_id' => $w['admin']->id]);

    $this->world = $w;
});

// [ability, record (a key of the world, or a model class for create and viewAny), answers]
dataset('policies', function () {
    $rows = [
        // Accounts: student A's own
        ['view', 'studentA', 'A4A4A44'],
        ['update', 'studentA', 'A434344'],
        ['manage', 'studentA', '3434A44'],
        ['viewAny', User::class, '3333A33'],
        ['view', 'profile', 'A444444'],
        ['update', 'profile', 'A444444'],
        // Guardian details
        ['create', StudentGuardian::class, 'AA33333'],
        ['view', 'guardian', 'A444444'],
        ['update', 'guardian', 'A444444'],
        ['delete', 'guardian', 'A444444'],
        // The subject catalogue
        ['view', 'subject', 'AAAAA44'],
        ['create', Subject::class, 'AAAAA33'],
        ['update', 'subject', '3333A44'],
        // Classes
        ['view', 'professorClass', 'A4A4A44'],
        ['update', 'professorClass', '34A4344'],
        ['delete', 'professorClass', '34A4344'],
        ['view', 'ownClass', 'A444A44'],
        ['update', 'ownClass', 'A444344'],
        ['delete', 'ownClass', 'A444344'],
        // Rules
        ['create', ComputationRule::class, 'AAAA333'],
        ['view', 'templateRule', 'AAAAA44'],
        ['update', 'templateRule', '3333344'],
        ['duplicate', 'templateRule', 'AAAA344'],
        ['view', 'studentRule', 'A444A44'],
        ['update', 'studentRule', 'A444344'],
        ['delete', 'studentRule', 'A444344'],
        ['duplicate', 'studentRule', 'A444344'],
        ['view', 'professorRule', 'A4A4A44'],
        ['update', 'professorRule', '34A4344'],
        ['duplicate', 'professorRule', 'A4A4344'],
        // Tasks
        ['view', 'classTask', 'A4A44A4'],
        ['update', 'classTask', '34A4434'],
        ['delete', 'classTask', '34A4434'],
        ['view', 'customTask', 'A444444'],
        ['update', 'customTask', 'A444444'],
        ['delete', 'customTask', 'A444444'],
        // Enrolments, with their scores, custom tasks, targets and plans
        ['view', 'professorEnrolment', 'A4A44A4'],
        ['update', 'professorEnrolment', 'A434434'],
        ['delete', 'professorEnrolment', 'A434434'],
        ['writeOfficialScores', 'professorEnrolment', '34A4434'],
        ['viewScoreChanges', 'professorEnrolment', 'A4A4434'],
        ['view', 'ownEnrolment', 'A444444'],
        ['update', 'ownEnrolment', 'A444444'],
        ['writeOfficialScores', 'ownEnrolment', '3444444'],
        ['view', 'scoreChange', 'A4A4444'],
        // Verification requests
        ['viewAny', VerificationRequest::class, '3333A33'],
        ['view', 'request', 'A444A44'],
        ['respondToLink', 'request', 'A444344'],
        ['decide', 'request', '3444A44'],
        // Parent links and codes
        ['create', ParentLink::class, '33333AA'],
        ['view', 'approvedLink', 'A444AA4'],
        ['delete', 'approvedLink', 'A444AA4'],
        ['respond', 'approvedLink', 'A444334'],
        ['decide', 'approvedLink', '3444A34'],
        ['create', ParentLinkCode::class, 'AA33333'],
        ['view', 'linkCode', 'A444444'],
        // The activity log
        ['viewAny', AuditLog::class, '3333A33'],
        ['view', 'auditLog', '4444A44'],
    ];

    foreach ($rows as [$ability, $record, $answers]) {
        foreach (ACTORS as $i => $actor) {
            $label = sprintf('%s %s by %s', $ability, class_basename($record), $actor);
            yield $label => [$ability, $record, $actor, $answers[$i]];
        }
    }
});

it('answers as SPEC.md §6 says', function (string $ability, string $record, string $actor, string $expected) {
    $target = class_exists($record) ? $record : $this->world[$record];
    $response = Gate::forUser($this->world[$actor])->inspect($ability, $target);

    $answer = match (true) {
        $response->allowed() => 'A',
        $response->status() === 404 => '4',
        default => '3',
    };

    expect($answer)->toBe($expected);
})->with('policies');

it('refuses with "You don\'t have access to this." for a visible record', function () {
    $response = Gate::forUser($this->world['studentA'])->inspect('update', $this->world['templateRule']);

    expect($response->message())->toBe("You don't have access to this.");
});
