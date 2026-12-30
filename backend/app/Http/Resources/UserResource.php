<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Support\EmailConfirmation;
use App\Support\ProfessorVerification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in user, as GET /api/user returns it (spec/api.md §5.1): camelCase
 * keys, and nothing the password or remember token could leak through.
 *
 * @mixin User
 */
class UserResource extends JsonResource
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
            'emailConfirmed' => EmailConfirmation::isConfirmed($this->resource),
            'role' => $this->role,
            'status' => $this->status,
            'mustChangePassword' => $this->must_change_password,
            // Asked of the database, so the photo itself isn't loaded.
            'hasPhoto' => $this->profile()->whereNotNull('photo')->exists(),
            ...$this->role === 'professor' ? [
                'isVerified' => $this->verified_at !== null,
                'canVerify' => ProfessorVerification::isOffered(),
            ] : [],
        ];
    }
}
