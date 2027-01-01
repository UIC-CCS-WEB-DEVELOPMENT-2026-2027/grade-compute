<?php

namespace App\Models;

use Database\Factories\ParentLinkCodeFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A student's link code (spec/roles/parent.md §2). Only its SHA-256 hash is stored.
 */
class ParentLinkCode extends Model
{
    /** @use HasFactory<ParentLinkCodeFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'student_id',
        'code_hash',
        'expires_at',
        'weekly_email',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'code_hash',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'weekly_email' => 'boolean',
        ];
    }

    /** How long a code works (spec/roles/parent.md §2). */
    public const LIFETIME_HOURS = 48;

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    /** The stored form of a code: its SHA-256. */
    public static function hashOf(string $code): string
    {
        return hash('sha256', strtoupper($code));
    }

    /**
     * Makes the student a new code, which replaces any earlier one, and returns
     * it: this is the only time it is seen, since only its hash is stored. It keeps
     * whether the parent gets the weekly email (T-JM-196).
     *
     * @return array{code: string, expiresAt: Carbon}
     */
    public static function issueFor(User $student, bool $weeklyEmail = false): array
    {
        do {
            $code = SchoolClass::randomCode();
        } while (static::where('code_hash', self::hashOf($code))->exists());

        $record = static::updateOrCreate(
            ['student_id' => $student->id],
            [
                'code_hash' => self::hashOf($code),
                'expires_at' => now()->addHours(self::LIFETIME_HOURS),
                'weekly_email' => $weeklyEmail,
            ],
        );

        return ['code' => $code, 'expiresAt' => $record->expires_at];
    }
}
