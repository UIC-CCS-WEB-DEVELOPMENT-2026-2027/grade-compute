<?php

namespace App\Http\Requests\ParentLink;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /api/parent-links (spec/api.md §5.7): a parent asks to be linked to a
 * student, with their relationship, the way of linking they chose and that way's
 * fields (spec/roles/parent.md §2). Another way's fields are ignored.
 */
class StoreParentLinkRequest extends FormRequest
{
    public const CHOOSE_METHOD = 'Choose how to link.';

    /** Each way's fields, besides `relationship`. */
    public const FIELDS = [
        'code' => ['code'],
        'details' => ['studentNumber', 'name', 'email'],
        'name_number' => ['studentName', 'studentNumber'],
    ];

    /**
     * Each field's column length (spec/data-model.md §5). A code of any other
     * length is simply not valid, so it has none.
     */
    private const LENGTHS = [
        'relationship' => 30,
        'studentNumber' => 30,
        'name' => 100,
        'email' => 255,
        'studentName' => 255,
    ];

    /** Parents only: the route's role check. */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $method = $this->input('method');
        $rules = [
            'relationship' => ['required', 'string', 'max:30'],
            'method' => ['bail', 'required', 'string', Rule::in(array_keys(self::FIELDS))],
        ];
        foreach (is_string($method) ? self::FIELDS[$method] ?? [] : [] as $field) {
            $rules[$field] = isset(self::LENGTHS[$field])
                ? ['required', 'string', 'max:'.self::LENGTHS[$field]]
                : ['required', 'string'];
        }
        if ($method === 'details') {
            $rules['email'][] = 'email';
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $messages = [
            'relationship.required' => 'Relationship is required.',
            'method' => self::CHOOSE_METHOD,
            'code.required' => 'Enter the link code.',
            'studentNumber.required' => 'Student number is required.',
            'name.required' => 'Full name is required.',
            'studentName.required' => 'Full name is required.',
            'email.required' => 'Email is required.',
            'email.email' => 'Enter a valid email address.',
        ];
        foreach (self::LENGTHS as $field => $length) {
            $messages["$field.max"] = "Use $length characters or fewer.";
        }

        return $messages;
    }

    /**
     * Trimmed; the code in capitals and the email in lowercase, as they are stored.
     */
    protected function prepareForValidation(): void
    {
        foreach (['code', ...array_keys(self::LENGTHS)] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => match ($field) {
                    'code' => strtoupper($value),
                    'email' => strtolower($value),
                    default => $value,
                }]);
            }
        }
    }
}
