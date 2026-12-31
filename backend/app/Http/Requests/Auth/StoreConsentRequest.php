<?php

namespace App\Http\Requests\Auth;

use App\Http\Requests\Concerns\AsksForConsent;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/user/consent (spec/api.md §5.1, T-JM-128): the questions of registering, for
 * the signed-in account.
 */
class StoreConsentRequest extends FormRequest
{
    use AsksForConsent;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return $this->consentRules($this->user()->role === 'student', $this->user()->email);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->consentMessages();
    }

    protected function prepareForValidation(): void
    {
        $this->readParentEmail();
    }
}
