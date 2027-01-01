<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use Closure;
use Illuminate\Support\Facades\DB;

/**
 * Whether a student can still change a subject (spec/features.md F27). A
 * professor's class closes to its student when its grades are finalized, and
 * when its semester has passed; its professor isn't locked out by the date. A
 * finalized term closes that term alone. The student's own subject never closes.
 */
class StudentEdits
{
    public const SEMESTER_ENDED = "This semester has ended, so this subject can't be changed.";

    public const FINALIZED = "The grades of this subject are finalized, so it can't be changed.";

    /**
     * Why the student can't change this subject, or with a term that term of it,
     * or null when they can.
     */
    public static function reasonClosed(Enrolment $enrolment, ?string $term = null): ?string
    {
        $class = $enrolment->schoolClass;
        if ($class->professor_id === null) {
            return null;
        }

        return self::finalizedReason($class, $term)
            ?? (Semesters::isPast($class->semester, $class->academic_year) ? self::SEMESTER_ENDED : null);
    }

    /** Refuses a student's change to a closed subject or term with its reason (403). */
    public static function ensureOpen(Enrolment $enrolment, ?string $term = null): void
    {
        $reason = self::reasonClosed($enrolment, $term);
        abort_if($reason !== null, 403, (string) $reason);
    }

    /**
     * Refuses a question about a finalized term, reading the class as it is now.
     * The semester's end doesn't stop a question. Inside a transaction it holds
     * the class.
     */
    public static function ensureNotFinalized(Enrolment $enrolment, string $term): void
    {
        $class = SchoolClass::whereKey($enrolment->school_class_id)->lockForUpdate()->firstOrFail();
        GradeStatus::refuseFinalized($class, [$term], self::finalizedReason($class, $term));
    }

    /**
     * Makes a student's change to a subject, or to one term of it, unless that has
     * closed by now (403) or the subject was removed (404), and returns what
     * $write returns. The class is held meanwhile: two tabs, or the student and
     * the professor, can't change the same score or plan at once.
     */
    public static function whileOpen(Enrolment $enrolment, Closure $write, ?string $term = null): mixed
    {
        return DB::transaction(function () use ($enrolment, $write, $term) {
            $enrolment->setRelation('schoolClass', SchoolClass::whereKey($enrolment->school_class_id)->lockForUpdate()->firstOrFail());
            Enrolment::whereKey($enrolment->id)->lockForUpdate()->firstOrFail();
            self::ensureOpen($enrolment, $term);

            return $write();
        });
    }

    /** The reason when the whole subject, or else the term, is finalized. */
    private static function finalizedReason(SchoolClass $class, ?string $term): ?string
    {
        return match (true) {
            $class->isFinalized() => self::FINALIZED,
            $term !== null && $class->gradeStatusOf($term) === 'finalized' => GradeStatus::sayFinalized($class, [$term], ", so it can't be changed."),
            default => null,
        };
    }
}
