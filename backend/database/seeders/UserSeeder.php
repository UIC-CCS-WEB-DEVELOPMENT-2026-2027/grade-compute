<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * db.json's three users, and a parent to try the portal. Every account gets the demo
 * password `password123`: db.json's `admin` is too short for the password rules (F1).
 * `privacy_accepted_at` stays empty, as for every account made before T-JM-48.
 */
class UserSeeder extends Seeder
{
    public const PASSWORD = 'password123';

    public const STUDENT_EMAIL = 'ysa@student.edu';

    public const PROFESSOR_EMAIL = 'maria@faculty.edu';

    public const ADMIN_EMAIL = 'admin@compugrade.edu';

    public const PARENT_EMAIL = 'parent@compugrade.edu';

    public function run(): void
    {
        $student = $this->account('Ysa Ang', self::STUDENT_EMAIL, 'student');
        // The student number, program and year level are Settings' defaults today
        // (frontend/src/services/localAccountStore.js).
        $student->profile()->create([
            'student_number' => '2026-0004',
            'program' => 'BS Information Technology',
            'year_level' => '2nd Year',
            'program_section' => 'BSIT-2A',
        ]);

        $this->account('Prof. Maria Santos', self::PROFESSOR_EMAIL, 'professor')
            ->profile()->create();

        $this->account('System Admin', self::ADMIN_EMAIL, 'admin')
            ->profile()->create();

        $this->account('Liza Ang', self::PARENT_EMAIL, 'parent')
            ->profile()->create(['parent_link_variant' => 'details']);
    }

    private function account(string $name, string $email, string $role): User
    {
        return User::create([
            'name' => $name,
            'email' => $email,
            'password' => self::PASSWORD,
            'role' => $role,
            'status' => 'active',
        ]);
    }
}
