<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\Profile;
use App\Models\User;
use App\Support\KnownBrowser;
use App\Support\ParentConsent;
use App\Support\PrivacyConsent;
use App\Support\ProfessorVerification;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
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
     * It is active at once, for every role, but opens only with consent to the Privacy
     * Notice: a student under 18 waits for a parent or guardian (T-JM-128).
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = DB::transaction(function () use ($data, $request) {
            $user = User::create([
                'name' => trim($data['name']),
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
                'status' => 'active',
            ]);
            if (EmailCodeController::confirmedWhileRegistering($request, $user->email)) {
                $user->forceFill(['email_verified_at' => now()])->save();
            }
            $user->profile()->create([
                ...match ($data['role']) {
                    'student' => ['program_section' => self::NEW_STUDENT_SECTION],
                    default => [],
                },
                // Only real choices, as PATCH /api/profile keeps them.
                'display_preferences' => array_filter($data['displayPreferences'] ?? []) ?: null,
            ]);
            if ($data['isMinor'] ?? false) {
                ParentConsent::ask($user, $data['parentEmail'], isNewAccount: true);
            } else {
                $user->forceFill([
                    ...PrivacyConsent::agreement(),
                    'is_minor' => $data['role'] === 'student' ? false : null,
                ])->save();
            }
            // RegisterRequest let only the right code through.
            if ($data['role'] === 'professor' && filled($data['professorCode'] ?? null)) {
                ProfessorVerification::verify($user);
            }

            return $user;
        });

        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        EmailCodeController::forgetRegistration($request);
        KnownBrowser::remember($request, $user->email);

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    /**
     * POST /api/login. A wrong email or a wrong password get the same message, after
     * the same work, so the answer doesn't show whether an account exists. Only
     * someone with the right password learns that an account is deactivated.
     */
    public function login(LoginRequest $request): UserResource
    {
        $credentials = $request->safe()->only(['email', 'password']);

        if (! $this->hasAccount($credentials['email']) || ! Auth::guard('web')->attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => 'The email or password is incorrect.',
            ]);
        }

        $user = Auth::guard('web')->user();
        if ($user->status === 'deactivated') {
            Auth::guard('web')->logout();
            abort(403, 'This account is deactivated. Contact your school.');
        }

        $request->session()->regenerate();
        KnownBrowser::remember($request, $user->email);

        return new UserResource($user);
    }

    /**
     * Whether an account has exactly this email. The hosted database also finds
     * "josé@…" for "jose@…", which the sign-in limits would count as another email.
     * Without an account it takes as long as attempt() does to check a password.
     */
    private function hasAccount(string $email): bool
    {
        if (User::where('email', $email)->first(['id', 'email'])?->email === $email) {
            return true;
        }
        (new Timebox)->call(fn () => Hash::make(Str::random(16)), config('auth.timebox_duration', 200_000));

        return false;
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
