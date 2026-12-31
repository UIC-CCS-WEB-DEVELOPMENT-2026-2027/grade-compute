<?php

namespace App\Http\Controllers;

use App\Http\Requests\ParentLink\StoreParentLinkRequest;
use App\Http\Requests\ParentLink\WeeklyEmailChoiceRequest;
use App\Http\Resources\ParentLinkResource;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\StudentGuardian;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Parent links (spec/api.md §5.7, spec/roles/parent.md §2): a parent's request
 * in one of the two ways, the student's answer, and the list each of them sees.
 * Only the student approves a link.
 */
class ParentLinkController extends Controller
{
    public const NOT_WAITING = "This request isn't waiting for your answer.";

    public const NOT_LINKED = "This parent isn't linked to you.";

    public const CODE_NOT_VALID = "This code isn't valid. Ask the student for a new one.";

    public const DETAILS_DONT_MATCH = "These details don't match a student's guardian details. Ask the student to check their Settings.";

    public const ALREADY_LINKED = "You're already linked to this student, or waiting for them to confirm.";

    public const DECLINED = "This student didn't approve your request. Ask them for a link code.";

    /**
     * POST /api/parent-links: a parent asks to be linked to a student. A link code
     * is the student's agreement already, so it links at once; guardian details
     * wait for the student.
     */
    public function store(StoreParentLinkRequest $request): JsonResponse
    {
        $parent = $request->user();
        $data = $request->validated();

        return match ($data['method']) {
            'code' => $this->requestWithCode($parent, $data),
            'details' => $this->requestWithDetails($parent, $data),
        };
    }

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
     * parent is linked, with what the student chose they can get.
     */
    public function allow(WeeklyEmailChoiceRequest $request, ParentLink $parentLink): ParentLinkResource
    {
        return $this->answer($request->user(), $parentLink, 'approved', $request->wantsEmail());
    }

    /**
     * PATCH /api/parent-links/{parentLink}: the student turns the weekly email on or off
     * for a parent they are linked to (spec/roles/parent.md §8).
     */
    public function update(WeeklyEmailChoiceRequest $request, ParentLink $parentLink): ParentLinkResource
    {
        $link = DB::transaction(function () use ($request, $parentLink) {
            $stored = ParentLink::whereKey($parentLink->id)->lockForUpdate()->firstOrFail();
            abort_if($stored->status !== 'approved', 409, self::NOT_LINKED);
            $stored->update(['weekly_email_agreed_at' => $stored->weeklyEmailAgreedAt($request->wantsEmail())]);

            return $stored;
        });

        return new ParentLinkResource($link->load('parent'));
    }

    /**
     * POST /api/parent-links/{parentLink}/decline: the request ends.
     */
    public function decline(Request $request, ParentLink $parentLink): ParentLinkResource
    {
        return $this->answer($request->user(), $parentLink, 'rejected');
    }

    /**
     * DELETE /api/parent-links/{parentLink}: its student or its parent removes a
     * link or a waiting request. A declined one stays (ParentLinkPolicy), so the
     * request is held: a decline at the same moment is seen.
     */
    public function destroy(ParentLink $parentLink): Response
    {
        DB::transaction(function () use ($parentLink) {
            $stored = ParentLink::whereKey($parentLink->id)->lockForUpdate()->firstOrFail();
            Gate::authorize('delete', $stored);
            $stored->delete();
        });

        return response()->noContent();
    }

    /** @param  array<string, string>  $data */
    private function requestWithCode(User $parent, array $data): JsonResponse
    {
        $code = ParentLinkCode::with('student')
            ->where('code_hash', ParentLinkCode::hashOf($data['code']))
            ->where('expires_at', '>', now())
            ->first();
        if ($code === null || ! $this->isActiveStudent($code->student)) {
            throw ValidationException::withMessages(['code' => self::CODE_NOT_VALID]);
        }

        $link = DB::transaction(function () use ($parent, $code, $data) {
            $parent->hold();
            abort_if($this->hasOpenLink($parent, $code->student), 409, self::ALREADY_LINKED);
            // A used code stops working. The count is checked, so two parents
            // sending the same code at the same moment can't both be linked, and a
            // code replaced meanwhile (in the same row) doesn't link with its old choice.
            if (ParentLinkCode::whereKey($code->id)->where('code_hash', $code->code_hash)->delete() === 0) {
                throw ValidationException::withMessages(['code' => self::CODE_NOT_VALID]);
            }

            return $this->newLink($parent, $code->student, $data['relationship'], 'code', [
                'status' => 'approved',
                'decided_by' => $code->student->id,
                'decided_at' => now(),
                // The student agreed when they made the code.
                'weekly_email_agreed_at' => $code->weekly_email ? $code->updated_at : null,
            ]);
        });

        return (new ParentLinkResource($link))->response()->setStatusCode(201);
    }

