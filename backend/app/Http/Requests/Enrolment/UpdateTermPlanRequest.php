<?php

namespace App\Http\Requests\Enrolment;

use App\Models\Enrolment;
use App\Support\ScoreText;
use App\Support\StudentEdits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * PATCH /api/enrolments/{enrolment}/terms/{term} (spec/api.md §5.4): any of the
 * term's targets, sandbox criteria and draft scores. Only the fields sent change.
 */
class UpdateTermPlanRequest extends FormRequest
{
    /** The most upcoming tasks a criterion can plan for (frontend/src/lib/sandbox.js MAX_UPCOMING). */
    public const MAX_UPCOMING = 20;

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
            'desiredFinalGrade' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'sandboxDesiredFinalGrade' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'criteria' => ['sometimes', 'array'],
            'criteria.*' => ['array'],
            'criteria.*.upcoming' => ['sometimes', 'integer', 'between:0,'.self::MAX_UPCOMING],
            'criteria.*.expected' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'draftScores' => ['sometimes', 'array'],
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
            'desiredFinalGrade.numeric' => UpdateTargetRequest::TARGET_MESSAGE,
            'desiredFinalGrade.between' => UpdateTargetRequest::TARGET_MESSAGE,
            'sandboxDesiredFinalGrade.numeric' => UpdateTargetRequest::TARGET_MESSAGE,
            'sandboxDesiredFinalGrade.between' => UpdateTargetRequest::TARGET_MESSAGE,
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
            if (! is_array($drafts) || $drafts === []) {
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
                    $validator->errors()->add("draftScores.$taskId", "Draft scores are only for this subject's tasks.");
                } elseif ($text !== null && (! is_string($text) || ! ScoreText::isValid($text, (int) $max))) {
                    $validator->errors()->add("draftScores.$taskId", ScoreText::message((int) $max));
                }
            }
        }];
    }
}
