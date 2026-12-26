<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Professor\AddStudentRequest;
use App\Http\Resources\RosterEntryResource;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\ClassLinker;
use App\Support\GradeStatus;
use App\Support\RuleCopies;
use App\Support\StudentSubjects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * A professor's class roster (spec/api.md §5.6, spec/roles/professor.md §3):
 * the students with their official scores, adding a registered student by
 * email, and removing one. The class's professor only.
 */
class RosterController extends Controller
{
    public const NO_STUDENT = 'No student account uses this email.';

    public const ALREADY_IN = 'This student is already in this class.';

    public const OWN_SUBJECT = 'This student added this subject themselves. Ask them to join with the class code, so they can link it.';

    /** GET /api/classes/{class}/students, ordered by name. */
    public function index(SchoolClass $class): AnonymousResourceCollection
    {
        Gate::authorize('update', $class);
        $class->load(['tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id')]);
        $roster = $class->enrolments()->with(['student.profile', 'scores'])->get()
            ->each(fn (Enrolment $enrolment) => $enrolment->setRelation('schoolClass', $class))
            ->sortBy(fn (Enrolment $enrolment) => mb_strtolower($enrolment->student->name))
            ->values();

        return RosterEntryResource::collection($roster);
    }

    /** POST /api/classes/{class}/students: a registered student, by email. */
    public function store(AddStudentRequest $request, SchoolClass $class): JsonResponse
    {
        $student = User::where('email', $request->validated('email'))->where('role', 'student')->first();
        abort_if($student === null, 404, self::NO_STUDENT);

        $add = function () use ($class, $student) {
            abort_if($class->enrolments()->where('student_id', $student->id)->exists(), 409, self::ALREADY_IN);
            abort_if(ClassLinker::ownSubjectFor($student->id, $class->load('subject')) !== null, 409, self::OWN_SUBJECT);

            return $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
            ]);
        };
        // The student first, then the class, as joining does: a subject they add
        // at the same moment is seen here, or sees this one.
        $enrolment = DB::transaction(function () use ($class, $student, $add) {
            $student->hold();

            return GradeStatus::whileOpen($class, $add);
        });
        $enrolment->load(['student.profile', 'scores'])
            ->setRelation('schoolClass', $class->load(['tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id')]));

        return (new RosterEntryResource($enrolment))->response()->setStatusCode(201);
    }

    /**
     * DELETE /api/classes/{class}/students/{student}: the enrolment and everything in it.
     * The student's own subjects keep a rule they can use (RuleCopies).
     */
    public function destroy(SchoolClass $class, int $student): Response
    {
        Gate::authorize('update', $class);
        $enrolment = $class->enrolments()->where('student_id', $student)->first();
        abort_if($enrolment === null, 404);
        DB::transaction(function () use ($class, $enrolment) {
            $enrolment->student->hold();
            GradeStatus::whileOpen($class, fn () => $enrolment->delete());
            RuleCopies::keepOwnSubjects($enrolment->student);
        });

        return response()->noContent();
    }
}
