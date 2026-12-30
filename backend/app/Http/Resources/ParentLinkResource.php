<?php

namespace App\Http\Resources;

use App\Models\ParentLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A parent link or request, as its student or its parent sees it (spec/api.md §5.7):
 * a student sees the parent's name and email; a parent sees the student's id, name
 * and section once the link is approved, and until then only the student number they
 * typed (T-JM-169). A rejected one carries its note, if there is one, and an approved
 * one whether its student chose the weekly email (T-JM-196).
 *
 * @mixin ParentLink
 */
class ParentLinkResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewerIsParent = (int) $request->user()->id === (int) $this->parent_id;

        return [
            'id' => $this->id,
            'relationship' => $this->relationship,
            'status' => $this->status,
            'note' => $this->status === 'rejected' ? $this->note : null,
            'createdAt' => $this->created_at?->toJSON(),
            ...$this->status === 'approved' ? ['weeklyEmail' => $this->weekly_email_agreed_at !== null] : [],
            ...match (true) {
                ! $viewerIsParent => ['parent' => [
                    'name' => $this->parent->name,
                    'email' => $this->parent->email,
                ]],
                // The portal opens an approved link's student by their id (T-JM-77).
                $this->status === 'approved' => ['student' => [
                    'id' => $this->student_id,
                    'name' => $this->student->name,
                    'programSection' => $this->student->profile?->program_section,
                ]],
                default => ['typedStudentNumber' => $this->typed_student_number],
            },
        ];
    }
}
