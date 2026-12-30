<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Support\EmailConfirmation;
use App\Support\KnownBrowser;
use App\Support\PasswordReset;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * A forgotten password (spec/api.md §5.1, T-JM-125): the link by email, then the new
 * password.
 */
class PasswordResetController extends Controller
{
    /**
     * POST /api/forgot-password: the same answer whether or not an account uses the email,
     * and as fast. Apache holds an answer with no content, or of no stated length, until
     * the email is sent too, and so would the next request on the same connection: either
     * would show that there is an account.
     */
    public function send(ForgotPasswordRequest $request): JsonResponse
    {
        abort_unless(EmailConfirmation::isOffered(), 404);
        $email = $request->validated('email');
        PasswordReset::sendLink($email);
        $answer = response()->json(['data' => ['email' => $email]]);

        return $answer->withHeaders(['Content-Length' => (string) strlen($answer->getContent()), 'Connection' => 'close']);
    }

    /**
     * POST /api/reset-password. It signs nobody in. The browser counts as known for the
     * account, so tries made before the reset don't keep its owner out (T-JM-176).
     */
    public function save(ResetPasswordRequest $request): Response
    {
        $user = PasswordReset::save(...$request->safe()->only(['email', 'token', 'password']));
        if ($user === null) {
            throw ValidationException::withMessages(['token' => ResetPasswordRequest::LINK_IS_OVER]);
        }
        if (Auth::guard('web')->id() === $user->id) {
            UserSessions::signOutCurrent($request);
        }
        KnownBrowser::remember($request, $user->email);

        return response()->noContent();
    }
}
