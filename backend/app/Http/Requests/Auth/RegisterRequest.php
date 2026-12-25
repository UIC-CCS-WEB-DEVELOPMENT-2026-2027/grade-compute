<?php

namespace App\Http\Requests\Auth;

use App\Http\Requests\Profile\UpdateProfileRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /api/register (spec/api.md §5.1). The messages are F1's, the same the
 * browser shows, so a mistake reads the same wherever it was caught.
 */
class RegisterRequest extends FormRequest
{
    /** The roles people can register as. */
    public const ROLES = ['student', 'professor', 'parent'];

    /**
     * The browser's password checks (frontend/src/features/auth/lib/accounts.js):
     * an uppercase letter, a number and a special character, as one message.
     */
    public const PASSWORD_PATTERNS = ['/[A-Z]/', '/[0-9]/', '/[^A-Za-z0-9\s]/'];

    /**
     * Anyone may register.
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
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')],
            ...self::passwordRules(),
            'role' => ['required', Rule::in(self::ROLES)],
            ...UpdateProfileRequest::displayPreferenceRules(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Full name is required.',
            'name.max' => 'Use 100 characters or fewer.',
            'email.required' => 'Email is required.',
            'email.email' => 'Enter a valid email address.',
            'email.max' => 'Enter a valid email address.',
            'email.unique' => 'This email is already registered. Please log in.',
            ...self::passwordMessages(),
            'role.required' => 'Choose Student, Professor or Parent.',
            'role.in' => 'Choose Student, Professor or Parent.',
            ...UpdateProfileRequest::displayPreferenceMessages(),
        ];
    }

    /**
     * F1's rules for a new password and its confirmation, shared with
     * PUT /api/user/password.
     *
     * @return array<string, array<int, string>>
     */
    public static function passwordRules(): array
    {
        return [
            'password' => [
                'required',
                'string',
                'min:8',
                ...array_map(fn (string $pattern) => "regex:$pattern", self::PASSWORD_PATTERNS),
            ],
            'passwordConfirmation' => ['required', 'string', 'same:password'],
        ];
    }

    /**
     * F1's messages for passwordRules().
     *
     * @return array<string, string>
     */
    public static function passwordMessages(): array
    {
        return [
            'password.required' => 'Password is required.',
            'password.min' => 'Use at least 8 characters.',
            'password.regex' => 'Include an uppercase letter, a number, and a special character.',
            'passwordConfirmation.required' => 'Please confirm your password.',
            'passwordConfirmation.same' => 'Passwords do not match.',
        ];
    }

    /**
     * Emails are compared in lowercase, as they are stored; a name is one line.
     */
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
        $this->merge(UpdateProfileRequest::onOneLine($this->only('name')));
    }
}
