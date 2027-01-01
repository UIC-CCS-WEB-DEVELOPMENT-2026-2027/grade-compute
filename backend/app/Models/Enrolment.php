<?php

namespace App\Models;

use Database\Factories\EnrolmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One student in one class. One that has ended (the student left the professor's class
 * or was removed from it, T-JM-161) keeps its records but counts nowhere: every query
 * leaves it out unless it says withEnded().
 */
class Enrolment extends Model
{
    /** @use HasFactory<EnrolmentFactory> */
    use HasFactory;

    /** The global scope that leaves ended enrolments out. */
    private const CURRENT = 'current';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'school_class_id',
        'student_id',
        'desired_final_grade',
        'course_goal',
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
            'course_goal' => 'decimal:2',
            'ended_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::addGlobalScope(self::CURRENT, fn (Builder $query) => $query->whereNull('enrolments.ended_at'));
    }

    /**
     * With the enrolments that have ended too.
     *
     * @param  Builder<Enrolment>  $query
     */
    public function scopeWithEnded(Builder $query): void
    {
        $query->withoutGlobalScope(self::CURRENT);
    }

    /**
     * The official subjects of a semester: a professor's classes, as a parent sees them
     * (spec/roles/parent.md §4).
     *
     * @param  Builder<Enrolment>  $query
     * @param  array{semester: string, academicYear: string}  $semester
     */
    public function scopeOfficialIn(Builder $query, array $semester): void
    {
        $query->whereHas('schoolClass', fn (Builder $class) => $class
            ->whereNotNull('professor_id')
            ->where('semester', $semester['semester'])
            ->where('academic_year', $semester['academicYear']));
    }

    /** The student left the class or was removed from it. */
    public function hasEnded(): bool
    {
        return $this->ended_at !== null;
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

    public function attendanceMarks(): HasMany
    {
        return $this->hasMany(AttendanceMark::class);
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
     * terms' grades, reopenings and its own tasks (not other students' custom tasks),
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
            'schoolClass.termGrades',
            'schoolClass.reopenings',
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
