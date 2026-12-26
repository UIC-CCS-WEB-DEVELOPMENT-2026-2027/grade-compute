<?php

namespace App\Models;

use Database\Factories\AuditLogFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

/**
 * One entry in the activity log, made by a server command or by a professor's
 * verification (`source`). Never edited. Entries with the source `admin` are from
 * before 2026-12-23 (spec/data-model.md §5).
 */
class AuditLog extends Model
{
    /** @use HasFactory<AuditLogFactory> */
    use HasFactory, MassPrunable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'source',
        'action',
        'subject_type',
        'subject_id',
        'summary',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'subject_id' => 'integer',
        ];
    }

    /**
     * Entries are kept for two years from when they were made. MassPrunable deletes
     * them in one query, without loading each one.
     */
    public function prunable(): Builder
    {
        return static::where('created_at', '<=', now()->subYears(2));
    }
}
