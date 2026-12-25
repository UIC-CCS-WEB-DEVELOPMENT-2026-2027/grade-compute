<?php

// How large a request can be, and who can read the answers (spec/api.md §1, §4).

use App\Http\Middleware\LimitRequestSize;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->professor = User::factory()->professor()->create();
    $this->class = SchoolClass::factory()->forProfessor($this->professor)->create();
});

/** Sends this text as a JSON body, without reading it first. */
function sendJson(string $method, string $path, string $json, array $server = [])
{
    return test()->call($method, $path, server: [
        'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
        'HTTP_ORIGIN' => 'http://localhost:5173', 'CONTENT_LENGTH' => strlen($json), ...$server,
    ], content: $json);
}

describe('the size of a request', function () {
    it('is at most 5 MB', function () {
        $this->actingAs($this->professor);
        $body = fn (int $bytes) => str_pad('{"name":"Prof. Cruz"', $bytes - 1).'}';

        sendJson('PATCH', '/api/profile', $body(LimitRequestSize::MAX_BYTES))->assertOk();
        sendJson('PATCH', '/api/profile', $body(LimitRequestSize::MAX_BYTES + 1))
            ->assertStatus(413)
            ->assertJsonPath('message', 'This is too large to send. Send less at once.');
    });

    it('is taken from its header when PHP left the body out, and from the body when there is no header', function () {
        sendJson('PATCH', '/api/profile', '', ['CONTENT_LENGTH' => 9_000_000])->assertStatus(413);
        sendJson('PATCH', '/api/profile', str_repeat(' ', LimitRequestSize::MAX_BYTES + 1), ['CONTENT_LENGTH' => ''])->assertStatus(413);
    });

    it('also counts its values, which take far more memory than bytes', function (string $item) {
        $this->actingAs($this->professor);

        sendJson('PUT', "/api/classes/{$this->class->id}/record", '{"tasks":['.implode(',', array_fill(0, 200_000, $item)).']}')
            ->assertStatus(413);
        // Asked before Laravel reads the body, which is what would take the memory, and
        // without reading more of a huge one than shows its size.
        expect(file_get_contents(public_path('index.php')))
            ->toMatch('/php:\/\/input\', length: LimitRequestSize::MAX_BYTES \+ 1\).*LimitRequestSize::tooLarge\(.*Request::capture\(\)/s');
    })->with(['0', '[]', '{"a":{}}']);
});

describe('a list longer than its endpoint allows', function () {
    it('is refused before its items are checked', function (string $method, string $path, string $field, array $rest, ?string $message = null) {
        $this->actingAs($this->professor);
        $path = str_replace('{class}', $this->class->id, $path);
        $body = json_encode([...$rest, $field => array_fill(0, 45_000, (object) [])]);
        $before = memory_get_usage();
        memory_reset_peak_usage();

        $response = sendJson($method, $path, $body)->assertUnprocessable();
        expect(array_keys($response->json('errors')))->toBe([$field])
            ->and(memory_get_peak_usage() - $before)->toBeLessThan(64 * 1024 * 1024);
        if ($message !== null) {
            $response->assertJsonPath("errors.$field.0", $message);
        }
    })->with([
        'the scores of a class record' => ['PUT', '/api/classes/{class}/record', 'scores', ['tasks' => []], "There are more scores than this class's sheet holds."],
        'the tasks of a class record' => ['PUT', '/api/classes/{class}/record', 'tasks', ['scores' => []]],
        'official scores' => ['PUT', '/api/classes/{class}/official-scores', 'entries', []],
        'invitations' => ['POST', '/api/classes/{class}/invitations', 'emails', [], 'Send 100 emails or fewer at a time.'],
        'the outcomes of a class' => ['PATCH', '/api/classes/{class}', 'courseOutcomes', ['updatedAt' => 'x']],
        'the schools of a rule' => ['POST', '/api/rules', 'schools', ['ruleName' => 'R', 'tags' => [], 'criteria' => [1], 'effectiveMultipliers' => [1]], 'Add 20 schools or fewer.'],
    ]);

    it('is refused for the marks of a session too', function () {
        $session = $this->class->sessions()->create(['held_on' => '2026-12-01', 'term' => 'prelim']);

        $response = $this->actingAs($this->professor)->putJson("/api/class-sessions/$session->id/marks", ['marks' => array_fill(0, 501, [])])
            ->assertUnprocessable();
        expect(array_keys($response->json('errors')))->toBe(['marks']);
    });

    it('is refused for the draft scores of a plan', function () {
        $student = User::factory()->create();
        $enrolment = Enrolment::factory()->create(['student_id' => $student->id, 'school_class_id' => $this->class->id]);

        $response = $this->actingAs($student)
            ->patchJson("/api/enrolments/$enrolment->id/terms/prelim", ['draftScores' => array_fill(0, 45_000, '5')])
            ->assertUnprocessable()
            ->assertJsonPath('errors.draftScores.0', "Draft scores are only for this subject's tasks.");
        expect($response->json('errors'))->toHaveCount(1);
    });
});

