<?php

namespace App\Http\Resources;

use App\Models\ParentLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A parent link request as an administrator sees it (spec/roles/admin.md §8):
 * the parent and the relationship they gave, the student's name, number and
 * section, how the request was made, the date, and the decision so far. Load
 * `parent`, `student.profile` and `decider`.
 *
 * @mixin ParentLink
 */
class AdminParentLinkResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'method' => $this->method,
            'relationship' => $this->relationship,
            'parent' => [
                'id' => $this->parent->id,
                'name' => $this->parent->name,
                'email' => $this->parent->email,
            ],
            'student' => [
                'id' => $this->student->id,
                'name' => $this->student->name,
                'email' => $this->student->email,
                'studentNumber' => $this->student->profile?->student_number,
                'programSection' => $this->student->profile?->program_section,
            ],
            'requestedAt' => $this->created_at?->toJSON(),
            'note' => $this->note,
            'decidedBy' => $this->decider?->name,
            'decidedAt' => $this->decided_at?->toJSON(),
        ];
    }
}
