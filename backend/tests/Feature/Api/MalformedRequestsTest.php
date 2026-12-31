<?php

// No request can end in "Server Error" (spec/api.md §4): every field of every write
// gets values of the wrong kind, at every level of its body.

use App\Http\Middleware\CountTriesFirst;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\ScoreQuestion;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173')->withoutMiddleware(CountTriesFirst::class);
    $this->travelTo('2026-12-10 02:00:00');
    $this->student = User::factory()->create(['password' => 'Maroon#123']);
    $this->parent = User::factory()->parent()->create();
    $this->professor = User::factory()->professor()->create();
    $criteria = [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]];
    $rule = fn (User $owner) => ComputationRule::factory()->create([
        'user_id' => $owner->id, 'criteria' => $criteria, 'effective_multipliers' => ['AT' => 1],
    ]);
    $this->rule = $rule($this->professor);
    $this->ownRule = $rule($this->student);
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create([
        'computation_rule_id' => $this->rule->id,
        'attendance' => ['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6],
    ]);
    $this->class->forceFill(['join_code' => 'ABCD2345'])->save();
    $this->enrolment = Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);
    $this->own = Enrolment::factory()->create([
        'student_id' => $this->student->id,
        'school_class_id' => SchoolClass::factory()->create(['created_by' => $this->student->id, 'computation_rule_id' => $this->ownRule->id])->id,
    ]);
    $this->task = Task::factory()->create(['school_class_id' => $this->class->id, 'term' => 'prelim', 'criterion_key' => 'AT', 'max_score' => 20]);
    $this->question = ScoreQuestion::factory()->create(['task_id' => $this->task->id, 'enrolment_id' => $this->enrolment->id]);
    $this->session = $this->class->sessions()->create(['held_on' => '2026-12-01', 'term' => 'prelim']);
});

/**
 * The body with each value in it, at any depth, replaced in turn.
 *
 * @return Generator<string, array<mixed>>
 */
function bodiesWith(array $body, mixed $bad): Generator
{
    foreach ($body as $key => $value) {
        yield (string) $key => [...$body, $key => $bad];
        if (is_array($value)) {
            foreach (bodiesWith($value, $bad) as $path => $changed) {
                yield "$key.$path" => [...$body, $key => $changed];
            }
        }
    }
}

