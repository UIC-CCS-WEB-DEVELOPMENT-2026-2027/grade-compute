<?php

namespace App\Http\Requests\Professor;

use App\Http\Controllers\Professor\AttendanceController;
use App\Http\Requests\ChecksListsFirst;
use App\Http\Requests\Concerns\ChecksAgain;
use App\Http\Requests\Enrolment\StoreCustomTaskRequest;
use App\Models\AttendanceMark;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Task;
use App\Support\ScoreText;
use App\Support\TaskNames;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * PUT /api/classes/{class}/record (spec/api.md §5.6, spec/roles/professor.md §5,
 * T-JM-86): one save for the whole class record. `tasks` are the new and changed
 * tasks (a new one has no id and a key the browser made); `scores` are up to one
 * per student and task of the class, whose `taskId` may be a new task's key.
 * With attendance on (T-JM-87), `sessions` are new sessions, each with a key, a
 * term and a date, and `marks` up to one per student and session of the class,
 * whose `sessionId` may be a new session's key, each with what it was when the
 * page loaded (`was`, T-JM-146). The redesign (T-JM-96) adds a
 * task's `description`, and `deletedTasks` and `deletedSessions`, the saved
 * tasks and sessions the save deletes; an id that isn't the class's (deleted
 * elsewhere already) is skipped. Every error is under its path
 * (`tasks.2.maxScore`, `scores.3.officialScore`, `sessions.0.heldOn`,
 * `marks.4.status`) in the words of the task form, the score check and the
 * attendance routes.
 */
class SaveClassRecordRequest extends FormRequest
{
    use ChecksAgain, ChecksListsFirst;

    public const MAX_TASKS = 100;

    public const NOT_IN_CLASS = 'This score is not in this class.';

    public const TASK_NOT_IN_CLASS = 'This task is not in this class.';

    public const TASK_TWICE = 'This task is in this save twice.';

    public const TASK_DELETED = 'This task is deleted in this save.';

    public const SESSION_NOT_IN_CLASS = 'This session is not in this class.';

    public const MARK_TWICE = 'This mark is in this save twice.';

    public const SESSION_DELETED = 'This session is deleted in this save.';

    public const MAX_SESSIONS = 100;

    public const TOO_MANY_SCORES = "There are more scores than this class's sheet holds.";

    public const TOO_MANY_MARKS = "There are more marks than this class's sheet holds.";

    public const TOO_MANY_DELETED_TASKS = 'There are more tasks to delete than this class has.';

