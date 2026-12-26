<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A student of a professor's class whose account was deleted, with everything they
 * had in the class (spec/roles/professor.md §3, T-JM-161). It says when, never who.
 */
class DeletedStudentAccount extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
    ];
}
