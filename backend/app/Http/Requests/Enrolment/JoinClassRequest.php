<?php

namespace App\Http\Requests\Enrolment;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/enrolments/join (spec/api.md §5.3): a professor's join code, and the
 * student's own same-code subject when they confirm linking it.
 */
class JoinClassRequest extends FormRequest
{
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
            'joinCode' => ['required', 'string', 'max:20'],
            'linkEnrolmentId' => ['sometimes', 'nullable', 'integer'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'joinCode.required' => 'Enter the code your professor gave you.',
            'joinCode.max' => "This code isn't valid. Ask your professor for a new one.",
        ];
    }
}
