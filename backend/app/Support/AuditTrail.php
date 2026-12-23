<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * The activity log's writer (spec/roles/admin.md §9, spec/api.md §5.8, T-JM-71):
 * every administrator action and server command writes one row, in the same
 * transaction as the action itself. A password is never written, only that one
 * was set.
 */
class AuditTrail
{
    /**
     * @param  string  $action  for example `professor.approved`
     * @param  Model  $subject  the record the action was on
     * @param  string  $summary  a short summary of the change
     */
    public static function record(User $admin, string $action, Model $subject, string $summary): AuditLog
    {
        return self::write($admin->id, 'admin', $action, $subject, $summary);
    }

    /** A server command's entry (SPEC.md §6): nobody is signed in, so it names no user. */
    public static function command(string $action, Model $subject, string $summary): AuditLog
    {
        return self::write(null, 'command', $action, $subject, $summary);
    }

    private static function write(?int $userId, string $source, string $action, Model $subject, string $summary): AuditLog
    {
        return AuditLog::create([
            'user_id' => $userId,
            'source' => $source,
            'action' => $action,
            'subject_type' => self::type($subject),
            'subject_id' => $subject->getKey(),
            'summary' => mb_substr($summary, 0, 255),
        ]);
    }

    /** `user`, `verification_request`, `parent_link`, … from the model's class. */
    private static function type(Model $subject): string
    {
        return (string) str(class_basename($subject))->snake();
    }
}
