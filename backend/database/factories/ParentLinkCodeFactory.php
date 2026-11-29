<?php

namespace Database\Factories;

use App\Models\ParentLinkCode;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ParentLinkCode>
 */
class ParentLinkCodeFactory extends Factory
{
    /**
     * Define the model's default state: a code that expires 48 hours from now.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'student_id' => User::factory(),
            'code_hash' => hash('sha256', Str::random(8)),
            'expires_at' => now()->addHours(48),
        ];
    }
}
