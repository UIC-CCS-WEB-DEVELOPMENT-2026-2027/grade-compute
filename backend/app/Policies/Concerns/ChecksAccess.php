<?php

namespace App\Policies\Concerns;

use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * What the policies share (SPEC.md §6, spec/api.md §2): the two refusals, and
 * who is linked to whom.
 *
 * - A record the user may not see is refused as 404, as if it didn't exist,
 *   so ids can't be used to find out what exists.
 * - A record the user may see but not change is refused as 403.
 */
trait ChecksAccess
{
    /** 404: the user may not know this record exists. */
    protected function hidden(): Response
    {
        return Response::denyAsNotFound();
    }

    /** 403: the user can see this record, but not do this to it. */
    protected function forbidden(): Response
    {
        return Response::deny("You don't have access to this.");
    }

    /** Allows the action, or refuses it with 403 if the record is visible and 404 if not. */
    protected function allowIf(bool $allowed, bool $visible): Response
    {
        if ($allowed) {
            return Response::allow();
        }

        return $visible ? $this->forbidden() : $this->hidden();
    }

    /** This id is the user's. Ids are compared as numbers, however the database returns them. */
    protected function is(User $user, mixed $id): bool
    {
        return $id !== null && (int) $id === (int) $user->id;
    }

    /** A professor's class (not a student-made one). */
    protected function isProfessorsClass(SchoolClass $class): bool
    {
        return $class->professor_id !== null;
    }

    /** The professor who teaches this class. */
    protected function teaches(User $user, SchoolClass $class): bool
    {
        return $user->role === 'professor' && $this->is($user, $class->professor_id);
    }

    /** A student enrolled in this class. */
    protected function isEnrolledIn(User $user, SchoolClass $class): bool
    {
        return $user->role === 'student' && Enrolment::query()
            ->where('school_class_id', $class->id)
            ->where('student_id', $user->id)
            ->exists();
    }

    /** A parent with an approved link to this student. */
    protected function isLinkedParentOf(User $user, int $studentId): bool
    {
        return $user->role === 'parent' && ParentLink::query()
            ->where('parent_id', $user->id)
            ->where('student_id', $studentId)
            ->where('status', 'approved')
            ->exists();
    }

    /** A parent with an approved link to a student in this professor's class. */
    protected function isLinkedParentInClass(User $user, SchoolClass $class): bool
    {
        return $user->role === 'parent' && $this->isProfessorsClass($class) && ParentLink::query()
            ->where('parent_id', $user->id)
            ->where('status', 'approved')
            ->whereIn('student_id', Enrolment::query()
                ->where('school_class_id', $class->id)
                ->select('student_id'))
            ->exists();
    }
}
