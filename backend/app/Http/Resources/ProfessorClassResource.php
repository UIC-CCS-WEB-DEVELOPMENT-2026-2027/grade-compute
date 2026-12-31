<?php

namespace App\Http\Resources;

use App\Models\SchoolClass;
use App\Models\Score;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A class as its professor sees it (spec/api.md §5.6, spec/roles/professor.md
 * §2): its subject, section, semester, units, rule, join code and number of
 * students. Load `subject`, `computationRule`, `termGrades`, `reopenings` and the
 * `enrolments` count; the full rule comes with it, and its tasks (the class's own)
 * when `tasks` is loaded.
 *
 * @mixin SchoolClass
 */
class ProfessorClassResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'subjectCode' => $this->subject->subject_code,
            'subjectName' => $this->subject->subject_name,
            'programSection' => $this->program_section,
            'semester' => $this->semester,
            'academicYear' => $this->academic_year,
            'units' => $this->units,
            'gradingPeriods' => $this->grading_periods,
            'schoolLevel' => $this->school_level,
            'courseOutcomes' => $this->course_outcomes ?? [],
            'attendance' => $this->attendance,
            'officialScoreCount' => Score::whereNotNull('official_score')
                ->whereHas('task', fn ($tasks) => $tasks->where('school_class_id', $this->id)->whereNull('enrolment_id'))
                ->whereHas('enrolment')
                ->count(),
            'scoredTasks' => $this->scoredTasks(),
            'status' => $this->status,
            'gradeStatus' => $this->grade_status,
            'termGrades' => $this->termGradeAnswers(),
            'joinCode' => $this->join_code,
            'studentCount' => (int) ($this->enrolments_count ?? $this->enrolments()->count()),
            'rule' => new ComputationRuleResource($this->computationRule),
            'tasks' => ClassTaskResource::collection($this->whenLoaded('tasks')),
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
