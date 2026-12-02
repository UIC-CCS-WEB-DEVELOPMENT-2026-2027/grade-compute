<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListClassesRequest;
use App\Http\Resources\AdminClassResource;
use App\Models\SchoolClass;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Classes, for administrators (spec/roles/admin.md §6, spec/api.md §5.8): every
 * class with its student count, searched by subject code or name, section or
 * professor, and one class with its roster. Verification requests pick a
 * professor's class from the list.
 */
class ClassController extends Controller
{
    /** GET /api/admin/classes: 25 to a page, the newest first. */
    public function index(ListClassesRequest $request): AnonymousResourceCollection
    {
        $data = $request->validated();
        $kind = $data['kind'] ?? null;
        $classes = SchoolClass::query()
            ->with('subject', 'professor')
            ->withCount('enrolments')
            ->when($data['semester'] ?? null, fn ($query, $semester) => $query->where('semester', $semester))
            ->when($kind === 'professor', fn ($query) => $query->whereNotNull('professor_id'))
            ->when($kind === 'student', fn ($query) => $query->whereNull('professor_id'))
            // LIKE ignores case on MySQL's default collation and on SQLite.
            ->when(trim((string) ($data['search'] ?? '')), function ($query, $search) {
                $like = '%'.$search.'%';
                $query->where(fn ($match) => $match
                    ->where('program_section', 'like', $like)
                    ->orWhere('professor_name', 'like', $like)
                    ->orWhereHas('subject', fn ($subject) => $subject
                        ->where('subject_code', 'like', $like)
                        ->orWhere('subject_name', 'like', $like))
                    ->orWhereHas('professor', fn ($professor) => $professor->where('name', 'like', $like)));
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return AdminClassResource::collection($classes);
    }

    /**
     * GET /api/admin/classes/{class}: the class, its rule and its roster (each
     * student's name, email and section). No scores or grades.
     */
    public function show(SchoolClass $class): JsonResponse
    {
        $class->load(['subject', 'professor', 'computationRule', 'students' => fn ($students) => $students->with('profile')->orderBy('name')])
            ->loadCount('enrolments');

        return (new AdminClassResource($class))->response();
    }
}
