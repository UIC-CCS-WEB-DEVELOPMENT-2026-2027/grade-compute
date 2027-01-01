<?php

namespace App\Http\Requests\Enrolment;

use App\Http\Requests\ChecksListsFirst;
use App\Models\Enrolment;
use App\Support\ScoreText;
use App\Support\StudentEdits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * PATCH /api/enrolments/{enrolment}/terms/{term} (spec/api.md §5.4): any of the
 * term's targets, sandbox criteria and draft scores, whether the sandbox's target
 * follows the goal, and what a final term did to it. Only the fields sent change.
 */
class UpdateTermPlanRequest extends FormRequest
{
    use ChecksListsFirst;

    /** The most upcoming tasks a criterion can plan for (frontend/src/lib/sandbox.js MAX_UPCOMING). */
    public const MAX_UPCOMING = 20;

    private const CHANGE_MESSAGE = "That isn't a change to this target.";

    private const NOT_A_TASK = "Draft scores are only for this subject's tasks.";

    /**
     * Its own student only. Checked before the input, so someone else's enrolment
     * is a 404, never a 422 that would tell them it exists.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('enrolment'));
        StudentEdits::ensureOpen($this->route('enrolment'), $this->route('term'));

        return true;
    }

    /**
     * Of the criteria, only the leaves of the class's rule are kept.
     */
    protected function prepareForValidation(): void
    {
        if (is_array($this->input('criteria'))) {
            $leaves = $this->route('enrolment')->schoolClass->computationRule->leafIds();
            $this->merge(['criteria' => array_intersect_key($this->input('criteria'), array_flip($leaves))]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'desiredFinalGrade' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'sandboxDesiredFinalGrade' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'followsGoal' => ['sometimes', 'boolean'],
            'goalChange' => ['sometimes', 'required', 'array'],
            'goalChange.changeId' => ['required_with:goalChange', 'integer', Rule::exists('grade_status_changes', 'id')
                ->where('school_class_id', $this->route('enrolment')->school_class_id)
                ->where('to_status', 'finalized')],
            'goalChange.from' => ['required_with:goalChange', 'numeric', 'between:0,100'],
            'goalChange.to' => ['required_with:goalChange', 'numeric', 'between:0,100'],
            'goalChange.answer' => ['required_with:goalChange', Rule::in(['followed', 'changed', 'kept'])],
            'criteria' => ['sometimes', 'array'],
            'criteria.*' => ['array'],
            'criteria.*.upcoming' => ['sometimes', 'integer', 'between:0,'.self::MAX_UPCOMING],
            'criteria.*.expected' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'draftScores' => ['sometimes', 'array', 'max:'.$this->route('enrolment')->taskQuery()->count()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $upcoming = 'Use a whole number of upcoming tasks from 0 to '.self::MAX_UPCOMING.'.';
        $expected = 'Enter an expected percentage from 0 to 100, or leave it empty.';

        return [
            'draftScores.max' => self::NOT_A_TASK,
            'desiredFinalGrade.numeric' => UpdateTargetRequest::TARGET_MESSAGE,
            'desiredFinalGrade.between' => UpdateTargetRequest::TARGET_MESSAGE,
            'sandboxDesiredFinalGrade.numeric' => UpdateTargetRequest::TARGET_MESSAGE,
            'sandboxDesiredFinalGrade.between' => UpdateTargetRequest::TARGET_MESSAGE,
            'goalChange*' => self::CHANGE_MESSAGE,
            'criteria.*.upcoming.integer' => $upcoming,
            'criteria.*.upcoming.between' => $upcoming,
            'criteria.*.expected.numeric' => $expected,
            'criteria.*.expected.between' => $expected,
        ];
    }

    /**
     * Draft scores are only for this enrolment's tasks, each a valid score for its
     * task (or "" or null for none).
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            $drafts = $this->input('draftScores');
            if (! is_array($drafts) || $drafts === [] || $validator->errors()->has('draftScores')) {
                return;
            }
            /** @var Enrolment $enrolment */
            $enrolment = $this->route('enrolment');
            $maxScores = $enrolment->taskQuery()
                ->whereIn('id', array_keys($drafts))
                ->pluck('max_score', 'id');

            foreach ($drafts as $taskId => $text) {
                $max = $maxScores->get($taskId);
                if ($max === null) {
                    $validator->errors()->add("draftScores.$taskId", self::NOT_A_TASK);
                } elseif ($text !== null && (! is_string($text) || ! ScoreText::isValid($text, (int) $max))) {
                    $validator->errors()->add("draftScores.$taskId", ScoreText::message((int) $max));
                }
            }
        }];
    }
}
