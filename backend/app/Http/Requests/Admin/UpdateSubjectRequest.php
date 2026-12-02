<?php

namespace App\Http\Requests\Admin;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * PATCH /api/admin/subjects/{id} (spec/api.md §5.8): a subject's code (saved
 * in capitals, as New class saves it) and name. Administrators only (the
 * route's role check).
 */
class UpdateSubjectRequest extends FormRequest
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
            'subjectCode' => ['sometimes', 'required', 'string', 'max:20'],
            'subjectName' => ['sometimes', 'required', 'string', 'max:100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'subjectCode.required' => 'Enter the subject code.',
            'subjectCode.max' => 'Use 20 characters or fewer.',
            'subjectName.required' => 'Enter the subject name.',
            'subjectName.max' => 'Use 100 characters or fewer.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('subjectCode'))) {
            $this->merge(['subjectCode' => strtoupper(trim($this->input('subjectCode')))]);
        }
        if (is_string($this->input('subjectName'))) {
            $this->merge(['subjectName' => trim($this->input('subjectName'))]);
        }
    }
}
