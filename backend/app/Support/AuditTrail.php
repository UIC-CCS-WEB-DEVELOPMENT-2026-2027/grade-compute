<?php

namespace App\Support;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;

/**
 * The activity log's writer (SPEC.md §6, spec/data-model.md §5): every server
 * command that changes an account or a subject writes one row, in the same
 * transaction as the change itself. Nobody is signed in, so it names no user. A
 * password is never written, only that one was set.
 */
class AuditTrail
{
    /**
     * @param  string  $action  for example `user.deactivated`
     * @param  Model  $subject  the record the change was on
     * @param  string  $summary  a short summary of the change
     */
    public static function command(string $action, Model $subject, string $summary): AuditLog
    {
        return AuditLog::create([
            'source' => 'command',
            'action' => $action,
            'subject_type' => self::type($subject),
            'subject_id' => $subject->getKey(),
            'summary' => mb_substr($summary, 0, 255),
        ]);
    }

    /** `user` or `subject`, from the model's class. */
    private static function type(Model $subject): string
    {
        return (string) str(class_basename($subject))->snake();
    }
}
