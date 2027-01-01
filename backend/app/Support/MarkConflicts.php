<?php

namespace App\Support;

use App\Models\AttendanceMark;

/**
 * Attendance marks changed elsewhere since the page loaded (spec/roles/professor.md
 * §5, T-JM-146): another tab's save is never replaced without a warning.
 */
class MarkConflicts
{
    /**
     * The marks that are now neither what the page had (`was`) nor what it would save,
     * as they are now. One sent without `was`, by a page opened before the update,
     * isn't checked. The rows stay locked until the save's transaction ends.
     *
     * @param  array<int, array{sessionId: int, enrolmentId: int, status: string|null, was?: string|null}>  $marks
     * @return list<array{sessionId: int, enrolmentId: int, status: string|null}>
     */
    public static function find(array $marks): array
    {
        $checked = array_filter($marks, fn (array $mark) => array_key_exists('was', $mark));
        if ($checked === []) {
            return [];
        }
        $now = AttendanceMark::whereIn('class_session_id', array_unique(array_column($checked, 'sessionId')))
            ->whereIn('enrolment_id', array_unique(array_column($checked, 'enrolmentId')))
            ->lockForUpdate()->get()
            ->keyBy(fn (AttendanceMark $mark) => $mark->class_session_id.':'.$mark->enrolment_id);

        $conflicts = [];
        foreach ($checked as $mark) {
            $status = $now->get($mark['sessionId'].':'.$mark['enrolmentId'])?->status;
            if ($status !== $mark['was'] && $status !== $mark['status']) {
                $conflicts[] = ['sessionId' => $mark['sessionId'], 'enrolmentId' => $mark['enrolmentId'], 'status' => $status];
            }
        }

        return $conflicts;
    }
}
