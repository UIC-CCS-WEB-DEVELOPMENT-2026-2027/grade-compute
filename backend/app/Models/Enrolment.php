<?php

namespace App\Models;

use Database\Factories\EnrolmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One student in one class.
 */
class Enrolment extends Model
{
    /** @use HasFactory<EnrolmentFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'student_id',
        'desired_final_grade',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'desired_final_grade' => 'decimal:2',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    /** Up to three: one per term. */
    public function termPlans(): HasMany
    {
        return $this->hasMany(TermPlan::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(Score::class);
    }

    /** The student's questions about their scores (F28). */
    public function scoreQuestions(): HasMany
    {
        return $this->hasMany(ScoreQuestion::class);
    }

    /** The tasks only this student has. */
    public function customTasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    /**
     * The tasks this enrolment has: its class's tasks and its own custom tasks
     * (not other students' custom tasks).
     *
     * @return Builder<Task>
     */
    public function taskQuery(): Builder
    {
        return Task::query()
            ->where('school_class_id', $this->school_class_id)
            ->where(fn ($query) => $query->whereNull('enrolment_id')->orWhere('enrolment_id', $this->id));
    }

    /**
     * What EnrolmentResource reads: the class with its subject, professor, rule,
     * last reopening and its own tasks (not other students' custom tasks),
     * and this enrolment's custom tasks, scores and term plans.
     *
     * @return array<int|string, mixed>
     */
    public static function recordRelations(): array
    {
        return [
            'schoolClass.subject',
            'schoolClass.professor',
            'schoolClass.computationRule',
            'schoolClass.lastReopening',
            'schoolClass.tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id'),
            'customTasks',
            'scores',
            'termPlans',
        ];
    }

    /**
     * Loads the record in a fixed number of queries.
     *
     * @param  Builder<Enrolment>  $query
     */
    public function scopeWithRecord(Builder $query): void
    {
        $query->with(self::recordRelations());
    }

    /** The same, for one enrolment already loaded. */
    public function loadRecord(): static
    {
        return $this->load(self::recordRelations());
    }
}
