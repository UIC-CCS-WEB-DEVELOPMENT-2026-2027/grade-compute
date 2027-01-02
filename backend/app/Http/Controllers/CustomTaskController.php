<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\StoreCustomTaskRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\Enrolment;
use App\Support\StudentEdits;
use Illuminate\Http\JsonResponse;

/**
 * POST /api/enrolments/{enrolment}/tasks (spec/api.md §5.4): a custom task, which
 * belongs to that student only (F8).
 */
class CustomTaskController extends Controller
{
    public function store(StoreCustomTaskRequest $request, Enrolment $enrolment): JsonResponse
    {
        $data = $request->validated();
        $task = StudentEdits::whileOpen($enrolment, fn () => $enrolment->customTasks()->create([
            'school_class_id' => $enrolment->school_class_id,
            'term' => $data['term'],
            'criterion_key' => $data['criterionKey'],
            'sequence_number' => null,
            'title' => $data['title'],
            'description' => null,
            'max_score' => $data['maxScore'],
            'created_by' => $request->user()->id,
        ]), $data['term']);

        return response()->json(['data' => EnrolmentResource::task($task, null)], 201);
    }
}
