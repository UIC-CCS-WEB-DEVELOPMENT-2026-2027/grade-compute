<?php

namespace App\Http\Resources;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One activity log entry (spec/roles/admin.md §9): when, which administrator,
 * the action, the record and the summary. Load `user`.
 *
 * @mixin AuditLog
 */
class AuditLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'at' => $this->created_at?->toJSON(),
            'adminId' => $this->user_id,
            'adminName' => $this->user?->name,
            'action' => $this->action,
            'subjectType' => $this->subject_type,
            'subjectId' => $this->subject_id,
            'summary' => $this->summary,
        ];
    }
}
