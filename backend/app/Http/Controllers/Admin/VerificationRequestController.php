<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListVerificationRequestsRequest;
use App\Http\Requests\Admin\ProposeLinkRequest;
use App\Http\Requests\Admin\RejectVerificationRequest;
use App\Http\Resources\AdminVerificationRequestResource;
use App\Models\SchoolClass;
use App\Models\VerificationRequest;
use App\Support\AuditTrail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Verification requests, for administrators (spec/roles/admin.md §5, spec/api.md
 * §5.8): the list, waiting ones first, and the two decisions on a waiting one:
 * propose a link to a professor's class (the student then answers, §5.3) or
 * reject it with a note. Each decision writes the activity log in its transaction.
 */
class VerificationRequestController extends Controller
{
    public const NOT_WAITING = 'This request is no longer waiting for a decision.';

    public const ALREADY_IN_CLASS = 'This student is already in that class.';

    /** GET /api/admin/verification-requests: 25 to a page, waiting ones first, then the newest. */
    public function index(ListVerificationRequestsRequest $request): AnonymousResourceCollection
    {
        $status = $request->validated('status');
        // A waiting request's own id, or null: sorting by it puts the waiting ones first.
        $waiting = VerificationRequest::query()
            ->from('verification_requests as waiting')
            ->select('waiting.id')
            ->whereColumn('waiting.id', 'verification_requests.id')
            ->where('waiting.status', 'pending');

        $requests = VerificationRequest::query()
            ->with($this->relations())
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderByDesc($waiting)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return AdminVerificationRequestResource::collection($requests);
    }

    /**
     * POST /api/admin/verification-requests/{id}/propose-link: the request becomes
     * `link_proposed`, and the student is asked to link their subject to the class.
     */
    public function proposeLink(ProposeLinkRequest $request, VerificationRequest $verificationRequest): JsonResponse
    {
        $this->ensureWaiting($verificationRequest);
        $class = SchoolClass::with('subject', 'professor')->findOrFail($request->validated('classId'));
        if ($class->enrolments()->where('student_id', $verificationRequest->requested_by)->exists()) {
            throw ValidationException::withMessages(['classId' => self::ALREADY_IN_CLASS]);
        }

        DB::transaction(function () use ($request, $verificationRequest, $class) {
            $verificationRequest->update([
                'status' => 'link_proposed',
                'proposed_class_id' => $class->id,
                'note' => null,
                'decided_by' => $request->user()->id,
                'decided_at' => now(),
            ]);
            $own = $verificationRequest->schoolClass;
            $student = $verificationRequest->requester->name;
            AuditTrail::record(
                $request->user(),
                'verification_request.link_proposed',
                $verificationRequest,
                "Proposed linking {$student}'s {$own->subject->subject_code} ({$own->program_section}) "
                    ."to {$class->professor?->name}'s {$class->subject->subject_code} ({$class->program_section}).",
            );
        });

        return $this->answer($verificationRequest);
    }

    /**
     * POST /api/admin/verification-requests/{id}/reject: the student's class stays
     * usable, marked not verified (`rejected`), and the student sees the note.
     */
    public function reject(RejectVerificationRequest $request, VerificationRequest $verificationRequest): JsonResponse
    {
        $this->ensureWaiting($verificationRequest);
        $note = $request->validated('note');

        DB::transaction(function () use ($request, $verificationRequest, $note) {
            $verificationRequest->update([
                'status' => 'rejected',
                'proposed_class_id' => null,
                'note' => $note,
                'decided_by' => $request->user()->id,
                'decided_at' => now(),
            ]);
            $own = $verificationRequest->schoolClass;
            $own->update(['status' => 'rejected']);
            $student = $verificationRequest->requester->name;
            AuditTrail::record(
                $request->user(),
                'verification_request.rejected',
                $verificationRequest,
                "Rejected {$student}'s {$own->subject->subject_code} ({$own->program_section}): {$note}",
            );
        });

        return $this->answer($verificationRequest);
    }

    /** Only a waiting request is decided (409 otherwise). */
    private function ensureWaiting(VerificationRequest $verificationRequest): void
    {
        abort_if($verificationRequest->status !== 'pending', 409, self::NOT_WAITING);
        $verificationRequest->load('requester', 'schoolClass.subject');
    }

    private function answer(VerificationRequest $verificationRequest): JsonResponse
    {
        return (new AdminVerificationRequestResource($verificationRequest->fresh($this->relations())))->response();
    }

    /** @return list<string> */
    private function relations(): array
    {
        return ['requester', 'schoolClass.subject', 'proposedClass.subject', 'proposedClass.professor', 'decider'];
    }
}
