<?php

namespace App\Http\Requests\Professor;

use App\Http\Requests\ChecksListsFirst;
use App\Http\Requests\Concerns\ChecksAgain;
use App\Models\SchoolClass;
use App\Support\ScoreText;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * PUT /api/classes/{class}/official-scores (spec/api.md §5.6,
 * spec/roles/professor.md §5): up to 500 cells of the grid, each a class task
 * and an enrolment of this class, with a score checked as every score is
 * (spec/grading-rules.md §4). A refused cell's message is under
 * `entries.<n>.officialScore`.
 */
class SaveOfficialScoresRequest extends FormRequest
{
    use ChecksAgain, ChecksListsFirst;

    public const MAX_ENTRIES = 500;

    public const SCORE_TWICE = 'This score is in this save twice.';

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
        return [
            'entries' => ['required', 'array', 'max:'.self::MAX_ENTRIES],
            'entries.*.taskId' => ['required', 'integer:strict'],
            'entries.*.enrolmentId' => ['required', 'integer:strict'],
            'entries.*.officialScore' => ['present', 'nullable', 'string'],
            'entries.*.updatedAt' => ['present', 'nullable', 'string'],
            'entries.*.reason' => ['sometimes', 'nullable', 'string', 'max:200'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'entries.required' => 'Change a score before saving.',
            'entries.max' => 'Save at most '.self::MAX_ENTRIES.' scores at a time.',
            'entries.*.reason.max' => 'Use 200 characters or fewer.',
        ];
    }

    /**
     * Each cell is this class's task and student, once, and its score fits the task.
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
            $tasks = $class->tasks()->whereNull('enrolment_id')->get()->keyBy('id');
            $enrolments = $class->enrolments()->pluck('id')->flip();
            $seen = [];
            foreach ($this->input('entries') as $index => $entry) {
                $task = $tasks->get($entry['taskId']);
                if ($task === null || ! $enrolments->has($entry['enrolmentId'])) {
                    $validator->errors()->add("entries.$index.officialScore", 'This score is not in this class.');

                    continue;
                }
                if (isset($seen[$entry['taskId']][$entry['enrolmentId']])) {
                    $validator->errors()->add("entries.$index.officialScore", self::SCORE_TWICE);
                }
                $seen[$entry['taskId']][$entry['enrolmentId']] = true;
                $text = trim((string) ($entry['officialScore'] ?? ''));
                if (! ScoreText::isValid($text, $task->max_score)) {
                    $validator->errors()->add("entries.$index.officialScore", ScoreText::message($task->max_score));
                }
            }
        }];
    }
}
