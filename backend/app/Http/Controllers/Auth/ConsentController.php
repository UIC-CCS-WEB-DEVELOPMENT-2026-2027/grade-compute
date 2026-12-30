<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ParentAnswerRequest;
use App\Http\Requests\Auth\StoreConsentRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ParentConsent;
use App\Support\PrivacyConsent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Consent to the Privacy Notice (spec/api.md §5.1, T-JM-128): the signed-in person's
 * own, and a parent's or guardian's answer from the link they got by email.
 */
class ConsentController extends Controller
{
    /**
     * POST /api/user/consent: an account made before agrees, a student under 18 asks a
     * parent or guardian (again), and one who is 18 now agrees for themselves.
     */
    public function store(StoreConsentRequest $request): UserResource
    {
        $user = $request->user();
        $data = $request->validated();

        DB::transaction(function () use ($user, $data) {
            $user->hold();
            $user->refresh();
            if ($data['isMinor'] ?? false) {
                $this->askParent($user, $data['parentEmail']);
            } else {
                $this->agree($user);
            }
        });

        return new UserResource($user);
    }

    /** POST /api/consent/check: whose request the link is, for the parent's page. */
    public function check(ParentAnswerRequest $request): JsonResponse
    {
        $consent = ParentConsent::find($request->validated('token')) ?? $this->refuseLink();

        return response()->json(['data' => [
            'student' => $consent->user->name,
            'agreedAt' => $consent->agreed_at?->toJSON(),
        ]]);
    }

    /** POST /api/consent/agree */
    public function agreeAsParent(ParentAnswerRequest $request): Response
    {
        $worked = ParentConsent::agree(...$request->safe()->only(['token', 'name', 'relationship']));

        return $worked ? response()->noContent() : $this->refuseLink();
    }

    /** POST /api/consent/refuse: also takes an agreement back. */
    public function refuseAsParent(ParentAnswerRequest $request): Response
    {
        return ParentConsent::refuse($request->validated('token')) ? response()->noContent() : $this->refuseLink();
    }

    private function askParent(User $user, string $email): void
    {
        abort_if(PrivacyConsent::isGiven($user), 409, 'You can use CompUGrade already.');

        ParentConsent::ask($user, $email, $user->parentalConsent?->isForNewAccount() ?? false);
    }

    /** While a parent or guardian is asked, or after they refused, the answer is theirs. */
    private function agree(User $user): void
    {
        $status = PrivacyConsent::statusOf($user);
        abort_if(in_array($status, [PrivacyConsent::WAITING, PrivacyConsent::REFUSED], true), 409, 'Your parent or guardian has to agree first.');

        $user->parentalConsent()->delete();
        $user->unsetRelation('parentalConsent');
        $user->forceFill([
            ...PrivacyConsent::agreement(),
            'is_minor' => $user->role === 'student' ? false : null,
        ])->save();
    }

    private function refuseLink(): never
    {
        throw ValidationException::withMessages(['token' => ParentAnswerRequest::LINK_IS_OVER]);
    }
}
