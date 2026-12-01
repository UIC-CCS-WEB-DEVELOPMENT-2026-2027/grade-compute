<?php

namespace App\Http\Requests\Admin;

use App\Models\SchoolClass;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * GET /api/admin/classes (spec/api.md §5.8): the class list's filters.
 * Administrators only (the route's role check).
 */
class ListClassesRequest extends FormRequest
{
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
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'semester' => ['sometimes', 'nullable', Rule::in(SchoolClass::SEMESTERS)],
            'kind' => ['sometimes', 'nullable', Rule::in(['professor', 'student'])],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
