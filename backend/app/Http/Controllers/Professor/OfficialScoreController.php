<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\SaveOfficialScoresRequest;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * A class's official scores (spec/api.md §5.6, spec/roles/professor.md §5):
 * the grid's cells are saved all together or not at all, each change to a
 * saved score is recorded, and a cell saved elsewhere since the grid loaded
 * stops the save (409). Students see a saved score at once, locked.
 */
class OfficialScoreController extends Controller
{
    public const CHANGED = 'This was changed since you opened it.';

    /** PUT /api/classes/{class}/official-scores */
    public function update(SaveOfficialScoresRequest $request, SchoolClass $class): JsonResponse
    {
        $professor = $request->user();
        $entries = $request->validated('entries');

        return DB::transaction(function () use ($entries, $professor) {
            $scores = [];
            $conflicts = [];
            foreach ($entries as $entry) {
                $score = Score::where('task_id', $entry['taskId'])
                    ->where('enrolment_id', $entry['enrolmentId'])
                    ->lockForUpdate()
                    ->first();
                if ($score?->updated_at?->toJSON() !== ($entry['updatedAt'] ?? null)) {
                    $conflicts[] = self::cell($entry['taskId'], $entry['enrolmentId'], $score);
                }
                $scores[] = [$entry, $score];
            }
            if ($conflicts !== []) {
                // Nothing has been written: the grid shows each newer score.
                return response()->json(['message' => self::CHANGED, 'current' => $conflicts], 409);
            }

            $saved = [];
            foreach ($scores as [$entry, $score]) {
                $text = trim((string) ($entry['officialScore'] ?? ''));
                $new = $text === '' ? null : (int) $text;
                $score ??= new Score(['task_id' => $entry['taskId'], 'enrolment_id' => $entry['enrolmentId']]);
                $old = $score->official_score;
                if ($old !== $new) {
                    $score->fill([
                        'official_score' => $new,
                        'official_scored_at' => $new === null ? null : ($old === null ? now() : $score->official_scored_at),
                        'official_scored_by' => $new === null ? null : $professor->id,
                    ])->save();
                    // Entering a first score isn't a change (spec/data-model.md §5).
                    if ($old !== null) {
                        ScoreChange::create([
                            'score_id' => $score->id,
                            'old_score' => $old,
                            'new_score' => $new,
                            'changed_by' => $professor->id,
                            'reason' => self::reason($entry['reason'] ?? null),
                        ]);
                    }
                }
                $saved[] = self::cell($entry['taskId'], $entry['enrolmentId'], $score->exists ? $score : null);
            }

            return response()->json(['data' => $saved]);
        });
    }

    /** GET /api/classes/{class}/score-changes: newest first, optionally one task's or student's. */
    public function changes(Request $request, SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);
        $changes = ScoreChange::query()
            ->whereHas('score.task', fn ($task) => $task->where('school_class_id', $class->id)->whereNull('enrolment_id'))
            ->when($request->integer('taskId'), fn ($query, $taskId) => $query->whereHas('score', fn ($score) => $score->where('task_id', $taskId)))
            ->when($request->integer('enrolmentId'), fn ($query, $id) => $query->whereHas('score', fn ($score) => $score->where('enrolment_id', $id)))
            ->with(['score.task', 'score.enrolment.student', 'changer'])
            ->latest('id')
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

    /**
     * @return array{taskId: int, enrolmentId: int, officialScore: int|null, updatedAt: string|null}
     */
    private static function cell(int $taskId, int $enrolmentId, ?Score $score): array
    {
        return [
            'taskId' => $taskId,
            'enrolmentId' => $enrolmentId,
            'officialScore' => $score?->official_score,
            'updatedAt' => $score?->updated_at?->toJSON(),
        ];
    }

    private static function reason(?string $reason): ?string
    {
        $reason = trim((string) $reason);

        return $reason === '' ? null : $reason;
    }
}
