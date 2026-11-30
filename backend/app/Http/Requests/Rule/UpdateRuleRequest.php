<?php

namespace App\Http\Requests\Rule;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;

/**
 * PUT /api/rules/{rule} (spec/api.md §5.5): the same checks as a new rule, by its
 * owner only, with the `updatedAt` the editor loaded, so an edit made meanwhile
 * isn't overwritten (409).
 */
class UpdateRuleRequest extends StoreRuleRequest
{
    /**
     * The rule's owner. Checked before the input: a rule the caller can't see is a
     * 404, one they can see but don't own a 403.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('rule'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [...parent::rules(), 'updatedAt' => ['required', 'string']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [...parent::messages(), 'updatedAt.required' => 'Reload the rule, then save again.'];
    }

    protected function ruleId(): ?int
    {
        return $this->route('rule')->id;
    }
}
