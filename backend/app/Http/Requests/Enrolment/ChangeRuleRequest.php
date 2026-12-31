<?php

namespace App\Http\Requests\Enrolment;

use App\Support\RuleChange;
use App\Support\StudentEdits;
use App\Support\StudentSubjects;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * PATCH /api/enrolments/{enrolment}/rule (spec/api.md §5.4): the new rule, and where the
 * tasks of each criterion go. Whether they fit the tasks is RuleChange's check, made
 * while nothing else can change them.
 */
class ChangeRuleRequest extends FormRequest
{
    /**
     * Its own student only. Checked before the input, so someone else's enrolment
     * is a 404, never a 422 that would tell them it exists.
     */
    public function authorize(): bool
    {
        Gate::authorize('update', $this->route('enrolment'));
        RuleChange::ensureOwnSubject($this->route('enrolment'));
        StudentEdits::ensureOpen($this->route('enrolment'));

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'computationRuleId' => ['required', 'integer'],
            'moves' => ['present', 'array'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'computationRuleId.required' => 'Please choose a grading rule.',
            'computationRuleId.integer' => StudentSubjects::CHOOSE_RULE,
            'moves.present' => RuleChange::CHANGED,
            'moves.array' => RuleChange::CHANGED,
        ];
    }
}
