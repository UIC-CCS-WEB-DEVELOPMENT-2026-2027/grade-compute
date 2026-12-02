<?php

namespace App\Http\Resources;

use App\Models\SchoolClass;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A class as an administrator sees it (spec/roles/admin.md §6): its subject,
 * section, semester, professor, kind and student count. No scores or grades.
 * Load `subject` and `professor`, and count `enrolments`.
 *
 * @mixin SchoolClass
 */
class AdminClassResource extends JsonResource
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
            'professorName' => $this->professor?->name ?? $this->professor_name,
            'kind' => $this->professor_id === null ? 'student' : 'professor',
            'status' => $this->status,
            'studentCount' => (int) ($this->enrolments_count ?? $this->enrolments()->count()),
            // One class's page (T-JM-74): its rule and roster, never a score.
            'ruleName' => $this->whenLoaded('computationRule', fn () => $this->computationRule?->rule_name),
            'roster' => $this->whenLoaded('students', fn () => $this->students->map(fn ($student) => [
                'id' => $student->id,
                'name' => $student->name,
                'email' => $student->email,
                'programSection' => $student->profile?->program_section,
            ])->all()),
        ];
    }
}
