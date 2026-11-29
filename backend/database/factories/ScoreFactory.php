<?php

namespace Database\Factories;

use App\Models\Enrolment;
use App\Models\Score;
use App\Models\Task;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Score>
 */
class ScoreFactory extends Factory
{
    /**
     * Define the model's default state: no scores yet, for a student in the task's class.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'task_id' => Task::factory(),
            'enrolment_id' => fn (array $attributes) => Enrolment::factory()->create([
                'school_class_id' => Task::find($attributes['task_id'])->school_class_id,
            ])->id,
        ];
    }
}
