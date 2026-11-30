<?php

namespace App\Policies;

use App\Models\SchoolClass;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * Classes (SPEC.md §6).
 * - A student-made class: its student reads, writes and removes it.
 * - A professor's class: its students read it; its professor reads and writes it.
 * - Administrators read every class, with its roster.
 */
class SchoolClassPolicy
{
    use ChecksAccess;

    public function view(User $user, SchoolClass $class): Response
    {
        $visible = $user->role === 'admin'
            || $this->canChange($user, $class)
            || ($this->isProfessorsClass($class) && $this->isEnrolledIn($user, $class));

        return $visible ? Response::allow() : $this->hidden();
    }

    public function update(User $user, SchoolClass $class): Response
    {
        return $this->allowIf($this->canChange($user, $class), $this->view($user, $class)->allowed());
    }

    public function delete(User $user, SchoolClass $class): Response
    {
        return $this->update($user, $class);
    }

    /** Its professor, or the student who made a student-made class. */
    private function canChange(User $user, SchoolClass $class): bool
    {
        return $this->isProfessorsClass($class)
            ? $this->teaches($user, $class)
            : $user->role === 'student' && $this->is($user, $class->created_by);
    }
}
