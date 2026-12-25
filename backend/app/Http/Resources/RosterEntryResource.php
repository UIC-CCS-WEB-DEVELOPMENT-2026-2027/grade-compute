<?php

namespace App\Http\Resources;

use App\Models\Enrolment;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One student on a class's roster, as its professor sees it (spec/api.md §5.6,
 * spec/roles/professor.md §3): name, email and section, and the official
 * scores of the class's tasks in the shape frontend/src/lib/ reads. Never a
 * self-reported score, a custom task, a target or a sandbox plan (SPEC.md §6), nor
 * anything that shows there is one (T-JM-165). Load `student.profile`, `scores`
 * with their last change (Score::officialChangedAt) and `schoolClass.tasks` (the class's own).
 *
 * @mixin Enrolment
 */
class RosterEntryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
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
                'description' => $task->description,
                'maxScore' => $task->max_score,
                'isCustomTask' => false,
                'officialScore' => $score?->official_score,
                'officialScoredAt' => $score?->official_scored_at?->toJSON(),
                'scoreUpdatedAt' => $score?->officialChangedAt()?->toJSON(),
                'createdAt' => $task->created_at?->toJSON(),
            ];
        }

        return [
            'id' => $this->id,
            'studentId' => $this->student_id,
            'name' => $this->student->name,
            'email' => $this->student->email,
            'programSection' => $this->student->profile?->program_section,
            'grades' => array_map(fn (array $criteria) => (object) $criteria, $grades),
        ];
    }
}
