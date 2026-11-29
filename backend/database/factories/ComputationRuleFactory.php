<?php

namespace Database\Factories;

use App\Models\ComputationRule;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ComputationRule>
 */
class ComputationRuleFactory extends Factory
{
    /**
     * Define the model's default state: a rule with two criteria, owned by a user.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'rule_name' => fake()->unique()->words(3, true),
            'tags' => ['Undergraduate'],
            'schools' => ['University of the Immaculate Conception'],
            'criteria' => [
                ['id' => 'classwork', 'name' => 'Classwork', 'weight' => 0.6, 'children' => []],
                ['id' => 'exam', 'name' => 'Exam', 'weight' => 0.4, 'children' => []],
            ],
            'effective_multipliers' => ['classwork' => 0.6, 'exam' => 0.4],
        ];
    }

    /**
     * A template rule, which has no owner.
     */
    public function template(): static
    {
        return $this->state(fn (array $attributes) => ['user_id' => null]);
    }
}
