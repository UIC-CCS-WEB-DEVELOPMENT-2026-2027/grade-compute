<?php

namespace App\Support;

use App\Models\Enrolment;

/**
 * Whether a student can still change a subject (spec/features.md F27). A
 * professor's class closes to its student when its grades are finalized, and
 * when its semester has passed; its professor isn't locked out by the date. The
 * student's own subject never closes.
 */
class StudentEdits
{
    public const SEMESTER_ENDED = "This semester has ended, so this subject can't be changed.";

    public const FINALIZED = "The grades of this subject are finalized, so it can't be changed.";

    /** Why the student can't change this subject, or null when they can. */
    public static function reasonClosed(Enrolment $enrolment): ?string
    {
        $class = $enrolment->schoolClass;

        return match (true) {
            $class->professor_id === null => null,
            $class->isFinalized() => self::FINALIZED,
            Semesters::isPast($class->semester, $class->academic_year) => self::SEMESTER_ENDED,
            default => null,
        };
    }

    /** Refuses a student's change to a closed subject with its reason (403). */
    public static function ensureOpen(Enrolment $enrolment): void
    {
        $reason = self::reasonClosed($enrolment);
        abort_if($reason !== null, 403, (string) $reason);
    }
}
