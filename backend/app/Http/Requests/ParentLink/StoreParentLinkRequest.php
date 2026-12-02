<?php

namespace App\Http\Requests\ParentLink;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/parent-links (spec/api.md §5.7): a parent asks to be linked to a
 * student, with their relationship and their own variant's fields
 * (spec/roles/parent.md §2). A field of another variant is refused with 403.
 */
class StoreParentLinkRequest extends FormRequest
{
    public const OTHER_VARIANT = "This way of linking isn't available for your account.";

    /** Each variant's fields, besides `relationship`. */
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

    /**
     * Parents only (the route's role check), and only their own variant's fields.
     */
    public function authorize(): bool
    {
        $own = self::FIELDS[$this->variant()];
        $others = array_diff(array_merge(...array_values(self::FIELDS)), $own);

        return ! collect($others)->contains(fn (string $field) => $this->has($field));
    }

    protected function failedAuthorization(): void
    {
        throw new AuthorizationException(self::OTHER_VARIANT);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $rules = ['relationship' => ['required', 'string', 'max:30']];
        foreach (self::FIELDS[$this->variant()] as $field) {
            $rules[$field] = isset(self::LENGTHS[$field])
                ? ['required', 'string', 'max:'.self::LENGTHS[$field]]
                : ['required', 'string'];
        }
        if ($this->variant() === 'details') {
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

    /** The parent's variant: `code`, `details` or `name_number`. */
    public function variant(): string
    {
        return $this->user()->parentLinkVariant();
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
