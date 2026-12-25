<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\AcceptInvitationRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\ClassInvitation;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\JoinClass;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * The invitations a student got from professors (spec/api.md §5.3, F4, T-JM-161).
 * Until they accept one, they aren't in the class. Anyone else's, a declined one
 * and a cancelled one are a 404.
 */
class InvitationController extends Controller
{
    /** GET /api/invitations: the ones waiting for the student's answer, newest first. */
    public function index(Request $request): JsonResponse
    {
        $student = $request->user();
        $invitations = ClassInvitation::query()
            ->waitingFor($student)
            ->whereHas('schoolClass', fn ($class) => $class
                ->where('grade_status', '!=', 'finalized')
                ->whereDoesntHave('enrolments', fn ($enrolments) => $enrolments->where('student_id', $student->id)))
            ->with(['schoolClass.subject', 'schoolClass.professor'])
            ->latest('id')
            ->get();

        return response()->json(['data' => $invitations->map(fn (ClassInvitation $invitation) => [
            'id' => $invitation->id,
            'subjectCode' => $invitation->schoolClass->subject->subject_code,
            'subjectName' => $invitation->schoolClass->subject->subject_name,
            'professorName' => $invitation->schoolClass->professor->name,
            'professorEmail' => $invitation->schoolClass->professor->email,
            'programSection' => $invitation->schoolClass->program_section,
            'semester' => $invitation->schoolClass->semester,
            'academicYear' => $invitation->schoolClass->academic_year,
            'sentAt' => $invitation->created_at?->toJSON(),
        ])]);
    }

    /** GET /api/invitations/{invitation}: the class, as its code would show it. */
    public function show(Request $request, int $invitation): JsonResponse
    {
        $class = $this->classFor($invitation, $request->user());

        return response()->json(['data' => JoinClass::preview($class, $request->user())]);
    }

    /** POST /api/invitations/{invitation}/accept: joins the class, as POST /api/enrolments/join does. */
    public function accept(AcceptInvitationRequest $request, int $invitation): JsonResponse
    {
        $student = $request->user();
        $enrolment = JoinClass::join(
            $student,
            fn () => $this->classFor($invitation, $student),
            $request->integer('linkEnrolmentId') ?: null,
            $request->validated('outcomes') ?? [],
        );

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /** POST /api/invitations/{invitation}/decline: the professor isn't told. */
    public function decline(Request $request, int $invitation): Response
    {
        ClassInvitation::waitingFor($request->user())->findOrFail($invitation)
            ->update(['declined_at' => now()]);

        return response()->noContent();
    }

    /** The class of an invitation the student can answer, after JoinClass's refusals. */
    private function classFor(int $invitation, User $student): SchoolClass
    {
        $class = ClassInvitation::waitingFor($student)
            ->with(array_map(fn (string $relation) => "schoolClass.$relation", JoinClass::RELATIONS))
            ->findOrFail($invitation)
            ->schoolClass;
        JoinClass::check($class, $student, isInvited: true);

        return $class;
    }
}
