<?php

namespace Database\Factories;

use App\Models\User;
use App\Support\PrivacyConsent;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state: an active student.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => 'student',
            'status' => 'active',
            ...PrivacyConsent::agreement(),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /** An account made before the Privacy Notice, which nobody was asked about (T-JM-128). */
    public function withoutConsent(): static
    {
        return $this->state(fn (array $attributes) => [
            'privacy_accepted_at' => null,
            'privacy_notice_version' => null,
        ]);
    }

    public function professor(): static
    {
        return $this->state(fn (array $attributes) => ['role' => 'professor']);
    }

    /** A professor who typed the school's professor code (T-JM-171). */
    public function verified(): static
    {
        return $this->professor()->state(fn (array $attributes) => ['verified_at' => now()]);
    }

    public function parent(): static
    {
        return $this->state(fn (array $attributes) => ['role' => 'parent']);
    }

    /**
     * A deactivated account, deactivated at the given time (now by default).
     */
    public function deactivated(mixed $at = null): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => 'deactivated',
            'deactivated_at' => $at ?? now(),
        ]);
    }
}
