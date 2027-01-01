<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\StoreClassTaskRequest;
use App\Http\Requests\Professor\UpdateClassTaskRequest;
use App\Http\Resources\ClassTaskResource;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\GradeStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * A class's tasks (spec/api.md §5.6, spec/roles/professor.md §5): every enrolled
 * student has them. Its professor adds, edits and deletes them.
 */
class ClassTaskController extends Controller
{
    public const CHANGED = 'This task was changed since you opened it.';

    /** POST /api/classes/{class}/tasks: numbered next in its term and criterion. */
    public function store(StoreClassTaskRequest $request, SchoolClass $class): JsonResponse
    {
        $data = $request->validated();
        $task = GradeStatus::whileOpen($class, function () use ($data, $class, $request) {
            // Another task may have taken the name since the request was checked.
            $request->checkAgain();
            $last = $class->tasks()->whereNull('enrolment_id')->lockForUpdate()
                ->where('term', $data['term'])->where('criterion_key', $data['criterionKey'])
                ->max('sequence_number');

            return $class->tasks()->create([
                'enrolment_id' => null,
                'term' => $data['term'],
                'criterion_key' => $data['criterionKey'],
                'sequence_number' => ((int) $last) + 1,
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'max_score' => $data['maxScore'],
                'created_by' => $request->user()->id,
            ]);
        }, [$data['term']]);

        return (new ClassTaskResource($task))->response()->setStatusCode(201);
    }

    /** PATCH /api/tasks/{task}: with the updatedAt it was loaded with (409 otherwise). */
    public function update(UpdateClassTaskRequest $request, Task $task): JsonResponse
    {
        return GradeStatus::whileOpen($task->schoolClass, function () use ($request, $task) {
            $task = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();
            $data = $request->validated();
            if ($task->updated_at?->toJSON() !== $data['updatedAt']) {
                return response()->json(['message' => self::CHANGED, 'current' => (new ClassTaskResource($task))->resolve($request)], 409);
            }
            // A score or a name may have been saved since the request was checked.
            $request->checkAgain();
            $task->update(array_filter([
                'title' => $data['title'] ?? null,
                'max_score' => $data['maxScore'] ?? null,
            ], fn ($value) => $value !== null) + (array_key_exists('description', $data) ? ['description' => $data['description']] : []));

            return (new ClassTaskResource($task))->response();
        }, [$task->term]);
    }

    /** DELETE /api/tasks/{task}: with its scores. */
    public function destroy(Task $task): Response
    {
        abort_if($task->enrolment_id !== null, 404);
        Gate::authorize('delete', $task);
        GradeStatus::whileOpen($task->schoolClass, fn () => $task->delete(), [$task->term]);

        return response()->noContent();
    }
}
