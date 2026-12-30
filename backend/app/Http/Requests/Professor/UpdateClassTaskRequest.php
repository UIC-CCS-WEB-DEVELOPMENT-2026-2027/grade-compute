<?php

namespace App\Http\Requests\Professor;

use App\Models\Task;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * PATCH /api/tasks/{task} (spec/api.md §5.6, spec/roles/professor.md §5): the
 * title, description or maximum of a class's task, by its professor, with the
 * `updatedAt` it was loaded with. A maximum lower than an official score is
 * refused; the students' own scores aren't checked, so nothing tells the
 * professor about them (T-JM-165). So is a new name another task of its term
 * has (T-JM-199).
 */
class UpdateClassTaskRequest extends StoreClassTaskRequest
{
    public const BELOW_SCORES = 'Some scores are higher than this maximum.';

    public function authorize(): bool
    {
        /** @var Task $task */
        $task = $this->route('task');
        // A student's own task is theirs, never the professor's (404).
        abort_if($task->enrolment_id !== null, 404);
        Gate::authorize('update', $task);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [...self::fieldRules('sometimes'), 'updatedAt' => ['required', 'string']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [...parent::messages(), 'updatedAt.required' => 'Reload the class, then save again.'];
    }

    /**
     * Whether a student in the class has an official score higher than this on the
     * task. One who left doesn't count (ClassMembership::enter clears such a score).
     */
    public static function hasScoreAbove(Task $task, int $max): bool
    {
        return $task->scores()->where('official_score', '>', $max)->whereHas('enrolment')->exists();
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            /** @var Task $task */
            $task = $this->route('task');
            if ($this->has('title') && ! $validator->errors()->has('title')) {
                $this->checkName($validator, $task->schoolClass, $task, $task->term);
            }
            $max = $this->input('maxScore');
            if (! $validator->errors()->has('maxScore') && is_int($max)
                && self::hasScoreAbove($task, $max)) {
                $validator->errors()->add('maxScore', self::BELOW_SCORES);
            }
        }];
    }
}