const WRITES = [
    'register' => [null, 'POST', '/api/register', ['name' => 'Ana', 'email' => 'ana@student.edu', 'password' => 'Maroon#123', 'passwordConfirmation' => 'Maroon#123', 'role' => 'student', 'isMinor' => true, 'parentEmail' => 'rosa@home.test', 'displayPreferences' => ['view' => 'simple']]],
    'consent' => ['student', 'POST', '/api/user/consent', ['isMinor' => true, 'parentEmail' => 'rosa@home.test', 'privacyAccepted' => true]],
    "a parent's answer" => [null, 'POST', '/api/consent/agree', ['token' => 'abc', 'name' => 'Rosa', 'relationship' => 'Mother', 'accepted' => true]],
    'sign in' => [null, 'POST', '/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123']],
    'password' => ['student', 'PUT', '/api/user/password', ['currentPassword' => 'Maroon#123', 'password' => 'Better#4567', 'passwordConfirmation' => 'Better#4567']],
    'delete the account' => ['parent', 'DELETE', '/api/user', ['password' => 'Wrong#123']],
    'profile' => ['student', 'PATCH', '/api/profile', ['name' => 'Ana', 'username' => 'ana', 'phone' => '1', 'studentNumber' => '2', 'program' => 'BSIT', 'yearLevel' => '2', 'programSection' => 'A', 'bio' => 'Hi', 'emailNotifications' => true, 'displayPreferences' => ['reading' => 'easier', 'view' => 'simple']]],
    'photo' => ['student', 'PUT', '/api/profile/photo', ['photo' => 'data:image/png;base64,AAAA']],
    'guardian' => ['student', 'POST', '/api/guardians', ['name' => 'Liza', 'relationship' => 'Mother', 'email' => 'liza@home.test', 'phone' => '1']],
    'parent link, code' => ['parent', 'POST', '/api/parent-links', ['relationship' => 'Mother', 'method' => 'code', 'code' => 'ABCD2345']],
    'parent link, details' => ['parent', 'POST', '/api/parent-links', ['relationship' => 'Mother', 'method' => 'details', 'studentNumber' => '2', 'name' => 'Ana', 'email' => 'ana@student.edu']],
    'own subject' => ['student', 'POST', '/api/enrolments', ['subjectCode' => 'IT1', 'subjectName' => 'IT', 'professorName' => 'P', 'programSection' => 'A', 'computationRuleId' => '{ownRule}']],
    'join' => ['student', 'POST', '/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => '{own}', 'outcomes' => [['ownTaskId' => 1, 'action' => 'pair', 'taskId' => 2]]]],
    'target' => ['student', 'PATCH', '/api/enrolments/{enrolment}', ['desiredFinalGrade' => 90]],
    'custom task' => ['student', 'POST', '/api/enrolments/{own}/tasks', ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz', 'maxScore' => 10, 'description' => 'x']],
    'own score' => ['student', 'PUT', '/api/enrolments/{enrolment}/scores/{task}', ['studentReportedScore' => '5']],
    'plan' => ['student', 'PATCH', '/api/enrolments/{enrolment}/terms/prelim', ['desiredFinalGrade' => 90, 'sandboxDesiredFinalGrade' => 90, 'criteria' => ['AT' => ['upcoming' => 1, 'expected' => 90]], 'draftScores' => ['{task}' => '5']]],
    'question' => ['student', 'POST', '/api/enrolments/{enrolment}/tasks/{task}/questions', ['details' => 'x', 'includeScore' => true, 'files' => [['name' => 'a.pdf', 'dataUrl' => 'data:application/pdf;base64,JVBERi0=']]]],
    'class' => ['professor', 'POST', '/api/classes', ['subjectCode' => 'IT1', 'subjectName' => 'IT', 'programSection' => 'A', 'semester' => 'first', 'academicYear' => '2026-2027', 'units' => 3, 'computationRuleId' => '{rule}', 'gradingPeriods' => 'three', 'schoolLevel' => 'college', 'courseOutcomes' => [['criterionKey' => 'AT', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70]], 'attendance' => ['absentWeight' => 1, 'lateWeight' => 1, 'consultAfter' => 3, 'dropAfter' => 6]]],
    'class settings' => ['professor', 'PATCH', '/api/classes/{class}', ['programSection' => 'A', 'computationRuleId' => '{rule}', 'courseOutcomes' => [['criterionKey' => 'AT', 'label' => 'CO1', 'passingMark' => 75, 'target' => 70]], 'updatedAt' => 'x']],
    'invitations' => ['professor', 'POST', '/api/classes/{class}/invitations', ['emails' => ['ana@student.edu']]],
    'class task' => ['professor', 'POST', '/api/classes/{class}/tasks', ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz', 'maxScore' => 10, 'description' => 'x']],
    'edit a task' => ['professor', 'PATCH', '/api/tasks/{task}', ['term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz', 'maxScore' => 10, 'description' => 'x', 'updatedAt' => 'x']],
    'official scores' => ['professor', 'PUT', '/api/classes/{class}/official-scores', ['entries' => [['taskId' => '{task}', 'enrolmentId' => '{enrolment}', 'officialScore' => '5', 'updatedAt' => null, 'reason' => 'x']]]],
    'class record' => ['professor', 'PUT', '/api/classes/{class}/record', ['tasks' => [['id' => null, 'key' => 'new', 'term' => 'prelim', 'criterionKey' => 'AT', 'title' => 'Quiz', 'description' => 'x', 'maxScore' => 10, 'updatedAt' => null]], 'deletedTasks' => [['id' => '{task}', 'updatedAt' => 'x']], 'deletedSessions' => [['id' => '{session}']], 'scores' => [['taskId' => 'new', 'enrolmentId' => '{enrolment}', 'officialScore' => '5', 'updatedAt' => null]], 'reason' => 'x', 'sessions' => [['key' => 's', 'term' => 'prelim', 'heldOn' => '2026-12-02']], 'marks' => [['sessionId' => 's', 'enrolmentId' => '{enrolment}', 'status' => 'present']]]],
    'session' => ['professor', 'POST', '/api/classes/{class}/sessions', ['heldOn' => '2026-12-03', 'term' => 'prelim']],
    'marks' => ['professor', 'PUT', '/api/class-sessions/{session}/marks', ['marks' => [['enrolmentId' => '{enrolment}', 'status' => 'present']]]],
    'reply' => ['professor', 'POST', '/api/score-questions/{question}/reply', ['reply' => 'x']],
    'release' => ['professor', 'POST', '/api/classes/{class}/grades/release', ['reviewUntil' => '2026-12-20']],
    'reopen' => ['professor', 'POST', '/api/classes/{class}/grades/reopen', ['reason' => 'x']],
    "a term's release" => ['professor', 'POST', '/api/classes/{class}/grades/prelim/release', ['reviewUntil' => '2026-12-20']],
    "a term's reopen" => ['professor', 'POST', '/api/classes/{class}/grades/prelim/reopen', ['reason' => 'x']],
    'new rule' => ['professor', 'POST', '/api/rules', ['ruleName' => 'R', 'tags' => ['Graduate'], 'schools' => ['S'], 'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]], 'effectiveMultipliers' => ['AT' => 1], 'settings' => ['conversion' => 'table', 'conversionBase' => null, 'conversionTable' => [['min' => 0, 'grade' => 5]], 'componentTotals' => false, 'emptyTasks' => 'skip', 'rounding' => 'none', 'passingGrade' => 75, 'gradeScale' => [['min' => 0, 'value' => '5']], 'descriptors' => [['min' => 0, 'label' => 'x']]]]],
    'edit a rule' => ['professor', 'PUT', '/api/rules/{rule}', ['ruleName' => 'R', 'tags' => [], 'schools' => [], 'criteria' => [['id' => 'AT', 'name' => 'AT', 'weight' => 1, 'children' => []]], 'effectiveMultipliers' => ['AT' => 1], 'settings' => null, 'updatedAt' => 'x']],
    'delete a rule' => ['professor', 'DELETE', '/api/rules/{rule}', ['replacementRuleId' => 1]],
];

it('never ends in "Server Error"', function (string $write) {
    [$as, $method, $path, $body] = WRITES[$write];
    $ids = ['{enrolment}' => $this->enrolment->id, '{own}' => $this->own->id, '{task}' => $this->task->id, '{class}' => $this->class->id,
        '{rule}' => $this->rule->id, '{ownRule}' => $this->ownRule->id, '{question}' => $this->question->id, '{session}' => $this->session->id];
    $path = strtr($path, $ids);
    $body = json_decode(preg_replace_callback('/"(\{\w+\})"(:?)/', fn ($m) => $m[2] === ':' ? "\"{$ids[$m[1]]}\":" : (string) $ids[$m[1]], json_encode($body)), true);
    if ($as !== null) {
        $this->actingAs($this->{$as});
    }

    $broken = [];
    $bad = [null, true, -1, 1.5, 99999999999999999, 1e300, '', "a\0b", '99999999999999999999', str_repeat('é', 3000), [], [[]], [['a' => ['b']]], ['x' => 'y']];
    foreach ([null, ...$bad] as $n => $value) {
        // The first round sends the whole body as it is, so a mistake in it shows.
        foreach ($n === 0 ? ['valid' => $body] : bodiesWith($body, $value) as $field => $changed) {
            $status = DB::transaction(function () use ($method, $path, $changed) {
                $status = $this->json($method, $path, $changed)->status();
                DB::rollBack();
                DB::beginTransaction();

                return $status;
            });
            if ($status >= 500) {
                $broken[] = "$field: ".mb_substr(json_encode($value), 0, 40);
            }
            // Refused for its owner or its record, it would never reach the checks.
            if ($n === 0) {
                expect($status)->toBeIn([200, 201, 204, 409, 422]);
            }
        }
    }
    expect($broken)->toBe([]);
})->with(array_keys(WRITES));

it('answers a record number too large to be one as it does any that isn\'t there', function () {
    $broken = [];
    foreach (Route::getRoutes() as $route) {
        if (! str_contains($route->uri(), '{') || ! str_starts_with($route->uri(), 'api/')) {
            continue;
        }
        foreach ([$this->student, $this->professor, $this->parent] as $user) {
            foreach (['99999999999999999999', '9223372036854775807', '0'] as $id) {
                $path = preg_replace('/\{\w+\}/', $id, $route->uri());
                $status = $this->actingAs($user)->json($route->methods()[0], $path)->status();
                if ($status >= 500) {
                    $broken[] = $route->methods()[0]." $path";
                }
            }
        }
    }
    expect(array_unique($broken))->toBe([]);
});

it('refuses values of the wrong kind in the address too', function (string $query) {
    expect($this->actingAs($this->student)->getJson("/api/enrolments?$query")->status())->toBe(422);
})->with(['semester[]=first', 'semester=%FF', 'semester=fir%00st', 'academicYear[a][b]=2026-2027', '%FF=1']);
