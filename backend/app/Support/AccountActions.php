<?php

namespace App\Support;

use App\Models\User;

/**
 * What a server command can do to an account (SPEC.md §6, Server commands). Each
 * action changes only the account and signs out its sessions; the caller writes the
 * activity log in the same transaction.
 */
class AccountActions
{
    /** The account can't sign in any more, and its two years to deletion start. */
    public static function deactivate(User $user): void
    {
        $user->forceFill(['status' => 'deactivated', 'deactivated_at' => now()])->save();
        UserSessions::signOutOthers($user, null);
    }

    public static function reactivate(User $user): void
    {
        $user->forceFill(['status' => 'active', 'deactivated_at' => null])->save();
    }

    /**
     * The person must choose a new password at their next sign-in. $keepSessionId is
     * the session to leave signed in, if any.
     */
    public static function setTemporaryPassword(User $user, string $password, ?string $keepSessionId = null): void
    {
        $user->forceFill(['password' => $password, 'must_change_password' => true])->save();
        UserSessions::signOutOthers($user, $keepSessionId);
    }
}
