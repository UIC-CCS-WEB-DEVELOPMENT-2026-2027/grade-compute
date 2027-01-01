<?php

namespace App\Http\Resources;

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use Illuminate\Http\Request;

/**
 * A rule as the rules screens show it (spec/api.md §5.5): the rule, whether the
 * user may edit it (only their own), whether a finalized term locks it, and its usage: the user's classes that use
 * it. Load `schoolClasses` with RuleController::usageFor().
 *
 * @mixin ComputationRule
 */
class RuleResource extends ComputationRuleResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'copiedFromRuleId' => $this->copied_from_rule_id,
            'canEdit' => $this->user_id !== null && (int) $this->user_id === (int) $request->user()->id,
            // The rule of a class with a finalized term can't be edited or deleted (spec/api.md §5.10).
            'isLocked' => $this->schoolClasses->contains(fn (SchoolClass $class) => $class->finalizedTerms() !== []),
            'usage' => $this->schoolClasses->map(fn (SchoolClass $class) => [
                'classId' => $class->id,
                'subjectCode' => $class->subject->subject_code,
                'subjectName' => $class->subject->subject_name,
                'programSection' => $class->program_section,
                // A professor's impact warning names each class's students (T-JM-70).
                'studentCount' => (int) ($class->enrolments_count ?? 0),
            ])->values(),
        ];
    }
}
