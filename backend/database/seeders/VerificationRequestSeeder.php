<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Database\Seeder;

/**
 * db.json's request `REQ-1`, pointing to Ysa's own GE101 class (CP3, D8), made when
 * db.json says.
 */
class VerificationRequestSeeder extends Seeder
{
    public function run(): void
    {
        $student = User::where('email', UserSeeder::STUDENT_EMAIL)->firstOrFail();
        $class = $student->createdClasses()
            ->whereHas('subject', fn ($query) => $query->where('subject_code', 'GE101'))
            ->firstOrFail();

        $request = new VerificationRequest([
            'school_class_id' => $class->id,
            'requested_by' => $student->id,
            'requested_professor_name' => $class->professor_name,
            'status' => 'pending',
        ]);
        $request->created_at = '2026-10-06 10:00:00';
        $request->updated_at = '2026-10-06 10:00:00';
        $request->save();
    }
}
