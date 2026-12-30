<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/register/email-code (spec/api.md §5.1): the email, with registration's
 * own rule and messages.
 */
class SendRegistrationCodeRequest extends FormRequest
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
        return ['email' => RegisterRequest::emailRule()];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return RegisterRequest::emailMessages();
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => LoginRequest::asStored($this->input('email'))]);
    }
}
