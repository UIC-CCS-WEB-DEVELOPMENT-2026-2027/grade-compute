<?php

namespace App\Http\Controllers;

use App\Models\ParentLinkCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * POST /api/parent-link-codes (spec/api.md §5.7): a student makes a link code
 * for a parent (variant A, spec/roles/parent.md §2).
 */
class ParentLinkCodeController extends Controller
{
    /**
     * A new code, shown this once, that replaces any earlier one and works for 48 hours.
     */
    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', ParentLinkCode::class);
        ['code' => $code, 'expiresAt' => $expiresAt] = ParentLinkCode::issueFor($request->user());

        return response()->json(['data' => [
            'code' => $code,
            'expiresAt' => $expiresAt->toJSON(),
        ]], 201);
    }
}
