<?php

namespace App\Http\Resources;

use App\Models\AttendanceMark;
use App\Models\Enrolment;
use App\Models\Score;
use App\Models\ScoreChange;
use Illuminate\Http\Request;

/**
 * A student who left a class or was removed from it, for its professor (spec/api.md
 * §5.6, T-JM-161): the roster entry they had, when and by whom it ended, every change
 * to their official scores, newest first, and their attendance, oldest first. Load
 * `student.profile`, `scores.scoreChanges.changer` and `attendanceMarks.session`, and set `schoolClass` with its tasks.
 *
 * @mixin Enrolment
 */
class FormerStudentResource extends RosterEntryResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $titles = $this->schoolClass->tasks->pluck('title', 'id');

        return [
            ...parent::toArray($request),
            'endedAt' => $this->ended_at?->toJSON(),
            'endedBy' => $this->ended_by,
            'scoreChanges' => $this->scores
                ->filter(fn (Score $score) => $titles->has($score->task_id))
                ->flatMap(fn (Score $score) => $score->scoreChanges->map(fn (ScoreChange $change) => [
                    'id' => $change->id,
                    'taskId' => $score->task_id,
                    'taskTitle' => $titles[$score->task_id],
                    'oldScore' => $change->old_score,
                    'newScore' => $change->new_score,
                    'changedBy' => $change->changer?->name,
                    'changedAt' => $change->created_at?->toJSON(),
                    'reason' => $change->reason,
                ]))
                ->sortByDesc('id')->values(),
            'attendance' => $this->attendanceMarks
                ->sortBy(fn (AttendanceMark $mark) => $mark->session->held_on)
                ->map(fn (AttendanceMark $mark) => [
                    'heldOn' => $mark->session->held_on->toDateString(),
                    'term' => $mark->session->term,
                    'status' => $mark->status,
                ])->values(),
        ];
    }
}
