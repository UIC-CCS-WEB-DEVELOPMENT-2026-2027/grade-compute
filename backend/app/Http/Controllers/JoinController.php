<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\JoinClassRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\JoinClass;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Joining a professor's class with its code (spec/api.md §5.3,
 * spec/roles/professor.md §6). Students only.
 */
class JoinController extends Controller
{
    public const INVALID_CODE = "This code isn't valid. Ask your professor for a new one.";

    /**
     * GET /api/classes/join/{code}: the class the code opens (JoinClass::preview).
     * 5 a minute, so codes can't be guessed.
     */
    public function preview(Request $request, string $code): JsonResponse
    {
        $class = $this->classFor($code, $request->user());

        return response()->json(['data' => JoinClass::preview($class, $request->user())]);
    }

    /**
     * POST /api/enrolments/join. The student can link one of their own subjects by
     * sending its id and an outcome for each of its tasks.
     */
    public function join(JoinClassRequest $request): JsonResponse
    {
        $student = $request->user();
        $enrolment = JoinClass::join(
            $student,
            fn () => $this->classFor($request->validated('joinCode'), $student),
            $request->integer('linkEnrolmentId') ?: null,
            $request->validated('outcomes') ?? [],
        );

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /**
     * The class with this join code (any case): 404 for no such code, or a
     * deactivated professor's, then JoinClass's refusals.
     */
    private function classFor(string $code, User $student): SchoolClass
    {
        $class = SchoolClass::query()
            ->with(JoinClass::RELATIONS)
            ->whereHas('professor', fn ($professor) => $professor->where('status', 'active'))
            ->where('join_code', strtoupper(trim($code)))
            ->first();
        abort_if($class === null, 404, self::INVALID_CODE);
        JoinClass::check($class, $student);

        return $class;
    }
}
