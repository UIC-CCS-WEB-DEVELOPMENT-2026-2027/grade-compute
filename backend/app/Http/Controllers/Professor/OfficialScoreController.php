<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\SaveOfficialScoresRequest;
use App\Models\SchoolClass;
use App\Models\ScoreChange;
use App\Support\GradeStatus;
use App\Support\OfficialScores;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * A class's official scores (spec/api.md §5.6, spec/roles/professor.md §5):
 * the grid's cells are saved all together or not at all, each change to a
 * saved score is recorded, and a cell saved elsewhere since the grid loaded
 * stops the save (409). Students see a saved score at once, locked.
 */
class OfficialScoreController extends Controller
{
    /** PUT /api/classes/{class}/official-scores */
    public function update(SaveOfficialScoresRequest $request, SchoolClass $class): JsonResponse
    {
        $professor = $request->user();
        $entries = $request->validated('entries');
        $terms = $class->tasks()->whereNull('enrolment_id')->whereKey(array_column($entries, 'taskId'))->pluck('term')->all();

        return GradeStatus::whileOpen($class, function () use ($request, $entries, $professor) {
            $scores = [];
            $conflicts = [];
            foreach ($entries as $entry) {
                $score = OfficialScores::lock($entry['taskId'], $entry['enrolmentId']);
                if (OfficialScores::isStale($score, $entry['updatedAt'] ?? null)) {
                    $conflicts[] = OfficialScores::cell($entry['taskId'], $entry['enrolmentId'], $score);
                }
                $scores[] = [$entry, $score];
            }
            if ($conflicts !== []) {
                // Nothing has been written: the grid shows each newer score.
                return response()->json(['message' => OfficialScores::CHANGED, 'current' => $conflicts], 409);
            }
            // A task's maximum may have changed since the request was checked.
            $request->checkAgain();

            $saved = [];
            foreach ($scores as [$entry, $score]) {
                $saved[] = OfficialScores::write($entry['taskId'], $entry['enrolmentId'], $score, $entry['officialScore'] ?? null, $professor, $entry['reason'] ?? null);
            }

            return response()->json(['data' => $saved]);
        }, $terms);
    }

    /** GET /api/classes/{class}/score-changes: newest first, optionally one task's or student's. */
    public function changes(Request $request, SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);
        $changes = ScoreChange::query()
            ->whereHas('score.enrolment')
            ->whereHas('score.task', fn ($task) => $task->where('school_class_id', $class->id)->whereNull('enrolment_id'))
            ->when($request->integer('taskId'), fn ($query, $taskId) => $query->whereHas('score', fn ($score) => $score->where('task_id', $taskId)))
            ->when($request->integer('enrolmentId'), fn ($query, $id) => $query->whereHas('score', fn ($score) => $score->where('enrolment_id', $id)))
            ->with(['score.task', 'score.enrolment.student', 'changer'])
            ->latest()->latest('id')
            ->get();

        return response()->json(['data' => $changes->map(fn (ScoreChange $change) => [
            'id' => $change->id,
            'taskId' => $change->score->task_id,
            'taskTitle' => $change->score->task->title,
            'enrolmentId' => $change->score->enrolment_id,
            'studentName' => $change->score->enrolment->student->name,
            'oldScore' => $change->old_score,
            'newScore' => $change->new_score,
            'changedBy' => $change->changer?->name,
            'changedAt' => $change->created_at?->toJSON(),
            'reason' => $change->reason,
        ])->values()]);
    }
}
