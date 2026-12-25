<?php

namespace App\Http\Controllers;

use App\Http\Requests\Profile\UpdateProfileRequest;
use App\Http\Resources\ProfileResource;
use App\Support\ProfessorVerification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * The signed-in user's Settings profile (spec/api.md §5.2, F14).
 */
class ProfileController extends Controller
{
    /** How the request's camelCase fields map to the profiles columns. */
    public const COLUMNS = [
        'username' => 'username',
        'phone' => 'phone',
        'studentNumber' => 'student_number',
        'program' => 'program',
        'yearLevel' => 'year_level',
        'programSection' => 'program_section',
        'bio' => 'bio',
        'emailNotifications' => 'email_notifications',
        'systemNotifications' => 'system_notifications',
        'gradeNotifications' => 'grade_notifications',
    ];

    /**
     * GET /api/profile.
     */
    public function show(Request $request): ProfileResource
    {
        $profile = $request->user()->ensureProfile();
        Gate::authorize('view', $profile);

        return new ProfileResource($profile);
    }

    /**
     * PATCH /api/profile: only the fields sent change. The name is the account's; a
     * professor who changes it has to be verified again (SPEC.md §6, T-JM-171).
     */
    public function update(UpdateProfileRequest $request): ProfileResource
    {
        $profile = $request->user()->ensureProfile();
        Gate::authorize('update', $profile);
        $data = $request->validated();

        DB::transaction(function () use ($profile, $data) {
            if (array_key_exists('name', $data)) {
                $account = $profile->user;
                $account->hold();
                $account->refresh()->update(['name' => trim($data['name'])]);
                if ($account->wasChanged('name')) {
                    ProfessorVerification::clear($account);
                }
            }
            $changes = [];
            foreach (self::COLUMNS as $field => $column) {
                if (array_key_exists($field, $data)) {
                    $changes[$column] = $data[$field];
                }
            }
            if (array_key_exists('displayPreferences', $data)) {
                $changes['display_preferences'] = self::mergeDisplayPreferences(
                    $profile->display_preferences ?? [],
                    $data['displayPreferences'],
                );
            }
            $profile->update($changes);
        });

        return new ProfileResource($profile->fresh('user'));
    }

    /**
     * Each option sent replaces its saved value, and null removes it; the others
     * stay. Null when nothing is left, so the column only holds real choices.
     *
     * @param  array<string, string>  $saved
     * @param  array<string, string|null>  $sent
     * @return array<string, string>|null
     */
    private static function mergeDisplayPreferences(array $saved, array $sent): ?array
    {
        foreach ($sent as $option => $value) {
            if ($value === null) {
                unset($saved[$option]);
            } else {
                $saved[$option] = $value;
            }
        }

        return $saved === [] ? null : $saved;
    }
}
