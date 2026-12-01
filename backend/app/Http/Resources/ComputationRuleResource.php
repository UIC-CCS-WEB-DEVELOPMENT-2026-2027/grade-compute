<?php

namespace App\Http\Resources;

use App\Models\ComputationRule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A grade computation rule in the shape frontend/src/lib/ reads (spec/data-model.md §5):
 * its name, tags, schools, criteria tree, effective multipliers and settings
 * (null: today's behaviour, T-JM-63).
 *
 * @mixin ComputationRule
 */
class ComputationRuleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'ruleName' => $this->rule_name,
            'tags' => $this->tags,
            'schools' => $this->schools,
            'criteria' => $this->criteria,
            'effectiveMultipliers' => $this->effective_multipliers,
            'settings' => $this->settings,
            'isTemplate' => $this->user_id === null,
            'updatedAt' => $this->updated_at?->toJSON(),
        ];
    }
}
