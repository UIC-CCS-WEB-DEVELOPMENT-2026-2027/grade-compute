<?php

namespace App\Support;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Add subject (F4): a student-made class in the current semester with the
 * student's enrolment, in one transaction. Nobody verifies it: joining the
 * professor's class links it (ClassLinker). A subject with the same code and
 * name is reused. Used by POST /api/enrolments and by the QA checkpoints
 * (qa:reset), so both make a subject the same way.
 */
class StudentSubjects
{
    /** A new subject's target, as today (frontend/src/lib/targets.js DEFAULT_TARGET). */
    public const DEFAULT_TARGET = 90;

    /** A new student-made class's units, as today. */
    public const DEFAULT_UNITS = 3;

    public const ALREADY_HAS_CODE = 'You already have a subject with that code this semester.';

    public const CHOOSE_RULE = 'Choose a grading rule for this subject.';

    /** Whether the student has a subject with this code in the current semester. */
    public static function hasCode(User $student, string $code): bool
    {
        $current = Semesters::current();

        return Enrolment::query()
            ->where('student_id', $student->id)
            ->whereHas('schoolClass', fn ($class) => $class
                ->where('semester', $current['semester'])
                ->where('academic_year', $current['academicYear'])
                ->whereHas('subject', fn ($subject) => $subject->where('subject_code', $code)))
            ->exists();
    }

    /** Whether the rule is there and the student can see it: their own, a template or a class's. */
    public static function canUseRule(User $student, mixed $ruleId): bool
    {
        $rule = ComputationRule::find($ruleId);

        return $rule !== null && Gate::forUser($student)->allows('view', $rule);
    }

    /**
     * What StoreEnrolmentRequest checked is checked again once the student is held:
     * they may have left the rule's class, or added the subject in another tab.
     *
     * @param  array{subjectCode: string, subjectName: string, professorName: ?string, programSection: string, computationRuleId: int}  $data
     */
    public static function add(User $student, array $data): Enrolment
    {
        $semester = Semesters::current();

        return DB::transaction(function () use ($data, $student, $semester) {
            $student->hold();
            if (self::hasCode($student, $data['subjectCode'])) {
                throw ValidationException::withMessages(['subjectCode' => self::ALREADY_HAS_CODE]);
            }
            if (! self::canUseRule($student, $data['computationRuleId'])) {
                throw ValidationException::withMessages(['computationRuleId' => self::CHOOSE_RULE]);
            }
            $subject = Subject::findOrCreateFor($data['subjectCode'], $data['subjectName'], $student);
            $class = SchoolClass::create([
                'subject_id' => $subject->id,
                'professor_id' => null,
                'professor_name' => $data['professorName'],
                'created_by' => $student->id,
                'program_section' => $data['programSection'],
                'semester' => $semester['semester'],
                'academic_year' => $semester['academicYear'],
                'units' => self::DEFAULT_UNITS,
                'computation_rule_id' => $data['computationRuleId'],
                'status' => 'pending',
            ]);

            return $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => self::DEFAULT_TARGET,
            ]);
        });
    }
}
