<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListUsersRequest;
use App\Http\Requests\Admin\StoreAdministratorRequest;
use App\Http\Requests\Admin\TemporaryPasswordRequest;
use App\Http\Requests\Admin\UpdateUserStatusRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Support\AuditTrail;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Accounts, for administrators (spec/api.md §5.8, spec/roles/admin.md §3, §4):
 * the paginated list with its filters, one account with its parent links,
 * approving or rejecting a professor waiting for approval, deactivating and
 * reactivating, a temporary password, and a new administrator. Every action
 * writes the activity log in its transaction; a password never goes in it.
 */
class UserController extends Controller
{
    public const NOT_PENDING = 'This account is not a professor waiting for approval.';

    public const NOT_YOURSELF = "You can't deactivate your own account.";

    public const LAST_ADMIN = 'At least one administrator must stay active.';

    public const STILL_PENDING = 'This professor is waiting for approval. Approve or reject them first.';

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

    /** GET /api/admin/users/{user}: one account, with its parent links. */
    public function show(User $user): JsonResponse
    {
        return (new AdminUserResource($this->withLinks($user)))->response();
    }

    /**
     * POST /api/admin/users: a new administrator, active, who must choose a new
     * password at their first sign-in.
     */
    public function store(StoreAdministratorRequest $request): JsonResponse
    {
        $data = $request->validated();
        $admin = DB::transaction(function () use ($request, $data) {
            $admin = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['temporaryPassword'],
                'role' => 'admin',
                'status' => 'active',
                'must_change_password' => true,
            ]);
            AuditTrail::record($request->user(), 'user.created', $admin, "Created the administrator account of {$admin->name} ({$admin->email}).");

            return $admin;
        });

        return (new AdminUserResource($admin))->response()->setStatusCode(201);
    }

    /**
     * PATCH /api/admin/users/{user}: deactivate (its sessions are signed out) or
     * reactivate. Not your own account, and not the last active administrator.
     */
    public function update(UpdateUserStatusRequest $request, User $user): JsonResponse
    {
        $status = $request->validated('status');
        if ($user->status === 'pending') {
            throw ValidationException::withMessages(['status' => self::STILL_PENDING]);
        }
        if ($status === 'deactivated') {
            if ($user->is($request->user())) {
                throw ValidationException::withMessages(['status' => self::NOT_YOURSELF]);
            }
            $otherAdmins = User::where('role', 'admin')->where('status', 'active')->whereKeyNot($user->id)->exists();
            if ($user->role === 'admin' && ! $otherAdmins) {
                throw ValidationException::withMessages(['status' => self::LAST_ADMIN]);
            }
        }
        if ($user->status !== $status) {
            DB::transaction(function () use ($request, $user, $status) {
                $user->forceFill([
                    'status' => $status,
                    'deactivated_at' => $status === 'deactivated' ? now() : null,
                ])->save();
                $verb = $status === 'deactivated' ? 'Deactivated' : 'Reactivated';
                AuditTrail::record($request->user(), $status === 'deactivated' ? 'user.deactivated' : 'user.reactivated', $user, "$verb the account of {$user->name} ({$user->email}).");
            });
            if ($status === 'deactivated') {
                UserSessions::signOutOthers($user, null);
            }
        }

        return (new AdminUserResource($this->withLinks($user)))->response();
    }

    /**
     * PUT /api/admin/users/{user}/temporary-password: the person must choose a
     * new password at their next sign-in, and their sessions are signed out.
     * The log records only that one was set.
     */
    public function temporaryPassword(TemporaryPasswordRequest $request, User $user): Response
    {
        DB::transaction(function () use ($request, $user) {
            $user->forceFill([
                'password' => $request->validated('password'),
                'must_change_password' => true,
            ])->save();
            AuditTrail::record($request->user(), 'user.temporary_password', $user, "Set a temporary password for {$user->name} ({$user->email}).");
        });
        UserSessions::signOutOthers($user, $user->is($request->user()) ? $request->session()->getId() : null);

        return response()->noContent();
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

    /** The account with its parent links, as a student or as a parent. */
    private function withLinks(User $user): User
    {
        return $user->load([
            'profile',
            'linksAsStudent' => fn ($links) => $links->with('parent')->latest(),
            'linksAsParent' => fn ($links) => $links->with('student')->latest(),
        ]);
    }
}
