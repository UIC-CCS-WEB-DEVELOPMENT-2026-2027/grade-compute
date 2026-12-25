<?php

namespace App\Models;

use Database\Factories\ScoreFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One task's official and self-reported scores for one student.
 */
class Score extends Model
{
    /** @use HasFactory<ScoreFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'task_id',
        'enrolment_id',
        'official_score',
        'official_scored_at',
        'official_scored_by',
        'student_reported_score',
        'student_scored_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'official_score' => 'integer',
            'official_scored_at' => 'datetime',
            'student_reported_score' => 'integer',
            'student_scored_at' => 'datetime',
            'last_change_at' => 'datetime',
        ];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function enrolment(): BelongsTo
    {
        return $this->belongsTo(Enrolment::class);
    }

    public function officialScorer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'official_scored_by');
    }

    /** The history of changes to the official score. */
    public function scoreChanges(): HasMany
    {
        return $this->hasMany(ScoreChange::class);
    }

    /** What officialChangedAt() needs, for reading many scores at once. */
    public function scopeWithLastChange(Builder $scores): void
    {
        $scores->withMax('scoreChanges as last_change_at', 'created_at');
    }

    /**
     * When the official score last changed: entered, changed or cleared; null when
     * there never was one. The professor gets this instead of the row's own
     * `updated_at`, which the student's own score moves too (T-JM-165). Read many
     * scores with `withLastChange()` or their `scoreChanges`.
     */
    public function officialChangedAt(): ?Carbon
    {
        $lastChange = array_key_exists('last_change_at', $this->getAttributes())
            ? $this->last_change_at
            : $this->scoreChanges->max('created_at');

        return collect([$this->official_scored_at, $lastChange])->filter()->max();
    }
}
