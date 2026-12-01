<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListUsersRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Support\AuditTrail;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * Accounts, for administrators (spec/api.md §5.8, spec/roles/admin.md §3, §4):
 * the paginated list with its filters, and approving or rejecting a professor
 * waiting for approval. Every action writes the activity log in its
 * transaction.
 */
class UserController extends Controller
{
    public const NOT_PENDING = 'This account is not a professor waiting for approval.';

    /** GET /api/admin/users: 25 to a page, the newest first, with role, status and a name or email search. */
    public function index(ListUsersRequest $request): AnonymousResourceCollection
    {
        $data = $request->validated();
        $users = User::query()
            ->with('profile')
            ->when($data['role'] ?? null, fn ($query, $role) => $query->where('role', $role))
            ->when($data['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            // LIKE ignores case on MySQL's default collation and on SQLite, as Add subject's name match does.
            ->when(trim((string) ($data['search'] ?? '')), function ($query, $search) {
                $like = '%'.$search.'%';
                $query->where(fn ($match) => $match->where('name', 'like', $like)->orWhere('email', 'like', mb_strtolower($like)));
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return AdminUserResource::collection($users);
    }

    /** POST /api/admin/users/{user}/approve: a pending professor becomes active. */
    public function approve(Request $request, User $user): JsonResponse
    {
        return $this->decide($request, $user, 'active', 'professor.approved', "Approved the professor account of {$user->name} ({$user->email}).");
    }

    /** POST /api/admin/users/{user}/reject: a pending professor is deactivated. */
    public function reject(Request $request, User $user): JsonResponse
    {
        return $this->decide($request, $user, 'deactivated', 'professor.rejected', "Rejected the professor account of {$user->name} ({$user->email}).");
    }

    private function decide(Request $request, User $user, string $status, string $action, string $summary): JsonResponse
    {
        abort_if($user->role !== 'professor' || $user->status !== 'pending', 409, self::NOT_PENDING);
        DB::transaction(function () use ($request, $user, $status, $action, $summary) {
            $user->forceFill([
                'status' => $status,
                'deactivated_at' => $status === 'deactivated' ? now() : null,
            ])->save();
            AuditTrail::record($request->user(), $action, $user, $summary);
        });
        if ($status === 'deactivated') {
            UserSessions::signOutOthers($user, null);
        }

        return (new AdminUserResource($user->load('profile')))->response();
    }
}
