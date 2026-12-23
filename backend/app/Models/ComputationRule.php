<?php

namespace App\Models;

use Database\Factories\ComputationRuleFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ComputationRule extends Model
{
    /** @use HasFactory<ComputationRuleFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'rule_name',
        'tags',
        'schools',
        'criteria',
        'effective_multipliers',
        'settings',
        'copied_from_rule_id',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'schools' => 'array',
            'criteria' => 'array',
            'effective_multipliers' => 'array',
            'settings' => 'array',
        ];
    }

    /** The owner, or null for a template rule. */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** The rule this one was duplicated from. */
    public function copiedFrom(): BelongsTo
    {
        return $this->belongsTo(ComputationRule::class, 'copied_from_rule_id');
    }

    /** The rules duplicated from this one. */
    public function copies(): HasMany
    {
        return $this->hasMany(ComputationRule::class, 'copied_from_rule_id');
    }

    public function schoolClasses(): HasMany
    {
        return $this->hasMany(SchoolClass::class);
    }

    /**
     * The ids of the rule's leaf criteria, the ones tasks are filed under: the keys
     * of its effective multipliers.
     *
     * @return list<string>
     */
    public function leafIds(): array
    {
        return array_map('strval', array_keys($this->effective_multipliers ?? []));
    }

    /**
     * The names of the rule's leaf criteria, by id.
     *
     * @return array<string, string>
     */
    public function leafNames(): array
    {
        $names = [];
        $visit = function (array $criteria) use (&$visit, &$names): void {
            foreach ($criteria as $criterion) {
                if (empty($criterion['children'])) {
                    $names[$criterion['id']] = $criterion['name'];
                } else {
                    $visit($criterion['children']);
                }
            }
        };
        $visit($this->criteria ?? []);

        return $names;
    }

    /**
     * The rules a user can use (spec/api.md §5.5): their own, the templates, and
     * the rules of the classes they teach or are enrolled in.
     *
     * @param  Builder<ComputationRule>  $query
     */
    public function scopeUsableBy(Builder $query, User $user): void
    {
        $query->where(fn ($rules) => $rules
            ->whereNull('user_id')
            ->orWhere('user_id', $user->id)
            ->orWhereIn('id', SchoolClass::query()
                ->where('professor_id', $user->id)
                ->orWhereHas('enrolments', fn ($enrolments) => $enrolments->where('student_id', $user->id))
                ->select('computation_rule_id')));
    }

    /**
     * Whether the owner already sees a rule with this name, ignoring case: their own
     * rules and the templates (spec/data-model.md §5, `rule_name`).
     */
    public static function nameTaken(User $owner, string $name, ?int $exceptId = null): bool
    {
        return static::query()
            ->where(fn ($rules) => $rules->whereNull('user_id')->orWhere('user_id', $owner->id))
            ->when($exceptId, fn ($rules) => $rules->whereKeyNot($exceptId))
            ->pluck('rule_name')
            ->contains(fn (string $taken) => mb_strtolower($taken) === mb_strtolower($name));
    }
}