it('keeps only the leaves of the class\'s rule in a sandbox plan', function () {
    $student = User::factory()->create();
    $rule = ComputationRule::factory()->create([
        'user_id' => $this->professor->id,
        'criteria' => [['id' => 'CS', 'name' => 'CS', 'weight' => 1, 'children' => [
            ['id' => 'quiz', 'name' => 'Quiz', 'weight' => 0.5, 'children' => []],
            ['id' => 'lab', 'name' => 'Lab', 'weight' => 0.5, 'children' => []],
        ]]],
        'effective_multipliers' => ['quiz' => 0.5, 'lab' => 0.5],
    ]);
    $this->class->update(['computation_rule_id' => $rule->id]);
    $enrolment = Enrolment::factory()->create(['student_id' => $student->id, 'school_class_id' => $this->class->id]);
    $enrolment->termPlans()->create(['term' => 'prelim', 'criteria' => ['old' => ['upcoming' => 1], 'lab' => ['upcoming' => 2]]]);

    $this->actingAs($student)->patchJson("/api/enrolments/$enrolment->id/terms/prelim", ['criteria' => [
        'quiz' => ['upcoming' => 3, 'expected' => 80, 'note' => 'extra'],
        'CS' => ['upcoming' => 1],
        'nothing' => ['upcoming' => 1],
        '__proto__' => 'x',
    ]])->assertOk()
        ->assertJsonPath('data.criteria', ['lab' => ['upcoming' => 2], 'quiz' => ['upcoming' => 3, 'expected' => 80]]);
});

describe('text that can\'t be read', function () {
    it('is a 422 under its field', function () {
        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => "Maroon\0#123"])
            ->assertUnprocessable()
            ->assertJsonPath('errors.password.0', "This text can't be read. Type it again.");
        $this->actingAs($this->professor)->call('PATCH', '/api/profile', ['name' => "Cruz\xFF"], server: ['HTTP_ACCEPT' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.name.0', "This text can't be read. Type it again.");
    });

    it('is a 422 for a body that isn\'t JSON', function (string $body) {
        $this->actingAs($this->professor);

        sendJson('PATCH', '/api/profile', $body)->assertUnprocessable()
            ->assertJsonPath('errors.body.0', "This request can't be read.");
    })->with(['cut short' => '{"name":"Cr', 'not UTF-8' => "{\"name\":\"\xFF\"}"]);
});

it('lets no other site read an answer', function (string $origin) {
    $this->withHeader('Origin', $origin)->getJson('/api/user')->assertHeaderMissing('Access-Control-Allow-Origin');
    $this->withHeaders(['Origin' => $origin, 'Access-Control-Request-Method' => 'POST'])
        ->options('/api/login')
        ->assertHeaderMissing('Access-Control-Allow-Origin')
        ->assertHeaderMissing('Access-Control-Allow-Methods');
})->with(['http://elsewhere.test', 'http://localhost:5173', 'null']);
