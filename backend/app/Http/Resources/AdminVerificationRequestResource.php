<?php

namespace App\Http\Resources;

use App\Models\VerificationRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A verification request as an administrator sees it (spec/roles/admin.md §5):
 * the student, the subject they added, the professor they typed, the date, and
 * the decision so far. Load `requester.profile`, `schoolClass.subject`,
 * `proposedClass.subject`, `proposedClass.professor` and `decider`.
 *
 * @mixin VerificationRequest
 */
class AdminVerificationRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'student' => [
                'id' => $this->requester->id,
                'name' => $this->requester->name,
                'email' => $this->requester->email,
            ],
            'subjectCode' => $this->schoolClass->subject->subject_code,
            'subjectName' => $this->schoolClass->subject->subject_name,
            'programSection' => $this->schoolClass->program_section,
            'professorName' => $this->requested_professor_name,
            'requestedAt' => $this->created_at?->toJSON(),
            'note' => $this->note,
            'proposedClass' => $this->proposedClass ? new AdminClassResource($this->proposedClass) : null,
            'decidedBy' => $this->decider?->name,
            'decidedAt' => $this->decided_at?->toJSON(),
        ];
    }
}
