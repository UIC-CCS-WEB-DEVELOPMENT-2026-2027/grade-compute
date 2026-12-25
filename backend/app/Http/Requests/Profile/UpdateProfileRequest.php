<?php

namespace App\Http\Requests\Profile;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PATCH /api/profile (spec/api.md §5.2): any of the Settings fields. Only the
 * fields sent change. The lengths are the columns' (spec/data-model.md §5).
 */
class UpdateProfileRequest extends FormRequest
{
    /** Each text field and its column's length. `name` is on users, the rest on profiles. */
    public const LENGTHS = [
        'name' => 100,
        'username' => 30,
        'phone' => 30,
        'studentNumber' => 30,
        'program' => 100,
        'yearLevel' => 30,
        'programSection' => 30,
        'bio' => 500,
    ];

    /** The three notification toggles. */
    public const TOGGLES = ['emailNotifications', 'systemNotifications', 'gradeNotifications'];

    /** The display options (F21, F29) and the values each may be saved with. Null clears one. */
    public const DISPLAY_PREFERENCES = ['reading' => ['easier'], 'view' => ['simple']];

    /** The message for a display option or value that doesn't exist (spec/api.md §5.2). */
    public const DISPLAY_PREFERENCE_MESSAGE = "This display setting isn't available.";

    /**
     * Only the signed-in user's own profile is changed (the controller's policy check).
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Each text with its tabs, line breaks and other control characters made one
     * space: a name is one line on every screen and one cell in a spreadsheet.
     *
     * @param  array<string, mixed>  $fields
     * @return array<string, mixed>
     */
    public static function onOneLine(array $fields): array
    {
        return array_map(fn (mixed $value) => is_string($value)
            ? trim(preg_replace('/[\s\p{Cc}\p{Zl}\p{Zp}]*[\p{Cc}\p{Zl}\p{Zp}][\s\p{Cc}\p{Zl}\p{Zp}]*/u', ' ', $value) ?? '')
            : $value, $fields);
    }

    /** Every text field but the bio is one line. */
    protected function prepareForValidation(): void
    {
        $this->merge(self::onOneLine($this->only(array_diff(array_keys(self::LENGTHS), ['bio']))));
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $rules = ['name' => ['sometimes', 'required', 'string', 'max:100']];
        foreach (self::LENGTHS as $field => $length) {
            if ($field !== 'name') {
                $rules[$field] = ['sometimes', 'nullable', 'string', "max:$length"];
            }
        }
        $rules['username'][] = Rule::unique('profiles', 'username')
            ->ignore($this->user()->profile()->value('id'));
        foreach (self::TOGGLES as $toggle) {
            $rules[$toggle] = ['sometimes', 'boolean'];
        }

        return [...$rules, ...self::displayPreferenceRules()];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $messages = [
            'name.required' => 'Full name is required.',
            'username.unique' => 'This username is taken.',
        ];
        foreach (self::LENGTHS as $field => $length) {
            $messages["$field.max"] = "Use $length characters or fewer.";
        }

        return [...$messages, ...self::displayPreferenceMessages()];
    }

    /**
     * The rules for `displayPreferences`, shared with POST /api/register.
     *
     * @return array<string, array<int, mixed>>
     */
    public static function displayPreferenceRules(): array
    {
        $options = array_keys(self::DISPLAY_PREFERENCES);
        $rules = ['displayPreferences' => ['sometimes', 'array:'.implode(',', $options)]];
        foreach (self::DISPLAY_PREFERENCES as $option => $values) {
            $rules["displayPreferences.$option"] = ['sometimes', 'nullable', Rule::in($values)];
        }

        return $rules;
    }

    /**
     * The messages for displayPreferenceRules().
     *
     * @return array<string, string>
     */
    public static function displayPreferenceMessages(): array
    {
        $messages = ['displayPreferences.array' => self::DISPLAY_PREFERENCE_MESSAGE];
        foreach (array_keys(self::DISPLAY_PREFERENCES) as $option) {
            $messages["displayPreferences.$option.in"] = self::DISPLAY_PREFERENCE_MESSAGE;
        }

        return $messages;
    }
}
