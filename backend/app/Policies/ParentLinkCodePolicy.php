<?php

namespace App\Policies;

use App\Models\ParentLinkCode;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A student's one-time link code for a parent (spec/roles/parent.md §2): only that
 * student makes and reads it.
 */
class ParentLinkCodePolicy
{
    use ChecksAccess;

    public function create(User $user): Response
    {
        return $user->role === 'student' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, ParentLinkCode $code): Response
    {
        return $this->is($user, $code->student_id) ? Response::allow() : $this->hidden();
    }
}
