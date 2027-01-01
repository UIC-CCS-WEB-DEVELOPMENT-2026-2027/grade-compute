<?php

namespace App\Models;

use Database\Factories\TermPlanFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's targets and sandbox settings for one term.
 */
class TermPlan extends Model
{
    /** @use HasFactory<TermPlanFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'enrolment_id',
        'term',
        'desired_final_grade',
        'sandbox_desired_final_grade',
        'follows_goal',
        'goal_change',
        'criteria',
        'draft_scores',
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
            'sandbox_desired_final_grade' => 'decimal:2',
            'follows_goal' => 'boolean',
            'goal_change' => 'array',
            'criteria' => 'array',
            'draft_scores' => 'array',
        ];
    }

    public function enrolment(): BelongsTo
    {
        return $this->belongsTo(Enrolment::class);
    }
}
