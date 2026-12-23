<?php

namespace App\Http\Controllers;

use App\Http\Resources\EnrolmentResource;
use App\Models\VerificationRequest;
use App\Support\ClassLinker;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * The student's answer to a link an administrator proposed for their own subject
 * (spec/api.md §5.3, spec/roles/admin.md §5). Students only.
 */
class VerificationRequestController extends Controller
{
    public const NOT_PROPOSED = 'This link is no longer waiting for your answer.';

    /**
     * POST /api/verification-requests/{verificationRequest}/accept-link: links the
     * subject to the proposed professor's class and returns the new record.
     */
    public function acceptLink(VerificationRequest $verificationRequest): JsonResponse
    {
        $this->authorizeAnswer($verificationRequest);
        $verificationRequest->load('schoolClass.enrolments', 'proposedClass.computationRule', 'proposedClass.subject');
        $own = $verificationRequest->schoolClass->enrolments
            ->firstWhere('student_id', $verificationRequest->requested_by);
        abort_if($own === null, 409, self::NOT_PROPOSED);
        $own->setRelation('schoolClass', $verificationRequest->schoolClass);

        $enrolment = ClassLinker::link(
            $own,
            $verificationRequest->proposedClass,
            ClassLinker::defaultOutcomes($own, $verificationRequest->proposedClass),
        );

        // 200, not the 201 a just-made enrolment would get: the request is answered.
        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(200);
    }

    /**
     * POST /api/verification-requests/{verificationRequest}/decline-link: the
     * request goes back to the administrators' waiting list, with no class proposed.
     */
    public function declineLink(VerificationRequest $verificationRequest): JsonResponse
    {
        $this->authorizeAnswer($verificationRequest);
        $verificationRequest->update(['status' => 'pending', 'proposed_class_id' => null]);

        return response()->json(['data' => [
            'id' => $verificationRequest->id,
            'status' => $verificationRequest->status,
            'note' => $verificationRequest->note,
            'proposedClassId' => null,
        ]]);
    }

    /** Only its student answers, and only while a link is proposed (409 otherwise). */
    private function authorizeAnswer(VerificationRequest $verificationRequest): void
    {
        Gate::authorize('respondToLink', $verificationRequest);
        abort_if(
            $verificationRequest->status !== 'link_proposed' || $verificationRequest->proposed_class_id === null,
            409,
            self::NOT_PROPOSED,
        );
    }
}
