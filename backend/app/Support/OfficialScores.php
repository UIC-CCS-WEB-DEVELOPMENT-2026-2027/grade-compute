<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\ScoreChange;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

/**
 * Writing official scores (spec/roles/professor.md §5): the saves of
 * `PUT /api/classes/{id}/official-scores` and `PUT /api/classes/{id}/record`.
 * A cell saved elsewhere since it was loaded stops the save (409); a first
 * score keeps its time when it changes; each change to a saved score is
 * recorded, in the save's transaction.
 */
class OfficialScores
{
    public const CHANGED = 'This was changed since you opened it.';

    /** A cell's score row, locked until the save's transaction ends; null when it has none. */
    public static function lock(int $taskId, int $enrolmentId): ?Score
    {
        return Score::where('task_id', $taskId)->where('enrolment_id', $enrolmentId)->withLastChange()->lockForUpdate()->first();
    }

    /**
     * The score rows of many cells at once, locked until the save's transaction
     * ends, by "taskId:enrolmentId": one query however large the save.
     *
     * @param  array<int, array{taskId: int|string, enrolmentId: int}>  $entries  cells of saved tasks
     * @return Collection<string, Score>
     */
    public static function lockAll(array $entries): Collection
    {
        if ($entries === []) {
            return new Collection;
        }

        return Score::whereIn('task_id', array_unique(array_column($entries, 'taskId')))
            ->whereIn('enrolment_id', array_unique(array_column($entries, 'enrolmentId')))
            ->withLastChange()->lockForUpdate()->get()
            ->keyBy(fn (Score $score) => $score->task_id.':'.$score->enrolment_id);
    }

    /**
     * Whether the official score changed since the cell was loaded with `updatedAt`
     * (null: it never had one). The student's own score is in the same row, but it
     * never stops the professor's save and nothing here depends on it (T-JM-165).
     */
    public static function isStale(?Score $score, ?string $updatedAt): bool
    {
        return $score?->officialChangedAt()?->toJSON() !== $updatedAt;
    }

    /**
     * Saves a cell's score, typed as text (empty: no score), and records a
     * change to a saved one with the professor's reason. Returns the cell.
     *
     * @return array{taskId: int, enrolmentId: int, officialScore: int|null, updatedAt: string|null}
     */
    public static function write(int $taskId, int $enrolmentId, ?Score $score, ?string $text, User $professor, ?string $reason): array
    {
        $text = trim((string) $text);
        $new = $text === '' ? null : (int) $text;
        $score ??= new Score(['task_id' => $taskId, 'enrolment_id' => $enrolmentId]);
        $old = $score->official_score;
        if ($old !== $new) {
            $score->fill([
                'official_score' => $new,
                'official_scored_at' => $new === null ? null : ($old === null ? now() : $score->official_scored_at),
                'official_scored_by' => $new === null ? null : $professor->id,
            ])->save();
            if ($score->wasRecentlyCreated) {
                $score->last_change_at = null;
            }
            // Entering a first score isn't a change (spec/data-model.md §5).
            if ($old !== null) {
                $change = ScoreChange::create([
                    'score_id' => $score->id,
                    'old_score' => $old,
                    'new_score' => $new,
                    'changed_by' => $professor->id,
                    'reason' => self::reason($reason),
                ]);
                $score->last_change_at = $change->created_at;
            }
        }

        return self::cell($taskId, $enrolmentId, $score->exists ? $score : null);
    }

    /**
     * Clears the official scores above their task's maximum of a student who joins
     * the class again (spec/roles/professor.md §3, T-JM-175): the professor lowered
     * it while they were away. The history keeps each one, as the professor's change.
     */
    public static function clearAboveMaximum(Enrolment $enrolment, SchoolClass $class): void
    {
        $scores = $enrolment->scores()->whereNotNull('official_score')->with('task')->lockForUpdate()->get()
            ->filter(fn (Score $score) => $score->official_score > $score->task->max_score);
        foreach ($scores as $score) {
            self::write($score->task_id, $enrolment->id, $score, null, $class->professor()->firstOrFail(),
                "The maximum was lowered to {$score->task->max_score}.");
        }
    }

    /**
     * @return array{taskId: int, enrolmentId: int, officialScore: int|null, updatedAt: string|null}
     */
    public static function cell(int $taskId, int $enrolmentId, ?Score $score): array
    {
        return [
            'taskId' => $taskId,
            'enrolmentId' => $enrolmentId,
            'officialScore' => $score?->official_score,
            'updatedAt' => $score?->officialChangedAt()?->toJSON(),
        ];
    }

    private static function reason(?string $reason): ?string
    {
        $reason = trim((string) $reason);

        return $reason === '' ? null : $reason;
    }
}
