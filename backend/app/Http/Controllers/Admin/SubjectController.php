<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListSubjectsRequest;
use App\Http\Requests\Admin\UpdateSubjectRequest;
use App\Http\Resources\AdminSubjectResource;
use App\Models\Subject;
use App\Support\AuditTrail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The subject catalogue, for administrators (spec/roles/admin.md §7, spec/api.md
 * §5.8): searched by code or name, and an edit that fixes a code or a name on
 * every class of the subject. Two subjects never share a code and name.
 */
class SubjectController extends Controller
{
    public const DUPLICATE = 'A subject with this code and name already exists.';

    /** GET /api/admin/subjects: 25 to a page, by code then name, with each one's class count. */
    public function index(ListSubjectsRequest $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->validated('search'));
        $subjects = Subject::query()
            ->withCount('schoolClasses')
            // LIKE ignores case on MySQL's default collation and on SQLite.
            ->when($search !== '', fn ($query) => $query->where(fn ($match) => $match
                ->where('subject_code', 'like', '%'.$search.'%')
                ->orWhere('subject_name', 'like', '%'.$search.'%')))
            ->orderBy('subject_code')
            ->orderBy('subject_name')
            ->orderBy('id')
            ->paginate(25);

        return AdminSubjectResource::collection($subjects);
    }

    /** PATCH /api/admin/subjects/{subject}: a new code or name, never a duplicate. */
    public function update(UpdateSubjectRequest $request, Subject $subject): JsonResponse
    {
        $code = $request->validated('subjectCode') ?? $subject->subject_code;
        $name = $request->validated('subjectName') ?? $subject->subject_name;
        // Names are compared ignoring case, as Add subject and New class match them.
        $duplicate = Subject::where('subject_code', $code)->whereKeyNot($subject->id)->get()
            ->contains(fn (Subject $other) => mb_strtolower($other->subject_name) === mb_strtolower($name));
        if ($duplicate) {
            throw ValidationException::withMessages(['subjectCode' => self::DUPLICATE]);
        }

        $before = "{$subject->subject_code} {$subject->subject_name}";
        if ($before !== "$code $name") {
            DB::transaction(function () use ($request, $subject, $code, $name, $before) {
                $subject->update(['subject_code' => $code, 'subject_name' => $name]);
                AuditTrail::record($request->user(), 'subject.updated', $subject, "Changed the subject $before to $code $name.");
            });
        }

        return (new AdminSubjectResource($subject->loadCount('schoolClasses')))->response();
    }
}
