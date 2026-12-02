<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\SaveClassRecordRequest;
use App\Http\Resources\ClassTaskResource;
use App\Models\AttendanceMark;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\OfficialScores;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * The class record's one save (spec/api.md §5.6, spec/roles/professor.md §5,
 * T-JM-86): new and changed tasks and official scores, and with attendance on
 * new sessions and marks (T-JM-87), all in one transaction or none. A task or score saved elsewhere since the record loaded stops the
 * save (409, with each as it is now); each change to a saved score is recorded
 * with the professor's reason. Students see a saved score at once, locked.
 */
class ClassRecordController extends Controller
{
    /**
     * The new sessions, each on its term (T-JM-87), then the marks, whose
     * session may be a new one's key; a null status clears a mark.
     *
     * @param  list<array{key: string, term: string, heldOn: string}>  $sessions
     * @param  list<array{sessionId: int|string, enrolmentId: int, status: string|null}>  $marks
     * @return array{0: list<array<string, mixed>>, 1: list<array<string, mixed>>}
     */
    private static function attendance(SchoolClass $class, array $sessions, array $marks): array
    {
        $saved = [];
        $ids = [];
        foreach ($sessions as $session) {
            $created = $class->sessions()->create(['held_on' => $session['heldOn'], 'term' => $session['term']]);
            $ids[$session['key']] = $created->id;
            $saved[] = [...AttendanceController::session($created->load('marks')), 'key' => $session['key']];
        }
        $answered = [];
        foreach ($marks as $mark) {
            $sessionId = is_int($mark['sessionId']) ? $mark['sessionId'] : $ids[$mark['sessionId']];
            $query = AttendanceMark::where('class_session_id', $sessionId)->where('enrolment_id', $mark['enrolmentId']);
            if ($mark['status'] === null) {
                $query->delete();
            } else {
                AttendanceMark::updateOrCreate(
                    ['class_session_id' => $sessionId, 'enrolment_id' => $mark['enrolmentId']],
                    ['status' => $mark['status']],
                );
            }
            $answered[] = ['sessionId' => $sessionId, 'enrolmentId' => $mark['enrolmentId'], 'status' => $mark['status']];
        }

        return [$saved, $answered];
    }

    /** PUT /api/classes/{class}/record */
    public function update(SaveClassRecordRequest $request, SchoolClass $class): JsonResponse
    {
        $professor = $request->user();
        $tasks = $request->validated('tasks');
        $entries = $request->validated('scores');
        $reason = $request->validated('reason');

        return DB::transaction(function () use ($class, $professor, $tasks, $entries, $reason, $request) {
            $conflicts = ['tasks' => [], 'scores' => []];
            $existing = [];
            foreach ($tasks as $task) {
                if ($task['id'] === null) {
                    continue;
                }
                $stored = $class->tasks()->whereKey($task['id'])->lockForUpdate()->firstOrFail();
                if ($stored->updated_at?->toJSON() !== $task['updatedAt']) {
                    $conflicts['tasks'][] = (new ClassTaskResource($stored))->resolve($request);
                }
                $existing[] = [$task, $stored];
            }
            $cells = [];
            // A new task's cells have no score yet, so nothing to lock or compare.
            $locked = OfficialScores::lockAll(array_values(array_filter($entries, fn ($entry) => is_int($entry['taskId']))));
            foreach ($entries as $entry) {
                $score = is_int($entry['taskId']) ? $locked->get($entry['taskId'].':'.$entry['enrolmentId']) : null;
                if (is_int($entry['taskId']) && OfficialScores::isStale($score, $entry['updatedAt'])) {
                    $conflicts['scores'][] = OfficialScores::cell($entry['taskId'], $entry['enrolmentId'], $score);
                }
                $cells[] = [$entry, $score];
            }
            if ($conflicts['tasks'] !== [] || $conflicts['scores'] !== []) {
                // Nothing has been written: the record shows each newer task and score.
                return response()->json(['message' => OfficialScores::CHANGED, 'current' => $conflicts], 409);
            }

            $saved = [];
            $ids = [];
            foreach ($tasks as $task) {
                if ($task['id'] !== null) {
                    continue;
                }
                $created = $class->tasks()->create([
                    'enrolment_id' => null,
                    'term' => $task['term'],
                    'criterion_key' => $task['criterionKey'],
                    'sequence_number' => ((int) $class->tasks()->whereNull('enrolment_id')
                        ->where('term', $task['term'])->where('criterion_key', $task['criterionKey'])
                        ->max('sequence_number')) + 1,
                    'title' => $task['title'],
                    'max_score' => $task['maxScore'],
                    'created_by' => $professor->id,
                ]);
                $ids[$task['key']] = $created->id;
                $saved[] = [...(new ClassTaskResource($created))->resolve($request), 'key' => $task['key']];
            }
            foreach ($existing as [$task, $stored]) {
                /** @var Task $stored */
                $stored->update(['title' => $task['title'], 'max_score' => $task['maxScore']]);
                $saved[] = [...(new ClassTaskResource($stored))->resolve($request), 'key' => null];
            }

            $scores = [];
            foreach ($cells as [$entry, $score]) {
                $taskId = is_int($entry['taskId']) ? $entry['taskId'] : $ids[$entry['taskId']];
                $scores[] = OfficialScores::write($taskId, $entry['enrolmentId'], $score, $entry['officialScore'], $professor, $reason);
            }

            [$sessions, $marks] = self::attendance($class, $request->validated('sessions', []), $request->validated('marks', []));

            return response()->json(['data' => ['tasks' => $saved, 'scores' => $scores, 'sessions' => $sessions, 'marks' => $marks]]);
        });
    }
}
