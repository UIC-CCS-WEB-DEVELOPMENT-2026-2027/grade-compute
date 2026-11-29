<?php

namespace Database\Seeders;

use App\Models\ParentLink;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Ysa's guardian details, matching the seeded parent, and their approved link: a
 * guardian-details (variant B) request, approved by the administrator.
 */
class ParentLinkSeeder extends Seeder
{
    public function run(): void
    {
        $student = User::where('email', UserSeeder::STUDENT_EMAIL)->firstOrFail();
        $parent = User::where('email', UserSeeder::PARENT_EMAIL)->firstOrFail();
        $admin = User::where('email', UserSeeder::ADMIN_EMAIL)->firstOrFail();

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
            'status' => 'approved',
            'decided_by' => $admin->id,
            'decided_at' => now(),
        ]);
    }
}
