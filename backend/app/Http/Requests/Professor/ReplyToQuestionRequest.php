<?php

namespace App\Http\Requests\Professor;

use App\Models\ScoreQuestion;
use App\Support\GradeStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/score-questions/{question}/reply (spec/api.md §5.10). Laravel trims
 * the reply first.
 */
class ReplyToQuestionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $question = $this->route('question');
        Gate::authorize('respond', $question);
        GradeStatus::ensureTermsOpen($question->enrolment->schoolClass, [$question->task->term]);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return ['reply' => ['required', 'string', 'max:'.ScoreQuestion::MAX_LENGTH]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reply.required' => 'Write a reply.',
            'reply.string' => 'Write a reply.',
            'reply.max' => 'Use 1000 characters or fewer.',
        ];
    }
}
