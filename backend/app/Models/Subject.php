<?php

namespace App\Models;

use Database\Factories\SubjectFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    /** @use HasFactory<SubjectFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'subject_code',
        'subject_name',
        'created_by',
    ];

    /** Who added the subject first. */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function schoolClasses(): HasMany
    {
        return $this->hasMany(SchoolClass::class);
    }

    /**
     * The subject with this code and name, the name compared ignoring case, or a
     * new one added by this user (F4, spec/roles/professor.md §2). The name is
     * compared here, not in SQL, so it works the same on MySQL and SQLite. When
     * someone else adds the same one at this moment, theirs is used.
     */
    public static function findOrCreateFor(string $code, string $name, User $creator): self
    {
        return static::where('subject_code', $code)->get()
            ->first(fn (Subject $subject) => mb_strtolower($subject->subject_name) === mb_strtolower($name))
            ?? static::createOrFirst(['subject_code' => $code, 'subject_name' => $name], ['created_by' => $creator->id]);
    }
}
