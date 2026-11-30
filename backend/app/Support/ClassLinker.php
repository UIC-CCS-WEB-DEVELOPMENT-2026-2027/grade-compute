<?php

namespace App\Support;

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\VerificationRequest;
use Illuminate\Support\Facades\DB;

/**
 * Links a student-made subject to a professor's class (spec/roles/professor.md §6),
 * when the student joins with the class's code or accepts a link an administrator
 * proposed (spec/roles/admin.md §5). Nothing the student typed is deleted:
 *
 * 1. The student gets an enrolment in the professor's class, with the record's target.
 * 2. Their tasks move there as custom tasks, under the same criterion id, with
 *    their scores. Tasks under a criterion the professor's rule lacks stay saved
 *    but don't count.
 * 3. Term targets carry over. Sandbox plans carry over for the criteria the
 *    professor's rule also has; draft scores are dropped, since they belonged to
 *    the old tasks.
 * 4. The verification request is marked `linked` and kept, now pointing at the
 *    professor's class, since the student's own class goes (it would otherwise
 *    go with it).
 *
 * All of it happens in one transaction, or none of it.
 */
class ClassLinker
{
    /** Links the student's own enrolment into the professor's class and returns the new enrolment. */
    public static function link(Enrolment $own, SchoolClass $professorsClass): Enrolment
    {
        return DB::transaction(function () use ($own, $professorsClass) {
            $ownClass = $own->schoolClass;
            $leaves = self::leaves($professorsClass->computationRule);

            $enrolment = $professorsClass->enrolments()->create([
                'student_id' => $own->student_id,
                'desired_final_grade' => $own->desired_final_grade,
            ]);

            // Every task of a student-made class is the student's own.
            Task::where('school_class_id', $ownClass->id)->update([
                'school_class_id' => $professorsClass->id,
                'enrolment_id' => $enrolment->id,
                'sequence_number' => null,
            ]);
            $own->scores()->update(['enrolment_id' => $enrolment->id]);

            foreach ($own->termPlans as $plan) {
                /** @var TermPlan $plan */
                $plan->update([
                    'enrolment_id' => $enrolment->id,
                    'criteria' => self::keepLeaves($plan->criteria, $leaves),
                    'draft_scores' => null,
                ]);
            }

            VerificationRequest::where('school_class_id', $ownClass->id)->update([
                'school_class_id' => $professorsClass->id,
                'status' => 'linked',
                'proposed_class_id' => $professorsClass->id,
            ]);

            $own->delete();
            $ownClass->delete();

            return $enrolment;
        });
    }

    /**
     * What linking would change, for the student to confirm first (§6 step 1).
     *
     * @return array<string, mixed>
     */
    public static function changes(Enrolment $own, SchoolClass $professorsClass): array
    {
        $leaves = self::leaves($professorsClass->computationRule);
        $tasks = Task::where('school_class_id', $own->school_class_id)->get(['criterion_key']);

        return [
            'ruleFrom' => $own->schoolClass->computationRule->rule_name,
            'ruleTo' => $professorsClass->computationRule->rule_name,
            'tasksKept' => $tasks->count(),
            'tasksNotCounted' => $tasks->whereNotIn('criterion_key', $leaves)->count(),
            'draftScoresDropped' => $own->termPlans()->whereNotNull('draft_scores')->exists(),
        ];
    }

    /** The student's own subject with the same code in the class's semester, if any. */
    public static function ownSubjectFor(int $studentId, SchoolClass $professorsClass): ?Enrolment
    {
        return Enrolment::query()
            ->where('student_id', $studentId)
            ->whereHas('schoolClass', fn ($class) => $class
                ->whereNull('professor_id')
                ->where('semester', $professorsClass->semester)
                ->where('academic_year', $professorsClass->academic_year)
                ->whereHas('subject', fn ($subject) => $subject
                    ->where('subject_code', $professorsClass->subject->subject_code)))
            ->first();
    }

    /**
     * The leaf criteria of a rule: the keys of its effective multipliers.
     *
     * @return list<string>
     */
    private static function leaves(ComputationRule $rule): array
    {
        return array_map('strval', array_keys($rule->effective_multipliers ?? []));
    }

    /**
     * @param  array<string, mixed>|null  $criteria
     * @param  list<string>  $leaves
     * @return array<string, mixed>|null
     */
    private static function keepLeaves(?array $criteria, array $leaves): ?array
    {
        if ($criteria === null) {
            return null;
        }
        $kept = array_intersect_key($criteria, array_flip($leaves));

        return $kept === [] ? null : $kept;
    }
}
