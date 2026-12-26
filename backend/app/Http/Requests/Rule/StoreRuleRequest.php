<?php

namespace App\Http\Requests\Rule;

use App\Http\Requests\ChecksListsFirst;
use App\Models\ComputationRule;
use App\Support\RuleMath;
use App\Support\RuleSettings;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * POST /api/rules (spec/api.md §5.5): a rule owned by the caller, checked as the
 * rule editor checks it (frontend/src/lib/rules.js validateRuleDetails and
 * buildRuleMath), with the editor's messages, and its settings (T-JM-63,
 * App\Support\RuleSettings).
 */
class StoreRuleRequest extends FormRequest
{
    use ChecksListsFirst;

    /** The tags a rule may have (frontend/src/lib/rules.js DEFAULT_TAGS). */
    public const TAGS = ['Graduate', 'Undergraduate'];

    /** The most schools a rule may list (frontend/src/lib/rules.js MAX_SCHOOLS). */
    public const MAX_SCHOOLS = 20;

    /** The most characters in a rule's name, or in a school's. */
    public const NAME_LENGTH = 100;

    /**
     * Students and professors (the rule policy's create).
     */
    public function authorize(): bool
    {
        Gate::authorize('create', ComputationRule::class);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'ruleName' => ['required', 'string', 'max:'.self::NAME_LENGTH],
            'tags' => ['present', 'array', 'max:'.count(self::TAGS)],
            'tags.*' => ['string', Rule::in(self::TAGS)],
            'schools' => ['present', 'array', 'max:'.self::MAX_SCHOOLS],
            'schools.*' => ['string', 'max:'.self::NAME_LENGTH],
            'criteria' => ['required', 'array'],
            'effectiveMultipliers' => ['required', 'array'],
            'settings' => ['nullable', 'array'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'ruleName.required' => 'Enter a rule name.',
            'ruleName.max' => 'Use 100 characters or fewer.',
            'tags.max' => 'Use each tag once.',
            'tags.*.in' => 'Unknown tag: :input.',
            'schools.max' => 'Add '.self::MAX_SCHOOLS.' schools or fewer.',
            'schools.*.max' => 'Use 100 characters or fewer.',
            'criteria.required' => 'Add at least one criterion.',
            'effectiveMultipliers.required' => self::MULTIPLIERS_MESSAGE,
        ];
    }

    public const MULTIPLIERS_MESSAGE = "The multipliers don't match the criteria.";

    /**
     * The name the owner doesn't already see, the tree the editor would make, and
     * the multipliers that tree gives.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $name = $this->input('ruleName');
            if (ComputationRule::nameTaken($this->user(), $name, $this->ruleId())) {
                $validator->errors()->add('ruleName', "A rule named \"$name\" already exists.");
            }
            $error = RuleMath::error($this->input('criteria'));
            if ($error !== null) {
                $validator->errors()->add('criteria', $error);
            } elseif (! RuleMath::multipliersMatch($this->input('criteria'), $this->input('effectiveMultipliers'))) {
                $validator->errors()->add('effectiveMultipliers', self::MULTIPLIERS_MESSAGE);
            }
            foreach (RuleSettings::errors($this->input('settings')) as $setting => $message) {
                $validator->errors()->add("settings.$setting", $message);
            }
        }];
    }

    /** The rule being edited, whose own name doesn't count as taken. None for a new one. */
    protected function ruleId(): ?int
    {
        return null;
    }

    /**
     * The name trimmed, each tag once, and the schools trimmed, without blanks or
     * repeats (ignoring case), as validateRuleDetails cleans them.
     */
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('ruleName'))) {
            $this->merge(['ruleName' => trim($this->input('ruleName'))]);
        }
        if (is_array($this->input('tags'))) {
            $this->merge(['tags' => array_values(array_unique($this->input('tags'), SORT_REGULAR))]);
        }
        if (is_array($this->input('schools'))) {
            $seen = [];
            $schools = [];
            foreach ($this->input('schools') as $school) {
                $school = is_string($school) ? trim($school) : $school;
                $key = is_string($school) ? mb_strtolower($school) : null;
                // Laravel has already turned an empty school into null.
                if ($school === '' || $school === null || ($key !== null && isset($seen[$key]))) {
                    continue;
                }
                if ($key !== null) {
                    $seen[$key] = true;
                }
                $schools[] = $school;
            }
            $this->merge(['schools' => $schools]);
        }
    }
}
