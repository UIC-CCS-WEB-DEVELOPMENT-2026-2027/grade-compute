<?php

namespace App\Http\Requests\Auth;

use App\Support\ProfessorVerification;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/user/verification (spec/api.md §5.1): the school's professor code.
 */
class VerifyProfessorRequest extends FormRequest
{
    public const WRONG_CODE = "This professor code isn't right.";

    /** Professors only: the route's role check. Without a code on the site there is nothing to try. */
    public function authorize(): bool
    {
        abort_unless(ProfessorVerification::isOffered(), 404);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return ['professorCode' => ['bail', 'required', 'string', function (string $attribute, mixed $value, Closure $fail) {
            if (! ProfessorVerification::isRightCode($value)) {
                $fail(self::WRONG_CODE);
            }
        }]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'professorCode.required' => self::WRONG_CODE,
            'professorCode.string' => self::WRONG_CODE,
        ];
    }
}
