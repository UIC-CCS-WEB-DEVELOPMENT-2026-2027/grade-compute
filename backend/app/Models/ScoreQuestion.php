<?php

namespace App\Models;

use Database\Factories\ScoreQuestionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A student's question to their professor about one score (spec/features.md F28).
 */
class ScoreQuestion extends Model
{
    /** @use HasFactory<ScoreQuestionFactory> */
    use HasFactory;

    /** The most characters in the details and in the reply. */
    public const MAX_LENGTH = 1000;

    /** The most files one question can have. */
    public const MAX_FILES = 3;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'task_id',
        'enrolment_id',
        'details',
        'included_score',
        'acknowledged_at',
        'reply',
        'replied_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'included_score' => 'integer',
            'acknowledged_at' => 'datetime',
            'replied_at' => 'datetime',
        ];
    }

    /** Where the question is, for its task's term as it is now. It isn't stored. */
    public function status(): string
    {
        return match (true) {
            $this->replied_at !== null => 'answered',
            $this->enrolment->schoolClass->gradeStatusOf($this->task->term) === 'finalized' => 'closed',
            $this->acknowledged_at !== null => 'seen',
            default => 'sent',
        };
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    /** Also when it has ended: the professor still reads the question (spec/roles/professor.md §16). */
    public function enrolment(): BelongsTo
    {
        return $this->belongsTo(Enrolment::class)->withEnded();
    }

    /** Its evidence, without the content: that is read one file at a time. */
    public function files(): HasMany
    {
        return $this->hasMany(ScoreQuestionFile::class)
            ->select(['id', 'score_question_id', 'name', 'type', 'size'])
            ->orderBy('id');
    }
}
