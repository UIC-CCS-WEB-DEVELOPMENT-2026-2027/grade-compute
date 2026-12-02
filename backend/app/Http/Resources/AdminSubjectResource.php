<?php

namespace App\Http\Resources;

use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A subject of the catalogue, as an administrator sees it (spec/roles/admin.md
 * §7): its code, its name and how many classes use it. Count `schoolClasses`.
 *
 * @mixin Subject
 */
class AdminSubjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'subjectCode' => $this->subject_code,
            'subjectName' => $this->subject_name,
            'classCount' => (int) ($this->school_classes_count ?? $this->schoolClasses()->count()),
        ];
    }
}
