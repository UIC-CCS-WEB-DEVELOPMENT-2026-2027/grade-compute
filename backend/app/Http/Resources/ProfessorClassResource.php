<?php

namespace App\Http\Resources;

use App\Models\SchoolClass;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A class as its professor sees it (spec/api.md §5.6, spec/roles/professor.md
 * §2): its subject, section, semester, units, rule, join code and number of
 * students. Load `subject`, `computationRule` and the `enrolments` count; the
 * full rule comes with it, and its tasks (the class's own) when `tasks` is loaded.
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
            'status' => $this->status,
            'joinCode' => $this->join_code,
            'studentCount' => (int) ($this->enrolments_count ?? $this->enrolments()->count()),
            'rule' => new ComputationRuleResource($this->computationRule),
            'tasks' => ClassTaskResource::collection($this->whenLoaded('tasks')),
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
