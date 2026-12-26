<?php

namespace App\Models;

use Database\Factories\ScoreQuestionFileFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One file of evidence for a question about a score (spec/features.md F28).
 */
class ScoreQuestionFile extends Model
{
    /** @use HasFactory<ScoreQuestionFileFactory> */
    use HasFactory, MassPrunable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'score_question_id',
        'name',
        'type',
        'size',
        'content',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = ['content'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'size' => 'integer',
        ];
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(ScoreQuestion::class, 'score_question_id');
    }

    /** The bytes of all the student's evidence, in classes they have left too. */
    public static function storedBy(User $student): int
    {
        return (int) static::whereHas('question.enrolment', fn (Builder $enrolments) => $enrolments
            ->withEnded()->where('student_id', $student->id))->sum('size');
    }

    /**
     * Evidence is kept for one year after its class's grades are finalized, or
     * two years after it was sent while they aren't. The question and its reply stay.
     */
    public function prunable(): Builder
    {
        $class = 'question.enrolment.schoolClass';

        return static::query()->where(fn (Builder $files) => $files
            ->whereHas($class, fn (Builder $classes) => $classes
                ->where('grade_status', 'finalized')
                ->where('finalized_at', '<=', now()->subYear()))
            ->orWhere(fn (Builder $older) => $older
                ->where('created_at', '<=', now()->subYears(2))
                ->whereHas($class, fn (Builder $classes) => $classes->where('grade_status', '!=', 'finalized'))));
    }
}
