<?php

namespace App\Http\Controllers;

use App\Http\Requests\Enrolment\ChangeRuleRequest;
use App\Http\Requests\Enrolment\ListEnrolmentsRequest;
use App\Http\Requests\Enrolment\PlaceHiddenTasksRequest;
use App\Http\Requests\Enrolment\StoreEnrolmentRequest;
use App\Http\Requests\Enrolment\UpdateTargetRequest;
use App\Http\Resources\EnrolmentResource;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Support\ClassMembership;
use App\Support\HiddenTasks;
use App\Support\RuleChange;
use App\Support\RuleCopies;
use App\Support\Semesters;
use App\Support\StudentEdits;
use App\Support\StudentSubjects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * A student's subjects (spec/api.md §5.3; F2, F3, F4, F5). Students only.
 */
class EnrolmentController extends Controller
{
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
     * GET /api/enrolments/semesters (§5.10, F27): the current semester, then the
     * others the student has subjects in, newest first.
     */
    public function semesters(Request $request): JsonResponse
    {
        $current = Semesters::current();
        $others = SchoolClass::query()
            ->whereHas('enrolments', fn ($enrolments) => $enrolments->where('student_id', $request->user()->id))
            ->distinct()
            ->get(['semester', 'academic_year'])
            ->map(fn (SchoolClass $class) => ['semester' => $class->semester, 'academicYear' => $class->academic_year])
            ->reject(fn (array $semester) => $semester === $current)
            ->sortByDesc(fn (array $semester) => Semesters::order($semester['semester'], $semester['academicYear']));

        return response()->json(['data' => [
            [...$current, 'isCurrent' => true],
            ...$others->map(fn (array $semester) => [...$semester, 'isCurrent' => false])->values(),
        ]]);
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
     * POST /api/enrolments, Add subject (F4): see StudentSubjects::add.
     */
    public function store(StoreEnrolmentRequest $request): JsonResponse
    {
        $enrolment = StudentSubjects::add($request->user(), $request->validated());

        return (new EnrolmentResource($enrolment->loadRecord()))->response()->setStatusCode(201);
    }

    /**
     * PATCH /api/enrolments/{enrolment}: the record's target grade, the goal for
     * the course, or both.
     */
    public function update(UpdateTargetRequest $request, Enrolment $enrolment): EnrolmentResource
    {
        $columns = ['desiredFinalGrade' => 'desired_final_grade', 'courseGoal' => 'course_goal'];
        $changes = collect($request->validated())->mapWithKeys(fn ($value, $field) => [$columns[$field] => $value])->all();
        StudentEdits::whileOpen($enrolment, fn () => $enrolment->update($changes));

        return new EnrolmentResource($enrolment->loadRecord());
    }

    /**
     * PATCH /api/enrolments/{enrolment}/rule, Change rule (F7): the student's own
     * subject and its tasks move to another rule (RuleChange).
     */
    public function changeRule(ChangeRuleRequest $request, Enrolment $enrolment): EnrolmentResource
    {
        RuleChange::apply($enrolment, $request->user(), (int) $request->validated('computationRuleId'), $request->validated('moves'));

        return new EnrolmentResource($enrolment->loadRecord());
    }

    /**
     * POST /api/enrolments/{enrolment}/hidden-tasks (F7): where the student's own
     * tasks in a term the class doesn't show go (HiddenTasks).
     */
    public function placeHiddenTasks(PlaceHiddenTasksRequest $request, Enrolment $enrolment): EnrolmentResource
    {
        HiddenTasks::place($enrolment, $request->validated('outcomes'));

        return new EnrolmentResource($enrolment->loadRecord());
    }

    /**
     * DELETE /api/enrolments/{enrolment}, Remove subject (F5). A professor's class is
     * left, and its records kept (ClassMembership). A student-made class with no
     * other student goes with the enrolment, its tasks and its request. A closed
     * subject stays (F27). Their other subjects keep a rule they can use (RuleCopies).
     */
    public function destroy(Request $request, Enrolment $enrolment): Response
    {
        Gate::authorize('delete', $enrolment);
        $student = $request->user();

        DB::transaction(function () use ($enrolment, $student) {
            $student->hold();
            StudentEdits::whileOpen($enrolment, function () use ($enrolment) {
                $class = $enrolment->schoolClass;
                if ($class->professor_id !== null) {
                    ClassMembership::end($enrolment, 'student');

                    return;
                }
                $enrolment->delete();
                if (! $class->enrolments()->exists()) {
                    $class->delete();
                }
            });
            RuleCopies::keepOwnSubjects($student);
        });

        return response()->noContent();
    }
}
