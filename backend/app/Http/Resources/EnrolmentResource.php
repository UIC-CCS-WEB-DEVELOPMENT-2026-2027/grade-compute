<?php

namespace App\Http\Resources;

use App\Models\Enrolment;
use App\Models\Score;
use App\Models\Task;
use App\Models\TermPlan;
use App\Support\StudentEdits;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One enrolment as its student sees it (spec/api.md §5.3): the class, its rule,
 * and the record in the shape frontend/src/lib/ reads today,
 * so the grade maths in the browser works on it unchanged:
 *
 * - `grades.{term}.{criterionKey}` is the task list: the class's tasks and the
 *   student's custom tasks, each with its official and self-reported score.
 * - `targetGradeSandbox` holds the record's target, the goal for the course and,
 *   per term, the term target, the sandbox target (with followsGoal when it
 *   follows the goal, and goalChange, what the last final term did to it), the
 *   sandbox criteria and the draft scores.
 * - `canEdit` is false once the student can't change the subject (F27).
 *
 * Load it with Enrolment::withRecord().
 *
 * @mixin Enrolment
 */
class EnrolmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $class = $this->schoolClass;

        return [
            'id' => $this->id,
            'class' => [
                'id' => $class->id,
                'subjectCode' => $class->subject->subject_code,
                'subjectName' => $class->subject->subject_name,
                ...$class->professorDetails(),
                'isProfessorsClass' => $class->professor_id !== null,
                'programSection' => $class->program_section,
                'semester' => $class->semester,
                'academicYear' => $class->academic_year,
                'units' => $class->units,
                'gradingPeriods' => $class->grading_periods,
                'status' => $class->status,
                'gradeStatus' => $class->grade_status,
                'releasedAt' => $class->released_at?->toJSON(),
                'reviewUntil' => $class->review_until?->toDateString(),
                'finalizedAt' => $class->finalized_at?->toJSON(),
                'reopened' => $class->reopened(),
                'termGrades' => $class->termGradeAnswers(),
            ],
            'canEdit' => StudentEdits::reasonClosed($this->resource) === null,
            'rule' => new ComputationRuleResource($class->computationRule),
            'targetGradeSandbox' => $this->targetGradeSandbox(),
            'grades' => $this->grades(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function targetGradeSandbox(): array
    {
        $terms = [];
        foreach ($this->termPlans as $plan) {
            /** @var TermPlan $plan */
            $terms[$plan->term] = array_filter([
                'desiredFinalGrade' => self::number($plan->desired_final_grade),
                'sandboxDesiredFinalGrade' => self::number($plan->sandbox_desired_final_grade),
                'followsGoal' => $plan->follows_goal ?: null,
                'goalChange' => $plan->goal_change,
                'criteria' => $plan->criteria,
                'draftScores' => $plan->draft_scores,
            ], fn ($value) => $value !== null);
        }

        return [
            'desiredFinalGrade' => self::number($this->desired_final_grade),
            'courseGoal' => self::number($this->course_goal),
            'terms' => (object) $terms,
        ];
    }

    /**
     * @return array<string, object>
     */
    private function grades(): array
    {
        $scores = $this->scores->keyBy('task_id');
        $grades = array_fill_keys(Task::TERMS, []);

        $tasks = $this->schoolClass->tasks->concat($this->customTasks)
            ->sortBy(fn (Task $task) => [$task->sequence_number ?? PHP_INT_MAX, $task->id]);
        foreach ($tasks as $task) {
            $grades[$task->term][$task->criterion_key][] = self::task($task, $scores->get($task->id));
        }

        return array_map(fn (array $criteria) => (object) $criteria, $grades);
    }

    /**
     * One task in the browser's shape.
     *
     * @return array<string, mixed>
     */
    public static function task(Task $task, ?Score $score): array
    {
        return [
            'id' => $task->id,
            'type' => $task->criterion_key,
            'sequenceNumber' => $task->sequence_number,
            'title' => $task->title,
            'description' => $task->description,
            'maxScore' => $task->max_score,
            'isCustomTask' => $task->enrolment_id !== null,
            'officialScore' => $score?->official_score,
            'officialScoredAt' => $score?->official_scored_at?->toJSON(),
            'studentReportedScore' => $score?->student_reported_score,
            'studentScoredAt' => $score?->student_scored_at?->toJSON(),
            'createdAt' => $task->created_at?->toJSON(),
        ];
    }

    /** A decimal column as a number, or null. */
    private static function number(mixed $value): int|float|null
    {
        return $value === null ? null : $value + 0;
    }
}
