<?php

namespace App\Http\Requests\Admin;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * GET /api/admin/parent-links (spec/api.md §5.8): the list's filter. A request
 * still waiting for the student is never listed, so it isn't a choice.
 * Administrators only (the route's role check).
 */
class ListParentLinksRequest extends FormRequest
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
            'status' => ['sometimes', 'nullable', Rule::in(['pending', 'approved', 'rejected'])],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
