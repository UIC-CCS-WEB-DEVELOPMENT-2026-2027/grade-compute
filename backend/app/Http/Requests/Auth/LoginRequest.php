<?php

namespace App\Http\Requests\Auth;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

/**
 * POST /api/login (spec/api.md §5.1). Only the shape is checked here; a wrong
 * email or password is the controller's "The email or password is incorrect."
 */
class LoginRequest extends FormRequest
{
    /**
     * Anyone may try to sign in (rate-limited in AppServiceProvider).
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
            'email' => ['required', 'string'],
            'password' => ['required', 'string'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.required' => 'Email is required.',
            'password.required' => 'Password is required.',
        ];
    }

    /**
     * A typed email as the `users` table stores it (User::email()): lowercase, with
     * no spaces around it. Anything but text is left for the rules to refuse.
     */
    public static function asStored(mixed $email): mixed
    {
        return is_string($email) ? Str::lower(trim($email)) : $email;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => self::asStored($this->input('email'))]);
    }
}
