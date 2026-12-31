<?php

namespace App\Models;

use Closure;
use Database\Factories\SchoolClassFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Support\Carbon;

/**
 * One section of a subject in one semester. Named SchoolClass because `class` is a
 * reserved word in PHP.
 */
class SchoolClass extends Model
{
    /** @use HasFactory<SchoolClassFactory> */
    use HasFactory;

    /** The values of the `semester` column. */
    public const SEMESTERS = ['first', 'second', 'summer'];

    /** The values of the `status` column. */
    public const STATUSES = ['verified', 'pending'];

    /** Letters and digits for join codes, without look-alikes such as 0 and O, or 1 and I. */
    public const JOIN_CODE_CHARACTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public const JOIN_CODE_LENGTH = 8;

    /** A class's grading periods (spec/roles/professor.md §8): the terms it uses. */
    public const GRADING_PERIODS = ['prelim-midterm-finals', 'whole-course', 'three-terms'];

    /**
     * The terms each grading period uses (spec/roles/professor.md §8): the keys
     * stay the same, so one period for the whole course is its first term.
     */
    public const PERIOD_TERMS = [
        'prelim-midterm-finals' => ['prelim', 'midterm', 'finals'],
        'whole-course' => ['prelim'],
        'three-terms' => ['prelim', 'midterm', 'finals'],
    ];

    /** A new task in a term the class doesn't show (spec/api.md §5.6, T-JM-164). */
    public const TERM_NOT_SHOWN = "Choose one of the class's terms.";

    /** The school levels a class can be for; a level only suggests templates. */
    public const SCHOOL_LEVELS = ['college', 'senior-high', 'junior-high', 'elementary'];

    /** The values of the `grade_status` column (spec/roles/professor.md §15). */
    public const GRADE_STATUSES = ['entering', 'under_review', 'finalized'];

    /** What each grading period calls its terms. */
    private const TERM_LABELS = [
        'prelim-midterm-finals' => ['prelim' => 'Prelim', 'midterm' => 'Midterm', 'finals' => 'Finals'],
        'whole-course' => ['prelim' => 'Whole course'],
        'three-terms' => ['prelim' => 'Term 1', 'midterm' => 'Term 2', 'finals' => 'Term 3'],
    ];

    /** The most course outcomes a class can have. */
    public const MAX_OUTCOMES = 20;

