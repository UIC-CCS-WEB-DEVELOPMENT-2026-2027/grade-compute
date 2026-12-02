<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\SaveClassRecordRequest;
use App\Http\Resources\ClassTaskResource;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\OfficialScores;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * The class record's one save (spec/api.md §5.6, spec/roles/professor.md §5,
 * T-JM-86): new and changed tasks and official scores, all in one transaction
 * or none. A task or score saved elsewhere since the record loaded stops the
 * save (409, with each as it is now); each change to a saved score is recorded
 * with the professor's reason. Students see a saved score at once, locked.
 */
class ClassRecordController extends Controller
{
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

            return response()->json(['data' => ['tasks' => $saved, 'scores' => $scores]]);
        });
    }
}
