<?php

namespace App\Http\Requests\Professor;

use App\Http\Requests\ChecksListsFirst;
use App\Models\ComputationRule;
use App\Models\SchoolClass;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * POST /api/classes (spec/api.md §5.6, spec/roles/professor.md §2): a class of
 * the professor's, with the New class form's messages. The rule must be one of
 * the professor's own; a template is duplicated first.
 */
class StoreClassRequest extends FormRequest
{
    use ChecksListsFirst;

    /** Each text field, its column's length and the form's name for it. */
    public const FIELDS = [
        'subjectCode' => [20, 'subject code'],
        'subjectName' => [100, 'subject name'],
        'programSection' => [30, 'section'],
    ];

    public const RULE_MESSAGE = 'Choose one of your own rules. Duplicate a template first to use it.';

    public const YEAR_MESSAGE = 'Enter the academic year as two years in a row, for example 2026-2027.';

    /**
     * Professors only (the route's role check).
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
            $rules[$field] = [$this->presence(), 'string', "max:$length"];
        }

        return [
            ...$rules,
            'semester' => [$this->presence(), Rule::in(SchoolClass::SEMESTERS)],
            'academicYear' => [$this->presence(), 'string', 'regex:/^\d{4}-\d{4}$/'],
            'units' => [$this->presence(), 'integer', 'between:1,10'],
            'computationRuleId' => [$this->presence(), 'integer'],
            'gradingPeriods' => ['sometimes', Rule::in(SchoolClass::GRADING_PERIODS)],
            'schoolLevel' => ['sometimes', 'nullable', Rule::in(SchoolClass::SCHOOL_LEVELS)],
            'courseOutcomes' => ['sometimes', 'nullable', 'array', 'max:'.SchoolClass::MAX_OUTCOMES],
            'courseOutcomes.*.criterionKey' => ['required', 'string'],
            'courseOutcomes.*.label' => ['required', 'string', 'max:10'],
            'courseOutcomes.*.passingMark' => ['required', 'numeric', 'between:0,100'],
            'courseOutcomes.*.target' => ['required', 'numeric', 'between:0,100'],
            'attendance' => ['sometimes', 'nullable', 'array'],
            'attendance.absentWeight' => ['required_with:attendance', 'numeric', 'between:0,10'],
            'attendance.lateWeight' => ['required_with:attendance', 'numeric', 'between:0,10'],
            'attendance.consultAfter' => ['required_with:attendance', 'numeric', 'between:0,100'],
            'attendance.dropAfter' => ['required_with:attendance', 'numeric', 'between:0,100', 'gt:attendance.consultAfter'],
        ];
    }

    /** Every field for a new class; only those sent for an edit. */
    protected function presence(): string
    {
        return 'required';
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $messages = [
            'semester.required' => 'Choose a semester.',
            'semester.in' => 'Choose a semester.',
            'academicYear.required' => self::YEAR_MESSAGE,
            'academicYear.regex' => self::YEAR_MESSAGE,
            'units.required' => 'Units must be a whole number from 1 to 10.',
            'units.integer' => 'Units must be a whole number from 1 to 10.',
            'units.between' => 'Units must be a whole number from 1 to 10.',
            'computationRuleId.required' => 'Please choose a grading rule.',
            'computationRuleId.integer' => self::RULE_MESSAGE,
            'gradingPeriods.in' => 'Choose the grading periods.',
            'schoolLevel.in' => 'Choose a school level.',
            'courseOutcomes.max' => 'A class can have at most '.SchoolClass::MAX_OUTCOMES.' course outcomes.',
            'courseOutcomes.*.criterionKey.required' => "Choose one of the rule's criteria.",
            'courseOutcomes.*.label.required' => 'Give each outcome a short name, such as CO1.',
            'courseOutcomes.*.label.max' => 'Use 10 characters or fewer.',
            'courseOutcomes.*.passingMark.required' => 'Enter a passing mark from 0 to 100.',
            'courseOutcomes.*.passingMark.numeric' => 'Enter a passing mark from 0 to 100.',
            'courseOutcomes.*.passingMark.between' => 'Enter a passing mark from 0 to 100.',
            'courseOutcomes.*.target.required' => 'Enter a target from 0 to 100%.',
            'courseOutcomes.*.target.numeric' => 'Enter a target from 0 to 100%.',
            'courseOutcomes.*.target.between' => 'Enter a target from 0 to 100%.',
            'attendance.absentWeight.*' => 'Enter how much an absence counts, from 0 to 10.',
            'attendance.lateWeight.*' => 'Enter how much a late counts, from 0 to 10.',
            'attendance.consultAfter.*' => 'Enter the absences after which a student is asked to consult, from 0 to 100.',
            'attendance.dropAfter.gt' => 'Drop must come after Consult.',
            'attendance.dropAfter.*' => 'Enter the absences after which a student is dropped, from 0 to 100.',
        ];
        foreach (self::FIELDS as $field => [$length, $label]) {
            $messages["$field.required"] = "Please enter the $label.";
            $messages["$field.max"] = "Use $length characters or fewer.";
        }

        return $messages;
    }

