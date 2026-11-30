<?php

namespace App\Policies;

use App\Models\Subject;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * The subject catalogue (codes and names, SPEC.md §6). Students and professors
 * read it and add to it (through Add subject and a new class); administrators
 * also edit it. Parents don't use it.
 */
class SubjectPolicy
{
    use ChecksAccess;

    public const READERS = ['student', 'professor', 'admin'];

    public function viewAny(User $user): Response
    {
        return in_array($user->role, self::READERS, true) ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, Subject $subject): Response
    {
        return in_array($user->role, self::READERS, true) ? Response::allow() : $this->hidden();
    }

    public function create(User $user): Response
    {
        return $this->viewAny($user);
    }

    public function update(User $user, Subject $subject): Response
    {
        return $this->allowIf($user->role === 'admin', $this->view($user, $subject)->allowed());
    }
}
