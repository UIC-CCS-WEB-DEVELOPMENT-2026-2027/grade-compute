<?php

namespace Database\Seeders;

use App\Models\ParentLink;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Ysa's guardian details, matching the seeded parent, and their link: a
 * request with guardian details, which Ysa allowed.
 */
class ParentLinkSeeder extends Seeder
{
    public function run(): void
    {
        $student = User::where('email', UserSeeder::STUDENT_EMAIL)->firstOrFail();
        $parent = User::where('email', UserSeeder::PARENT_EMAIL)->firstOrFail();

        $student->guardians()->create([
            'name' => $parent->name,
            'relationship' => 'Mother',
            'email' => $parent->email,
        ]);

        ParentLink::create([
            'parent_id' => $parent->id,
            'student_id' => $student->id,
            'relationship' => 'Mother',
            'method' => 'details',
            'typed_student_number' => $student->profile?->student_number,
            'status' => 'approved',
            'decided_by' => $student->id,
            'decided_at' => now(),
        ]);
    }
}
