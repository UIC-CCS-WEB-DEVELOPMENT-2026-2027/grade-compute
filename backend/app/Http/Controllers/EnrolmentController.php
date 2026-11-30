<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\ListEnrolmentsRequest;
use App\Http\Requests\Enrolment\StoreEnrolmentRequest;
use App\Http\Requests\Enrolment\UpdateTargetRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Support\Semesters;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * A student's subjects (spec/api.md §5.3; F2, F3, F4, F5). Students only.
 */
class EnrolmentController extends Controller
{
    /** A new subject's target, as today (frontend/src/lib/targets.js DEFAULT_TARGET). */
    public const DEFAULT_TARGET = 90;

    /** A new student-made class's units, as today. */
    public const DEFAULT_UNITS = 3;

    /**
     * GET /api/enrolments: the student's subjects in one semester, by default the current one.
     */
    public function index(ListEnrolmentsRequest $request): AnonymousResourceCollection
    {
        $semester = [...Semesters::current(), ...$request->validated()];

        $enrolments = $request->user()->enrolments()
            ->withRecord()
            ->whereHas('schoolClass', fn ($class) => $class
                ->where('semester', $semester['semester'])
                ->where('academic_year', $semester['academicYear']))
            ->orderBy('id')
            ->get();

        return EnrolmentResource::collection($enrolments);
    }

    /**
     * GET /api/enrolments/{enrolment}: one of the student's subjects. Anyone else's is a 404.
     */
    public function show(Enrolment $enrolment): EnrolmentResource
    {
        Gate::authorize('update', $enrolment);

        return new EnrolmentResource($enrolment->loadRecord());
    }

    /**
     * POST /api/enrolments, Add subject (F4): a student-made class in the current
     * semester, pending, with the student's enrolment and a verification request,
     * all in one transaction. A subject with the same code and name is reused.
     */
    public function store(StoreEnrolmentRequest $request): JsonResponse
    {
        $data = $request->validated();
        $student = $request->user();
        $semester = Semesters::current();

        $enrolment = DB::transaction(function () use ($data, $student, $semester) {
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

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /**
     * PATCH /api/enrolments/{enrolment}: the record's target grade.
     */
    public function update(UpdateTargetRequest $request, Enrolment $enrolment): EnrolmentResource
    {
        $enrolment->update(['desired_final_grade' => $request->validated('desiredFinalGrade')]);

        return new EnrolmentResource($enrolment->loadRecord());
    }

    /**
     * DELETE /api/enrolments/{enrolment}, Remove subject (F5). A student-made class
     * with no other student goes too, with its tasks and its request.
     */
    public function destroy(Enrolment $enrolment): Response
    {
        Gate::authorize('delete', $enrolment);

        DB::transaction(function () use ($enrolment) {
            $class = $enrolment->schoolClass;
            $enrolment->delete();
            if ($class->professor_id === null && ! $class->enrolments()->exists()) {
                $class->delete();
            }
        });

        return response()->noContent();
    }
}
