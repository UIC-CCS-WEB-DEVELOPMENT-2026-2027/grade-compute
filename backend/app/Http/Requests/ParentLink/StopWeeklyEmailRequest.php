<?php

namespace App\Http\Requests\ParentLink;

use App\Models\User;
use App\Support\WeeklyEmail;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/parent-emails/stop (spec/api.md §5.7, T-JM-196): the key in the email's
 * "Stop these emails". Whoever has it may stop that parent's emails, signed in or not.
 */
class StopWeeklyEmailRequest extends FormRequest
{
    public const NOT_VALID = "This link doesn't work. Turn the emails off in Settings.";

    private ?User $parent = null;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return ['token' => ['bail', 'required', 'string', function (string $attribute, string $token, Closure $fail) {
            $this->parent = WeeklyEmail::parentOf($token);
            if ($this->parent === null) {
                $fail(self::NOT_VALID);
            }
        }]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['token.*' => self::NOT_VALID];
    }

    /** The parent whose email the key came from. */
    public function parent(): User
    {
        return $this->parent;
    }
}
