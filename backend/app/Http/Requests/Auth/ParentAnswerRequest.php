<?php

namespace App\Http\Requests\Auth;

use App\Http\Requests\Profile\UpdateProfileRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/consent/check, agree and refuse (spec/api.md §5.1, T-JM-128): the link's
 * token and, to agree, who does.
 */
class ParentAnswerRequest extends FormRequest
{
    public const LINK_IS_OVER = "This link doesn't work any more. Ask the student to send a new one.";

    /** The columns' lengths (spec/data-model.md §5). */
    private const LENGTHS = ['name' => 100, 'relationship' => 50];

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $rules = ['token' => ['bail', 'required', 'string', 'max:255']];
        if (! $this->routeIs('consent.agree')) {
            return $rules;
        }

        return [
            ...$rules,
            'name' => ['bail', 'required', 'string', 'max:'.self::LENGTHS['name']],
            'relationship' => ['bail', 'required', 'string', 'max:'.self::LENGTHS['relationship']],
            'accepted' => ['accepted'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'token.*' => self::LINK_IS_OVER,
            'name.required' => 'Full name is required.',
            'relationship.required' => 'Relationship is required.',
            'accepted.*' => StoreConsentRequest::TICK_THE_BOX,
            ...array_combine(
                array_map(fn (string $field) => "$field.max", array_keys(self::LENGTHS)),
                array_map(fn (int $length) => "Use $length characters or fewer.", self::LENGTHS),
            ),
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(UpdateProfileRequest::onOneLine($this->only(array_keys(self::LENGTHS))));
    }
}
