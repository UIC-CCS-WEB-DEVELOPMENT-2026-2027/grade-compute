<?php

namespace Database\Factories;

use App\Models\SchoolClass;
use App\Models\Task;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Task>
 */
class TaskFactory extends Factory
{
    /**
     * Define the model's default state: a class task, made by the class's creator.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'school_class_id' => SchoolClass::factory(),
            'enrolment_id' => null,
            'term' => 'prelim',
            'criterion_key' => 'classwork',
            'sequence_number' => 1,
            'title' => 'Classwork 1',
            'description' => null,
            'max_score' => 20,
            'created_by' => fn (array $attributes) => SchoolClass::find(
                $attributes['school_class_id'],
            )->created_by,
        ];
    }
}
