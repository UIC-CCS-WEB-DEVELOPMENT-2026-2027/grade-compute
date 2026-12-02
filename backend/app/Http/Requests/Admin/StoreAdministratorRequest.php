<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\Auth\RegisterRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /api/admin/users (spec/api.md §5.8, spec/roles/admin.md §4): a new
 * administrator's name, email and temporary password, which follows F1's
 * rules. Administrators only (the route's role check).
 */
class StoreAdministratorRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')],
            'temporaryPassword' => TemporaryPasswordRequest::passwordRules(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $register = (new RegisterRequest)->messages();

        return [
            'name.required' => $register['name.required'],
            'name.max' => $register['name.max'],
            'email.required' => $register['email.required'],
            'email.email' => $register['email.email'],
            'email.max' => $register['email.max'],
            'email.unique' => 'An account already uses this email.',
            ...TemporaryPasswordRequest::passwordMessages('temporaryPassword'),
        ];
    }

    /** Emails are compared in lowercase, as they are stored. */
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }
}
