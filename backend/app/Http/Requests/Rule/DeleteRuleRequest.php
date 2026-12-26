<?php

namespace App\Http\Requests\Rule;

use App\Models\ComputationRule;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * DELETE /api/rules/{rule} (spec/api.md §5.5): by its owner; a rule in use needs
 * the rule its classes will use next, with the editor's messages
 * (frontend/src/lib/rules.js deleteRule).
 */
class DeleteRuleRequest extends FormRequest
{
    /**
     * The rule's owner. Checked before the input, as for an edit.
     */
    public function authorize(): bool
    {
        Gate::authorize('delete', $this->route('rule'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return ['replacementRuleId' => ['sometimes', 'nullable', 'integer:strict']];
    }

    /**
     * A rule in use needs a replacement: another rule that exists and that the
     * owner can use.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            /** @var ComputationRule $rule */
            $rule = $this->route('rule');
            if (! $rule->schoolClasses()->exists()) {
                return;
            }
            $replacementId = $this->input('replacementRuleId');
            if ($replacementId === null) {
                $validator->errors()->add('replacementRuleId', 'Choose the rule these subjects will use next.');

                return;
            }
            $replacement = ComputationRule::find($replacementId);
            if ($replacement === null || $replacement->is($rule) || Gate::denies('view', $replacement)) {
                $validator->errors()->add('replacementRuleId', 'Choose a different rule that still exists.');
            }
        }];
    }
}
