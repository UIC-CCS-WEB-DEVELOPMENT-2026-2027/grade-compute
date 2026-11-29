<?php

namespace Database\Factories;

use App\Models\StudentGuardian;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StudentGuardian>
 */
class StudentGuardianFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'student_id' => User::factory(),
            'name' => fake()->name(),
            'relationship' => 'Guardian',
            'email' => fake()->safeEmail(),
        ];
    }
}
