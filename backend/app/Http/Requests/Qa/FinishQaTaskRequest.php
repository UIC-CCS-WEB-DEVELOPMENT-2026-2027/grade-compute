<?php

namespace App\Http\Requests\Qa;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Done and Skip on the QA task panel (spec/api.md §5.9): each needs the tester's
 * words, `feedback` for Done and `reason` for Skip.
 */
class FinishQaTaskRequest extends FormRequest
{
    public const FEEDBACK_MESSAGE = 'Tell us what was hard, confusing or missing.';

    public const REASON_MESSAGE = "Tell us why you're skipping this task.";

    public const MAX_LENGTH = 2000;

    /** The field this route takes: `reason` on skip, `feedback` on done. */
    public function field(): string
    {
        return $this->routeIs('qa.task.skip') ? 'reason' : 'feedback';
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [$this->field() => ['required', 'string', 'max:'.self::MAX_LENGTH]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $message = $this->field() === 'reason' ? self::REASON_MESSAGE : self::FEEDBACK_MESSAGE;

        return [
            $this->field().'.required' => $message,
            $this->field().'.string' => $message,
            $this->field().'.max' => 'Use '.self::MAX_LENGTH.' characters or fewer.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input($this->field()))) {
            $this->merge([$this->field() => trim($this->input($this->field()))]);
        }
    }
}
