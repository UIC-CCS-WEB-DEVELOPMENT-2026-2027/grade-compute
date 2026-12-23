<?php

namespace App\Models;

use Database\Factories\AuditLogFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One entry in the activity log: a server command (`source` is `command`, no user)
 * or an administrator's action (`admin`). Never edited.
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

    /** The administrator who acted; null for a server command. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
