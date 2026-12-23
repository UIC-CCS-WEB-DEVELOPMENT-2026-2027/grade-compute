<?php

namespace App\Http\Requests\Enrolment;

use App\Support\StudentEdits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * PATCH /api/enrolments/{enrolment} (spec/api.md §5.4): the record's target grade.
 */
class UpdateTargetRequest extends FormRequest
{
    public const TARGET_MESSAGE = 'Enter a target grade from 0 to 100.';

    /**
     * Its own student only. Checked before the input, so someone else's enrolment
     * is a 404, never a 422 that would tell them it exists.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('enrolment'));
        StudentEdits::ensureOpen($this->route('enrolment'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'desiredFinalGrade' => ['required', 'numeric', 'between:0,100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'desiredFinalGrade.required' => self::TARGET_MESSAGE,
            'desiredFinalGrade.numeric' => self::TARGET_MESSAGE,
            'desiredFinalGrade.between' => self::TARGET_MESSAGE,
        ];
    }
}
