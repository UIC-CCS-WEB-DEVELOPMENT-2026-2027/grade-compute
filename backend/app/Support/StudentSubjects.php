<?php

namespace App\Support;

use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Add subject (F4): a student-made class in the current semester, pending, with
 * the student's enrolment and a verification request, all in one transaction. A
 * subject with the same code and name is reused. Used by POST /api/enrolments and
 * by the QA checkpoints (qa:reset), so both make a subject the same way.
 */
class StudentSubjects
{
    /** A new subject's target, as today (frontend/src/lib/targets.js DEFAULT_TARGET). */
    public const DEFAULT_TARGET = 90;

    /** A new student-made class's units, as today. */
    public const DEFAULT_UNITS = 3;

    /**
     * @param  array{subjectCode: string, subjectName: string, professorName: ?string, programSection: string, computationRuleId: int}  $data
     */
    public static function add(User $student, array $data): Enrolment
    {
        $semester = Semesters::current();

        return DB::transaction(function () use ($data, $student, $semester) {
            // The name is compared ignoring case here, not in SQL, so it works the
            // same on MySQL and SQLite and needs no raw SQL.
            $subject = Subject::where('subject_code', $data['subjectCode'])->get()
                ->first(fn (Subject $subject) => mb_strtolower($subject->subject_name) === mb_strtolower($data['subjectName']))
                ?? Subject::create([
                    'subject_code' => $data['subjectCode'],
                    'subject_name' => $data['subjectName'],
                    'created_by' => $student->id,
                ]);
            $class = SchoolClass::create([
                'subject_id' => $subject->id,
                'professor_id' => null,
                'professor_name' => $data['professorName'],
                'created_by' => $student->id,
                'program_section' => $data['programSection'],
                'semester' => $semester['semester'],
                'academic_year' => $semester['academicYear'],
                'units' => self::DEFAULT_UNITS,
                'computation_rule_id' => $data['computationRuleId'],
                'status' => 'pending',
            ]);
            $class->verificationRequest()->create([
                'requested_by' => $student->id,
                'requested_professor_name' => $data['professorName'],
                'status' => 'pending',
            ]);

            return $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => self::DEFAULT_TARGET,
            ]);
        });
    }
}
