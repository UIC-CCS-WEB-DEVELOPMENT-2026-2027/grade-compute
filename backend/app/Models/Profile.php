<?php

namespace App\Models;

use Database\Factories\ProfileFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Arr;

class Profile extends Model
{
    /** @use HasFactory<ProfileFactory> */
    use HasFactory;

    /**
     * The database's defaults (the three Settings toggles start on), so a new
     * profile has them before it is reloaded.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'email_notifications' => true,
        'system_notifications' => true,
        'grade_notifications' => true,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'username',
        'phone',
        'student_number',
        'program',
        'year_level',
        'program_section',
        'bio',
        'photo',
        'email_notifications',
        'system_notifications',
        'grade_notifications',
        'display_preferences',
        'parent_link_variant',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_notifications' => 'boolean',
            'system_notifications' => 'boolean',
            'grade_notifications' => 'boolean',
            'display_preferences' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** One of the parent-link variants, at random (spec/roles/parent.md §2, the A/B test). */
    public static function randomLinkVariant(): string
    {
        return Arr::random(ParentLink::METHODS);
    }
}
