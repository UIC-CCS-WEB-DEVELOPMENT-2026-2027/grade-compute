<?php

namespace App\Http\Resources;

use App\Models\Enrolment;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One of a linked student's official subjects, as their parent sees it
 * (spec/api.md §5.7, spec/roles/parent.md §4): the class, what the browser needs
 * of its rule to compute official grades, and the class's tasks with their
 * official scores. Never a custom task, a self-reported score, a target or a
 * term plan.
 *
 * Load `schoolClass.subject`, `schoolClass.professor`, `schoolClass.computationRule`,
 * `schoolClass.termGrades`, the class's own `schoolClass.tasks` and `scores`.
 *
 * @mixin Enrolment
 */
class ParentEnrolmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $class = $this->schoolClass;
        $rule = $class->computationRule;

        return [
            'id' => $this->id,
            'class' => [
                'id' => $class->id,
                'subjectCode' => $class->subject->subject_code,
                'subjectName' => $class->subject->subject_name,
                ...$class->professorDetails(),
                'programSection' => $class->program_section,
                'semester' => $class->semester,
                'academicYear' => $class->academic_year,
                'units' => $class->units,
                'gradingPeriods' => $class->grading_periods,
                'gradeStatus' => $class->grade_status,
                // Each term's status alone: its dates and reason aren't a parent's.
                'termGrades' => collect($class->terms())
                    ->mapWithKeys(fn (string $term) => [$term => ['gradeStatus' => $class->gradeStatusOf($term)]]),
            ],
            'rule' => [
                'ruleName' => $rule->rule_name,
                'criteria' => $rule->criteria,
                'effectiveMultipliers' => $rule->effective_multipliers,
                'settings' => $rule->settings,
            ],
            'grades' => $this->grades(),
        ];
    }

    /**
     * The class's tasks by term and criterion, each with the official score only.
     *
     * @return array<string, object>
     */
    private function grades(): array
    {
        $scores = $this->scores->keyBy('task_id');
        $grades = array_fill_keys(Task::TERMS, []);
        $tasks = $this->schoolClass->tasks->whereNull('enrolment_id')
            ->sortBy(fn (Task $task) => [$task->sequence_number ?? PHP_INT_MAX, $task->id]);
        foreach ($tasks as $task) {
            $score = $scores->get($task->id);
            $grades[$task->term][$task->criterion_key][] = [
                'id' => $task->id,
                'type' => $task->criterion_key,
                'sequenceNumber' => $task->sequence_number,
                'title' => $task->title,
                'maxScore' => $task->max_score,
                'officialScore' => $score?->official_score,
                'officialScoredAt' => $score?->official_scored_at?->toJSON(),
            ];
        }

        return array_map(fn (array $criteria) => (object) $criteria, $grades);
    }
}
