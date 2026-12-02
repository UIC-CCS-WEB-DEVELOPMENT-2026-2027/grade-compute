<?php

namespace App\Models;

use App\Support\Qa\QaSite;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A QA tester on the test site (SPEC.md §2, spec/data-model.md §5): one account
 * per role they test, `<lastname>.<role>@qa.test`.
 */
class QaTester extends Model
{
    /** What a last name may contain: it becomes part of an email. */
    public const LASTNAME_PATTERN = '/^[a-z0-9]+(-[a-z0-9]+)*$/';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'lastname',
        'roles',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'roles' => 'array',
        ];
    }

    /**
     * Deleting a tester keeps their accounts (spec/data-model.md §5). MySQL's
     * foreign key does this too; SQLite has none (see the migration).
     */
    protected static function booted(): void
    {
        static::deleting(fn (QaTester $tester) => $tester->users()->update(['qa_tester_id' => null]));
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** The QA tasks the tester asked for (F25). */
    public function assignments(): HasMany
    {
        return $this->hasMany(QaAssignment::class);
    }

    /**
     * The tester's account for one role, if it exists: `<lastname>.<role>@qa.test`,
     * not one of their qa:roster students.
     */
    public function account(string $role): ?User
    {
        return $this->users()->where('role', $role)
            ->where('email', QaSite::email($this->lastname, $role))->first();
    }

    /**
     * The tester an account with this email and role belongs to: the email must be
     * `<lastname>.<role>@qa.test` for a tester who tests that role. Never one in
     * production.
     */
    public static function forAccount(string $email, string $role): ?self
    {
        if (! QaSite::enabled()) {
            return null;
        }
        $suffix = '.'.$role.'@'.QaSite::EMAIL_DOMAIN;
        $email = strtolower($email);
        if (! str_ends_with($email, $suffix)) {
            return null;
        }
        $tester = self::where('lastname', substr($email, 0, -strlen($suffix)))->first();

        return $tester !== null && in_array($role, $tester->roles, true) ? $tester : null;
    }
}
