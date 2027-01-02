<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * The demo data (spec/data-model.md §5, "Seed data"). The seeders' db.json is the data the
 * app had before the API, kept for the front-end tests as frontend/src/test/seedDb.json.
 * The seeders create models directly, not through factories, because Faker is only
 * installed for development.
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
            ParentLinkSeeder::class,
        ]);
    }
}
