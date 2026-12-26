<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\JoinClassRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\SchoolClass;
use App\Support\ClassLinker;
use App\Support\GradeStatus;
use App\Support\StudentSubjects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
     * GET /api/classes/join/{code}: the class the code opens with its tasks, and the
     * student's own subjects this semester, each with what linking it would merge.
     * 5 a minute, so codes can't be guessed.
     */
    public function preview(Request $request, string $code): JsonResponse
    {
        $class = $this->classFor($code, $request->user()->id);

        return response()->json(['data' => [
            'classId' => $class->id,
            'subjectCode' => $class->subject->subject_code,
            'subjectName' => $class->subject->subject_name,
            'professorName' => $class->professor->name,
            'programSection' => $class->program_section,
            'semester' => $class->semester,
            'academicYear' => $class->academic_year,
            'ruleName' => $class->computationRule->rule_name,
            ...ClassLinker::preview($request->user()->id, $class),
        ]]);
    }

    /**
     * POST /api/enrolments/join. The student can link one of their own subjects by
     * sending its id and an outcome for each of its tasks. With a same-code subject
     * they must: a student can't have two subjects with one code in a semester.
     */
    public function join(JoinClassRequest $request): JsonResponse
    {
        $student = $request->user();
        $class = $this->classFor($request->validated('joinCode'), $student->id);
        $linkId = $request->integer('linkEnrolmentId') ?: null;

        $enrolment = DB::transaction(function () use ($request, $student, $class, $linkId) {
            // The student first, then the class: Add subject and the professor's
            // roster hold the student too, so the same code is never added twice.
            $student->hold();
            GradeStatus::ensureOpen($class, GradeStatus::CLOSED_TO_JOINING);
            // The professor may have replaced the code, or added the student, just now.
            $class = $this->classFor($request->validated('joinCode'), $student->id);
            $sameCode = ClassLinker::ownSubjectFor($student->id, $class);
            if ($sameCode !== null && $linkId !== $sameCode->id) {
                throw ValidationException::withMessages(['linkEnrolmentId' => self::CONFIRM_LINK]);
            }
            if ($linkId !== null) {
                $own = ClassLinker::ownSubjects($student->id, $class)->firstWhere('id', $linkId) ?? throw ClassLinker::changed();

                return ClassLinker::link($own, $class, $request->validated('outcomes'));
            }

            return $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => StudentSubjects::DEFAULT_TARGET,
            ]);
        });

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /**
     * The professor's class with this join code (any case), with what the answers
     * need: 404 for no such code, 409 if the student is already in it,
     * 403 once its grades are finalized.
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
        abort_if($class->isFinalized(), 403, GradeStatus::CLOSED_TO_JOINING);

        return $class;
    }
}
