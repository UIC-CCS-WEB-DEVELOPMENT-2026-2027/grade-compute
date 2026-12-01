<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\JoinClassRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\SchoolClass;
use App\Support\ClassLinker;
use App\Support\StudentSubjects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Joining a professor's class with its code (spec/api.md §5.3,
 * spec/roles/professor.md §6). Students only.
 */
class JoinController extends Controller
{
    public const INVALID_CODE = "This code isn't valid. Ask your professor for a new one.";

    public const ALREADY_IN = "You're already in this class.";

    public const CONFIRM_LINK = 'Confirm the link to join this class.';

    /**
     * GET /api/classes/join/{code}: the class the code opens, and, if the student
     * made the same subject themselves this semester, which one and what linking
     * it would change. 5 a minute, so codes can't be guessed.
     */
    public function preview(Request $request, string $code): JsonResponse
    {
        $class = $this->classFor($code, $request->user()->id);
        $own = ClassLinker::ownSubjectFor($request->user()->id, $class);

        return response()->json(['data' => [
            'classId' => $class->id,
            'subjectCode' => $class->subject->subject_code,
            'subjectName' => $class->subject->subject_name,
            'professorName' => $class->professor->name,
            'programSection' => $class->program_section,
            'semester' => $class->semester,
            'academicYear' => $class->academic_year,
            'ruleName' => $class->computationRule->rule_name,
            'linksEnrolmentId' => $own?->id,
            'linkChanges' => $own === null ? null : ClassLinker::changes($own, $class),
        ]]);
    }

    /**
     * POST /api/enrolments/join. With a same-code subject of their own, the student
     * must confirm the link by sending its id; it is then linked, not duplicated.
     */
    public function join(JoinClassRequest $request): JsonResponse
    {
        $student = $request->user();
        $class = $this->classFor($request->validated('joinCode'), $student->id);
        $own = ClassLinker::ownSubjectFor($student->id, $class);

        if ($own !== null) {
            if ((int) $request->validated('linkEnrolmentId') !== $own->id) {
                throw ValidationException::withMessages(['linkEnrolmentId' => self::CONFIRM_LINK]);
            }
            $enrolment = ClassLinker::link($own, $class);
        } else {
            $enrolment = $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
            ]);
        }

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /**
     * The professor's class with this join code (any case), with what the answers
     * need: 404 for no such code, 409 if the student is already in it.
     */
    private function classFor(string $code, int $studentId): SchoolClass
    {
        $class = SchoolClass::query()
            ->with(['subject', 'professor', 'computationRule'])
            ->whereNotNull('professor_id')
            ->where('join_code', strtoupper(trim($code)))
            ->first();
        abort_if($class === null, 404, self::INVALID_CODE);
        abort_if($class->enrolments()->where('student_id', $studentId)->exists(), 409, self::ALREADY_IN);

        return $class;
    }
}
