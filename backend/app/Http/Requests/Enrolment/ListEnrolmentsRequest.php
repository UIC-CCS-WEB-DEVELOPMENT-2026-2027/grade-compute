<?php

namespace App\Http\Requests\Enrolment;

use App\Models\SchoolClass;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * GET /api/enrolments (spec/api.md §5.3): which semester to list, by default the
 * current one (GET /api/semesters/current gives its values).
 */
class ListEnrolmentsRequest extends FormRequest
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
            'semester' => ['sometimes', Rule::in(SchoolClass::SEMESTERS)],
            'academicYear' => ['sometimes', 'regex:/^\d{4}-\d{4}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'semester.in' => 'Choose first, second or summer.',
            'academicYear.regex' => 'Write the academic year as 2026-2027.',
        ];
    }
}
