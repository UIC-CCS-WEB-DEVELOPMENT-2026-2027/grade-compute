<?php

namespace App\Http\Requests\Enrolment;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Support\Semesters;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * POST /api/enrolments, Add subject (spec/api.md §5.3, F4). The messages are the
 * Add subject form's (frontend/src/features/subjects/components/AddSubjectForm.jsx),
 * and the lengths are the columns' (spec/data-model.md §5).
 */
class StoreEnrolmentRequest extends FormRequest
{
    /** Each text field, its column's length and the form's name for it. */
    public const FIELDS = [
        'subjectCode' => [20, 'subject code'],
        'subjectName' => [100, 'subject name'],
        'professorName' => [100, 'professor'],
        'programSection' => [30, 'program / section'],
    ];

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
        $rules = [];
        foreach (self::FIELDS as $field => [$length]) {
            $rules[$field] = ['required', 'string', "max:$length"];
        }
        $rules['computationRuleId'] = ['required', 'integer'];

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $messages = [
            'computationRuleId.required' => 'Please choose a grading rule.',
            'computationRuleId.integer' => 'Choose a grading rule for this subject.',
        ];
        foreach (self::FIELDS as $field => [$length, $label]) {
            $messages["$field.required"] = "Please enter your $label.";
            $messages["$field.max"] = "Use $length characters or fewer.";
        }

        return $messages;
    }

    /**
     * The rule must be one the student can use, and the student mustn't already
     * have a subject with this code this semester (a retake in another one is fine).
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $rule = ComputationRule::find($this->input('computationRuleId'));
            if ($rule === null || Gate::denies('view', $rule)) {
                $validator->errors()->add('computationRuleId', 'Choose a grading rule for this subject.');
            }
            if ($this->alreadyHasCode()) {
                $validator->errors()->add('subjectCode', 'You already have a subject with that code this semester.');
            }
        }];
    }

    /** Trimmed text, and the subject code in capitals, as today. */
    protected function prepareForValidation(): void
    {
        foreach (array_keys(self::FIELDS) as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $field === 'subjectCode' ? strtoupper($value) : $value]);
            }
        }
    }

    private function alreadyHasCode(): bool
    {
        $current = Semesters::current();

        return Enrolment::query()
            ->where('student_id', $this->user()->id)
            ->whereHas('schoolClass', fn ($class) => $class
                ->where('semester', $current['semester'])
                ->where('academic_year', $current['academicYear'])
                ->whereHas('subject', fn ($subject) => $subject->where('subject_code', $this->input('subjectCode'))))
            ->exists();
    }
}
