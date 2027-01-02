<?php

namespace App\Http\Requests\Enrolment;

use App\Http\Requests\ChecksListsFirst;
use App\Support\ClassLinker;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/enrolments/join (spec/api.md §5.3): a professor's join code, and, to
 * link one of the student's own subjects, its enrolment and an outcome for each of
 * its tasks. ClassLinker checks that the outcomes fit the tasks as they are now.
 */
class JoinClassRequest extends FormRequest
{
    use ChecksListsFirst;

    /**
     * Students only (the route's role check).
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
        return [
            'joinCode' => ['required', 'string', 'max:20'],
            'linkEnrolmentId' => ['sometimes', 'nullable', 'integer'],
            'outcomes' => [$this->filled('linkEnrolmentId') ? 'present' : 'exclude', 'array', 'max:500'],
            'outcomes.*.ownTaskId' => ['required', 'integer:strict'],
            'outcomes.*.action' => ['required', 'in:pair,keep,move,remove'],
            'outcomes.*.taskId' => ['nullable', 'required_if:outcomes.*.action,pair', 'integer:strict'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'joinCode.required' => 'Enter the code your professor gave you.',
            'joinCode.max' => "This code isn't valid. Ask your professor for a new one.",
            'outcomes.*' => ClassLinker::CHANGED,
            'outcomes.present' => ClassLinker::CHANGED,
            'outcomes.array' => ClassLinker::CHANGED,
            'outcomes.max' => ClassLinker::CHANGED,
        ];
    }
}
