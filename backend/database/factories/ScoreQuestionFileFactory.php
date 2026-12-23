<?php

namespace Database\Factories;

use App\Models\ScoreQuestion;
use App\Models\ScoreQuestionFile;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ScoreQuestionFile>
 */
class ScoreQuestionFileFactory extends Factory
{
    /**
     * Define the model's default state: a very short PDF.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'score_question_id' => ScoreQuestion::factory(),
            'name' => 'quiz.pdf',
            'type' => 'application/pdf',
            'size' => 9,
            'content' => 'data:application/pdf;base64,'.base64_encode("%PDF-1.7\n"),
        ];
    }
}
