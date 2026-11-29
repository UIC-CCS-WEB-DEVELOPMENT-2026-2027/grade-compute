<?php

namespace Database\Factories;

use App\Models\Enrolment;
use App\Models\TermPlan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TermPlan>
 */
class TermPlanFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'enrolment_id' => Enrolment::factory(),
            'term' => 'prelim',
        ];
    }
}
