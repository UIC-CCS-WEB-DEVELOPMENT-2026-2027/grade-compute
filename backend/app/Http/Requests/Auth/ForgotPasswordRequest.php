<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/forgot-password (spec/api.md §5.1): only whether it is an email. It never
 * says whether an account uses it.
 */
class ForgotPasswordRequest extends FormRequest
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
        return ['email' => RegisterRequest::EMAIL_SHAPE];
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
