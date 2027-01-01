<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;

/**
 * Being in a professor's class (spec/features.md F4 and F5, spec/roles/professor.md
 * §3, T-JM-161). Leaving it, or being removed, ends the enrolment and keeps
 * everything in it; joining again brings the same enrolment back. Call it inside a
 * transaction that holds the student and the class.
 */
class ClassMembership
{
    public const REMOVED = 'Your professor removed you from this class. Ask them to let you back in.';

    /** The student's enrolment in this class from before they left it, if any. */
    public static function former(SchoolClass $class, int $studentId): ?Enrolment
    {
        return $class->enrolments()->withEnded()
            ->where('student_id', $studentId)
            ->whereNotNull('ended_at')
            ->first();
    }

    /**
     * Puts the student in the class: their earlier enrolment with everything in it,
     * or a new one, with this target (90 for none given) and this goal for the
     * course (T-JM-214). An official score above a
     * maximum lowered since then is cleared, for the professor to enter again. An
     * invitation to the class has then done its work.
     */
    public static function enter(SchoolClass $class, User $student, mixed $target = null, mixed $goal = null): Enrolment
    {
        $class->invitations()->where('email', $student->email)->delete();

        $former = self::former($class, $student->id);
        if ($former === null) {
            return $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => $target ?? StudentSubjects::DEFAULT_TARGET,
                'course_goal' => $goal,
            ]);
        }
        $former->forceFill([
            'ended_at' => null,
            'ended_by' => null,
            'desired_final_grade' => $target ?? $former->desired_final_grade,
            'course_goal' => $goal ?? $former->course_goal,
        ])->save();
        OfficialScores::clearAboveMaximum($former, $class);

        return $former;
    }

    /** Ends the enrolment. By `professor`, the class code stops working for the student (JoinClass). */
    public static function end(Enrolment $enrolment, string $by): void
    {
        $enrolment->forceFill(['ended_at' => now(), 'ended_by' => $by])->save();
    }

    /** The student a professor removed can use the class code again. */
    public static function allowBack(Enrolment $former): void
    {
        $former->forceFill(['ended_by' => 'allowed'])->save();
    }
}
