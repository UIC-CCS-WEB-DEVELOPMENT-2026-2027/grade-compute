<?php

namespace App\Http\Requests\Admin;

use App\Models\SchoolClass;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/admin/verification-requests/{id}/propose-link (spec/api.md §5.8):
 * the professor's class to propose. Administrators only (the route's role check).
 */
class ProposeLinkRequest extends FormRequest
{
    public const NOT_PROFESSORS = 'Choose a class a professor teaches.';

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
            'classId' => [
                'required',
                'integer',
                function (string $attribute, mixed $value, Closure $fail) {
                    $class = SchoolClass::find($value);
                    if ($class === null || $class->professor_id === null) {
                        $fail(self::NOT_PROFESSORS);
                    }
                },
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'classId.required' => self::NOT_PROFESSORS,
            'classId.integer' => self::NOT_PROFESSORS,
        ];
    }
}
