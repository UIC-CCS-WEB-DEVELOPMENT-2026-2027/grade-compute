<?php

namespace App\Http\Resources;

use App\Models\ParentLink;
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
            'mustChangePassword' => (bool) $this->must_change_password,
            // One account's page (T-JM-73): its links as a student or as a parent.
            'parentLinks' => $this->when(
                $this->relationLoaded('linksAsStudent'),
                fn () => $this->role === 'parent'
                    ? $this->linksAsParent->map(fn (ParentLink $link) => $this->link($link, $link->student))->all()
                    : $this->linksAsStudent->map(fn (ParentLink $link) => $this->link($link, $link->parent))->all(),
            ),
        ];
    }

    /**
     * A parent link as the account's page lists it, with the person at its other end.
     *
     * @return array<string, mixed>
     */
    private function link(ParentLink $link, ?User $other): array
    {
        return [
            'id' => $link->id,
            'relationship' => $link->relationship,
            'status' => $link->status,
            'otherId' => $other?->id,
            'otherName' => $other?->name,
            'otherEmail' => $other?->email,
            'createdAt' => $link->created_at?->toJSON(),
        ];
    }
}
