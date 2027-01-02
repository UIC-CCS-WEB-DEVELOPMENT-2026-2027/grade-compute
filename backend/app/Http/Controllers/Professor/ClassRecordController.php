<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\SaveClassRecordRequest;
use App\Http\Resources\ClassTaskResource;
use App\Models\AttendanceMark;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\GradeStatus;
use App\Support\MarkConflicts;
use App\Support\OfficialScores;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;

/**
 * The class record's one save (spec/api.md §5.6, spec/roles/professor.md §5,
 * T-JM-86): new and changed tasks and official scores, and with attendance on
 * new sessions and marks (T-JM-87), all in one transaction or none. Task
 * details and deleted tasks and sessions wait for the same save (T-JM-96):
 * the deletions go first, so a new session may take a deleted one's date. A
 * task, score or mark saved elsewhere since the record loaded stops the save (409,
 * with each as it is now); each change to a saved score is recorded with the
 * professor's reason. Students see a saved score at once, locked.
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
            // It was made just now, so it has no marks to read.
            $created->setRelation('marks', new Collection);
            $saved[] = [...AttendanceController::session($created), 'key' => $session['key']];
        }
        $answered = [];
        $rows = [];
        $cleared = [];
        foreach ($marks as $mark) {
            $sessionId = is_int($mark['sessionId']) ? $mark['sessionId'] : $ids[$mark['sessionId']];
            if ($mark['status'] === null) {
                $cleared[$sessionId][] = $mark['enrolmentId'];
            } else {
                $rows[] = ['class_session_id' => $sessionId, 'enrolment_id' => $mark['enrolmentId'], 'status' => $mark['status']];
            }
            $answered[] = ['sessionId' => $sessionId, 'enrolmentId' => $mark['enrolmentId'], 'status' => $mark['status']];
        }
        foreach ($cleared as $sessionId => $enrolmentIds) {
            AttendanceMark::where('class_session_id', $sessionId)->whereIn('enrolment_id', $enrolmentIds)->delete();
        }
        // Many marks in one query, as the first scores are (T-JM-223).
        foreach (array_chunk($rows, OfficialScores::ROWS_AT_ONCE) as $group) {
            AttendanceMark::upsert($group, ['class_session_id', 'enrolment_id'], ['status']);
        }

        return [$saved, $answered];
    }

    /**
     * The terms of everything the save touches. A task's and a session's term never
     * change, so they can be read before the class is held. An id that isn't the
     * class's adds none: it is dealt with as the save goes.
     *
     * @param  array<string, mixed>  $data  the validated request
     * @return list<string>
     */
    private static function terms(SchoolClass $class, array $data): array
    {
        $newTasks = collect($data['tasks'])->whereNull('id')->pluck('term');
        $newSessions = collect($data['sessions'] ?? [])->pluck('term');
        $taskIds = collect($data['tasks'])->pluck('id')
            ->merge(collect($data['deletedTasks'] ?? [])->pluck('id'))
            ->merge(collect($data['scores'])->pluck('taskId'));
        $sessionIds = collect($data['deletedSessions'] ?? [])->pluck('id')
            ->merge(collect($data['marks'] ?? [])->pluck('sessionId'));
        $tasks = $class->tasks()->whereNull('enrolment_id')->whereKey($taskIds->filter(fn ($id) => is_int($id))->all())->pluck('term');
        $sessions = $class->sessions()->whereKey($sessionIds->filter(fn ($id) => is_int($id))->all())->pluck('term');

        return $newTasks->merge($newSessions)->merge($tasks)->merge($sessions)
            ->unique()->values()->all();
    }

    /** PUT /api/classes/{class}/record */
    public function update(SaveClassRecordRequest $request, SchoolClass $class): JsonResponse
    {
        $professor = $request->user();
        $tasks = $request->validated('tasks');
        $entries = $request->validated('scores');
        $reason = $request->validated('reason');
        $deletedTasks = collect($request->validated('deletedTasks', []))->keyBy('id');
        $deletedSessionIds = collect($request->validated('deletedSessions', []))->pluck('id')->all();

        return GradeStatus::whileOpen($class, function () use ($class, $professor, $tasks, $entries, $reason, $deletedTasks, $deletedSessionIds, $request) {
            $conflicts = ['tasks' => [], 'scores' => [], 'marks' => []];
            // Deleted tasks: only the class's (others were deleted elsewhere already).
            $doomed = $class->tasks()->whereNull('enrolment_id')->whereKey($deletedTasks->keys()->all())->lockForUpdate()->get();
            foreach ($doomed as $stored) {
                if ($stored->updated_at?->toJSON() !== $deletedTasks->get($stored->id)['updatedAt']) {
                    $conflicts['tasks'][] = (new ClassTaskResource($stored))->resolve($request);
                }
            }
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
            // A new session has no marks yet, and one deleted elsewhere is refused below.
            $marks = $request->validated('marks', []);
            $sessionIds = $class->sessions()->pluck('id')->all();
            $conflicts['marks'] = MarkConflicts::find(array_filter($marks, fn ($mark) => in_array($mark['sessionId'], $sessionIds, true)));
            if (array_filter($conflicts) !== []) {
                // Nothing has been written: the record shows each newer task, score and mark.
                return response()->json(['message' => OfficialScores::CHANGED, 'current' => $conflicts], 409);
            }
            // A maximum, a score or a student may have changed since the request was checked.
            $request->checkAgain();

            // The deletions first: a task with its scores (and their history), a
            // session with its marks.
            $doomed->each(fn (Task $task) => $task->delete());
            $doomedSessions = $class->sessions()->whereKey($deletedSessionIds)->get();
            $doomedSessions->each->delete();

            $saved = [];
            $ids = [];
            // The last number of each term's criterion, read once for all the new tasks.
            $lastNumbers = $class->tasks()->whereNull('enrolment_id')->get(['term', 'criterion_key', 'sequence_number'])
                ->groupBy(['term', 'criterion_key'])
                ->map(fn ($criteria) => $criteria->map->max('sequence_number')->all())->all();
            foreach ($tasks as $task) {
                if ($task['id'] !== null) {
                    continue;
                }
                $number = ((int) ($lastNumbers[$task['term']][$task['criterionKey']] ?? 0)) + 1;
                $lastNumbers[$task['term']][$task['criterionKey']] = $number;
                $created = $class->tasks()->create([
                    'enrolment_id' => null,
                    'term' => $task['term'],
                    'criterion_key' => $task['criterionKey'],
                    'sequence_number' => $number,
                    'title' => $task['title'],
                    'description' => $task['description'] ?? null,
                    'max_score' => $task['maxScore'],
                    'created_by' => $professor->id,
                ]);
                $ids[$task['key']] = $created->id;
                $saved[] = [...(new ClassTaskResource($created))->resolve($request), 'key' => $task['key']];
            }
            foreach ($existing as [$task, $stored]) {
                /** @var Task $stored */
                $stored->update(['title' => $task['title'], 'max_score' => $task['maxScore']]
                    + (array_key_exists('description', $task) ? ['description' => $task['description']] : []));
                $saved[] = [...(new ClassTaskResource($stored))->resolve($request), 'key' => null];
            }

            $scores = OfficialScores::writeAll(array_map(fn (array $cell) => [
                is_int($cell[0]['taskId']) ? $cell[0]['taskId'] : $ids[$cell[0]['taskId']],
                $cell[0]['enrolmentId'], $cell[1], $cell[0]['officialScore'],
            ], $cells), $professor, $reason);

            [$sessions, $savedMarks] = self::attendance($class, $request->validated('sessions', []), $marks);

            return response()->json(['data' => [
                'tasks' => $saved,
                'scores' => $scores,
                'sessions' => $sessions,
                'marks' => $savedMarks,
                'deletedTasks' => $doomed->pluck('id')->values()->all(),
                'deletedSessions' => $doomedSessions->pluck('id')->values()->all(),
            ]]);
        }, self::terms($class, $request->validated()));
    }
}
