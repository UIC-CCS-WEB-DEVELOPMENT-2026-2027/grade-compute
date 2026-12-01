<?php

namespace App\Http\Requests\Admin;

use App\Models\VerificationRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * GET /api/admin/verification-requests (spec/api.md §5.8): the list's filter.
 * Administrators only (the route's role check).
 */
class ListVerificationRequestsRequest extends FormRequest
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
            'status' => ['sometimes', 'nullable', Rule::in(VerificationRequest::STATUSES)],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
