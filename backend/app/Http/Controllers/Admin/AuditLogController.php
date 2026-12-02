<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListAuditLogsRequest;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;

/**
 * The activity log, for administrators (spec/roles/admin.md §9, spec/api.md
 * §5.8): read only, newest first, filtered by administrator, action and Manila
 * dates. Nothing here changes or deletes an entry.
 */
class AuditLogController extends Controller
{
    /** The days of `from` and `to` are Manila's (spec/api.md §1). */
    private const TIMEZONE = 'Asia/Manila';

    /** GET /api/admin/audit-logs: 25 to a page. */
    public function index(ListAuditLogsRequest $request): AnonymousResourceCollection
    {
        $data = $request->validated();
        $logs = AuditLog::query()
            ->with('user')
            ->when($data['userId'] ?? null, fn ($query, $userId) => $query->where('user_id', $userId))
            ->when($data['action'] ?? null, fn ($query, $action) => $query->where('action', $action))
            ->when($data['from'] ?? null, fn ($query, $from) => $query->where(
                'created_at', '>=', Carbon::parse($from, self::TIMEZONE)->startOfDay()->utc(),
            ))
            ->when($data['to'] ?? null, fn ($query, $to) => $query->where(
                'created_at', '<', Carbon::parse($to, self::TIMEZONE)->addDay()->startOfDay()->utc(),
            ))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return AuditLogResource::collection($logs);
    }
}
