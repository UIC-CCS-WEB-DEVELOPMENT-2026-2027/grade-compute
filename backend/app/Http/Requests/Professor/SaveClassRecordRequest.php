<?php

namespace App\Http\Requests\Professor;

use App\Http\Requests\Enrolment\StoreCustomTaskRequest;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Support\ScoreText;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * PUT /api/classes/{class}/record (spec/api.md §5.6, spec/roles/professor.md §5,
 * T-JM-86): one save for the whole class record. `tasks` are the new and changed
 * tasks (a new one has no id and a key the browser made); `scores` are up to one
 * per student and task of the class, whose `taskId` may be a new task's key.
 * Every error is under its path (`tasks.2.maxScore`, `scores.3.officialScore`)
 * in the words of the task form and the score check.
 */
class SaveClassRecordRequest extends FormRequest
{
    public const MAX_TASKS = 100;

    public const NOT_IN_CLASS = 'This score is not in this class.';

    public const TASK_NOT_IN_CLASS = 'This task is not in this class.';

    public const TOO_MANY_SCORES = "There are more scores than this class's sheet holds.";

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
            'tasks' => ['present', 'array', 'max:'.self::MAX_TASKS],
            'tasks.*.id' => ['present', 'nullable', 'integer'],
            'tasks.*.key' => ['nullable', 'string', 'max:60'],
            'tasks.*.term' => ['required', Rule::in(Task::TERMS)],
            'tasks.*.criterionKey' => ['required', 'string', Rule::in($class->computationRule->leafIds())],
            'tasks.*.title' => ['required', 'string', 'max:100'],
            'tasks.*.maxScore' => ['required', 'integer', 'min:1', 'max:'.StoreCustomTaskRequest::MAX_SCORE_LIMIT],
            'tasks.*.updatedAt' => ['present', 'nullable', 'string'],
            'scores' => ['present', 'array', 'max:'.$this->sheetCells($class)],
            'scores.*.taskId' => ['required'],
            'scores.*.enrolmentId' => ['required', 'integer'],
            'scores.*.officialScore' => ['present', 'nullable', 'string'],
            'scores.*.updatedAt' => ['present', 'nullable', 'string'],
            'reason' => ['sometimes', 'nullable', 'string', 'max:200'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $max = StoreCustomTaskRequest::MAX_SCORE_MESSAGE;

        return [
            'tasks.*.term.required' => 'Choose prelim, midterm or finals.',
            'tasks.*.term.in' => 'Choose prelim, midterm or finals.',
            'tasks.*.criterionKey.required' => "Choose one of this class's criteria.",
            'tasks.*.criterionKey.in' => "Choose one of this class's criteria.",
            'tasks.*.title.required' => 'Please enter a task name.',
            'tasks.*.title.max' => 'Use 100 characters or fewer.',
            'tasks.*.maxScore.required' => $max,
            'tasks.*.maxScore.integer' => $max,
            'tasks.*.maxScore.min' => $max,
            'tasks.*.maxScore.max' => $max,
            'scores.max' => self::TOO_MANY_SCORES,
            'reason.max' => 'Use 200 characters or fewer.',
        ];
    }

    /**
     * The most cells one save can hold: each student of the class on each of its
     * tasks, the save's new tasks included. There is no fixed limit (owner
     * decision, 2026-12-03): a whole sheet always saves at once, all or nothing.
     */
    private function sheetCells(SchoolClass $class): int
    {
        $tasks = is_array($this->input('tasks')) ? $this->input('tasks') : [];
        $newTasks = count(array_filter($tasks, fn ($task) => is_array($task) && ($task['id'] ?? null) === null));

        return $class->enrolments()->count() * ($class->tasks()->whereNull('enrolment_id')->count() + $newTasks);
    }

    protected function prepareForValidation(): void
    {
        $tasks = $this->input('tasks');
        if (is_array($tasks)) {
            $this->merge(['tasks' => array_map(
                fn ($task) => is_array($task) && is_string($task['title'] ?? null) ? [...$task, 'title' => trim($task['title'])] : $task,
                $tasks,
            )]);
        }
    }

    /**
     * Each task is the class's (or new, with a key of its own), each cell is a
     * task of the save or of the class and a student of the class, each score
     * fits its task's maximum as saved, and no maximum is lowered below a score
     * the task keeps, the students' own included.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            /** @var SchoolClass $class */
            $class = $this->route('class');
            $stored = $class->tasks()->whereNull('enrolment_id')->get()->keyBy('id');
            $enrolments = $class->enrolments()->pluck('id')->flip();

            // Each task of the save, by its id or its key: its maximum after the save.
            $maxima = [];
            foreach ($this->input('tasks') as $index => $task) {
                if ($task['id'] !== null) {
                    if (! $stored->has($task['id'])) {
                        $validator->errors()->add("tasks.$index.id", self::TASK_NOT_IN_CLASS);
                    }
                    $maxima[$task['id']] = $task['maxScore'];
                } elseif (! is_string($task['key'] ?? null) || $task['key'] === '' || ctype_digit($task['key']) || isset($maxima[$task['key']])) {
                    $validator->errors()->add("tasks.$index.key", 'Give each new task its own key.');
                } else {
                    $maxima[$task['key']] = $task['maxScore'];
                }
            }

            $typed = [];
            foreach ($this->input('scores') as $index => $entry) {
                $taskId = $entry['taskId'];
                $max = $maxima[$taskId] ?? (is_int($taskId) ? $stored->get($taskId)?->max_score : null);
                if ($max === null || ! $enrolments->has($entry['enrolmentId'])) {
                    $validator->errors()->add("scores.$index.officialScore", self::NOT_IN_CLASS);

                    continue;
                }
                $text = trim((string) ($entry['officialScore'] ?? ''));
                if (! ScoreText::isValid($text, $max)) {
                    $validator->errors()->add("scores.$index.officialScore", ScoreText::message($max));
                }
                $typed[$taskId][$entry['enrolmentId']] = $text === '' ? null : (int) $text;
            }

            foreach ($this->input('tasks') as $index => $task) {
                if ($task['id'] !== null && $stored->has($task['id']) && $this->keepsScoreAbove($task['id'], $task['maxScore'], $typed[$task['id']] ?? [])) {
                    $validator->errors()->add("tasks.$index.maxScore", UpdateClassTaskRequest::BELOW_SCORES);
                }
            }
        }];
    }

    /**
     * Whether a task keeps a score above a new maximum after the save: an
     * official score the save doesn't replace, or a student's own score.
     *
     * @param  array<int, int|null>  $typed  the save's official scores, by enrolment
     */
    private function keepsScoreAbove(int $taskId, int $max, array $typed): bool
    {
        return Score::where('task_id', $taskId)->get()->contains(fn (Score $score) => ($score->student_reported_score ?? 0) > $max
            || (array_key_exists($score->enrolment_id, $typed) ? ($typed[$score->enrolment_id] ?? 0) : ($score->official_score ?? 0)) > $max);
    }
}
