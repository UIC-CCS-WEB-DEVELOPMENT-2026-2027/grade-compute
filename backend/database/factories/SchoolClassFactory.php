<?php

namespace Database\Factories;

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SchoolClass>
 */
class SchoolClassFactory extends Factory
{
    /**
     * Define the model's default state: a student-made class, waiting for verification.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'subject_id' => Subject::factory(),
            'professor_id' => null,
            'professor_name' => fake()->name(),
            'created_by' => User::factory(),
            'program_section' => 'BSIT-2A',
            'semester' => 'first',
            'academic_year' => '2026-2027',
            'units' => 3,
            'computation_rule_id' => ComputationRule::factory(),
            'status' => 'pending',
            'join_code' => null,
        ];
    }

    /**
     * A professor's class: verified, with a join code.
     */
    public function forProfessor(?User $professor = null): static
    {
        return $this->state(function (array $attributes) use ($professor) {
            $professor ??= User::factory()->professor()->create();

            return [
                'professor_id' => $professor->id,
                'professor_name' => null,
                'created_by' => $professor->id,
                'status' => 'verified',
                'join_code' => SchoolClass::newJoinCode(),
            ];
        });
    }
}
