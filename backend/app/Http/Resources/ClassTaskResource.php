<?php

namespace App\Http\Resources;

use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A class's task as its professor edits it (spec/api.md §5.6).
 *
 * @mixin Task
 */
class ClassTaskResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'term' => $this->term,
            'criterionKey' => $this->criterion_key,
            'sequenceNumber' => $this->sequence_number,
            'title' => $this->title,
            'description' => $this->description,
            'maxScore' => $this->max_score,
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
