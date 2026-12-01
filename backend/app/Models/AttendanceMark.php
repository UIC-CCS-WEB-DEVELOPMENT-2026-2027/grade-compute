<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's present, late or absent for one session (spec/roles/professor.md §10).
 */
class AttendanceMark extends Model
{
    /** The values of the `status` column. */
    public const STATUSES = ['present', 'late', 'absent'];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'class_session_id',
        'enrolment_id',
        'status',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }

    public function enrolment(): BelongsTo
    {
        return $this->belongsTo(Enrolment::class);
    }
}
