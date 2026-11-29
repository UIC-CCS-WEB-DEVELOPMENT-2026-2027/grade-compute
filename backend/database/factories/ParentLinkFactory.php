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
     * Define the model's default state: a link-code request, waiting for an administrator.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'parent_id' => User::factory()->parent(),
            'student_id' => User::factory(),
            'relationship' => 'Guardian',
            'method' => 'code',
            'status' => 'pending',
        ];
    }

    public function approved(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => 'approved',
            'decided_by' => User::factory()->admin(),
            'decided_at' => now(),
        ]);
    }
}
