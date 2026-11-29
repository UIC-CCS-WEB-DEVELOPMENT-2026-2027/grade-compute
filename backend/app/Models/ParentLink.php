<?php

namespace App\Models;

use Database\Factories\ParentLinkFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A parent's link to a student, or a request for one. Only `approved` links show
 * anything.
 */
class ParentLink extends Model
{
    /** @use HasFactory<ParentLinkFactory> */
    use HasFactory;

    /**
     * The A/B variants a request can come through: `parent_links.method` and
     * `profiles.parent_link_variant`.
     */
    public const METHODS = ['code', 'details', 'name_number'];

    /** The values of the `status` column. */
    public const STATUSES = ['waiting_for_student', 'pending', 'approved', 'rejected'];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'parent_id',
        'student_id',
        'relationship',
        'method',
        'status',
        'note',
        'decided_by',
        'decided_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'decided_at' => 'datetime',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'parent_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    /** The administrator, or the student who declined. */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
