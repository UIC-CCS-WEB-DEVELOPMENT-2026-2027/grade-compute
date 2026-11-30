<?php

namespace App\Policies;

use App\Models\Enrolment;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * Accounts (SPEC.md §6, "Their own account" and "Other accounts").
 * - Everyone reads and writes their own account.
 * - A professor reads the students in their classes (names and emails).
 * - An administrator reads every account, changes its status and sets a
 *   temporary password (`manage`).
 */
class UserPolicy
{
    use ChecksAccess;

    /** The administrator's account list. */
    public function viewAny(User $user): Response
    {
        return $user->role === 'admin' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, User $account): Response
    {
        $visible = $this->is($user, $account->id)
            || $user->role === 'admin'
            || $this->teachesStudent($user, $account);

        return $visible ? Response::allow() : $this->hidden();
    }

    /** Their own account and Settings. */
    public function update(User $user, User $account): Response
    {
        return $this->allowIf($this->is($user, $account->id), $this->view($user, $account)->allowed());
    }

    /** Change the status or set a temporary password: administrators only. */
    public function manage(User $user, User $account): Response
    {
        return $this->allowIf($user->role === 'admin', $this->view($user, $account)->allowed());
    }

    /** A professor and a student in one of their classes. */
    private function teachesStudent(User $user, User $account): bool
    {
        return $user->role === 'professor' && $account->role === 'student'
            && Enrolment::query()
                ->where('student_id', $account->id)
                ->whereHas('schoolClass', fn ($query) => $query->where('professor_id', $user->id))
                ->exists();
    }
}
