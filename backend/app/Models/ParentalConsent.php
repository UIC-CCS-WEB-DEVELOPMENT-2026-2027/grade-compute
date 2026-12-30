<?php

namespace App\Models;

use Database\Factories\ParentalConsentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A parent's or guardian's answer for a student under 18 (SPEC.md §6, F31, T-JM-128).
 * App\Support\ParentConsent asks for it and keeps it. Only the hash of the link's
 * token is stored.
 */
class ParentalConsent extends Model
{
    /** @use HasFactory<ParentalConsentFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'parent_email',
        'token_hash',
        'expires_at',
        'name',
        'relationship',
        'agreed_at',
        'notice_version',
        'refused_at',
        'delete_after',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'token_hash',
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
            'agreed_at' => 'datetime',
            'refused_at' => 'datetime',
            'delete_after' => 'datetime',
        ];
    }

    /** The student. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Whether the student's account is new: nobody has agreed or refused yet, so it was
     * never used and goes away at the very moment its link ends. The link of an account
     * used before always ends earlier than the account (ParentConsent::ask).
     */
    public function isForNewAccount(): bool
    {
        return $this->agreed_at === null && $this->refused_at === null
            && $this->delete_after !== null && $this->delete_after->equalTo($this->expires_at);
    }

    /**
     * Whether the link works: until it ends or, once a parent or guardian agreed, for as
     * long as they don't take it back.
     */
    public function linkWorks(): bool
    {
        return $this->refused_at === null && ($this->agreed_at !== null || $this->expires_at->isFuture());
    }
}
