<?php

namespace App\Http\Controllers;

use App\Support\StudentUpdates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

/**
 * Recent Updates and the bell (spec/api.md §5.3, F2a and F13).
 */
class UpdateController extends Controller
{
    /** GET /api/updates: the newest first, and how many came since the student last opened them. */
    public function index(Request $request): JsonResponse
    {
        $updates = StudentUpdates::for($request->user());
        $seenAt = $request->user()->ensureProfile()->updates_seen_at;

        return response()->json(['data' => [
            'updates' => $updates,
            'unseen' => count(array_filter(
                $updates,
                fn (array $update) => $seenAt === null || Carbon::parse($update['at'])->gt($seenAt),
            )),
        ]]);
    }

    /** POST /api/updates/seen: on every device, the updates so far aren't new any more. */
    public function seen(Request $request): Response
    {
        $request->user()->ensureProfile()->forceFill(['updates_seen_at' => now()])->save();

        return response()->noContent();
    }
}
