<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Support\EmailConfirmation;
use App\Support\PrivacyConsent;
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
        $consent = PrivacyConsent::statusOf($this->resource);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'emailConfirmed' => EmailConfirmation::isConfirmed($this->resource),
            'role' => $this->role,
            'status' => $this->status,
            'mustChangePassword' => $this->must_change_password,
            'consent' => $consent,
            ...$this->role === 'student' ? ['isMinor' => $this->is_minor] : [],
            ...$consent === PrivacyConsent::WAITING ? [
                'parentEmail' => $this->parentalConsent->parent_email,
                'consentUntil' => $this->parentalConsent->expires_at,
            ] : [],
            // The day the account goes if nobody agrees: a new one's, or after a refusal.
            ...in_array($consent, [PrivacyConsent::WAITING, PrivacyConsent::REFUSED], true) && $this->parentalConsent->delete_after
                ? ['deletedOn' => $this->parentalConsent->delete_after] : [],
            // Asked of the database, so the photo itself isn't loaded.
            'hasPhoto' => $this->profile()->whereNotNull('photo')->exists(),
            ...$this->role === 'professor' ? [
                'isVerified' => $this->verified_at !== null,
                'canVerify' => ProfessorVerification::isOffered(),
            ] : [],
        ];
    }
}
