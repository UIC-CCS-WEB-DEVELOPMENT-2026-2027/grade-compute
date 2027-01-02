<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Models\AttendanceMark;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Support\GradeStatus;
use App\Support\MarkConflicts;
use App\Support\OfficialScores;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A class's attendance (spec/roles/professor.md §10, T-JM-69): its sessions,
 * one per date, and each student's present, late or absent. The class's
 * professor only; attendance must be on (the class's `attendance` settings).
 * Attendance never changes a grade.
 */
class AttendanceController extends Controller
{
    public const OFF = 'Turn attendance on in Class settings first.';

    public const TAKEN = 'This class already has a session on that date.';

    public const NO_DATE = 'Choose the date of the session.';

    public const NO_TERM = "Choose one of the class's terms.";

    private const NO_MARKS = 'Mark at least one student.';

    private const NOT_IN_CLASS = 'This student is not in this class.';

    /** GET /api/classes/{class}/attendance: the sessions, oldest first, with their marks. */
    public function index(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);

        return response()->json(['data' => $class->sessions()->with('marks')->get()->map(fn (ClassSession $session) => self::session($session))->values()]);
    }

    /** POST /api/classes/{class}/sessions: a session on a date not used yet, on one of the class's terms. */
    public function storeSession(Request $request, SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);
        $data = $request->validate([
            'heldOn' => ['required', 'date_format:Y-m-d'],
            'term' => ['required', Rule::in($class->terms())],
        ], [
            'heldOn.required' => self::NO_DATE,
            'heldOn.date_format' => self::NO_DATE,
            'term.required' => self::NO_TERM,
            'term.in' => self::NO_TERM,
        ]);
        $session = GradeStatus::whileOpen($class, function () use ($class, $data) {
            if ($class->attendance === null) {
                throw ValidationException::withMessages(['heldOn' => self::OFF]);
            }
            if ($class->sessions()->whereDate('held_on', $data['heldOn'])->exists()) {
                throw ValidationException::withMessages(['heldOn' => self::TAKEN]);
            }

            return $class->sessions()->create(['held_on' => $data['heldOn'], 'term' => $data['term']]);
        }, [$data['term']]);

        return response()->json(['data' => self::session($session->load('marks'))], 201);
    }

    /** DELETE /api/class-sessions/{session}: with its marks. */
    public function destroySession(ClassSession $session): Response
    {
        Gate::authorize('update', $session->schoolClass);
        GradeStatus::whileOpen($session->schoolClass, fn () => $session->delete(), [$session->term]);

        return response()->noContent();
    }

    /**
     * PUT /api/class-sessions/{session}/marks: each student's mark for the session, all
     * in one transaction; null clears a mark. One changed elsewhere since the page
     * loaded stops the save (409, with each as it is now).
     */
    public function saveMarks(Request $request, ClassSession $session): JsonResponse
    {
        Gate::authorize('update', $session->schoolClass);
        $enrolments = $session->schoolClass->enrolments()->pluck('id')->all();
        // The list first, as ChecksListsFirst does.
        $list = ['marks' => ['required', 'array', 'max:500']];
        $request->validate($list, ['marks.required' => self::NO_MARKS]);
        $data = $request->validate([
            ...$list,
            'marks.*.enrolmentId' => ['required', 'integer', Rule::in($enrolments)],
            'marks.*.status' => ['present', 'nullable', Rule::in(AttendanceMark::STATUSES)],
            'marks.*.was' => ['sometimes', 'nullable', Rule::in(AttendanceMark::STATUSES)],
        ], [
            'marks.*.enrolmentId.in' => self::NOT_IN_CLASS,
            'marks.*.status.in' => 'Choose present, late or absent.',
            'marks.*.was.in' => 'Choose present, late or absent.',
        ]);
        $conflicts = GradeStatus::whileOpen($session->schoolClass, function () use ($data, $session) {
            ClassSession::whereKey($session->id)->firstOrFail();
            // Again, now that the class is held: a student may just have left it.
            $enrolments = $session->schoolClass->enrolments()->pluck('id')->all();
            foreach ($data['marks'] as $index => $mark) {
                if (! in_array($mark['enrolmentId'], $enrolments)) {
                    throw ValidationException::withMessages(["marks.$index.enrolmentId" => self::NOT_IN_CLASS]);
                }
            }
            $conflicts = MarkConflicts::find(array_map(fn (array $mark) => ['sessionId' => $session->id, ...$mark], $data['marks']));
            if ($conflicts !== []) {
                return $conflicts;
            }
            foreach ($data['marks'] as $mark) {
                if ($mark['status'] === null) {
                    $session->marks()->where('enrolment_id', $mark['enrolmentId'])->delete();
                } else {
                    $session->marks()->updateOrCreate(['enrolment_id' => $mark['enrolmentId']], ['status' => $mark['status']]);
                }
            }

            return [];
        }, [$session->term]);
        if ($conflicts !== []) {
            return response()->json(['message' => OfficialScores::CHANGED, 'current' => ['marks' => $conflicts]], 409);
        }

        return response()->json(['data' => self::session($session->load('marks'))]);
    }

    /**
     * GET /api/enrolments/{enrolment}/attendance: the student's own attendance,
     * with the class's settings (null when attendance is off).
     */
    public function mine(Enrolment $enrolment): JsonResponse
    {
        Gate::authorize('view', $enrolment);
        $class = $enrolment->schoolClass;
        $marks = AttendanceMark::where('enrolment_id', $enrolment->id)->pluck('status', 'class_session_id');

        return response()->json(['data' => [
            'settings' => $class->attendance,
            'sessions' => $class->attendance === null ? [] : $class->sessions()->get()->map(fn (ClassSession $session) => [
                'heldOn' => $session->held_on->toDateString(),
                'status' => $marks->get($session->id),
            ])->values(),
        ]]);
    }

    /**
     * @return array{id: int, term: string, heldOn: string, marks: array<int, string>}
     */
    public static function session(ClassSession $session): array
    {
        return [
            'id' => $session->id,
            'term' => $session->term,
            'heldOn' => $session->held_on->toDateString(),
            'marks' => (object) $session->marks->pluck('status', 'enrolment_id')->all(),
        ];
    }
}
