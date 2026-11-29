<?php

namespace Database\Factories;

use App\Models\Score;
use App\Models\ScoreChange;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ScoreChange>
 */
class ScoreChangeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'score_id' => Score::factory(),
            'old_score' => 15,
            'new_score' => 18,
        ];
    }
}
