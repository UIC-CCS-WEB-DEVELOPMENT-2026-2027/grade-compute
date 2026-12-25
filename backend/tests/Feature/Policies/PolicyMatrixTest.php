<?php

// Every role against every kind of record (T-JM-4; OWASP A01:2025, Broken Access
// Control). The expectations are SPEC.md §6's table, "Who may read and write
// what", with spec/api.md §2's two refusals: 404 for a record the user may not
// see, 403 for one they may see but not change.
//
// Each row gives one answer per account, in this order:
//   student A, student B, professor A, professor B, parent A, parent B
// where A = allowed, 3 = refused with 403, 4 = refused with 404.
//
// The world: student A takes professor A's class and has a student-made class
// of their own. Parent A has an approved link to student A; parent B's link to
// student A still waits for them. Student B and professor B have nothing to do
// with any of it.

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
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;

uses(RefreshDatabase::class);

const ACTORS = ['studentA', 'studentB', 'professorA', 'professorB', 'parentA', 'parentB'];

beforeEach(function () {
    $w = [];
    $w['studentA'] = User::factory()->create();
    $w['studentB'] = User::factory()->create();
    $w['professorA'] = User::factory()->professor()->create();
    $w['professorB'] = User::factory()->professor()->create();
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

    $w['question'] = ScoreQuestion::factory()->create([
        'task_id' => $w['classTask']->id,
        'enrolment_id' => $w['professorEnrolment']->id,
    ]);
    $w['questionFile'] = ScoreQuestionFile::factory()->create(['score_question_id' => $w['question']->id]);

    $w['approvedLink'] = ParentLink::factory()->approved()->create([
        'parent_id' => $w['parentA']->id,
        'student_id' => $w['studentA']->id,
    ]);
    $w['declinedLink'] = ParentLink::factory()->declined()->create([
        'parent_id' => $w['parentA']->id,
        'student_id' => $w['studentB']->id,
    ]);
    ParentLink::factory()->create([
        'parent_id' => $w['parentB']->id,
        'student_id' => $w['studentA']->id,
        'status' => 'waiting_for_student',
    ]);
    $w['guardian'] = StudentGuardian::factory()->create(['student_id' => $w['studentA']->id]);
    $w['linkCode'] = ParentLinkCode::factory()->create(['student_id' => $w['studentA']->id]);
    $w['profile'] = Profile::factory()->create(['user_id' => $w['studentA']->id]);

    $this->world = $w;
});

// [ability, record (a key of the world, or a model class for create and viewAny), answers]
dataset('policies', function () {
    $rows = [
        // Accounts: student A's own
        ['view', 'studentA', 'A4A444'],
        ['update', 'studentA', 'A43444'],
        ['view', 'profile', 'A44444'],
        ['update', 'profile', 'A44444'],
        // Guardian details
        ['create', StudentGuardian::class, 'AA3333'],
        ['view', 'guardian', 'A44444'],
        ['update', 'guardian', 'A44444'],
        ['delete', 'guardian', 'A44444'],
        // The subject catalogue
        ['view', 'subject', 'AAAA44'],
        ['create', Subject::class, 'AAAA33'],
        // Classes
        ['view', 'professorClass', 'A4A444'],
        ['update', 'professorClass', '34A444'],
        ['delete', 'professorClass', '34A444'],
        ['view', 'ownClass', 'A44444'],
        ['update', 'ownClass', 'A44444'],
        ['delete', 'ownClass', 'A44444'],
        // Rules
        ['create', ComputationRule::class, 'AAAA33'],
        ['view', 'templateRule', 'AAAA44'],
        ['update', 'templateRule', '333344'],
        ['duplicate', 'templateRule', 'AAAA44'],
        ['view', 'studentRule', 'A44444'],
        ['update', 'studentRule', 'A44444'],
        ['delete', 'studentRule', 'A44444'],
        ['duplicate', 'studentRule', 'A44444'],
        ['view', 'professorRule', 'A4A444'],
        ['update', 'professorRule', '34A444'],
        ['duplicate', 'professorRule', 'A4A444'],
        // Tasks
        ['view', 'classTask', 'A4A4A4'],
        ['update', 'classTask', '34A434'],
        ['delete', 'classTask', '34A434'],
        ['view', 'customTask', 'A44444'],
        ['update', 'customTask', 'A44444'],
        ['delete', 'customTask', 'A44444'],
        // Enrolments, with their scores, custom tasks, targets and plans
        ['view', 'professorEnrolment', 'A4A4A4'],
        ['update', 'professorEnrolment', 'A43434'],
        ['delete', 'professorEnrolment', 'A43434'],
        ['writeOfficialScores', 'professorEnrolment', '34A434'],
        ['viewScoreChanges', 'professorEnrolment', 'A4A434'],
        ['view', 'ownEnrolment', 'A44444'],
        ['update', 'ownEnrolment', 'A44444'],
        ['writeOfficialScores', 'ownEnrolment', '344444'],
        ['view', 'scoreChange', 'A4A444'],
        // Questions about a score, and their files
        ['view', 'question', 'A4A444'],
        ['respond', 'question', '34A444'],
        ['view', 'questionFile', 'A4A444'],
        // Parent links and codes
        ['create', ParentLink::class, '3333AA'],
        ['view', 'approvedLink', 'A444A4'],
        ['delete', 'approvedLink', 'A444A4'],
        ['respond', 'approvedLink', 'A44434'],
        ['view', 'declinedLink', '4A44A4'],
        ['delete', 'declinedLink', '434434'],
        ['create', ParentLinkCode::class, 'AA3333'],
        ['view', 'linkCode', 'A44444'],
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
