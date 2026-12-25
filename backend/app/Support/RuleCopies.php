<?php

namespace App\Support;

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\User;

/**
 * Copies of grading rules (spec/api.md §5.5): a user's own copy of a rule they can
 * see, and the copies a student needs when they are no longer in a professor's class.
 */
class RuleCopies
{
    /** A copy owned by the user, with a name they don't already see. */
    public static function make(User $user, ComputationRule $rule): ComputationRule
    {
        return ComputationRule::create([
            'user_id' => $user->id,
            'rule_name' => self::name($user, $rule->rule_name),
            'tags' => $rule->tags,
            'schools' => $rule->schools,
            'criteria' => $rule->criteria,
            'effective_multipliers' => $rule->effective_multipliers,
            'settings' => $rule->settings,
            'copied_from_rule_id' => $rule->id,
        ]);
    }

    /**
     * After a student leaves a class: a subject of their own that uses a professor's
     * rule gets their copy of it, unless they're still in a class with that rule.
     * Later changes to the professor's rule then don't reach it, and the student can
     * edit it. Called inside the transaction that ends the enrolment, with the
     * student held.
     */
    public static function keepOwnSubjects(User $student): void
    {
        $classes = fn () => SchoolClass::query()
            ->whereHas('enrolments', fn ($enrolments) => $enrolments->where('student_id', $student->id));
        $stillUsed = $classes()->whereNotNull('professor_id')->pluck('computation_rule_id');

        $classes()->whereNull('professor_id')
            ->whereNotIn('computation_rule_id', $stillUsed)
            ->whereHas('computationRule', fn ($rule) => $rule
                ->whereNotNull('user_id')->where('user_id', '!=', $student->id))
            ->with('computationRule')
            ->get()
            ->groupBy('computation_rule_id')
            ->each(function ($own) use ($student) {
                $copy = self::make($student, $own->first()->computationRule);
                SchoolClass::whereKey($own->modelKeys())->update(['computation_rule_id' => $copy->id]);
            });
    }

    /**
     * "Name (Copy)", or the first "(Copy n)" the user doesn't already see. The name
     * is shortened if need be, so the copy's fits the column's 100 characters.
     */
    private static function name(User $user, string $name): string
    {
        $named = fn (string $suffix) => mb_substr($name, 0, 100 - mb_strlen($suffix)).$suffix;
        $candidate = $named(' (Copy)');
        for ($number = 2; ComputationRule::nameTaken($user, $candidate); $number++) {
            $candidate = $named(" (Copy $number)");
        }

        return $candidate;
    }
}
