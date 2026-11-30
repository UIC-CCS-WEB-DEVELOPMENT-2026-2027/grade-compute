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

    /**
     * Only the signed-in user's own profile is changed (the controller's policy check).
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

        return $rules;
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

        return $messages;
    }
}
