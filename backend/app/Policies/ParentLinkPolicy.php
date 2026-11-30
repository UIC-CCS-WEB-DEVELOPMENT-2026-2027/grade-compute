<?php

namespace App\Policies;

use App\Models\ParentLink;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A link between a parent and a student (SPEC.md §6, spec/roles/parent.md).
 * - Its student and its parent read and remove it; a parent requests one.
 * - Its student allows or declines a request waiting for them (`respond`).
 * - Administrators read every link, approve or reject it (`decide`) and remove it.
 */
class ParentLinkPolicy
{
    use ChecksAccess;

    public function create(User $user): Response
    {
        return $user->role === 'parent' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, ParentLink $link): Response
    {
        return $this->visible($user, $link) ? Response::allow() : $this->hidden();
    }

    public function delete(User $user, ParentLink $link): Response
    {
        return $this->view($user, $link);
    }

    public function respond(User $user, ParentLink $link): Response
    {
        return $this->allowIf(
            $user->role === 'student' && $this->is($user, $link->student_id),
            $this->visible($user, $link),
        );
    }

    public function decide(User $user, ParentLink $link): Response
    {
        return $this->allowIf($user->role === 'admin', $this->visible($user, $link));
    }

    private function visible(User $user, ParentLink $link): bool
    {
        return $user->role === 'admin'
            || ($user->role === 'student' && $this->is($user, $link->student_id))
            || ($user->role === 'parent' && $this->is($user, $link->parent_id));
    }
}
