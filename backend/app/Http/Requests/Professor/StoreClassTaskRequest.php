<?php

namespace App\Http\Requests\Professor;

use App\Http\Requests\Concerns\ChecksAgain;
use App\Http\Requests\Enrolment\StoreCustomTaskRequest;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Support\TaskNames;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * POST /api/classes/{class}/tasks (spec/api.md §5.6, spec/roles/professor.md
 * §5): a task of the class, under a leaf criterion of its rule, with the
 * custom-task form's messages and a name no other task of its term has
 * (T-JM-199). Its professor only.
 */
class StoreClassTaskRequest extends FormRequest
{
    use ChecksAgain;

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
        /** @var SchoolClass $class */
        $class = $this->route('class');

        return [
            'term' => ['required', Rule::in(Task::TERMS), $class->shownTermRule()],
            'criterionKey' => ['required', 'string', Rule::in($class->computationRule->leafIds())],
            ...self::fieldRules('required'),
        ];
    }

    /**
     * The title, description and maximum, for a new task or an edit.
     *
     * @return array<string, array<int, string>>
     */
    public static function fieldRules(string $presence): array
    {
        return [
            'title' => [$presence, 'string', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'maxScore' => [$presence, 'integer', 'min:1', 'max:'.StoreCustomTaskRequest::MAX_SCORE_LIMIT],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $max = StoreCustomTaskRequest::MAX_SCORE_MESSAGE;

        return [
            'term.required' => 'Choose prelim, midterm or finals.',
            'term.in' => 'Choose prelim, midterm or finals.',
            'criterionKey.required' => "Choose one of this class's criteria.",
            'criterionKey.in' => "Choose one of this class's criteria.",
            'title.required' => 'Please enter a task name.',
            'title.max' => 'Use 100 characters or fewer.',
            'description.max' => 'Use 255 characters or fewer.',
            'maxScore.required' => $max,
            'maxScore.integer' => $max,
            'maxScore.min' => $max,
            'maxScore.max' => $max,
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if (! $validator->errors()->hasAny(['term', 'title'])) {
                $this->checkName($validator, $this->route('class'), null, $this->input('term'));
            }
        }];
    }

    /** Refuses a title another task of the class has in the term. $task: the one renamed, or null for a new one. */
    protected function checkName(Validator $validator, SchoolClass $class, ?Task $task, string $term): void
    {
        $named = ['id' => $task?->id, 'term' => $term, 'title' => $this->input('title')];
        foreach (TaskNames::repeated(TaskNames::tasksOf($class), [$named]) as $message) {
            $validator->errors()->add('title', $message);
        }
    }

    protected function prepareForValidation(): void
    {
        foreach (['title', 'description'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $field === 'description' && $value === '' ? null : $value]);
            }
        }
    }
}
