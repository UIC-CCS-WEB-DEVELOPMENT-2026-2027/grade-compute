<?php

namespace App\Http\Requests\Professor;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;

/**
 * PATCH /api/classes/{class} (spec/api.md §5.6): any of a new class's fields,
 * checked the same way, by the class's professor only, with the `updatedAt`
 * the form loaded, so an edit made meanwhile isn't overwritten (409).
 */
class UpdateClassRequest extends StoreClassRequest
{
    /** The class's professor; another professor's class is a 404. */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('class'));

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
        return [...parent::messages(), 'updatedAt.required' => 'Reload the class, then save again.'];
    }

    protected function presence(): string
    {
        return 'sometimes';
    }
}
