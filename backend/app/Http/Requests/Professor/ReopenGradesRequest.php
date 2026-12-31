<?php

namespace App\Http\Requests\Professor;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/classes/{class}/grades/{term}/reopen (spec/api.md §5.10): the reason,
 * which the students see. Laravel trims it first.
 */
class ReopenGradesRequest extends FormRequest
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
        return ['reason' => ['required', 'string', 'max:200']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reason.required' => 'Give the reason. Your students see it.',
            'reason.string' => 'Give the reason. Your students see it.',
            'reason.max' => 'Use 200 characters or fewer.',
        ];
    }
}
