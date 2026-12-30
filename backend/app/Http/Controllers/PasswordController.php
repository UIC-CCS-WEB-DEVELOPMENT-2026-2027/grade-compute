<?php

namespace App\Http\Controllers;

use App\Http\Requests\Account\UpdatePasswordRequest;
use App\Support\PasswordReset;
use App\Support\UserSessions;
use Illuminate\Http\Response;

/**
 * PUT /api/user/password (spec/api.md §5.2): the one route an account that must
 * change its password can use besides GET /api/user and sign-out.
 */
class PasswordController extends Controller
{
    /**
     * Saves the new password (hashed by the model), clears mustChangePassword, gives
     * the current session a new id, signs out every other one, and ends a link that
     * was sent for a forgotten password.
     */
    public function update(UpdatePasswordRequest $request): Response
    {
        $user = $request->user();
        $user->forceFill([
            'password' => $request->validated('password'),
            'must_change_password' => false,
        ])->save();
        PasswordReset::cancel($user);

        if ($request->hasSession()) {
            $request->session()->regenerate(destroy: true);
        }
        UserSessions::signOutOthers($user, $request->hasSession() ? $request->session()->getId() : null);

        return response()->noContent();
    }
}
