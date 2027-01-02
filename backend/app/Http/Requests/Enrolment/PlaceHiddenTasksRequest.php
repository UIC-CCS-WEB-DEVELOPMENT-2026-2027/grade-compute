<?php

namespace App\Http\Requests\Enrolment;

use App\Http\Requests\ChecksListsFirst;
use App\Support\HiddenTasks;
use App\Support\StudentEdits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/enrolments/{enrolment}/hidden-tasks (spec/api.md §5.4): an outcome for
 * each of the student's own tasks in a term the class doesn't show. HiddenTasks
 * checks that they fit the tasks as they are now.
 */
class PlaceHiddenTasksRequest extends FormRequest
{
    use ChecksListsFirst;

    /**
     * Its own student only, while the subject is open. Checked before the input, so
     * someone else's enrolment is a 404, never a 422 that would tell them it exists.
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
            'outcomes' => ['present', 'array', 'max:500'],
            'outcomes.*.ownTaskId' => ['required', 'integer:strict'],
            'outcomes.*.action' => ['required', 'in:move,pair,remove'],
            'outcomes.*.taskId' => ['nullable', 'required_if:outcomes.*.action,pair', 'integer:strict'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'outcomes.*.ownTaskId' => HiddenTasks::CHANGED,
            'outcomes.*.action' => HiddenTasks::CHANGED,
            'outcomes.*.taskId' => HiddenTasks::CHANGED,
            'outcomes.present' => HiddenTasks::CHANGED,
            'outcomes.array' => HiddenTasks::CHANGED,
            'outcomes.max' => HiddenTasks::CHANGED,
        ];
    }
}
