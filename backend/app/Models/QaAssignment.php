<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One QA task a tester asked for, and how it went (F25, spec/data-model.md §5).
 */
class QaAssignment extends Model
{
    /** The values of the `status` column. */
    public const STATUSES = ['open', 'done', 'skipped'];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'qa_tester_id',
        'qa_task_id',
        'status',
        'part',
        'steps_shown_at',
        'feedback',
        'finished_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'part' => 'integer',
            'steps_shown_at' => 'datetime',
            'finished_at' => 'datetime',
        ];
    }

    public function tester(): BelongsTo
    {
        return $this->belongsTo(QaTester::class, 'qa_tester_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(QaTask::class, 'qa_task_id');
    }
}
