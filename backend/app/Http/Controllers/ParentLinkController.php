<?php

namespace App\Http\Controllers;

use App\Http\Requests\ParentLink\StoreParentLinkRequest;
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
 * in one of the three ways, the student's answer, and the list each of them sees.
 * Only the student approves a link.
 */
class ParentLinkController extends Controller
{
    public const NOT_WAITING = "This request isn't waiting for your answer.";

    public const CODE_NOT_VALID = "This code isn't valid. Ask the student for a new one.";

    public const DETAILS_DONT_MATCH = "These details don't match a student's guardian details. Ask the student to check their Settings.";

    public const ALREADY_LINKED = "You're already linked to this student, or waiting for them to confirm.";

    /**
     * POST /api/parent-links: a parent asks to be linked to a student. A link code
     * is the student's agreement already, so it links at once; guardian details
     * and the student's name and number wait for the student. The last answers the
     * same whether or not a student matches, so it can't be used to find out who
     * is a student.
     */
    public function store(StoreParentLinkRequest $request): JsonResponse|Response
    {
        $parent = $request->user();
        $data = $request->validated();

        return match ($data['method']) {
            'code' => $this->requestWithCode($parent, $data),
            'details' => $this->requestWithDetails($parent, $data),
            'name_number' => $this->requestWithNameAndNumber($parent, $data),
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
     * parent is linked.
     */
    public function allow(Request $request, ParentLink $parentLink): ParentLinkResource
    {
        return $this->answer($request->user(), $parentLink, 'approved');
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
     * link or a waiting request.
     */
    public function destroy(ParentLink $parentLink): Response
    {
        Gate::authorize('delete', $parentLink);
        $parentLink->delete();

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
            // sending the same code at the same moment can't both be linked.
            if (ParentLinkCode::whereKey($code->id)->delete() === 0) {
                throw ValidationException::withMessages(['code' => self::CODE_NOT_VALID]);
            }

            return $this->newLink($parent, $code->student, $data['relationship'], 'code', [
                'status' => 'approved',
                'decided_by' => $code->student->id,
                'decided_at' => now(),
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

            return $this->newLink($parent, $student, $data['relationship'], 'details', ['status' => 'waiting_for_student']);
        });

        return (new ParentLinkResource($link))->response()->setStatusCode(201);
    }

    /** @param  array<string, string>  $data */
    private function requestWithNameAndNumber(User $parent, array $data): Response
    {
        $name = mb_strtolower($data['studentName']);
        $matches = $this->studentsNumbered($data['studentNumber'])
            ->filter(fn (User $student) => mb_strtolower(trim($student->name)) === $name);
        // Only one clear match makes a request; the answer is the same either way.
        if ($matches->count() === 1) {
            DB::transaction(function () use ($parent, $matches, $data) {
                $parent->hold();
                if (! $this->hasOpenLink($parent, $matches->first())) {
                    $this->newLink($parent, $matches->first(), $data['relationship'], 'name_number', ['status' => 'waiting_for_student']);
                }
            });
        }

        return response()->noContent(202);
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

    /**
     * A new link or request (in the caller's transaction); a rejected one between
     * the two is replaced.
     *
     * @param  array<string, mixed>  $state  the status, and who decided and when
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
    private function answer(User $student, ParentLink $parentLink, string $status): ParentLinkResource
    {
        Gate::authorize('respond', $parentLink);
        DB::transaction(function () use ($student, $parentLink, $status) {
            $stored = ParentLink::whereKey($parentLink->id)->lockForUpdate()->firstOrFail();
            abort_if($stored->status !== 'waiting_for_student', 409, self::NOT_WAITING);
            $parentLink->update([
                'status' => $status,
                'note' => null,
                'decided_by' => $student->id,
                'decided_at' => now(),
            ]);
        });

        return new ParentLinkResource($parentLink->load('parent'));
    }
}
