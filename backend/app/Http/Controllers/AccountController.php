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
        'rules' => 'computationRules',
        'enrolments' => 'enrolments',
        'classesCreated' => 'createdClasses',
        'classesTaught' => 'taughtClasses',
        'verificationRequests' => 'verificationRequests',
        'parentLinksAsStudent' => 'linksAsStudent',
        'parentLinksAsParent' => 'linksAsParent',
    ];

    /**
     * GET /api/user/export: a JSON file of the account and everything it owns,
     * with each enrolment's class, scores, custom tasks, term plans and questions
     * (their files by name, without the content). Records keep
     * their database column names: turning every key into camelCase would also
     * rewrite data such as a rule's criterion ids. Two things the screens never
     * show stay out: the join code of a class the student is in, which is the
     * professor's to give, and the student's id on a parent's link that isn't
     * approved.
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
        $user->enrolments->each(fn (Enrolment $enrolment) => $enrolment->schoolClass->makeHidden('join_code'));
        $user->linksAsParent->where('status', '!=', 'approved')->each->makeHidden('student_id');

        $file = [
            'exportedAt' => now()->toJSON(),
            'account' => Arr::only($user->toArray(), [
                'id', 'name', 'email', 'role', 'status', 'created_at',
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
     * owns, in one transaction, the same way the two-year clean-up deletes an
     * account (User::pruning()). Every session is signed out.
     */
    public function destroy(DeleteAccountRequest $request): Response
    {
        $user = $request->user();

        // Signed out first: signing out saves the user (a new "remember me"
        // token), which after the delete would put the account back.
        UserSessions::signOutCurrent($request);
        DB::transaction(function () use ($user) {
            UserSessions::signOutOthers($user, null);
            $user->prune();
        });

        return response()->noContent();
    }
}
