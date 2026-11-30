<?php

namespace App\Policies;

use App\Models\StudentGuardian;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A student's guardian details: only that student reads and writes them
 * (SPEC.md §6, "Parent links").
 */
class StudentGuardianPolicy
{
    use ChecksAccess;

    public function create(User $user): Response
    {
        return $user->role === 'student' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, StudentGuardian $guardian): Response
    {
        return $this->is($user, $guardian->student_id) ? Response::allow() : $this->hidden();
    }

    public function update(User $user, StudentGuardian $guardian): Response
    {
        return $this->view($user, $guardian);
    }

    public function delete(User $user, StudentGuardian $guardian): Response
    {
        return $this->view($user, $guardian);
    }
}
