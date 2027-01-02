<?php

namespace Database\Factories;

use App\Models\ParentalConsent;
use App\Models\User;
use App\Support\PrivacyConsent;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ParentalConsent>
 */
class ParentalConsentFactory extends Factory
{
    /**
     * Define the model's default state: a student under 18, whose account was used
     * before, waits for an answer.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->withoutConsent()->state(['is_minor' => true]),
            'parent_email' => fake()->unique()->safeEmail(),
            'token_hash' => hash('sha256', Str::random(64)),
            'expires_at' => now()->addDays(14),
        ];
    }

    public function agreed(): static
    {
        return $this->state(fn () => [
            'name' => fake()->name(),
            'relationship' => 'Mother',
            'agreed_at' => now(),
            'notice_version' => PrivacyConsent::VERSION,
        ]);
    }

    public function refused(): static
    {
        return $this->state(fn () => ['refused_at' => now(), 'delete_after' => now()->addDays(30)]);
    }
}
