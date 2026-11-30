<?php

namespace App\Http\Requests\Account;

use App\Http\Requests\Auth\RegisterRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * PUT /api/user/password (spec/api.md §5.2): the current password, then a new
 * one that meets F1's rules, the same as registering.
 */
class UpdatePasswordRequest extends FormRequest
{
    /**
     * Any signed-in user, whatever their status: it's how a temporary password is replaced.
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
            'currentPassword' => ['required', 'string', 'current_password:web'],
            ...RegisterRequest::passwordRules(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'currentPassword.required' => 'The current password is incorrect.',
            'currentPassword.current_password' => 'The current password is incorrect.',
            ...RegisterRequest::passwordMessages(),
        ];
    }
}
