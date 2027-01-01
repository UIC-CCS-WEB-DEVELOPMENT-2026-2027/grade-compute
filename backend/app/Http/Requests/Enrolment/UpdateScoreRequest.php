<?php

namespace App\Http\Requests\Enrolment;

use App\Support\ScoreText;
use App\Support\StudentEdits;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * PUT /api/enrolments/{enrolment}/scores/{task} (spec/api.md §5.4): the student's
 * own score, as digits in text, or null (or "") to clear it.
 */
class UpdateScoreRequest extends FormRequest
{
    /**
     * Its own student only. Checked before the input, so someone else's enrolment
     * is a 404, never a 422 that would tell them it exists.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('enrolment'));
        // The task must be one of this enrolment's: the class's, or its own custom one.
        abort_unless(
            $this->route('enrolment')->taskQuery()->whereKey($this->route('task')->id)->exists(),
            404,
        );
        StudentEdits::ensureOpen($this->route('enrolment'), $this->route('task')->term);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $maxScore = (int) $this->route('task')->max_score;

        return [
            'studentReportedScore' => [
                'present',
                'nullable',
                function (string $attribute, mixed $value, Closure $fail) use ($maxScore) {
                    if (! is_string($value) || ! ScoreText::isValid($value, $maxScore)) {
                        $fail(ScoreText::message($maxScore));
                    }
                },
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'studentReportedScore.present' => ScoreText::message((int) $this->route('task')->max_score),
        ];
    }
}
