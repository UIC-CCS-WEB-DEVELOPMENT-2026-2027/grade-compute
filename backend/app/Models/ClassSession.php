<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One session of a class, on one date and one term's sheet of the class record
 * (spec/roles/professor.md §10, T-JM-87).
 */
class ClassSession extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'term',
        'held_on',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'held_on' => 'date',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    /** The marks of the students in the class now, not of those who left it. */
    public function marks(): HasMany
    {
        return $this->hasMany(AttendanceMark::class)->whereHas('enrolment');
    }
}
