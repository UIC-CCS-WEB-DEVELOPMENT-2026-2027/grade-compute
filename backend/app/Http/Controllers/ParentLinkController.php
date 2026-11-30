<?php

namespace App\Http\Controllers;

use App\Http\Resources\ParentLinkResource;
use App\Models\ParentLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * Parent links, from the student's side and the list a parent sees too
 * (spec/api.md §5.7, spec/roles/parent.md §2). A parent's own request
 * (POST /api/parent-links) comes with the parent portal (T-JM-11).
 */
class ParentLinkController extends Controller
{
    public const NOT_WAITING = "This request isn't waiting for your answer.";

    /**
     * GET /api/parent-links: the user's links and requests, newest first.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $links = $user->role === 'parent'
            ? $user->linksAsParent()->with('student.profile')
            : $user->linksAsStudent()->with('parent');

        return ParentLinkResource::collection($links->latest('id')->get());
    }

    /**
     * POST /api/parent-links/{parentLink}/allow: the student agrees, and the
     * request goes on to an administrator.
     */
    public function allow(ParentLink $parentLink): ParentLinkResource
    {
        $this->authorizeAnswer($parentLink);
        $parentLink->update(['status' => 'pending']);

        return new ParentLinkResource($parentLink->load('parent'));
    }

    /**
     * POST /api/parent-links/{parentLink}/decline: the request ends. Nothing tells
     * the parent whether the student or the school said no.
     */
    public function decline(Request $request, ParentLink $parentLink): ParentLinkResource
    {
        $this->authorizeAnswer($parentLink);
        $parentLink->update([
            'status' => 'rejected',
            'note' => null,
            'decided_by' => $request->user()->id,
            'decided_at' => now(),
        ]);

        return new ParentLinkResource($parentLink->load('parent'));
    }

    /**
     * DELETE /api/parent-links/{parentLink}: its student or its parent removes a
     * link or a waiting request.
     */
    public function destroy(ParentLink $parentLink): Response
    {
        Gate::authorize('delete', $parentLink);
        $parentLink->delete();

        return response()->noContent();
    }

    /** Only its student answers, and only while the request waits for them (409 otherwise). */
    private function authorizeAnswer(ParentLink $parentLink): void
    {
        Gate::authorize('respond', $parentLink);
        abort_if($parentLink->status !== 'waiting_for_student', 409, self::NOT_WAITING);
    }
}
