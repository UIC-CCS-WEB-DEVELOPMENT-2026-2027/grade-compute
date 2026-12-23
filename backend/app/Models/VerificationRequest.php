<?php

namespace App\Models;

use Database\Factories\VerificationRequestFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * A request from before 2026-12-23, when a student-made class waited for someone to
 * link it to its professor's class. History only: the app makes and changes none, and
 * its student's data export holds it (spec/data-model.md §5).
 */
class VerificationRequest extends Model
{
    /** @use HasFactory<VerificationRequestFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'requested_by',
        'requested_professor_name',
        'status',
        'proposed_class_id',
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
            'closed_at' => 'datetime',
        ];
    }
}
