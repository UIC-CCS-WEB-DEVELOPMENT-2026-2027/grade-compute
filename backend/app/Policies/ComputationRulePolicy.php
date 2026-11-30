<?php

namespace App\Policies;

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * Grade computation rules (SPEC.md §6, "Rules").
 * - A rule belongs to its creator, who reads and writes it.
 * - Template rules (no owner) and the rules of a user's classes are read and
 *   duplicated, not changed.
 * - Administrators read every rule. Parents don't use rules.
 */
class ComputationRulePolicy
{
    use ChecksAccess;

    public const AUTHORS = ['student', 'professor'];

    public function create(User $user): Response
    {
        return in_array($user->role, self::AUTHORS, true) ? Response::allow() : $this->forbidden();
    }

    public function view(User $user, ComputationRule $rule): Response
    {
        if ($user->role === 'parent') {
            return $this->hidden();
        }
        $visible = $user->role === 'admin'
            || $rule->user_id === null
            || $this->is($user, $rule->user_id)
            || $this->usedInTheirClass($user, $rule);

        return $visible ? Response::allow() : $this->hidden();
    }

    public function update(User $user, ComputationRule $rule): Response
    {
        return $this->allowIf($this->is($user, $rule->user_id), $this->view($user, $rule)->allowed());
    }

    public function delete(User $user, ComputationRule $rule): Response
    {
        return $this->update($user, $rule);
    }

    /** A copy for the user's own use: students and professors who can see the rule. */
    public function duplicate(User $user, ComputationRule $rule): Response
    {
        return $this->allowIf(
            in_array($user->role, self::AUTHORS, true) && $this->view($user, $rule)->allowed(),
            $this->view($user, $rule)->allowed(),
        );
    }

    /** The rule of a class the user teaches or is enrolled in. */
    private function usedInTheirClass(User $user, ComputationRule $rule): bool
    {
        return SchoolClass::query()
            ->where('computation_rule_id', $rule->id)
            ->where(fn ($query) => $query
                ->where('professor_id', $user->id)
                ->orWhereHas('enrolments', fn ($enrolments) => $enrolments->where('student_id', $user->id)))
            ->exists();
    }
}
