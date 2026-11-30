<?php

namespace App\Http\Controllers;

use App\Http\Requests\Guardian\StoreGuardianRequest;
use App\Http\Requests\Guardian\UpdateGuardianRequest;
use App\Http\Resources\GuardianResource;
use App\Models\StudentGuardian;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * A student's guardian details, in Settings, "Parents and guardians"
 * (spec/api.md §5.2, spec/roles/parent.md §2). Students only.
 */
class GuardianController extends Controller
{
    /**
     * GET /api/guardians: the student's own, in the order they were added.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        return GuardianResource::collection($request->user()->guardians()->orderBy('id')->get());
    }

    /**
     * POST /api/guardians.
     */
    public function store(StoreGuardianRequest $request): JsonResponse
    {
        Gate::authorize('create', StudentGuardian::class);
        $guardian = $request->user()->guardians()->create($request->validated());

        return (new GuardianResource($guardian))->response()->setStatusCode(201);
    }

    /**
     * PATCH /api/guardians/{guardian}: only the fields sent change.
     */
    public function update(UpdateGuardianRequest $request, StudentGuardian $guardian): GuardianResource
    {
        Gate::authorize('update', $guardian);
        $guardian->update($request->validated());

        return new GuardianResource($guardian);
    }

    /**
     * DELETE /api/guardians/{guardian}.
     */
    public function destroy(StudentGuardian $guardian): Response
    {
        Gate::authorize('delete', $guardian);
        $guardian->delete();

        return response()->noContent();
    }
}
