<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/reset-password (spec/api.md §5.1): what the link holds, and a new password
 * that meets F1's rules, the same as registering.
 */
class ResetPasswordRequest extends FormRequest
{
    public const LINK_IS_OVER = 'This link has expired or was already used.';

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
            'email' => ['bail', 'required', 'string', 'max:255'],
            'token' => ['bail', 'required', 'string', 'max:255'],
            ...RegisterRequest::passwordRules(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.*' => self::LINK_IS_OVER,
            'token.*' => self::LINK_IS_OVER,
            ...RegisterRequest::passwordMessages(),
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => LoginRequest::asStored($this->input('email'))]);
    }
}
