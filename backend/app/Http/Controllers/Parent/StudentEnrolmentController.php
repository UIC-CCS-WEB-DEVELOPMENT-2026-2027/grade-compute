<?php

namespace App\Http\Controllers\Parent;

use App\Http\Controllers\Controller;
use App\Http\Requests\Enrolment\ListEnrolmentsRequest;
use App\Http\Resources\ParentEnrolmentResource;
use App\Models\Enrolment;
use App\Support\Semesters;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * GET /api/parent/students/{studentId}/enrolments (spec/api.md §5.7,
 * spec/roles/parent.md §3, §4): a linked student's official subjects in one
 * semester, the current one by default. Only a parent with an approved link to
 * the student may read them; anyone else's request is a 404, as if the student
 * didn't exist. A deactivated student's aren't shown (T-JM-161).
 */
class StudentEnrolmentController extends Controller
{
    public const DEACTIVATED = "This student's account is deactivated, so their grades aren't shown.";

    public function index(ListEnrolmentsRequest $request, int $studentId): AnonymousResourceCollection
    {
        $student = $request->user()->linkedStudents()->find($studentId);
        abort_if($student === null, 404);
        abort_if($student->status === 'deactivated', 403, self::DEACTIVATED);

        $semester = [...Semesters::current(), ...$request->validated()];
        $enrolments = Enrolment::where('student_id', $studentId)
            ->whereHas('schoolClass', fn ($class) => $class
                ->whereNotNull('professor_id')
                ->where('semester', $semester['semester'])
                ->where('academic_year', $semester['academicYear']))
            ->with([
                'schoolClass.subject',
                'schoolClass.professor',
                'schoolClass.computationRule',
                'schoolClass.termGrades',
                'schoolClass.tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id'),
                'scores',
            ])
            ->orderBy('id')
            ->get();

        return ParentEnrolmentResource::collection($enrolments);
    }
}
