<?php

namespace Database\Seeders;

use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * db.json's subject `SUB-1`, added by the professor with her class, and the student's
 * own second subject that `REQ-1` points to (CP3, D8).
 */
class SubjectSeeder extends Seeder
{
    public function run(): void
    {
        Subject::create([
            'subject_code' => 'IT101',
            'subject_name' => 'Computer Systems Servicing',
            'created_by' => User::where('email', UserSeeder::PROFESSOR_EMAIL)->firstOrFail()->id,
        ]);

        Subject::create([
            'subject_code' => 'GE101',
            'subject_name' => 'Purposive Communication',
            'created_by' => User::where('email', UserSeeder::STUDENT_EMAIL)->firstOrFail()->id,
        ]);
    }
}
