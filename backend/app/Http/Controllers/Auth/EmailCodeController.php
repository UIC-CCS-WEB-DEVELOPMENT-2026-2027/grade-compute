<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\CheckEmailCodeRequest;
use App\Http\Requests\Auth\SendEmailCodeRequest;
use App\Http\Requests\Auth\SendRegistrationCodeRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\EmailCode;
use App\Support\EmailConfirmation;
use App\Support\KnownBrowser;
use Illuminate\Contracts\Session\Session;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Confirming an email with a code (spec/api.md §5.1, T-JM-177): before an account is
 * made, when the session remembers the email until POST /api/register, and later,
 * for an account that skipped it.
 */
class EmailCodeController extends Controller
{
    /** The email this browser confirmed while registering. */
    private const CONFIRMED = 'registration.confirmed_email';

    /** This browser's name for its code, so nobody else can use or replace it. */
    private const BROWSER = 'registration.code_owner';

    /** POST /api/register/email-code */
    public function sendForRegistration(SendRegistrationCodeRequest $request): JsonResponse
    {
        $this->ensureOffered();
        $email = $request->validated('email');
        $session = $request->session();
        $session->forget(self::CONFIRMED);

        $isConfirmed = EmailConfirmation::isTestAddress($email);
        if (! $isConfirmed) {
            EmailCode::send($this->browser($session), $email);
        }

        return $this->sent($email, $isConfirmed);
    }

    /** POST /api/register/email-code/check */
    public function checkForRegistration(CheckEmailCodeRequest $request): JsonResponse
    {
        $this->ensureOffered();
        $email = EmailCode::check($this->browser($request->session()), $request->validated('code'));
        $request->session()->put(self::CONFIRMED, $email);

        return $this->sent($email, true);
    }

    /** Whether this browser confirmed the email it is registering. */
    public static function confirmedWhileRegistering(Request $request, mixed $email): bool
    {
        return is_string($email) && $request->session()->get(self::CONFIRMED) === $email;
    }

    /** Once the account is made, the session has nothing left of registering. */
    public static function forgetRegistration(Request $request): void
    {
        $request->session()->forget('registration');
    }

    /** POST /api/user/email-code */
    public function send(SendEmailCodeRequest $request): JsonResponse
    {
        $user = $request->user();
        $this->ensureWaiting($user);
        $email = $request->correctsEmail() ? $request->validated('email') : $user->email;
        EmailCode::send($this->account($user), $email);

        return $this->sent($email, false);
    }

    /** POST /api/user/email-code/check: a corrected email becomes the account's only now. */
    public function check(CheckEmailCodeRequest $request): UserResource
    {
        $user = $request->user();
        $this->ensureWaiting($user);
        $email = EmailCode::check($this->account($user), $request->validated('code'));

        try {
            DB::transaction(function () use ($user, $email) {
                $user->hold();
                $user->refresh();
                $user->forceFill(['email' => $email, 'email_verified_at' => now()])->save();
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['code' => 'Another account uses this email.']);
        }
        KnownBrowser::remember($request, $email);

        return new UserResource($user);
    }

    private function sent(string $email, bool $isConfirmed): JsonResponse
    {
        return response()->json(['data' => ['email' => $email, 'confirmed' => $isConfirmed]]);
    }

    private function ensureOffered(): void
    {
        abort_unless(EmailConfirmation::isOffered(), 404);
    }

    /** A confirmed email can't be changed here. */
    private function ensureWaiting(User $user): void
    {
        $this->ensureOffered();
        abort_if(EmailConfirmation::isConfirmed($user), 409, 'Your email is already confirmed.');
    }

    private function browser(Session $session): string
    {
        if (! $session->has(self::BROWSER)) {
            $session->put(self::BROWSER, Str::random(40));
        }

        return 'browser|'.$session->get(self::BROWSER);
    }

    private function account(User $user): string
    {
        return 'account|'.$user->id;
    }
}
