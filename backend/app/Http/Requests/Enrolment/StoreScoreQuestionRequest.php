<?php

namespace App\Http\Requests\Enrolment;

use App\Models\ScoreQuestion;
use App\Support\EvidenceFile;
use App\Support\GradeStatus;
use App\Support\StudentEdits;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/enrolments/{enrolment}/tasks/{task}/questions (spec/api.md §5.10): a
 * question about the score of one of the professor's tasks. It stays possible
 * after the semester, until the grades are finalized.
 */
class StoreScoreQuestionRequest extends FormRequest
{
    /** @var list<array{name: string, type: string, size: int, content: string}> */
    private array $evidence = [];

    /**
     * Its own student only, in a professor's class, about a task of that class.
     * Checked before the input, so anything else is a 404, never a 422.
     */
    public function authorize(): bool
    {
        $enrolment = $this->route('enrolment');
        $task = $this->route('task');
        Gate::authorize('update', $enrolment);
        abort_if(
            $enrolment->schoolClass->professor_id === null
                || $task->enrolment_id !== null
                || (int) $task->school_class_id !== (int) $enrolment->school_class_id,
            404,
        );
        GradeStatus::ensureOpen($enrolment->schoolClass, StudentEdits::FINALIZED);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'details' => ['required', 'string', 'max:'.ScoreQuestion::MAX_LENGTH],
            'includeScore' => ['boolean'],
            'files' => ['bail', 'nullable', 'array', 'max:'.ScoreQuestion::MAX_FILES, $this->readFiles(...)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'details.required' => 'Tell your professor what to check.',
            'details.string' => 'Tell your professor what to check.',
            'details.max' => 'Use 1000 characters or fewer.',
            'files.array' => EvidenceFile::MESSAGE,
            'files.max' => EvidenceFile::MESSAGE,
        ];
    }

    /**
     * The files' columns, once they have been checked.
     *
     * @return list<array{name: string, type: string, size: int, content: string}>
     */
    public function evidence(): array
    {
        return $this->evidence;
    }

    private function readFiles(string $attribute, mixed $files, Closure $fail): void
    {
        $evidence = array_map(EvidenceFile::read(...), array_values($files));
        $problem = array_find($evidence, fn (array|string $file) => is_string($file));
        if ($problem !== null) {
            $fail($problem);

            return;
        }
        $this->evidence = $evidence;
    }
}
