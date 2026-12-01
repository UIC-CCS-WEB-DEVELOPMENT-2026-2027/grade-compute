<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ParentLink;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/admin/summary (spec/api.md §5.8, spec/roles/admin.md §2): what waits
 * for an administrator, and the accounts by role.
 */
class SummaryController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json(['data' => [
            'waitingProfessors' => User::where('role', 'professor')->where('status', 'pending')->count(),
            'waitingRequests' => VerificationRequest::where('status', 'pending')->count(),
            'waitingParentLinks' => ParentLink::where('status', 'pending')->count(),
            'accountsByRole' => collect(User::ROLES)->mapWithKeys(fn (string $role) => [$role => User::where('role', $role)->count()]),
        ]]);
    }
}
