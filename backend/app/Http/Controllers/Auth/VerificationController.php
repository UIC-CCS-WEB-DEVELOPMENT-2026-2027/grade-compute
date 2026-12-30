<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\VerifyProfessorRequest;
use App\Http\Resources\UserResource;
use App\Support\EmailConfirmation;
use App\Support\ProfessorVerification;
use Illuminate\Http\JsonResponse;

/**
 * Verified professors (spec/api.md §5.1, SPEC.md §6, T-JM-171).
 */
class VerificationController extends Controller
{
    /** GET /api/register/options: what the registration form offers. */
    public function options(): JsonResponse
    {
        return response()->json(['data' => [
            'professorCode' => ProfessorVerification::isOffered(),
            'emailCode' => EmailConfirmation::isOffered(),
        ]]);
    }

    /** POST /api/user/verification: a professor who typed the right code is verified at once. */
    public function store(VerifyProfessorRequest $request): UserResource
    {
        ProfessorVerification::verify($request->user());

        return new UserResource($request->user());
    }
}
