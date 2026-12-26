<?php

namespace App\Support;

use App\Http\Requests\Rule\StoreRuleRequest;
use App\Models\ComputationRule;

/**
 * Whether a rule already in the database is one the API would save today
 * (`php artisan rules:check`): a rule saved before a check was added may not be.
 */
class SavedRules
{
    /** The first thing that doesn't fit, or null. */
    public static function problem(ComputationRule $rule): ?string
    {
        $criteria = $rule->criteria;
        if (! is_array($criteria)) {
            return 'The criteria are not a list.';
        }
        $error = RuleMath::error($criteria);
        if ($error !== null) {
            return $error;
        }

        return match (true) {
            // Not ===: a weight of 1 may be saved as 1 or 1.0.
            RuleMath::normalize($criteria) != $criteria => 'A criterion has parts the app does not use.',
            ! is_array($rule->effective_multipliers)
                || ! RuleMath::multipliersMatch($criteria, $rule->effective_multipliers) => StoreRuleRequest::MULTIPLIERS_MESSAGE,
            ! self::isTextList($rule->tags) => 'The tags are not a list of names.',
            array_diff($rule->tags, StoreRuleRequest::TAGS) !== [] => 'It has a tag the app does not use.',
            ! self::isTextList($rule->schools) => 'The schools are not a list of names.',
            collect($rule->schools)->contains(fn (string $school) => mb_strlen($school) > StoreRuleRequest::NAME_LENGTH) => 'A school\'s name is longer than '.StoreRuleRequest::NAME_LENGTH.' characters.',
            count($rule->schools) > StoreRuleRequest::MAX_SCHOOLS => 'It has more than '.StoreRuleRequest::MAX_SCHOOLS.' schools.',
            default => array_values(RuleSettings::errors($rule->settings))[0] ?? null,
        };
    }

    private static function isTextList(mixed $value): bool
    {
        return is_array($value) && array_is_list($value) && collect($value)->every(fn ($item) => is_string($item));
    }
}
