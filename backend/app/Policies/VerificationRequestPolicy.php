<?php

namespace App\Policies;

use App\Models\User;
use App\Models\VerificationRequest;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A request to verify a student-made class (SPEC.md §6).
 * - Its student reads it, and accepts or declines a proposed link (`respondToLink`).
 * - Administrators read every request and decide it (`decide`).
 */
class VerificationRequestPolicy
{
    use ChecksAccess;

    public function viewAny(User $user): Response
    {
        return $user->role === 'admin' ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, VerificationRequest $request): Response
    {
        return $this->visible($user, $request) ? Response::allow() : $this->hidden();
    }

    public function respondToLink(User $user, VerificationRequest $request): Response
    {
        return $this->allowIf($this->isItsStudent($user, $request), $this->visible($user, $request));
    }

    public function decide(User $user, VerificationRequest $request): Response
    {
        return $this->allowIf($user->role === 'admin', $this->visible($user, $request));
    }

    private function isItsStudent(User $user, VerificationRequest $request): bool
    {
        return $user->role === 'student' && $this->is($user, $request->requested_by);
    }

    private function visible(User $user, VerificationRequest $request): bool
    {
        return $user->role === 'admin' || $this->isItsStudent($user, $request);
    }
}
