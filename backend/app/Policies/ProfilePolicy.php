<?php

namespace App\Policies;

use App\Models\Profile;
use App\Models\User;
use App\Policies\Concerns\ChecksAccess;
use Illuminate\Auth\Access\Response;

/**
 * A profile is its own user's Settings: only they read and write it (SPEC.md §6).
 */
class ProfilePolicy
{
    use ChecksAccess;

    public function view(User $user, Profile $profile): Response
    {
        return $this->is($user, $profile->user_id) ? Response::allow() : $this->hidden();
    }

    public function update(User $user, Profile $profile): Response
    {
        return $this->view($user, $profile);
    }
}
