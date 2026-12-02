<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A task from the QA task list, docs/qa/TASKS.md (F25, spec/data-model.md §5).
 * `expected` is for the reviewer only and never reaches the browser.
 */
class QaTask extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'key',
        'position',
        'title',
        'goal',
        'steps',
        'parts',
        'roles',
        'checkpoint',
        'opens_next_day',
        'expected',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'steps' => 'array',
            'parts' => 'array',
            'opens_next_day' => 'boolean',
            'roles' => 'array',
        ];
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(QaAssignment::class);
    }

    /** Whether a tester tests every role this task uses. */
    public function isFor(QaTester $tester): bool
    {
        return array_diff($this->roles, $tester->roles) === [];
    }
}
