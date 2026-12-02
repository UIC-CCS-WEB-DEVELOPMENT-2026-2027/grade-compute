<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * The demo data, written fresh from frontend/src/services/db.json (spec/data-model.md §5,
 * "Seed data"). The seeders create models directly, not through factories, because
 * Faker is only installed for development.
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            UserSeeder::class,
            ComputationRuleSeeder::class,
            LevelTemplateSeeder::class,
            SubjectSeeder::class,
            SchoolClassSeeder::class,
            VerificationRequestSeeder::class,
            ParentLinkSeeder::class,
        ]);
    }
}
