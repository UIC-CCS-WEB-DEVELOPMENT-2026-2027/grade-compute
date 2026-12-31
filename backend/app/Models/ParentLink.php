<?php

namespace App\Models;

use Database\Factories\ParentLinkFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A parent's link to a student, or a request for one. Only `approved` links show
 * anything.
 */
class ParentLink extends Model
{
    /** @use HasFactory<ParentLinkFactory> */
    use HasFactory;

    /**
     * The ways a parent has linked (spec/roles/parent.md §2): `parent_links.method`.
     * `name_number` is only on links from before T-JM-169.
     */
    public const METHODS = ['code', 'details', 'name_number'];

    /** The values of the `status` column. */
    public const STATUSES = ['waiting_for_student', 'approved', 'rejected'];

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
        'typed_student_number',
        'status',
        'note',
        'decided_by',
        'decided_at',
        'weekly_email_agreed_at',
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
            'weekly_email_agreed_at' => 'datetime',
        ];
    }

    /**
     * Whether the student declined it, unlike a request rejected when the school's
     * approval step was removed, which no student decided.
     */
    public function isDeclined(): bool
    {
        return $this->status === 'rejected' && (int) $this->decided_by === (int) $this->student_id;
    }

    /**
     * When the student agreed to the weekly email, after choosing it or not (T-JM-196):
     * now, the time they already agreed, or null.
     */
    public function weeklyEmailAgreedAt(bool $chosen): ?Carbon
    {
        return $chosen ? $this->weekly_email_agreed_at ?? now() : null;
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'parent_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
