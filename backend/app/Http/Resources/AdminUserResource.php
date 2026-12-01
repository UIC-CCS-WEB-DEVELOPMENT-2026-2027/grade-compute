<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An account as an administrator sees it (spec/roles/admin.md §4): name, email,
 * role, status and registration date, and a student's program section. Nothing
 * else of the account's data. Load `profile`.
 *
 * @mixin User
 */
class AdminUserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'status' => $this->status,
            'registeredAt' => $this->created_at?->toJSON(),
            'programSection' => $this->role === 'student' ? $this->profile?->program_section : null,
        ];
    }
}
