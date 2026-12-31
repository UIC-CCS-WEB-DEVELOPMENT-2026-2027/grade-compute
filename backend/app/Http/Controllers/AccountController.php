<?php

namespace App\Http\Controllers;

use App\Http\Requests\Account\DeleteAccountRequest;
use App\Models\Enrolment;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Download everything the account owns, and delete the account (spec/api.md §5.2).
 */
class AccountController extends Controller
{
    /** What the export holds: each relation of the user, as its key in the file. */
    public const EXPORTED = [
        'profile' => 'profile',
        'guardians' => 'guardians',
        'parentalConsent' => 'parentalConsent',
        'rules' => 'computationRules',
        'enrolments' => 'enrolments',
        'classesCreated' => 'createdClasses',
        'classesTaught' => 'taughtClasses',
        'verificationRequests' => 'verificationRequests',
        'parentLinksAsStudent' => 'linksAsStudent',
        'parentLinksAsParent' => 'linksAsParent',
    ];

    /** What the export holds of a class the student is in: what their screens show of it. */
    private const CLASS_COLUMNS = [
        'id', 'subject_id', 'subject', 'professor_name', 'program_section', 'semester', 'academic_year', 'units',
        'grading_periods', 'school_level', 'computation_rule_id', 'status', 'grade_status', 'released_at',
        'review_until', 'finalized_at', 'created_at', 'updated_at',
    ];

    /**
     * GET /api/user/export: a JSON file of the account and everything it owns,
     * with each enrolment's class, scores, custom tasks, term plans and questions
     * (their files by name, without the content). Records keep
     * their database column names: turning every key into camelCase would also
     * rewrite data such as a rule's criterion ids. What the screens never show
     * stays out: of a class the student is in, everything but CLASS_COLUMNS (its
     * join code is the professor's to give); other people's account ids; and the
     * student's id on a parent's link that isn't approved.
     */
    public function export(Request $request): JsonResponse
    {
        $user = $request->user()->load([
            ...array_values(self::EXPORTED),
            'enrolments.schoolClass.subject',
            'enrolments.scores',
            'enrolments.customTasks',
            'enrolments.termPlans',
            'enrolments.scoreQuestions.files',
        ]);
        $user->enrolments->each(function (Enrolment $enrolment) {
            $enrolment->schoolClass->setVisible(self::CLASS_COLUMNS);
            $enrolment->schoolClass->subject->makeHidden('created_by');
            $enrolment->scores->each->makeHidden('official_scored_by');
        });
        // Who answered a link is its student, whose id a parent sees only once it's approved.
        $user->linksAsParent->each->makeHidden('decided_by');
        $user->linksAsParent->where('status', '!=', 'approved')->each->makeHidden('student_id');
        $user->linksAsStudent->each->makeHidden(['parent_id', 'decided_by']);
        $user->verificationRequests->each->makeHidden(['proposed_class_id', 'decided_by']);

        $file = [
            'exportedAt' => now()->toJSON(),
            'account' => Arr::only($user->toArray(), [
                'id', 'name', 'email', 'role', 'status', 'is_minor', 'privacy_accepted_at',
                'privacy_notice_version', 'created_at',
            ]),
        ];
        foreach (self::EXPORTED as $key => $relation) {
            $file[$key] = $user->getRelation($relation)?->toArray();
        }

        return response()
            ->json($file, 200, [], JSON_PRETTY_PRINT)
            ->header('Content-Disposition', 'attachment; filename="compugrade-export-'.now()->toDateString().'.json"');
    }

    /**
     * DELETE /api/user, for students and parents: the account and everything it
     * owns, in one transaction, the same way the clean-up deletes an
     * account (User::pruning()). Every session is signed out.
     */
    public function destroy(DeleteAccountRequest $request): Response
    {
        $user = $request->user();

        // Signed out first, while the account still exists.
        UserSessions::signOutCurrent($request);
        DB::transaction(function () use ($user) {
            UserSessions::signOutOthers($user, null);
            $user->deleteWithRecords();
        });

        return response()->noContent();
    }
}
