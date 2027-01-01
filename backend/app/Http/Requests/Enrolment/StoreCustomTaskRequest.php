<?php

namespace App\Http\Requests\Enrolment;

use App\Models\Enrolment;
use App\Models\Task;
use App\Support\StudentEdits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * POST /api/enrolments/{enrolment}/tasks (spec/api.md §5.4): a custom task, with the
 * messages Current Term Records shows today. The criterion must be a leaf of the
 * class's rule.
 */
class StoreCustomTaskRequest extends FormRequest
{
    public const MAX_SCORE_MESSAGE = 'Please enter a whole-number maximum score greater than zero.';

    /** The largest maximum score accepted, so the number fits its column. */
    public const MAX_SCORE_LIMIT = 100000;

    /**
     * Its own student only. Checked before the input, so someone else's enrolment
     * is a 404, never a 422 that would tell them it exists.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('enrolment'));
        // Not validated yet: anything but a term is left to the rules.
        $term = $this->input('term');
        StudentEdits::ensureOpen($this->route('enrolment'), in_array($term, Task::TERMS, true) ? $term : null);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Enrolment $enrolment */
        $enrolment = $this->route('enrolment');

        return [
            'term' => ['required', Rule::in(Task::TERMS), $enrolment->schoolClass->shownTermRule()],
            'criterionKey' => ['required', 'string', Rule::in($enrolment->schoolClass->computationRule->leafIds())],
            'title' => ['required', 'string', 'max:100'],
            'maxScore' => ['required', 'integer', 'min:1', 'max:'.self::MAX_SCORE_LIMIT],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'term.required' => 'Choose prelim, midterm or finals.',
            'term.in' => 'Choose prelim, midterm or finals.',
            'criterionKey.required' => "Choose one of this subject's criteria.",
            'criterionKey.in' => "Choose one of this subject's criteria.",
            'title.required' => 'Please enter a task name.',
            'title.max' => 'Use 100 characters or fewer.',
            'maxScore.required' => self::MAX_SCORE_MESSAGE,
            'maxScore.integer' => self::MAX_SCORE_MESSAGE,
            'maxScore.min' => self::MAX_SCORE_MESSAGE,
            'maxScore.max' => self::MAX_SCORE_MESSAGE,
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('title'))) {
            $this->merge(['title' => trim($this->input('title'))]);
        }
    }
}
