<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\Profile;
use App\Models\User;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Register, sign in, sign out and "who am I" (spec/api.md §5.1). Sign-in is
 * Sanctum's SPA cookie authentication: the session lives in a cookie, through
 * the `web` guard.
 */
class AuthController extends Controller
{
    /** A new student's section until they set one in Settings, as today (spec/data-model.md §5). */
    public const NEW_STUDENT_SECTION = 'New Student';

    /**
     * POST /api/register: creates the account and its profile, then signs it in.
     * A professor waits for an administrator's approval (`pending`).
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => trim($data['name']),
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
                'status' => $data['role'] === 'professor' ? 'pending' : 'active',
            ]);
            $user->profile()->create(match ($data['role']) {
                'student' => ['program_section' => self::NEW_STUDENT_SECTION],
                // The A/B test: every parent gets a variant at random (spec/roles/parent.md §2).
                'parent' => ['parent_link_variant' => Profile::randomLinkVariant()],
                default => [],
            });

            return $user;
        });

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    /**
     * POST /api/login. A wrong email or a wrong password get the same message, so
     * the answer doesn't say whether an account exists. Only someone with the
     * right password learns that an account is deactivated.
     */
    public function login(LoginRequest $request): UserResource
    {
        $credentials = $request->safe()->only(['email', 'password']);

        if (! Auth::guard('web')->attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'email' => 'The email or password is incorrect.',
            ]);
        }

        $user = Auth::guard('web')->user();
        if ($user->status === 'deactivated') {
            Auth::guard('web')->logout();
            abort(403, "This account is deactivated. Contact your school's administrator.");
        }

        $request->session()->regenerate();

        return new UserResource($user);
    }

    /**
     * POST /api/logout: ends the session and its CSRF token.
     */
    public function logout(Request $request): Response
    {
        UserSessions::signOutCurrent($request);

        return response()->noContent();
    }

    /**
     * GET /api/user: the signed-in user, whatever their status.
     */
    public function show(Request $request): UserResource
    {
        return new UserResource($request->user());
    }
}
