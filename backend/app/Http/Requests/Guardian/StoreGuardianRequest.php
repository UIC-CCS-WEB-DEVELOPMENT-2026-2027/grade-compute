<?php

namespace App\Http\Requests\Guardian;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/guardians (spec/api.md §5.2): one parent or guardian's details, which
 * a guardian-details link request must match (spec/roles/parent.md §2). The lengths are
 * the columns' (spec/data-model.md §5).
 */
class StoreGuardianRequest extends FormRequest
{
    /** Each field and its column's length. */
    public const LENGTHS = ['name' => 100, 'relationship' => 30, 'email' => 255];

    /**
     * Students only (the route's role check).
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'relationship' => ['required', 'string', 'max:30'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $messages = [
            'name.required' => 'Full name is required.',
            'relationship.required' => 'Relationship is required.',
            'email.required' => 'Email is required.',
            'email.email' => 'Enter a valid email address.',
        ];
        foreach (self::LENGTHS as $field => $length) {
            $messages["$field.max"] = "Use $length characters or fewer.";
        }

        return $messages;
    }

    /**
     * Trimmed, and the email in lowercase, as it is stored and matched.
     */
    protected function prepareForValidation(): void
    {
        foreach (array_keys(self::LENGTHS) as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $field === 'email' ? strtolower($value) : $value]);
            }
        }
    }
}
