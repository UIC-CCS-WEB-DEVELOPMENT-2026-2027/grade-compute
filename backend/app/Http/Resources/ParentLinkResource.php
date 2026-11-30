<?php

namespace App\Http\Resources;

use App\Models\ParentLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A parent link or request, as its student or its parent sees it (spec/api.md §5.7):
 * a student sees the parent's name and email; a parent sees the student's name,
 * and their section only once the link is approved. A rejected one carries the
 * administrator's note, if there is one.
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
            ...($viewerIsParent
                ? ['student' => [
                    'name' => $this->student->name,
                    'programSection' => $this->status === 'approved'
                        ? $this->student->profile?->program_section
                        : null,
                ]]
                : ['parent' => [
                    'name' => $this->parent->name,
                    'email' => $this->parent->email,
                ]]),
        ];
    }
}
