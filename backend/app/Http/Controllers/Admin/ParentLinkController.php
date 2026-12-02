<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListParentLinksRequest;
use App\Http\Requests\Admin\RejectParentLinkRequest;
use App\Http\Resources\AdminParentLinkResource;
use App\Models\ParentLink;
use App\Support\AuditTrail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Parent link requests, for administrators (spec/roles/admin.md §8, spec/api.md
 * §5.8): the list (never one still waiting for the student), approving or
 * rejecting a waiting one with a note, and removing a link. Each writes the
 * activity log in its transaction.
 */
class ParentLinkController extends Controller
{
    public const ALREADY_DECIDED = 'This request was already decided.';

    /** GET /api/admin/parent-links: 25 to a page, waiting ones first, then the newest. */
    public function index(ListParentLinksRequest $request): AnonymousResourceCollection
    {
        $status = $request->validated('status');
        // A waiting link's own id, or null: sorting by it puts the waiting ones first.
        $waiting = ParentLink::query()
            ->from('parent_links as waiting')
            ->select('waiting.id')
            ->whereColumn('waiting.id', 'parent_links.id')
            ->where('waiting.status', 'pending');

        $links = ParentLink::query()
            ->with($this->relations())
            ->where('status', '!=', 'waiting_for_student')
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderByDesc($waiting)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return AdminParentLinkResource::collection($links);
    }

    /** POST /api/admin/parent-links/{parentLink}/approve: the parent sees the student. */
    public function approve(Request $request, ParentLink $parentLink): JsonResponse
    {
        $this->ensureWaiting($parentLink);
        DB::transaction(function () use ($request, $parentLink) {
            $parentLink->update(['status' => 'approved', 'note' => null, 'decided_by' => $request->user()->id, 'decided_at' => now()]);
            AuditTrail::record($request->user(), 'parent_link.approved', $parentLink, 'Approved '.$this->describe($parentLink).'.');
        });

        return $this->answer($parentLink);
    }

    /** POST /api/admin/parent-links/{parentLink}/reject: the parent sees the note. */
    public function reject(RejectParentLinkRequest $request, ParentLink $parentLink): JsonResponse
    {
        $this->ensureWaiting($parentLink);
        $note = $request->validated('note');
        DB::transaction(function () use ($request, $parentLink, $note) {
            $parentLink->update(['status' => 'rejected', 'note' => $note, 'decided_by' => $request->user()->id, 'decided_at' => now()]);
            AuditTrail::record($request->user(), 'parent_link.rejected', $parentLink, 'Rejected '.$this->describe($parentLink).": $note");
        });

        return $this->answer($parentLink);
    }

    /** DELETE /api/admin/parent-links/{parentLink}: 204; the student and the parent see it's gone. */
    public function destroy(Request $request, ParentLink $parentLink): Response
    {
        $parentLink->load('parent', 'student');
        DB::transaction(function () use ($request, $parentLink) {
            AuditTrail::record($request->user(), 'parent_link.removed', $parentLink, 'Removed the link of '.$this->describe($parentLink).'.');
            $parentLink->delete();
        });

        return response()->noContent();
    }

    /** Only a request waiting for the school is decided (409 otherwise). */
    private function ensureWaiting(ParentLink $parentLink): void
    {
        abort_if($parentLink->status !== 'pending', 409, self::ALREADY_DECIDED);
        $parentLink->load('parent', 'student');
    }

    /** "Rosa Ang (rosa@family.test) as Mother of Ysa Ang (ysa@student.edu)". */
    private function describe(ParentLink $parentLink): string
    {
        return "{$parentLink->parent->name} ({$parentLink->parent->email}) as {$parentLink->relationship} "
            ."of {$parentLink->student->name} ({$parentLink->student->email})";
    }

    private function answer(ParentLink $parentLink): JsonResponse
    {
        return (new AdminParentLinkResource($parentLink->fresh($this->relations())))->response();
    }

    /** @return list<string> */
    private function relations(): array
    {
        return ['parent', 'student.profile', 'decider'];
    }
}
