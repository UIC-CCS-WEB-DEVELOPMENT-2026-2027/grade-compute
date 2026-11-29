<?php

namespace Database\Factories;

use App\Models\SchoolClass;
use App\Models\VerificationRequest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<VerificationRequest>
 */
class VerificationRequestFactory extends Factory
{
    /**
     * Define the model's default state: a pending request from the class's student.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'school_class_id' => SchoolClass::factory(),
            'requested_by' => fn (array $attributes) => SchoolClass::find(
                $attributes['school_class_id'],
            )->created_by,
            'requested_professor_name' => fake()->name(),
            'status' => 'pending',
        ];
    }
}
