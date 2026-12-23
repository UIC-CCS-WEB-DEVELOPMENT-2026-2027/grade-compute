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
     * The ways a parent can link (spec/roles/parent.md §2): `parent_links.method`.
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

    /** The student who answered; on older links, the administrator. */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
