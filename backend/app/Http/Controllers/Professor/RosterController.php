<?php

namespace App\Http\Controllers\Professor;

use App\Http\Controllers\Controller;
use App\Http\Resources\FormerStudentResource;
use App\Http\Resources\RosterEntryResource;
use App\Models\DeletedStudentAccount;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Support\ClassMembership;
use App\Support\GradeStatus;
use App\Support\RuleCopies;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * A professor's class roster (spec/api.md §5.6, spec/roles/professor.md §3): the
 * students with their official scores, removing one, and those who are no longer
 * in the class. The class's professor only. Students are invited by email
 * (InvitationController) or join with the class code.
 */
class RosterController extends Controller
{
    /** What a former student's records read. */
    private const FORMER_RELATIONS = ['student.profile', 'scores.scoreChanges.changer', 'attendanceMarks.session'];

    /** GET /api/classes/{class}/students, ordered by name. */
    public function index(SchoolClass $class): AnonymousResourceCollection
    {
        Gate::authorize('update', $class);

        return RosterEntryResource::collection(self::entries($class, $class->enrolments()
            ->with(['student.profile', 'scores' => fn ($scores) => $scores->withLastChange()])));
    }

    /**
     * DELETE /api/classes/{class}/students/{student}: the student leaves the class,
     * and its records are kept (ClassMembership). The student's own subjects keep a
     * rule they can use (RuleCopies).
     */
    public function destroy(SchoolClass $class, int $student): Response
    {
        Gate::authorize('update', $class);
        $user = $class->enrolments()->where('student_id', $student)->firstOrFail()->student()->firstOrFail();
        DB::transaction(function () use ($class, $user) {
            $user->hold();
            GradeStatus::whileOpen($class, fn () => ClassMembership::end(
                $class->enrolments()->where('student_id', $user->id)->firstOrFail(),
                'professor',
            ));
            RuleCopies::keepOwnSubjects($user);
        });

        return response()->noContent();
    }

    /**
     * GET /api/classes/{class}/former-students: the students who left or were removed,
     * with their records, and when students of the class deleted their accounts.
     */
    public function former(SchoolClass $class): JsonResponse
    {
        Gate::authorize('update', $class);
        $students = self::entries($class, $class->enrolments()->withEnded()->whereNotNull('ended_at')->with(self::FORMER_RELATIONS));

        return response()->json(['data' => [
            'students' => FormerStudentResource::collection($students),
            'deletedAccounts' => $class->deletedStudentAccounts()->latest('id')->get()
                ->map(fn (DeletedStudentAccount $account) => $account->created_at?->toJSON()),
        ]]);
    }

    /**
     * POST /api/classes/{class}/former-students/{student}/allow: the class code works
     * again for a student the professor removed.
     */
    public function allow(SchoolClass $class, int $student): FormerStudentResource
    {
        Gate::authorize('update', $class);
        $former = GradeStatus::whileOpen($class, function () use ($class, $student) {
            $former = ClassMembership::former($class, $student) ?? abort(404);
            ClassMembership::allowBack($former);

            return $former;
        });
        $class->load(['tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id')]);

        return new FormerStudentResource($former->load(self::FORMER_RELATIONS)->setRelation('schoolClass', $class));
    }

    /**
     * The enrolments with the class and its own tasks, ordered by the student's name.
     *
     * @return Collection<int, Enrolment>
     */
    private static function entries(SchoolClass $class, HasMany $enrolments): Collection
    {
        $class->load(['tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id')]);

        return $enrolments->get()
            ->each(fn (Enrolment $enrolment) => $enrolment->setRelation('schoolClass', $class))
            ->sortBy(fn (Enrolment $enrolment) => mb_strtolower($enrolment->student->name))
            ->values();
    }
}
