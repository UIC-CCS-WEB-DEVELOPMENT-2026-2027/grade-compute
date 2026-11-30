<?php

namespace App\Policies;

use App\Models\AuditLog;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * The activity log of administrators' actions: administrators only (SPEC.md §6).
 */
class AuditLogPolicy
{
    use ChecksAccess;

    public function viewAny(User $user): Response
    {
        return $user->role === 'admin' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, AuditLog $log): Response
    {
        return $user->role === 'admin' ? Response::allow() : $this->hidden();
    }
}
