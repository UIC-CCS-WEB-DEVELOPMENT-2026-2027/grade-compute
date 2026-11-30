<?php

namespace App\Http\Controllers;

use App\Http\Requests\Profile\UpdateProfilePhotoRequest;
use App\Http\Resources\ProfileResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * The signed-in user's Settings photo (spec/api.md §5.2, F14), stored as a data
 * URL in profiles.photo. It is returned as JSON, `{ "data": { "photo": "data:…" } }`,
 * so the React app can put it straight into an <img> (owner decision, 2026-11-30).
 */
class ProfilePhotoController extends Controller
{
    /**
     * PUT /api/profile/photo: a JPEG, PNG or WebP data URL of at most 300 KB.
     */
    public function update(UpdateProfilePhotoRequest $request): ProfileResource
    {
        $profile = $request->user()->ensureProfile();
        Gate::authorize('update', $profile);
        $profile->update(['photo' => $request->validated('photo')]);

        return new ProfileResource($profile);
    }

    /**
     * GET /api/profile/photo: 404 when there is none.
     */
    public function show(Request $request): JsonResponse
    {
        $profile = $request->user()->ensureProfile();
        Gate::authorize('view', $profile);
        abort_if($profile->photo === null, 404, 'There is no photo.');

        return response()->json(['data' => ['photo' => $profile->photo]]);
    }

    /**
     * DELETE /api/profile/photo.
     */
    public function destroy(Request $request): Response
    {
        $profile = $request->user()->ensureProfile();
        Gate::authorize('update', $profile);
        $profile->update(['photo' => null]);

        return response()->noContent();
    }
}
