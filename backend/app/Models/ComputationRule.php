<?php

namespace App\Models;

use Database\Factories\ComputationRuleFactory;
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
}
