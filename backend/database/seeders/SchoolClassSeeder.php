<?php

namespace Database\Seeders;

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use App\Support\Semesters;
use Illuminate\Database\Seeder;

/**
 * db.json's class `C101` as the professor's class, with Ysa enrolled and her prelim tasks
 * and scores, and Ysa's own GE101 class. Both are in the semester of the day the seed
 * runs: a professor's class in a past semester is closed to its students.
 */
class SchoolClassSeeder extends Seeder
{
    public function run(): void
    {
        $professor = User::where('email', UserSeeder::PROFESSOR_EMAIL)->firstOrFail();
        $student = User::where('email', UserSeeder::STUDENT_EMAIL)->firstOrFail();

        $this->professorClass($professor, $student);
        $this->studentClass($student);
    }

    private function professorClass(User $professor, User $student): void
    {
        ['semester' => $semester, 'academicYear' => $academicYear] = Semesters::current();
        $class = SchoolClass::create([
            'subject_id' => Subject::where('subject_code', 'IT101')->firstOrFail()->id,
            'professor_id' => $professor->id,
            'created_by' => $professor->id,
            'program_section' => 'BSIT-2A',
            'semester' => $semester,
            'academic_year' => $academicYear,
            'units' => 3,
            'computation_rule_id' => ComputationRule::where('rule_name', ComputationRuleSeeder::PROFESSOR_RULE_NAME)
                ->firstOrFail()->id,
            'status' => 'verified',
            'join_code' => SchoolClass::newJoinCode(),
        ]);

        $enrolment = $class->enrolments()->create([
            'student_id' => $student->id,
            'desired_final_grade' => 90,
        ]);

        $at1 = $class->tasks()->create([
            'term' => 'prelim',
            'criterion_key' => 'AT',
            'sequence_number' => 1,
            'title' => 'AT 1',
            'description' => 'Chapter 4 Quiz',
            'max_score' => 20,
            'created_by' => $professor->id,
        ]);
        $at1->scores()->create([
            'enrolment_id' => $enrolment->id,
            'official_score' => 18,
            'official_scored_at' => now(),
            'official_scored_by' => $professor->id,
        ]);

        // db.json's AT 2 is a custom task: it belongs to Ysa's enrolment only, and has
        // no sequence number (spec/data-model.md §5, tasks).
        $at2 = $class->tasks()->create([
            'enrolment_id' => $enrolment->id,
            'term' => 'prelim',
            'criterion_key' => 'AT',
            'sequence_number' => null,
            'title' => 'AT 2',
            'description' => 'Pop Quiz',
            'max_score' => 50,
            'created_by' => $student->id,
        ]);
        $at2->scores()->create([
            'enrolment_id' => $enrolment->id,
            'student_reported_score' => 45,
            'student_scored_at' => now(),
        ]);

        // No scores yet, so no score rows.
        $class->tasks()->create([
            'term' => 'prelim',
            'criterion_key' => 'TLA',
            'sequence_number' => 1,
            'title' => 'TLA 1',
            'description' => 'Lab Exercise 1',
            'max_score' => 100,
            'created_by' => $professor->id,
        ]);
        $class->tasks()->create([
            'term' => 'prelim',
            'criterion_key' => 'Exam',
            'sequence_number' => 1,
            'title' => 'Prelim Exam',
            'description' => null,
            'max_score' => 100,
            'created_by' => $professor->id,
        ]);
    }

    private function studentClass(User $student): void
    {
        ['semester' => $semester, 'academicYear' => $academicYear] = Semesters::current();
        $class = SchoolClass::create([
            'subject_id' => Subject::where('subject_code', 'GE101')->firstOrFail()->id,
            'professor_id' => null,
            'professor_name' => 'Prof. John Doe',
            'created_by' => $student->id,
            'program_section' => 'BSIT-2B',
            'semester' => $semester,
            'academic_year' => $academicYear,
            'units' => 3,
            'computation_rule_id' => ComputationRule::where('rule_name', ComputationRuleSeeder::TEMPLATE_NAME)
                ->whereNull('user_id')
                ->firstOrFail()->id,
            'status' => 'pending',
        ]);

        $class->enrolments()->create(['student_id' => $student->id]);
    }
}
