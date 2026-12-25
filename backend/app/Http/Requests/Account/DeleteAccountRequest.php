<?php

namespace App\Http\Requests\Account;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * DELETE /api/user (spec/api.md §5.2): the password, so a session left open on
 * a shared computer can't delete the account.
 */
class DeleteAccountRequest extends FormRequest
{
    /**
     * Students and parents only (the route's role check).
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
            'password' => ['bail', 'required', 'string', 'current_password:web'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'password.required' => 'The current password is incorrect.',
            'password.string' => 'The current password is incorrect.',
            'password.current_password' => 'The current password is incorrect.',
        ];
    }
}