    public const TOO_MANY_DELETED_SESSIONS = 'There are more sessions to delete than this class has.';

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
            'tasks.*.id' => ['present', 'nullable', 'integer:strict'],
            'tasks.*.key' => ['nullable', 'string', 'max:60'],
            'tasks.*.term' => ['required', Rule::in(Task::TERMS)],
            'tasks.*.criterionKey' => ['required', 'string', Rule::in($class->computationRule->leafIds())],
            'tasks.*.title' => ['required', 'string', 'max:100'],
            'tasks.*.description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'tasks.*.maxScore' => ['required', 'integer', 'min:1', 'max:'.StoreCustomTaskRequest::MAX_SCORE_LIMIT],
            'tasks.*.updatedAt' => ['present', 'nullable', 'string'],
            'deletedTasks' => ['sometimes', 'array', 'max:'.$class->tasks()->whereNull('enrolment_id')->count()],
            'deletedTasks.*.id' => ['required', 'integer:strict', 'distinct'],
            'deletedTasks.*.updatedAt' => ['present', 'nullable', 'string'],
            'deletedSessions' => ['sometimes', 'array', 'max:'.$class->sessions()->count()],
            'deletedSessions.*.id' => ['required', 'integer:strict'],
            'scores' => ['present', 'array', 'max:'.$this->sheetCells($class)],
            'scores.*.taskId' => ['required', $this->idOrKey(self::NOT_IN_CLASS)],
            'scores.*.enrolmentId' => ['required', 'integer:strict'],
            'scores.*.officialScore' => ['present', 'nullable', 'string'],
            'scores.*.updatedAt' => ['present', 'nullable', 'string'],
            'reason' => ['sometimes', 'nullable', 'string', 'max:200'],
            'sessions' => ['sometimes', 'array', 'max:'.self::MAX_SESSIONS],
            'sessions.*.key' => ['required', 'string', 'max:60'],
            'sessions.*.term' => ['required', Rule::in($class->terms())],
            'sessions.*.heldOn' => ['required', 'date_format:Y-m-d'],
            'marks' => ['sometimes', 'array', 'max:'.$this->sheetMarks($class)],
            'marks.*.sessionId' => ['required', $this->idOrKey(self::SESSION_NOT_IN_CLASS)],
            'marks.*.enrolmentId' => ['required', 'integer:strict'],
            'marks.*.status' => ['present', 'nullable', Rule::in(AttendanceMark::STATUSES)],
            'marks.*.was' => ['sometimes', 'nullable', Rule::in(AttendanceMark::STATUSES)],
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
            'tasks.*.description.max' => 'Use 255 characters or fewer.',
            'deletedTasks.*.id.distinct' => self::TASK_TWICE,
            'deletedTasks.max' => self::TOO_MANY_DELETED_TASKS,
            'deletedSessions.max' => self::TOO_MANY_DELETED_SESSIONS,
            'tasks.*.maxScore.required' => $max,
            'tasks.*.maxScore.integer' => $max,
            'tasks.*.maxScore.min' => $max,
            'tasks.*.maxScore.max' => $max,
            'scores.max' => self::TOO_MANY_SCORES,
            'reason.max' => 'Use 200 characters or fewer.',
            'sessions.*.term.required' => AttendanceController::NO_TERM,
            'sessions.*.term.in' => AttendanceController::NO_TERM,
            'sessions.*.heldOn.required' => AttendanceController::NO_DATE,
            'sessions.*.heldOn.date_format' => AttendanceController::NO_DATE,
            'marks.max' => self::TOO_MANY_MARKS,
            'marks.*.status.in' => 'Choose present, late or absent.',
            'marks.*.was.in' => 'Choose present, late or absent.',
        ];
    }

    /** A saved record's id, or a new one's key: text that isn't a number, so the two can't be mixed up. */
    private function idOrKey(string $message): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($message) {
            if (! is_int($value) && (! is_string($value) || ctype_digit($value))) {
                $fail($message);
            }
        };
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

    /**
     * The most marks one save can hold: each student of the class on each of its
     * sessions, the save's new sessions included (no fixed limit, as for scores).
     */
    private function sheetMarks(SchoolClass $class): int
    {
        $sessions = is_array($this->input('sessions')) ? count($this->input('sessions')) : 0;

        return $class->enrolments()->count() * ($class->sessions()->count() + $sessions);
    }

    protected function prepareForValidation(): void
    {
        $tasks = $this->input('tasks');
        if (is_array($tasks)) {
            $this->merge(['tasks' => array_map(function ($task) {
                if (! is_array($task)) {
                    return $task;
                }
                if (is_string($task['title'] ?? null)) {
                    $task['title'] = trim($task['title']);
                }
                // An empty description clears it, as the task form's does.
                if (is_string($task['description'] ?? null)) {
                    $description = trim($task['description']);
                    $task['description'] = $description === '' ? null : $description;
                }

                return $task;
            }, $tasks)]);
        }
    }

    /**
     * The ids in a list of deletions that are the given saved records' (the
     * others are skipped: deleted elsewhere already).
     *
     * @param  Collection<int, mixed>  $stored  keyed by id
     * @return array<int, true>
     */
    private function deletedIds(string $field, Collection $stored): array
    {
        $ids = [];
        foreach ($this->input($field, []) as $item) {
            if (is_array($item) && is_int($item['id'] ?? null) && $stored->has($item['id'])) {
                $ids[$item['id']] = true;
            }
        }

        return $ids;
    }

    /**
     * Each task is the class's (or new, with a key of its own), each cell is a
     * task of the save or of the class and a student of the class, none of them
     * is there twice, a new task is in a term the class shows, each score fits its
     * task's maximum as saved, and no maximum is lowered below an official score the
     * task keeps.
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
            $stored = TaskNames::tasksOf($class);
            $enrolments = $class->enrolments()->pluck('id')->flip();
            $deleted = $this->deletedIds('deletedTasks', $stored);

            // Each task of the save, by its id or its key: its maximum after the save.
            $maxima = [];
            foreach ($this->input('tasks') as $index => $task) {
                if ($task['id'] !== null) {
                    if (! $stored->has($task['id'])) {
                        $validator->errors()->add("tasks.$index.id", self::TASK_NOT_IN_CLASS);
                    } elseif (isset($deleted[$task['id']])) {
                        $validator->errors()->add("tasks.$index.id", self::TASK_DELETED);
                    } elseif (isset($maxima[$task['id']])) {
                        $validator->errors()->add("tasks.$index.id", self::TASK_TWICE);
                    }
                    $maxima[$task['id']] = $task['maxScore'];
                } elseif (! is_string($task['key'] ?? null) || $task['key'] === '' || ctype_digit($task['key']) || isset($maxima[$task['key']])) {
                    $validator->errors()->add("tasks.$index.key", 'Give each new task its own key.');
                } else {
                    $maxima[$task['key']] = $task['maxScore'];
                    if (! in_array($task['term'], $class->terms(), true)) {
                        $validator->errors()->add("tasks.$index.term", SchoolClass::TERM_NOT_SHOWN);
                    }
                }
            }

            // A saved task keeps its term, whatever the save says.
            $named = array_map(fn (array $task) => [
                'id' => $task['id'],
                'term' => $task['id'] === null ? $task['term'] : ($stored->get($task['id'])?->term ?? $task['term']),
                'title' => $task['title'],
            ], $this->input('tasks'));
            foreach (TaskNames::repeated($stored->reject(fn (Task $task) => isset($deleted[$task->id])), $named) as $index => $message) {
                $validator->errors()->add("tasks.$index.title", $message);
            }

            $typed = [];
            foreach ($this->input('scores') as $index => $entry) {
                $taskId = $entry['taskId'];
                if (is_int($taskId) && isset($deleted[$taskId])) {
                    $validator->errors()->add("scores.$index.taskId", self::TASK_DELETED);

                    continue;
                }
                $max = $maxima[$taskId] ?? (is_int($taskId) ? $stored->get($taskId)?->max_score : null);
                if ($max === null || ! $enrolments->has($entry['enrolmentId'])) {
                    $validator->errors()->add("scores.$index.officialScore", self::NOT_IN_CLASS);

                    continue;
                }
                if (array_key_exists($entry['enrolmentId'], $typed[$taskId] ?? [])) {
                    $validator->errors()->add("scores.$index.officialScore", SaveOfficialScoresRequest::SCORE_TWICE);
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

            $this->checkAttendance($validator, $class, $enrolments);
        }];
    }

    /**
     * New sessions (T-JM-87) have a key of their own and a date the class
     * doesn't have yet (a session the save deletes frees its date, T-JM-96);
     * each mark is a session of the class or of the save, not one it deletes,
     * and a student of the class. Attendance must be on.
     *
     * @param  Collection<int, int>  $enrolments
     */
    private function checkAttendance(Validator $validator, SchoolClass $class, Collection $enrolments): void
    {
        $sessions = $this->input('sessions', []);
        $marks = $this->input('marks', []);
        $deletions = $this->input('deletedSessions', []);
        if ($sessions === [] && $marks === [] && $deletions === []) {
            return;
        }
        if ($class->attendance === null) {
            $where = $sessions !== [] ? 'sessions' : ($deletions !== [] ? 'deletedSessions' : 'marks');
            $validator->errors()->add($where, AttendanceController::OFF);

            return;
        }
        $saved = $class->sessions()->get()->keyBy('id');
        $deleted = $this->deletedIds('deletedSessions', $saved);
        $dates = $saved->reject(fn ($session) => isset($deleted[$session->id]))
            ->map(fn ($session) => $session->held_on->toDateString())->values()->all();
        $keys = [];
        foreach ($sessions as $index => $session) {
            if (ctype_digit($session['key']) || isset($keys[$session['key']])) {
                $validator->errors()->add("sessions.$index.key", 'Give each new session its own key.');
            }
            $keys[$session['key']] = true;
            if (in_array($session['heldOn'], $dates, true)) {
                $validator->errors()->add("sessions.$index.heldOn", AttendanceController::TAKEN);
            }
            $dates[] = $session['heldOn'];
        }
        $marked = [];
        foreach ($marks as $index => $mark) {
            $sessionId = $mark['sessionId'];
            if (! (is_int($sessionId) ? $saved->has($sessionId) : isset($keys[$sessionId]))) {
                $validator->errors()->add("marks.$index.sessionId", self::SESSION_NOT_IN_CLASS);
            } elseif (is_int($sessionId) && isset($deleted[$sessionId])) {
                $validator->errors()->add("marks.$index.sessionId", self::SESSION_DELETED);
            }
            if (! $enrolments->has($mark['enrolmentId'])) {
                $validator->errors()->add("marks.$index.enrolmentId", 'This student is not in this class.');
            }
            if (isset($marked[$sessionId][$mark['enrolmentId']])) {
                $validator->errors()->add("marks.$index.status", self::MARK_TWICE);
            }
            $marked[$sessionId][$mark['enrolmentId']] = true;
        }
    }

    /**
     * Whether a task keeps an official score above a new maximum after the save: one
     * the save doesn't replace. The students' own scores aren't checked (T-JM-165).
     *
     * @param  array<int, int|null>  $typed  the save's official scores, by enrolment
     */
    private function keepsScoreAbove(int $taskId, int $max, array $typed): bool
    {
        return Score::where('task_id', $taskId)->where('official_score', '>', $max)->whereHas('enrolment')->pluck('enrolment_id')
            ->contains(fn (int $enrolmentId) => ! array_key_exists($enrolmentId, $typed) || $typed[$enrolmentId] > $max);
    }
}
