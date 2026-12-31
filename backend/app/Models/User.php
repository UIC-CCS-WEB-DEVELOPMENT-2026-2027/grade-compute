<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Support\EmailConfirmation;
use App\Support\PrivacyConsent;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    use Prunable {
        prune as private pruneNow;
    }

    /** The values of the `role` column. */
    public const ROLES = ['student', 'professor', 'parent'];

    /** The values of the `status` column. */
    public const STATUSES = ['active', 'deactivated'];

    /** The roles whose accounts are deleted two years after deactivation. */
    public const PRUNABLE_ROLES = ['student', 'parent'];

    /**
     * No "remember me" (spec/api.md §1): without a token's name Laravel neither
     * makes such a sign-in nor accepts the cookie of an older one, so ending a
     * session always signs its browser out.
     *
     * @var string
     */
    protected $rememberTokenName = '';

    /**
     * The database's defaults, so a new user has them before it is reloaded.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'must_change_password' => false,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'status',
        'deactivated_at',
        'must_change_password',
        'privacy_accepted_at',
        'privacy_notice_version',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'deactivated_at' => 'datetime',
            'must_change_password' => 'boolean',
            'privacy_accepted_at' => 'datetime',
            'verified_at' => 'datetime',
            'is_minor' => 'boolean',
        ];
    }

    /**
     * On the test site, an account whose email is `<lastname>.<role>@qa.test` belongs
     * to that QA tester (spec/data-model.md §5), and every @qa.test email counts as
     * confirmed and its account as having agreed to the Privacy Notice (T-JM-128). Set
     * when the account is made, never from a request, and never in production.
     */
    protected static function booted(): void
    {
        static::creating(function (User $user) {
            if ($user->qa_tester_id === null && is_string($user->email) && is_string($user->role)) {
                $user->qa_tester_id = QaTester::forAccount($user->email, $user->role)?->id;
            }
            if (is_string($user->email) && EmailConfirmation::isTestAddress($user->email)) {
                $user->email_verified_at ??= now();
                if ($user->privacy_accepted_at === null) {
                    $user->forceFill(PrivacyConsent::agreement());
                }
            }
        });
    }

    /**
     * Emails are stored in lowercase.
     */
    protected function email(): Attribute
    {
        return Attribute::make(set: fn (string $value) => Str::lower($value));
    }

    /**
     * What the clean-up deletes, with everything it owns: a student's or parent's
     * account still deactivated two years later, and a student's under 18 that no parent
     * or guardian agreed to in time (T-JM-128). Professors' accounts are kept.
     */
    public function prunable(): Builder
    {
        return static::query()->where(fn (Builder $query) => $query
            ->where(fn (Builder $old) => $old
                ->whereIn('role', self::PRUNABLE_ROLES)
                ->where('status', 'deactivated')
                ->where('deactivated_at', '<=', now()->subYears(2)))
            ->orWhereHas('parentalConsent', fn (Builder $consent) => $consent
                ->where('delete_after', '<=', now())));
    }

    /**
     * The clean-up's turn for an account it listed: a parent may have agreed since, or
     * the account was made active again.
     */
    public function prune(): ?bool
    {
        return DB::transaction(function () {
            $this->hold();

            return $this->prunable()->whereKey($this->id)->exists() ? $this->pruneNow() : false;
        });
    }

    /**
     * Deletes the account now with everything it owns, all of it or nothing.
     */
    public function deleteWithRecords(): void
    {
        DB::transaction(function () {
            $this->hold();
            $this->pruneNow();
        });
    }

    /**
     * Runs before a pruned account is deleted. A user who made classes can't be
     * deleted while those classes exist (`school_classes.created_by` is restrict), so
     * a student's own classes go first, with their enrolments, tasks, scores and
     * requests (cascade). Deleting the user then removes the rest through cascades,
     * so each professor's class the student is or was in keeps a note of it, without
     * their name (T-JM-161).
     */
    protected function pruning(): void
    {
        $this->enrolments()->withEnded()
            ->whereHas('schoolClass', fn ($class) => $class->whereNotNull('professor_id'))
            ->pluck('school_class_id')
            ->each(fn (int $classId) => DeletedStudentAccount::create(['school_class_id' => $classId]));
        $this->createdClasses()->delete();
    }

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    /**
     * Inside a transaction, holds the account until it ends, so what the user adds
     * from two tabs is checked and added one after the other.
     */
    public function hold(): void
    {
        static::whereKey($this->id)->lockForUpdate()->value('id');
    }

    /**
     * The user's profile, created if it's missing: every account gets one when it
     * is made (registration, the seeder), so this only covers one made by hand.
     */
    public function ensureProfile(): Profile
    {
        $profile = $this->profile()->firstOrCreate();
        // Making it is a detail of reading it: an API Resource would otherwise
        // answer 201 Created to a GET.
        $profile->wasRecentlyCreated = false;
        $profile->setRelation('user', $this);

        return $profile;
    }

    public function computationRules(): HasMany
    {
        return $this->hasMany(ComputationRule::class);
    }

    public function createdSubjects(): HasMany
    {
        return $this->hasMany(Subject::class, 'created_by');
    }

    public function createdClasses(): HasMany
    {
        return $this->hasMany(SchoolClass::class, 'created_by');
    }

    public function taughtClasses(): HasMany
    {
        return $this->hasMany(SchoolClass::class, 'professor_id');
    }

    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class, 'student_id');
    }

    /** The student's requests from before 2026-12-23: history only (VerificationRequest). */
    public function verificationRequests(): HasMany
    {
        return $this->hasMany(VerificationRequest::class, 'requested_by');
    }

    /** A parent's links and requests, whatever their status. */
    public function linksAsParent(): HasMany
    {
        return $this->hasMany(ParentLink::class, 'parent_id');
    }

    /** A student's links and requests, whatever their status. */
    public function linksAsStudent(): HasMany
    {
        return $this->hasMany(ParentLink::class, 'student_id');
    }

    /** A parent's students, through approved links only. */
    public function linkedStudents(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_links', 'parent_id', 'student_id')
            ->wherePivot('status', 'approved')
            ->withPivot('relationship')
            ->withTimestamps();
    }

    /** A student's parents, through approved links only. */
    public function linkedParents(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_links', 'student_id', 'parent_id')
            ->wherePivot('status', 'approved')
            ->withPivot('relationship')
            ->withTimestamps();
    }

    public function guardians(): HasMany
    {
        return $this->hasMany(StudentGuardian::class, 'student_id');
    }

    /** A parent's or guardian's answer, for a student under 18 (T-JM-128). */
    public function parentalConsent(): HasOne
    {
        return $this->hasOne(ParentalConsent::class);
    }

    public function parentLinkCode(): HasOne
    {
        return $this->hasOne(ParentLinkCode::class, 'student_id');
    }

    /** The QA tester the account belongs to, on the test site only. */
    public function qaTester(): BelongsTo
    {
        return $this->belongsTo(QaTester::class);
    }
}
