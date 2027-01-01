<?php

namespace App\Http\Requests\Auth;

use App\Http\Controllers\Auth\EmailCodeController;
use App\Http\Requests\Concerns\AsksForConsent;
use App\Http\Requests\Profile\UpdateProfileRequest;
use App\Support\CommonPasswords;
use App\Support\EmailConfirmation;
use App\Support\ProfessorVerification;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /api/register (spec/api.md §5.1). The messages are F1's, the same the
 * browser shows, so a mistake reads the same wherever it was caught.
 */
class RegisterRequest extends FormRequest
{
    use AsksForConsent;

    /** The roles people can register as. */
    public const ROLES = ['student', 'professor', 'parent'];

    /**
     * The browser's password checks (frontend/src/features/auth/lib/accounts.js):
     * an uppercase letter, a number and a special character, as one message.
     */
    public const PASSWORD_PATTERNS = ['/[A-Z]/', '/[0-9]/', '/[^A-Za-z0-9\s]/'];

    /** What makes an email one, whether or not an account uses it. */
    public const EMAIL_SHAPE = ['required', 'string', 'email', 'max:255'];

    /** The most the hash reads (bcrypt), in bytes: a plain character is one. */
    public const PASSWORD_MAX = 72;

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
            'email' => self::emailRule(),
            ...self::passwordRules(),
            'role' => ['required', Rule::in(self::ROLES)],
            // Another role's is ignored.
            'professorCode' => [Rule::excludeIf($this->input('role') !== 'professor'), 'bail', 'nullable', $this->confirmedEmail(...), self::rightCode(...)],
            ...$this->consentRules($this->input('role') === 'student', $this->input('email')),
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
            ...self::emailMessages(),
            ...self::passwordMessages(),
            'role.required' => 'Choose Student, Professor or Parent.',
            'role.in' => 'Choose Student, Professor or Parent.',
            ...$this->consentMessages(),
            ...UpdateProfileRequest::displayPreferenceMessages(),
        ];
    }

    /**
     * A new account's email, also for the code that confirms it (T-JM-177).
     *
     * @return array<int, mixed>
     */
    public static function emailRule(): array
    {
        return [...self::EMAIL_SHAPE, Rule::unique('users', 'email')];
    }

    /**
     * @return array<string, string>
     */
    public static function emailMessages(): array
    {
        return [
            'email.required' => 'Email is required.',
            'email.email' => 'Enter a valid email address.',
            'email.max' => 'Enter a valid email address.',
            'email.unique' => 'This email is already registered. Please log in.',
        ];
    }

    /** "Verified" stands beside the professor's email, so the email comes first (T-JM-177). */
    private function confirmedEmail(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $this->hasConfirmedEmail()) {
            $fail('Confirm your email first. You can add this code later in Settings.');
        }
    }

    /** Whether the new account's email counts as confirmed, or the site can't confirm any. */
    private function hasConfirmedEmail(): bool
    {
        $email = $this->input('email');

        return ! EmailConfirmation::isOffered()
            || EmailCodeController::confirmedWhileRegistering($this, $email)
            || (is_string($email) && EmailConfirmation::isTestAddress($email));
    }

    /** A wrong code creates no account, so nobody registers thinking they are verified. */
    private static function rightCode(string $attribute, mixed $value, Closure $fail): void
    {
        if (! ProfessorVerification::isRightCode($value)) {
            $fail("This professor code isn't right. Check it, or leave it empty.");
        }
    }

    /**
     * F1's rules for a new password and its confirmation, shared with
     * PUT /api/user/password.
     *
     * @return array<string, array<int, string|Closure>>
     */
    public static function passwordRules(): array
    {
        return [
            'password' => [
                'required',
                'string',
                'min:8',
                self::readWhole(...),
                ...array_map(fn (string $pattern) => "regex:$pattern", self::PASSWORD_PATTERNS),
                self::notCommon(...),
            ],
            'passwordConfirmation' => ['required', 'string', 'same:password'],
        ];
    }

    private static function readWhole(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && strlen($value) > self::PASSWORD_MAX) {
            $fail('Use 72 characters or fewer.');
        }
    }

    private static function notCommon(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && CommonPasswords::has($value)) {
            $fail('This password is too common. Choose another one.');
        }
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
        $this->merge(['email' => LoginRequest::asStored($this->input('email'))]);
        $this->merge(UpdateProfileRequest::onOneLine($this->only('name')));
        $this->readParentEmail();
    }
}