    /**
     * The academic year's second year follows its first, and the rule is the
     * professor's own.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            $year = $this->input('academicYear');
            if (is_string($year) && preg_match('/^(\d{4})-(\d{4})$/', $year, $match) === 1
                && (int) $match[2] !== (int) $match[1] + 1) {
                $validator->errors()->add('academicYear', self::YEAR_MESSAGE);
            }
            $ruleId = $this->input('computationRuleId');
            if ($this->has('computationRuleId') && ! $validator->errors()->has('computationRuleId')
                && ! ComputationRule::whereKey($ruleId)->where('user_id', $this->user()->id)->exists()) {
                $validator->errors()->add('computationRuleId', self::RULE_MESSAGE);
            }
            $this->checkOutcomes($validator);
        }];
    }

    /**
     * Each outcome is a criterion of the class's rule (the one sent, or the
     * class's), once, with a name used once. Not checked against a rule that was
     * just refused, which may be someone else's.
     */
    private function checkOutcomes(Validator $validator): void
    {
        $outcomes = $this->input('courseOutcomes');
        if (! is_array($outcomes) || $validator->errors()->hasAny(['courseOutcomes', 'courseOutcomes.*', 'computationRuleId'])) {
            return;
        }
        $rule = ComputationRule::find($this->input('computationRuleId') ?? $this->route('class')?->computation_rule_id);
        $ids = $rule === null ? [] : self::criterionIds($rule->criteria ?? []);
        $keys = [];
        $labels = [];
        foreach ($outcomes as $index => $outcome) {
            $key = $outcome['criterionKey'] ?? null;
            $label = mb_strtolower(trim((string) ($outcome['label'] ?? '')));
            if (! in_array($key, $ids, true) || in_array($key, $keys, true)) {
                $validator->errors()->add("courseOutcomes.$index.criterionKey", "Choose one of the rule's criteria, each once.");
            }
            if (in_array($label, $labels, true)) {
                $validator->errors()->add("courseOutcomes.$index.label", 'Give each outcome its own name.');
            }
            $keys[] = $key;
            $labels[] = $label;
        }
    }

    /**
     * Every criterion id in a rule's tree, at any level.
     *
     * @param  array<mixed>  $criteria
     * @return list<string>
     */
    private static function criterionIds(array $criteria): array
    {
        $ids = [];
        foreach ($criteria as $criterion) {
            $ids[] = (string) ($criterion['id'] ?? '');
            $ids = [...$ids, ...self::criterionIds($criterion['children'] ?? [])];
        }

        return $ids;
    }

    /** The texts trimmed, the code in capitals. */
    protected function prepareForValidation(): void
    {
        foreach (array_keys(self::FIELDS) as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => trim($this->input($field))]);
            }
        }
        if (is_string($this->input('subjectCode'))) {
            $this->merge(['subjectCode' => strtoupper($this->input('subjectCode'))]);
        }
    }
}
