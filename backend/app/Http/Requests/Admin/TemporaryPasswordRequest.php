<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\Auth\RegisterRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * PUT /api/admin/users/{id}/temporary-password (spec/api.md §5.8): a temporary
 * password that follows F1's rules. Administrators only (the route's role check).
 */
class TemporaryPasswordRequest extends FormRequest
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
        return ['password' => self::passwordRules()];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return self::passwordMessages('password');
    }

    /**
     * F1's rules for a password, without its confirmation: the administrator
     * types it once and gives it to the person.
     *
     * @return list<string>
     */
    public static function passwordRules(): array
    {
        return RegisterRequest::passwordRules()['password'];
    }

    /**
     * F1's messages, for the field named $field.
     *
     * @return array<string, string>
     */
    public static function passwordMessages(string $field): array
    {
        $messages = [];
        foreach (RegisterRequest::passwordMessages() as $key => $message) {
            if (str_starts_with($key, 'password.')) {
                $messages[$field.substr($key, strlen('password'))] = $message;
            }
        }

        return $messages;
    }
}
