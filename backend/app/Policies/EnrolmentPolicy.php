<?php

namespace App\Policies;

use App\Models\Enrolment;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * One student in one class, with their scores, custom tasks, targets, sandbox
 * plans and draft scores (SPEC.md §6).
 * - Its student reads it and writes their own part of it (`update`), and
 *   removes it (`delete`).
 * - In a professor's class, the professor reads it and writes the official
 *   scores (`writeOfficialScores`); linked parents read it. What each of them
 *   may see of it is the API Resource's job: never self-reported scores, custom
 *   tasks, targets or plans.
 * - A student never writes an official score, even in their own class (F6).
 */
class EnrolmentPolicy
{
    use ChecksAccess;

    public function view(User $user, Enrolment $enrolment): Response
    {
        return $this->visible($user, $enrolment) ? Response::allow() : $this->hidden();
    }

    /** Self-reported scores, custom tasks, targets, sandbox plans and drafts. */
    public function update(User $user, Enrolment $enrolment): Response
    {
        return $this->allowIf($this->isItsStudent($user, $enrolment), $this->visible($user, $enrolment));
    }

    /** Remove the subject (F5). */
    public function delete(User $user, Enrolment $enrolment): Response
    {
        return $this->update($user, $enrolment);
    }

    public function writeOfficialScores(User $user, Enrolment $enrolment): Response
    {
        return $this->allowIf($this->teaches($user, $enrolment->schoolClass), $this->visible($user, $enrolment));
    }

    /** The history of its official scores: its student and the class's professor. */
    public function viewScoreChanges(User $user, Enrolment $enrolment): Response
    {
        return $this->allowIf(
            $this->isItsStudent($user, $enrolment) || $this->teaches($user, $enrolment->schoolClass),
            $this->visible($user, $enrolment),
        );
    }

    private function isItsStudent(User $user, Enrolment $enrolment): bool
    {
        return $user->role === 'student' && $this->is($user, $enrolment->student_id);
    }

    private function visible(User $user, Enrolment $enrolment): bool
    {
        $class = $enrolment->schoolClass;

        return $this->isItsStudent($user, $enrolment)
            || $this->teaches($user, $class)
            || ($this->isProfessorsClass($class) && $this->isLinkedParentOf($user, $enrolment->student_id));
    }
}
