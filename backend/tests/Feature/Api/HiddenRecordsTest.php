<?php

// A record the caller can't see answers exactly as one that doesn't exist
// (spec/api.md §2), on every route that takes a record's id: the same status and
// the same words, so ids can't be tried out to learn what the app holds.

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\ScoreQuestion;
use App\Models\StudentGuardian;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

const MISSING = 999999;

/** One record of every kind a route can name, all in one professor's class. */
function recordsOf(User $professor, User $student): array
{
    $class = SchoolClass::factory()->forProfessor($professor)->create([
        'computation_rule_id' => ComputationRule::factory()->create(['user_id' => $professor->id])->id,
    ]);
    $enrolment = Enrolment::factory()->create(['school_class_id' => $class->id, 'student_id' => $student->id]);
    $task = Task::factory()->create(['school_class_id' => $class->id]);
    $question = ScoreQuestion::factory()->create(['enrolment_id' => $enrolment->id, 'task_id' => $task->id]);

    return [
        'class' => $class->id,
        'enrolment' => $enrolment->id,
        'task' => $task->id,
        'session' => $class->sessions()->create(['held_on' => '2026-11-10', 'term' => 'prelim'])->id,
        'question' => $question->id,
        'file' => $question->files()->create(['name' => 'a.png', 'type' => 'image/png', 'size' => 1, 'content' => 'x'])->id,
        'rule' => $class->computation_rule_id,
        'guardian' => StudentGuardian::factory()->create(['student_id' => $student->id])->id,
        'parentLink' => ParentLink::factory()->create(['student_id' => $student->id])->id,
        'student' => $student->id,
        'studentId' => $student->id,
        'invitation' => $class->invitations()->create(['email' => User::factory()->create()->email])->id,
    ];
}

it('answers the same for a hidden record as for a missing one', function (string $role) {
    $this->withHeader('Origin', 'http://localhost:5173')->withoutMiddleware(ThrottleRequests::class);
    config(['app.debug' => false]);
    $hidden = recordsOf(User::factory()->professor()->create(), User::factory()->create());
    $caller = User::factory()->create(['role' => $role]);
    $own = recordsOf(
        $role === 'professor' ? $caller : User::factory()->professor()->create(),
        $role === 'student' ? $caller : User::factory()->create(),
    );

    $checked = 0;
    $different = [];
    foreach (Route::getRoutes() as $route) {
        $names = array_values(array_diff($route->parameterNames(), ['term', 'code', 'id']));
        if ($names === [] || ! str_starts_with($route->uri(), 'api/')) {
            continue;
        }
        expect(array_diff($names, array_keys($hidden)))->toBe([]);
        $method = $route->methods()[0];
        // The last id is the one tried; the caller's own records come before it, and hidden ones.
        $last = array_pop($names);
        foreach ([$own, $hidden] as $before) {
            $answers = [];
            foreach (['hidden' => $hidden[$last], 'missing' => MISSING] as $kind => $id) {
                $path = strtr($route->uri(), ['{term}' => 'prelim', '{'.$last.'}' => $id]
                    + array_combine(array_map(fn ($name) => '{'.$name.'}', $names), array_map(fn ($name) => $before[$name], $names)));
                $answer = $this->actingAs($caller)->json($method, '/'.$path);
                $answers[$kind] = $answer->status().' '.$answer->getContent();
            }
            $checked++;
            if ($answers['hidden'] !== $answers['missing'] || preg_match('/^(403|404) /', $answers['hidden']) !== 1) {
                $different[$method.' '.$route->uri()] = $answers;
            }
        }
    }

    expect($different)->toBe([])->and($checked)->toBeGreaterThan(60);
})->with(['student', 'professor', 'parent']);

it('says the same for an address that does not exist', function () {
    config(['app.debug' => false]);
    $this->getJson('/api/no-such-thing')->assertNotFound()->assertExactJson(['message' => 'Not Found']);
    $this->actingAs(User::factory()->create())->getJson('/api/enrolments/'.MISSING)->assertNotFound()->assertExactJson(['message' => 'Not Found']);
});

it('keeps the messages that tell the user what to do', function () {
    $this->withHeader('Origin', 'http://localhost:5173')->actingAs(User::factory()->create())
        ->getJson('/api/classes/join/NOPE1234')->assertNotFound()
        ->assertJsonPath('message', "This code isn't valid. Ask your professor for a new one.");
});