    /**
     * A new class is entering scores. App\Support\GradeStatus makes every move, so
     * the status and its dates aren't mass assignable.
     *
     * @var array<string, mixed>
     */
    protected $attributes = ['grade_status' => 'entering'];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'subject_id',
        'professor_id',
        'professor_name',
        'created_by',
        'program_section',
        'semester',
        'academic_year',
        'units',
        'grading_periods',
        'school_level',
        'course_outcomes',
        'attendance',
        'computation_rule_id',
        'status',
        'join_code',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'units' => 'integer',
            'course_outcomes' => 'array',
            'attendance' => 'array',
            'released_at' => 'datetime',
            'review_until' => 'date',
            'finalized_at' => 'datetime',
        ];
    }

    /**
     * 8 random letters and digits from an alphabet without look-alikes such as
     * O and 0. Join codes and parents' link codes both use it.
     */
    public static function randomCode(): string
    {
        $last = strlen(self::JOIN_CODE_CHARACTERS) - 1;
        $code = '';
        for ($i = 0; $i < self::JOIN_CODE_LENGTH; $i++) {
            $code .= self::JOIN_CODE_CHARACTERS[random_int(0, $last)];
        }

        return $code;
    }

    /**
     * A join code that no class uses yet.
     */
    public static function newJoinCode(): string
    {
        do {
            $code = self::randomCode();
        } while (static::where('join_code', $code)->exists());

        return $code;
    }

    /**
     * The terms of the class's grading periods, in order.
     *
     * @return list<string>
     */
    public function terms(): array
    {
        return self::PERIOD_TERMS[$this->grading_periods ?? 'prelim-midterm-finals'] ?? self::PERIOD_TERMS['prelim-midterm-finals'];
    }

    /** The term's name in the class's grading periods; a hidden term keeps its usual one. */
    public function termLabel(string $term): string
    {
        return self::TERM_LABELS[$this->grading_periods ?? 'prelim-midterm-finals'][$term]
            ?? self::TERM_LABELS['prelim-midterm-finals'][$term];
    }

    /**
     * The class's status for these statuses of the terms it shows: finalized or
     * released once every term is.
     *
     * @param  list<string>  $statuses
     */
    public static function summaryStatus(array $statuses): string
    {
        return match (true) {
            array_unique($statuses) === ['finalized'] => 'finalized',
            ! in_array('entering', $statuses, true) => 'under_review',
            default => 'entering',
        };
    }

    /**
     * Where a term is with its grades. When the shown terms' rows don't add up to
     * the class's status, the class decides for every term: the version before the
     * rows moves only the class. A finalized class has no open term, hidden or not.
     *
     * @return array{status: string, released_at: ?Carbon, review_until: ?Carbon, finalized_at: ?Carbon}
     */
    public function termGrade(string $term): array
    {
        $rows = $this->termGrades->keyBy('term');
        $shown = $this->terms();
        $agrees = self::summaryStatus(array_map(fn (string $each) => $rows->get($each)?->status ?? 'entering', $shown))
            === $this->grade_status;
        $hidden = ! in_array($term, $shown, true);
        $from = ($hidden ? $this->isFinalized() : ! $agrees) ? $this : $rows->get($term);

        return [
            'status' => $from === $this ? $this->grade_status : ($from?->status ?? 'entering'),
            'released_at' => $from?->released_at,
            'review_until' => $from?->review_until,
            'finalized_at' => $from?->finalized_at,
        ];
    }

    public function gradeStatusOf(string $term): string
    {
        return $this->termGrade($term)['status'];
    }

    /**
     * A term's dates as the answers give them.
     *
     * @return array{releasedAt: ?string, reviewUntil: ?string, finalizedAt: ?string}
     */
    public function termDates(string $term): array
    {
        $grade = $this->termGrade($term);

        return [
            'releasedAt' => $grade['released_at']?->toJSON(),
            'reviewUntil' => $grade['review_until']?->toDateString(),
            'finalizedAt' => $grade['finalized_at']?->toJSON(),
        ];
    }

    /**
     * The newest reopening as a student sees it: of any term, or with a term the
     * newest of that term or of the whole class since the term was released. An
     * older one was of another round of grades, such as before the grading periods
     * changed.
     *
     * @return array{at: string, reason: ?string}|null
     */
    public function reopened(?string $term = null): ?array
    {
        $released = $term === null ? null : $this->termGrade($term)['released_at'];
        if ($term !== null && $released === null) {
            return null;
        }
        $change = $this->reopenings->first(fn (GradeStatusChange $change) => $term === null
            || (in_array($change->term, [null, $term], true) && $change->created_at->gte($released)));

        return $change === null ? null : ['at' => $change->created_at->toJSON(), 'reason' => $change->reason];
    }

    /**
     * `termGrades` as a student and the professor see it: each shown term.
     *
     * @return array<string, array<string, mixed>>
     */
    public function termGradeAnswers(): array
    {
        $answers = [];
        foreach ($this->terms() as $term) {
            $answers[$term] = [
                'gradeStatus' => $this->gradeStatusOf($term),
                ...$this->termDates($term),
                'reopened' => $this->reopened($term),
            ];
        }

        return $answers;
    }

    /**
     * The shown terms that are finalized, in order.
     *
     * @return list<string>
     */
    public function finalizedTerms(): array
    {
        return array_values(array_filter($this->terms(), fn (string $term) => $this->gradeStatusOf($term) === 'finalized'));
    }

    /**
     * Refuses a new task in a term the class doesn't show, where it would count in
     * no grade (T-JM-164). Whether it is a term at all is checked before it.
     */
    public function shownTermRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            if (in_array($value, Task::TERMS, true) && ! in_array($value, $this->terms(), true)) {
                $fail(self::TERM_NOT_SHOWN);
            }
        };
    }

    /**
     * How many of the class's own tasks have an official score of a student in it
     * now, by term: `{prelim: 3, midterm: 2, finals: 0}` (T-JM-164).
     *
     * @return array<string, int>
     */
    public function scoredTasks(): array
    {
        $counts = $this->tasks()->whereNull('enrolment_id')
            ->whereHas('scores', fn ($scores) => $scores->whereNotNull('official_score')->whereHas('enrolment'))
            ->pluck('term')->countBy();

        return collect(Task::TERMS)->mapWithKeys(fn (string $term) => [$term => $counts->get($term, 0)])->all();
    }

    /** Its grades are final: nothing in it can be changed until its professor reopens it. */
    public function isFinalized(): bool
    {
        return $this->grade_status === 'finalized';
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    /** The professor of a professor's class; null for a student-made class. */
    public function professor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'professor_id');
    }

    /**
     * Its professor as a student or a parent sees them (spec/api.md §5.3): their email
     * and whether they are verified come with the name. On a student's own subject the
     * name is only what the student typed, so both are null (T-JM-171).
     *
     * @return array{professorName: ?string, professorEmail: ?string, professorVerified: ?bool}
     */
    public function professorDetails(): array
    {
        return [
            'professorName' => $this->professor?->name ?? $this->professor_name,
            'professorEmail' => $this->professor?->email,
            'professorVerified' => $this->professor === null ? null : $this->professor->verified_at !== null,
        ];
    }

    /** The professor, or the student who added the class. */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function computationRule(): BelongsTo
    {
        return $this->belongsTo(ComputationRule::class);
    }

    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'enrolments', 'school_class_id', 'student_id')
            ->wherePivotNull('ended_at')
            ->withTimestamps();
    }

    /** Its professor's invitations that no student has accepted (T-JM-161). */
    public function invitations(): HasMany
    {
        return $this->hasMany(ClassInvitation::class);
    }

    /** One for each of its students whose account was deleted (T-JM-161). */
    public function deletedStudentAccounts(): HasMany
    {
        return $this->hasMany(DeletedStudentAccount::class);
    }

    /** Every move of the class's grade status, newest first. */
    public function gradeStatusChanges(): HasMany
    {
        return $this->hasMany(GradeStatusChange::class)->latest('id');
    }

    /** Each term's grade status; a term without a row is entering scores. */
    public function termGrades(): HasMany
    {
        return $this->hasMany(ClassTermGrade::class);
    }

    /** Every reopening of its final grades, newest first. */
    public function reopenings(): HasMany
    {
        return $this->gradeStatusChanges()->where('from_status', 'finalized');
    }

    /** Its students' questions about their scores (spec/roles/professor.md §16), those who left included. */
    public function scoreQuestions(): HasManyThrough
    {
        return $this->hasManyThrough(ScoreQuestion::class, Enrolment::class);
    }

    /** The class's sessions for attendance (spec/roles/professor.md §10). */
    public function sessions(): HasMany
    {
        return $this->hasMany(ClassSession::class)->orderBy('held_on');
    }

    /** The class's tasks and its students' custom tasks. */
    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }
}
