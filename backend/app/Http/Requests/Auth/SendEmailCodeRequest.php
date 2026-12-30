<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/user/email-code (spec/api.md §5.1): nothing for the account's own email.
 * Another email corrects a wrong one: it is the sign-in name, so that needs the
 * password.
 */
class SendEmailCodeRequest extends FormRequest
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
        if (! $this->correctsEmail()) {
            return [];
        }

        return [
            'email' => RegisterRequest::emailRule(),
            'currentPassword' => ['bail', 'required', 'string', 'current_password:web'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            ...RegisterRequest::emailMessages(),
            'email.unique' => 'Another account uses this email.',
            'currentPassword.required' => 'Password is required.',
            'currentPassword.string' => 'The current password is incorrect.',
            'currentPassword.current_password' => 'The current password is incorrect.',
        ];
    }

    /** Whether the code goes to another email than the account's. */
    public function correctsEmail(): bool
    {
        return $this->has('email') && $this->input('email') !== $this->user()->email;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('email')) {
            $this->merge(['email' => LoginRequest::asStored($this->input('email'))]);
        }
    }
}
