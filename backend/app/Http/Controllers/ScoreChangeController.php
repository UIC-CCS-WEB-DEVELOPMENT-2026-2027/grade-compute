<?php

namespace App\Http\Controllers;

use App\Models\Enrolment;
use App\Models\ScoreChange;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * GET /api/enrolments/{enrolment}/score-changes (spec/api.md §5.4): the history of
 * the official scores in the student's enrolment, newest first.
 */
class ScoreChangeController extends Controller
{
    public function index(Enrolment $enrolment): JsonResponse
    {
        Gate::authorize('viewScoreChanges', $enrolment);

        $changes = ScoreChange::query()
            ->whereHas('score', fn ($score) => $score->where('enrolment_id', $enrolment->id))
            ->with(['score.task', 'changer'])
            ->latest()->latest('id')
            ->get();

        return response()->json(['data' => $changes->map(fn (ScoreChange $change) => [
            'id' => $change->id,
            'taskId' => $change->score->task_id,
            'taskTitle' => $change->score->task->title,
            'oldScore' => $change->old_score,
            'newScore' => $change->new_score,
            'changedBy' => $change->changer?->name,
            'changedAt' => $change->created_at?->toJSON(),
            'reason' => $change->reason,
        ])->values()]);
    }
}
