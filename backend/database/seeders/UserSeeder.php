<?php

namespace Database\Seeders;

use App\Models\User;
use App\Support\PrivacyConsent;
use Illuminate\Database\Seeder;

/**
 * db.json's student and professor, and a parent to try the portal. Every account gets
 * the demo password `password123` and a confirmed email (T-JM-177), and counts as having
 * agreed to the Privacy Notice (T-JM-128). The professor is verified (T-JM-171).
 */
class UserSeeder extends Seeder
{
    public const PASSWORD = 'password123';

    public const STUDENT_EMAIL = 'ysa@student.edu';

    public const PROFESSOR_EMAIL = 'maria@faculty.edu';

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

        $professor = $this->account('Prof. Maria Santos', self::PROFESSOR_EMAIL, 'professor');
        $professor->profile()->create();
        $professor->forceFill(['verified_at' => now()])->save();

        $this->account('Liza Ang', self::PARENT_EMAIL, 'parent')
            ->profile()->create();
    }

    private function account(string $name, string $email, string $role): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => self::PASSWORD,
            'role' => $role,
            'status' => 'active',
        ]);
        $user->forceFill(['email_verified_at' => now(), ...PrivacyConsent::agreement()])->save();

        return $user;
    }
}
