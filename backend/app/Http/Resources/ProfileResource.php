<?php

namespace App\Http\Resources;

use App\Models\Profile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in user's Settings profile (spec/api.md §5.2, spec/data-model.md §5):
 * the account's name and email with the profile's fields, in camelCase. The photo
 * itself comes from GET /api/profile/photo; here it is only `hasPhoto`.
 *
 * @mixin Profile
 */
class ProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->user->name,
            'email' => $this->user->email,
            'username' => $this->username,
            'phone' => $this->phone,
            'studentNumber' => $this->student_number,
            'program' => $this->program,
            'yearLevel' => $this->year_level,
            'programSection' => $this->program_section,
            'bio' => $this->bio,
            'hasPhoto' => $this->photo !== null,
            'emailNotifications' => $this->email_notifications,
            'systemNotifications' => $this->system_notifications,
            'gradeNotifications' => $this->grade_notifications,
            // F21: an object, {} when every option is at its default.
            'displayPreferences' => (object) ($this->display_preferences ?? []),
        ];
    }
}