    /** @param  array<string, string>  $data */
    private function requestWithDetails(User $parent, array $data): JsonResponse
    {
        $name = mb_strtolower($data['name']);
        $matches = $this->studentsNumbered($data['studentNumber'])
            ->filter(fn (User $student) => $student->guardians->contains(
                fn (StudentGuardian $guardian) => $guardian->email === $data['email']
                    && mb_strtolower(trim($guardian->name)) === $name,
            ));
        if ($matches->count() !== 1) {
            throw ValidationException::withMessages(['details' => self::DETAILS_DONT_MATCH]);
        }
        $student = $matches->first();

        $link = DB::transaction(function () use ($parent, $student, $data) {
            $parent->hold();
            abort_if($this->hasOpenLink($parent, $student), 409, self::ALREADY_LINKED);
            // After a decline, only a link code from the student works.
            abort_if($this->declinedLink($parent, $student), 409, self::DECLINED);

            return $this->newLink($parent, $student, $data['relationship'], 'details', [
                'typed_student_number' => $data['studentNumber'],
                'status' => 'waiting_for_student',
            ]);
        });

        return (new ParentLinkResource($link))->response()->setStatusCode(201);
    }

    /**
     * Active students with this student number, with their guardian details.
     *
     * @return Collection<int, User>
     */
    private function studentsNumbered(string $number): Collection
    {
        return User::where('role', 'student')
            ->where('status', 'active')
            ->whereHas('profile', fn ($query) => $query->where('student_number', $number))
            ->with('guardians')
            ->get();
    }

    private function isActiveStudent(?User $user): bool
    {
        return $user !== null && $user->role === 'student' && $user->status === 'active';
    }

    /** A link or a request between them that isn't rejected. */
    private function hasOpenLink(User $parent, User $student): bool
    {
        return $parent->linksAsParent()
            ->where('student_id', $student->id)
            ->where('status', '!=', 'rejected')
            ->exists();
    }

    private function declinedLink(User $parent, User $student): bool
    {
        return (bool) $parent->linksAsParent()->where('student_id', $student->id)->first()?->isDeclined();
    }

    /**
     * A new link or request (in the caller's transaction); a rejected one between
     * the two is replaced.
     *
     * @param  array<string, mixed>  $state  the status, who decided and when, and what was typed
     */
    private function newLink(User $parent, User $student, string $relationship, string $method, array $state): ParentLink
    {
        $parent->linksAsParent()->where('student_id', $student->id)->delete();

        return $parent->linksAsParent()
            ->create([
                'student_id' => $student->id,
                'relationship' => $relationship,
                'method' => $method,
                ...$state,
            ])
            ->setRelation('student', $student->load('profile'))
            ->setRelation('parent', $parent);
    }

    /**
     * Only its student answers, and only while the request waits for them (409
     * otherwise). The request is held, so two tabs can't both answer it.
     */
    private function answer(User $student, ParentLink $parentLink, string $status, bool $weeklyEmail = false): ParentLinkResource
    {
        Gate::authorize('respond', $parentLink);
        DB::transaction(function () use ($student, $parentLink, $status, $weeklyEmail) {
            $stored = ParentLink::whereKey($parentLink->id)->lockForUpdate()->firstOrFail();
            abort_if($stored->status !== 'waiting_for_student', 409, self::NOT_WAITING);
            $parentLink->update([
                'status' => $status,
                'note' => null,
                'decided_by' => $student->id,
                'decided_at' => now(),
                'weekly_email_agreed_at' => $parentLink->weeklyEmailAgreedAt($weeklyEmail),
            ]);
        });

        return new ParentLinkResource($parentLink->load('parent'));
    }
}
