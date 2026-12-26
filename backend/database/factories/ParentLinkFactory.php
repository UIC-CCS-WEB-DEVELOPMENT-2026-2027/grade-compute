<?php

namespace Database\Factories;

use App\Models\ParentLink;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ParentLink>
 */
class ParentLinkFactory extends Factory
{
    /**
     * Define the model's default state: a guardian-details request, waiting for the student.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'parent_id' => User::factory()->parent(),
            'student_id' => User::factory(),
            'relationship' => 'Guardian',
            'method' => 'details',
            'status' => 'waiting_for_student',
        ];
    }

    /** Declined by its student, unlike one rejected when the approval step was removed. */
    public function declined(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => 'rejected',
            'decided_by' => fn (array $link) => $link['student_id'],
            'decided_at' => now(),
        ]);
    }

    public function approved(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => 'approved',
            'decided_by' => fn (array $link) => $link['student_id'],
            'decided_at' => now(),
        ]);
    }
}
