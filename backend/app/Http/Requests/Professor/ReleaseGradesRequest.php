<?php

namespace App\Http\Requests\Professor;

use App\Support\Semesters;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/classes/{class}/grades/{term}/release (spec/api.md §5.10): an optional
 * date to review until, today in Manila or later.
 */
class ReleaseGradesRequest extends FormRequest
{
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('class'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $today = now()->setTimezone(Semesters::TIMEZONE)->toDateString();

        return ['reviewUntil' => ['bail', 'nullable', 'date_format:Y-m-d', "after_or_equal:$today"]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reviewUntil.date_format' => 'Choose today or a later date.',
            'reviewUntil.after_or_equal' => 'Choose today or a later date.',
        ];
    }
}
