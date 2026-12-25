<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A professor's invitation to a student, by email (spec/roles/professor.md §3,
 * T-JM-161). It exists whether or not an account has the email, and a declined one
 * stays, so the professor can't tell either from one still waiting.
 */
class ClassInvitation extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'email',
        'declined_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'declined_at' => 'datetime',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    /**
     * The invitations this student can still answer: sent to their email, not
     * declined, from a professor whose account is active.
     *
     * @param  Builder<ClassInvitation>  $query
     */
    public function scopeWaitingFor(Builder $query, User $student): void
    {
        $query->where('email', $student->email)
            ->whereNull('declined_at')
            ->whereHas('schoolClass.professor', fn ($professor) => $professor->where('status', 'active'));
    }
}
