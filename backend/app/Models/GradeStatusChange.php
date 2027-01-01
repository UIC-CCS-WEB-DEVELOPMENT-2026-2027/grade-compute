<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One move of a class's grade status, with the professor's reason for a
 * reopening (spec/roles/professor.md §15). A null term is a move of the whole
 * class. Rows are never edited.
 */
class GradeStatusChange extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'term',
        'from_status',
        'to_status',
        'reason',
        'changed_by',
    ];

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    public function changer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
