<?php

namespace App\Http\Controllers;

use App\Http\Requests\Account\UpdatePasswordRequest;
use App\Support\UserSessions;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * PUT /api/user/password (spec/api.md §5.2): the one route an account that must
 * change its password can use besides GET /api/user and sign-out.
 */
class PasswordController extends Controller
{
    /**
     * Saves the new password (hashed by the model), clears mustChangePassword, and
     * signs out every other session, including "remember me" ones.
     */
    public function update(UpdatePasswordRequest $request): Response
    {
        $user = $request->user();
        $user->forceFill([
            'password' => $request->validated('password'),
            'must_change_password' => false,
            'remember_token' => Str::random(60),
        ])->save();

        UserSessions::signOutOthers($user, $request->hasSession() ? $request->session()->getId() : null);

        return response()->noContent();
    }
}
