<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Enrolment\ListEnrolmentsRequest;
use App\Http\Requests\Professor\StoreClassRequest;
use App\Http\Requests\Professor\UpdateClassRequest;
use App\Http\Resources\ProfessorClassResource;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Support\GradeStatus;
use App\Support\Semesters;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * A professor's classes (spec/api.md §5.6, spec/roles/professor.md §2): list
 * them by semester, create, edit and delete one, and make or turn off its join
 * code. Professors only (the route's role check); another professor's class is
 * a 404 (SchoolClassPolicy).
 */
class ClassController extends Controller
{
    public const STILL_HAS_STUDENTS = 'Remove the students first, then delete the class.';

    public const CHANGED = 'This class was changed since you opened it.';

    /** GET /api/classes: the professor's classes in one semester (default: the current one). */
    public function index(ListEnrolmentsRequest $request): AnonymousResourceCollection
    {
        $current = Semesters::current();
        $classes = $request->user()->taughtClasses()
            ->where('semester', $request->validated('semester') ?? $current['semester'])
            ->where('academic_year', $request->validated('academicYear') ?? $current['academicYear'])
            ->with(['subject', 'computationRule', 'termGrades', 'reopenings'])
            ->withCount('enrolments')
            ->get()
            ->sortBy(fn (SchoolClass $class) => [$class->subject->subject_code, $class->program_section])
            ->values();

        return ProfessorClassResource::collection($classes);
    }

    /** POST /api/classes: verified at once, with a new join code. */
    public function store(StoreClassRequest $request): JsonResponse
    {
        $professor = $request->user();
        $class = DB::transaction(function () use ($request, $professor) {
            $data = $request->validated();

            return SchoolClass::create([
                'subject_id' => Subject::findOrCreateFor($data['subjectCode'], $data['subjectName'], $professor)->id,
                'professor_id' => $professor->id,
                'professor_name' => null,
                'created_by' => $professor->id,
                'program_section' => $data['programSection'],
                'semester' => $data['semester'],
                'academic_year' => $data['academicYear'],
                'units' => $data['units'],
                'computation_rule_id' => $data['computationRuleId'],
                'grading_periods' => $data['gradingPeriods'] ?? SchoolClass::GRADING_PERIODS[0],
                'school_level' => $data['schoolLevel'] ?? null,
                'course_outcomes' => self::outcomes($data['courseOutcomes'] ?? null),
                'attendance' => self::attendance($data['attendance'] ?? null),
                'status' => 'verified',
                'join_code' => SchoolClass::newJoinCode(),
            ]);
        });

        return $this->answer($class, 201);
    }

    /** GET /api/classes/{class} */
    public function show(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);

        return $this->answer($class);
    }

    /** PATCH /api/classes/{class}: with the updatedAt it was loaded with (409 otherwise). */
    public function update(UpdateClassRequest $request, SchoolClass $class): JsonResponse
    {
        return GradeStatus::whileOpen($class, function () use ($request, $class) {
            if ($class->updated_at?->toJSON() !== $request->validated('updatedAt')) {
                return response()->json([
                    'message' => self::CHANGED,
                    'current' => (new ProfessorClassResource($class->load(['subject', 'computationRule', 'termGrades', 'reopenings'])->loadCount('enrolments')))->resolve($request),
                ], 409);
            }
            $data = $request->validated();
            $changes = array_filter([
                'program_section' => $data['programSection'] ?? null,
                'semester' => $data['semester'] ?? null,
                'academic_year' => $data['academicYear'] ?? null,
                'units' => $data['units'] ?? null,
                'computation_rule_id' => $data['computationRuleId'] ?? null,
                'grading_periods' => $data['gradingPeriods'] ?? null,
            ], fn ($value) => $value !== null);
            if (array_key_exists('schoolLevel', $data)) {
                $changes['school_level'] = $data['schoolLevel'];
            }
            if (array_key_exists('courseOutcomes', $data)) {
                $changes['course_outcomes'] = self::outcomes($data['courseOutcomes']);
            }
            if (array_key_exists('attendance', $data)) {
                $changes['attendance'] = self::attendance($data['attendance']);
            }
            if (isset($data['subjectCode']) || isset($data['subjectName'])) {
                $changes['subject_id'] = Subject::findOrCreateFor(
                    $data['subjectCode'] ?? $class->subject->subject_code,
                    $data['subjectName'] ?? $class->subject->subject_name,
                    $request->user(),
                )->id;
            }
            self::ensureSettingsOpen($class, $changes);
            // Other grading periods show other terms: each keeps its own status, and
            // the class's is summed up again.
            $periodsChange = isset($changes['grading_periods']) && $changes['grading_periods'] !== $class->grading_periods;
            if ($periodsChange) {
                GradeStatus::settleTerms($class);
            }
            $class->update($changes);
            if ($periodsChange) {
                GradeStatus::summarize($class);
            }

            return $this->answer($class->refresh());
        });
    }

    /** DELETE /api/classes/{class}: only while no student is enrolled. */
    public function destroy(SchoolClass $class): Response|JsonResponse
    {
        Gate::authorize('delete', $class);

        return GradeStatus::whileOpen($class, function () use ($class) {
            // Before the students: a class with a finalized term can't go even when empty.
            $finalized = $class->finalizedTerms();
            if ($finalized !== []) {
                throw ValidationException::withMessages([
                    'class' => GradeStatus::sayFinalized($class, $finalized, ", so this class can't be deleted. Reopen :them first."),
                ]);
            }
            if ($class->enrolments()->exists()) {
                return response()->json(['message' => self::STILL_HAS_STUDENTS, 'errors' => ['class' => [self::STILL_HAS_STUDENTS]]], 422);
            }
            $class->delete();

            return response()->noContent();
        });
    }

    /** POST /api/classes/{class}/join-code: a new code; the old one stops working. */
    public function newJoinCode(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);
        GradeStatus::whileOpen($class, fn () => $class->update(['join_code' => SchoolClass::newJoinCode()]));

        return $this->answer($class);
    }

    /** DELETE /api/classes/{class}/join-code: nobody can join until a new code is made. */
    public function turnOffJoinCode(SchoolClass $class): Response
    {
        Gate::authorize('update', $class);
        GradeStatus::whileOpen($class, fn () => $class->update(['join_code' => null]));

        return response()->noContent();
    }

    /**
     * Refuses the settings a finalized term's grade depends on: its rule and grading
     * periods, and its attendance settings once it has a session. Only a change is
     * refused, so a form that sends the same value back still saves.
     *
     * @param  array<string, mixed>  $changes  the columns the request sets
     *
     * @throws ValidationException
     */
    private static function ensureSettingsOpen(SchoolClass $class, array $changes): void
    {
        $finalized = $class->finalizedTerms();
        if ($finalized === []) {
            return;
        }
        $errors = [];
        if (isset($changes['computation_rule_id']) && (int) $changes['computation_rule_id'] !== (int) $class->computation_rule_id) {
            $errors['computationRuleId'] = GradeStatus::sayFinalized($class, $finalized, ", so this class's rule can't be changed. Reopen :them first.");
        }
        if (isset($changes['grading_periods']) && $changes['grading_periods'] !== $class->grading_periods) {
            $errors['gradingPeriods'] = GradeStatus::sayFinalized($class, $finalized, ", so the grading periods can't be changed. Reopen :them first.");
        }
        // Compared by value: the order of the keys means nothing.
        if (array_key_exists('attendance', $changes) && $changes['attendance'] != $class->attendance) {
            $held = $class->sessions()->whereIn('term', $finalized)->pluck('term')->all();
            if ($held !== []) {
                $errors['attendance'] = GradeStatus::sayFinalized($class, array_values(array_intersect($finalized, $held)), ", so the attendance settings can't be changed. Reopen :them first.");
            }
        }
        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * The course outcomes as stored: only their fields, the names trimmed, none
     * as null.
     *
     * @param  list<array<string, mixed>>|null  $outcomes
     * @return list<array<string, mixed>>|null
     */
    private static function outcomes(?array $outcomes): ?array
    {
        if (! $outcomes) {
            return null;
        }

        return array_map(fn (array $outcome) => [
            'criterionKey' => $outcome['criterionKey'],
            'label' => trim($outcome['label']),
            'passingMark' => $outcome['passingMark'] + 0,
            'target' => $outcome['target'] + 0,
        ], array_values($outcomes));
    }

    /**
     * The attendance settings as stored, or null when attendance is off.
     *
     * @param  array<string, mixed>|null  $attendance
     * @return array<string, int|float>|null
     */
    private static function attendance(?array $attendance): ?array
    {
        if ($attendance === null) {
            return null;
        }

        return [
            'absentWeight' => $attendance['absentWeight'] + 0,
            'lateWeight' => $attendance['lateWeight'] + 0,
            'consultAfter' => $attendance['consultAfter'] + 0,
            'dropAfter' => $attendance['dropAfter'] + 0,
        ];
    }

    private function answer(SchoolClass $class, int $status = 200): JsonResponse
    {
        $class->load(['subject', 'computationRule', 'termGrades', 'reopenings', 'tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id')
            ->orderBy('term')->orderBy('criterion_key')->orderBy('sequence_number')]);

        return (new ProfessorClassResource($class->loadCount('enrolments')))
            ->response()
            ->setStatusCode($status);
    }
}
