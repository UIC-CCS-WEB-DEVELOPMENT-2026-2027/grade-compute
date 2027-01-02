<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Joining a professor's class, with its code or by accepting an invitation
 * (spec/features.md F4, spec/roles/professor.md §6): the same class details, the
 * same linking of the student's own subject, and the same refusals.
 */
class JoinClass
{
    public const ALREADY_IN = "You're already in this class.";

    public const CONFIRM_LINK = 'Confirm the link to join this class.';

    /** What the class's row needs loaded for preview() and join(). */
    public const RELATIONS = ['subject', 'professor', 'computationRule'];

    /**
     * Refuses a student who is in the class already (409) or was removed from it
     * (403, unless the professor invited them), and a finalized class (403).
     */
    public static function check(SchoolClass $class, User $student, bool $isInvited = false): void
    {
        abort_if($class->enrolments()->where('student_id', $student->id)->exists(), 409, self::ALREADY_IN);
        $wasRemoved = ! $isInvited && ClassMembership::former($class, $student->id)?->ended_by === 'professor';
        abort_if($wasRemoved, 403, ClassMembership::REMOVED);
        abort_if($class->isFinalized(), 403, GradeStatus::CLOSED_TO_JOINING);
    }

    /**
     * The class with its tasks, and the student's own subjects this semester, each
     * with what linking it would merge.
     *
     * @return array<string, mixed>
     */
    public static function preview(SchoolClass $class, User $student): array
    {
        return [
            'classId' => $class->id,
            'subjectCode' => $class->subject->subject_code,
            'subjectName' => $class->subject->subject_name,
            ...$class->professorDetails(),
            'programSection' => $class->program_section,
            'semester' => $class->semester,
            'academicYear' => $class->academic_year,
            'semesterEnded' => Semesters::isPast($class->semester, $class->academic_year),
            'wasInClass' => ClassMembership::former($class, $student->id) !== null,
            'ruleName' => $class->computationRule->rule_name,
            'gradingPeriods' => $class->grading_periods,
            ...ClassLinker::preview($student->id, $class),
        ];
    }

    /**
     * Puts the student in the class $find returns, linking one of their own subjects
     * if they chose one. With a same-code subject they must: a student can't have two
     * subjects with one code in a semester.
     *
     * $find looks the class up and refuses what it must. It runs again once the
     * student and the class are held: the professor may have changed the code,
     * cancelled the invitation or removed the student just now.
     *
     * @param  Closure(): SchoolClass  $find
     * @param  list<array{ownTaskId: int, action: string, taskId?: int|null}>  $outcomes
     */
    public static function join(User $student, Closure $find, ?int $linkId, array $outcomes): Enrolment
    {
        $class = $find();

        return DB::transaction(function () use ($student, $find, $class, $linkId, $outcomes) {
            // The student first, then the class: Add subject and the professor's
            // roster hold the student too, so the same code is never added twice.
            $student->hold();
            GradeStatus::ensureOpen($class, GradeStatus::CLOSED_TO_JOINING);
            $class = $find();
            $sameCode = ClassLinker::ownSubjectFor($student->id, $class);
            if ($sameCode !== null && $linkId !== $sameCode->id) {
                throw ValidationException::withMessages(['linkEnrolmentId' => self::CONFIRM_LINK]);
            }
            if ($linkId !== null) {
                $own = ClassLinker::ownSubjects($student->id, $class)->firstWhere('id', $linkId) ?? throw ClassLinker::changed();

                return ClassLinker::link($own, $class, $outcomes);
            }

            return ClassMembership::enter($class, $student);
        });
    }
}
