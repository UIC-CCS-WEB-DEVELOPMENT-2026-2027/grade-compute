<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\ConsentController;
use App\Http\Controllers\Auth\EmailCodeController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\VerificationController;
use App\Http\Controllers\CustomTaskController;
use App\Http\Controllers\EnrolmentController;
use App\Http\Controllers\GuardianController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\JoinController;
use App\Http\Controllers\Parent\StudentEnrolmentController;
use App\Http\Controllers\Parent\WeeklyEmailController;
use App\Http\Controllers\ParentLinkCodeController;
use App\Http\Controllers\ParentLinkController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\Professor\AttendanceController;
use App\Http\Controllers\Professor\ClassController;
use App\Http\Controllers\Professor\ClassQuestionController;
use App\Http\Controllers\Professor\ClassRecordController;
use App\Http\Controllers\Professor\ClassTaskController;
use App\Http\Controllers\Professor\GradeStatusController;
use App\Http\Controllers\Professor\InvitationController as ClassInvitationController;
use App\Http\Controllers\Professor\OfficialScoreController;
use App\Http\Controllers\Professor\RosterController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePhotoController;
use App\Http\Controllers\QaTaskController;
use App\Http\Controllers\RuleController;
use App\Http\Controllers\ScoreChangeController;
use App\Http\Controllers\ScoreController;
use App\Http\Controllers\ScoreQuestionController;
use App\Http\Controllers\ScoreQuestionFileController;
use App\Http\Controllers\SemesterController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\TermPlanController;
use App\Http\Controllers\UpdateController;
use App\Http\Middleware\EnsureFromOwnSite;
use App\Http\Middleware\EnsureQaTester;
use App\Http\Middleware\EnsureSameAccount;
use App\Models\Task;
use Illuminate\Support\Facades\Route;

// The API (spec/api.md §5). Every route here is under /api, behind the `api`
// middleware group: Sanctum's cookie sign-in and 60 requests a minute per user.

// Sign-in and account (§5.1), only from the app's own site (§1)
Route::middleware(EnsureFromOwnSite::class)->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/register/email-code', [EmailCodeController::class, 'sendForRegistration'])->middleware('throttle:registration-code');
    Route::post('/register/email-code/check', [EmailCodeController::class, 'checkForRegistration']);
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/forgot-password', [PasswordResetController::class, 'send'])->middleware('throttle:forgot-password');
    Route::post('/reset-password', [PasswordResetController::class, 'save'])->middleware('throttle:reset-password');
    // A parent's or guardian's answer, from the link they got by email (T-JM-128)
    Route::middleware('throttle:parent-consent')->group(function () {
        Route::post('/consent/check', [ConsentController::class, 'check']);
        Route::post('/consent/agree', [ConsentController::class, 'agreeAsParent'])->name('consent.agree');
        Route::post('/consent/refuse', [ConsentController::class, 'refuseAsParent']);
    });
    // "Stop these emails", from a parent's weekly email (§5.7, T-JM-196)
    Route::post('/parent-emails/stop', [WeeklyEmailController::class, 'stop'])->middleware('throttle:stop-emails');
});

Route::get('/register/options', [VerificationController::class, 'options']);

// Signed in, as the account the tab shows (EnsureSameAccount) and with a usable
// account (spec/api.md §2). An account that must change its password can only reach
// the routes EnsureAccountIsUsable::ALWAYS_ALLOWED names, and one without consent
// those of WITHOUT_CONSENT.
Route::middleware(['auth:sanctum', EnsureSameAccount::class, 'account'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/user', [AuthController::class, 'show'])->name('user.show');
    Route::post('/user/consent', [ConsentController::class, 'store'])->name('user.consent');
    Route::post('/user/verification', [VerificationController::class, 'store'])
        ->middleware(['role:professor', 'confirmed', 'throttle:professor-code']);
    Route::post('/user/email-code', [EmailCodeController::class, 'send'])
        ->middleware(['throttle:password', 'throttle:email-code']);
    Route::post('/user/email-code/check', [EmailCodeController::class, 'check']);

    // Settings: profile and photo (§5.2)
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::get('/profile/photo', [ProfilePhotoController::class, 'show']);
    Route::put('/profile/photo', [ProfilePhotoController::class, 'update']);
    Route::delete('/profile/photo', [ProfilePhotoController::class, 'destroy']);

    // Settings: password, sessions, export and account deletion (§5.2)
    Route::put('/user/password', [PasswordController::class, 'update'])
        ->name('user.password')->middleware('throttle:password');
    Route::get('/sessions', [SessionController::class, 'index']);
    Route::delete('/sessions', [SessionController::class, 'destroyOthers']);
    Route::delete('/sessions/{id}', [SessionController::class, 'destroy']);
    Route::get('/user/export', [AccountController::class, 'export'])->name('user.export');
    Route::delete('/user', [AccountController::class, 'destroy'])
        ->name('user.destroy')->middleware(['role:student,parent', 'throttle:password']);

    // Settings: guardian details and the student's side of parent links (§5.2, §5.7)
    Route::middleware('role:student')->group(function () {
        Route::get('/guardians', [GuardianController::class, 'index']);
        Route::post('/guardians', [GuardianController::class, 'store']);
        Route::patch('/guardians/{guardian}', [GuardianController::class, 'update'])->whereNumber('guardian');
        Route::delete('/guardians/{guardian}', [GuardianController::class, 'destroy'])->whereNumber('guardian');
        Route::post('/parent-link-codes', [ParentLinkCodeController::class, 'store'])->middleware('confirmed');
        Route::post('/parent-links/{parentLink}/allow', [ParentLinkController::class, 'allow'])
            ->middleware('confirmed')->whereNumber('parentLink');
        Route::patch('/parent-links/{parentLink}', [ParentLinkController::class, 'update'])->whereNumber('parentLink');
        Route::post('/parent-links/{parentLink}/decline', [ParentLinkController::class, 'decline'])->whereNumber('parentLink');
    });
    Route::post('/parent-links', [ParentLinkController::class, 'store'])
        ->middleware(['role:parent', 'confirmed', 'throttle:parent-link']);
    Route::middleware('role:student,parent')->group(function () {
        Route::get('/parent-links', [ParentLinkController::class, 'index']);
        Route::delete('/parent-links/{parentLink}', [ParentLinkController::class, 'destroy'])->whereNumber('parentLink');
    });

    // The parent portal (§5.7)
    Route::get('/parent/students/{studentId}/enrolments', [StudentEnrolmentController::class, 'index'])
        ->middleware('role:parent')->whereNumber('studentId');

    // Subjects and enrolments (§5.1, §5.3)
    Route::get('/semesters/current', [SemesterController::class, 'current']);
    Route::middleware('role:student')->group(function () {
        Route::get('/enrolments', [EnrolmentController::class, 'index']);
        Route::post('/enrolments', [EnrolmentController::class, 'store']);
        Route::get('/enrolments/semesters', [EnrolmentController::class, 'semesters']);
        Route::get('/enrolments/{enrolment}', [EnrolmentController::class, 'show'])->whereNumber('enrolment');
        Route::delete('/enrolments/{enrolment}', [EnrolmentController::class, 'destroy'])->whereNumber('enrolment');
        Route::get('/classes/join/{code}', [JoinController::class, 'preview'])->middleware(['confirmed', 'throttle:join']);
        Route::post('/enrolments/join', [JoinController::class, 'join'])->middleware(['confirmed', 'throttle:join-class']);

        // Recent Updates and the bell (§5.3)
        Route::get('/updates', [UpdateController::class, 'index']);
        Route::post('/updates/seen', [UpdateController::class, 'seen']);

        // The invitations a student got from professors (§5.3)
        Route::middleware('confirmed')->group(function () {
            Route::get('/invitations', [InvitationController::class, 'index']);
            Route::get('/invitations/{invitation}', [InvitationController::class, 'show'])->whereNumber('invitation');
            Route::post('/invitations/{invitation}/accept', [InvitationController::class, 'accept'])->whereNumber('invitation');
            Route::post('/invitations/{invitation}/decline', [InvitationController::class, 'decline'])->whereNumber('invitation');
        });

        // Tasks, scores, targets and the sandbox (§5.4)
        Route::patch('/enrolments/{enrolment}', [EnrolmentController::class, 'update'])->whereNumber('enrolment');
        Route::patch('/enrolments/{enrolment}/rule', [EnrolmentController::class, 'changeRule'])->whereNumber('enrolment');
        Route::post('/enrolments/{enrolment}/tasks', [CustomTaskController::class, 'store'])->whereNumber('enrolment');
        Route::post('/enrolments/{enrolment}/hidden-tasks', [EnrolmentController::class, 'placeHiddenTasks'])->whereNumber('enrolment');
        Route::get('/enrolments/{enrolment}/score-changes', [ScoreChangeController::class, 'index'])->whereNumber('enrolment');
        Route::get('/enrolments/{enrolment}/attendance', [AttendanceController::class, 'mine'])->whereNumber('enrolment');
        Route::put('/enrolments/{enrolment}/scores/{task}', [ScoreController::class, 'update'])->whereNumber(['enrolment', 'task']);
        Route::patch('/enrolments/{enrolment}/terms/{term}', [TermPlanController::class, 'update'])
            ->whereIn('term', Task::TERMS)
            ->whereNumber('enrolment');

        // Questions about a score (§5.10)
        Route::get('/enrolments/{enrolment}/questions', [ScoreQuestionController::class, 'index'])->whereNumber('enrolment');
        Route::post('/enrolments/{enrolment}/tasks/{task}/questions', [ScoreQuestionController::class, 'store'])
            ->middleware('throttle:question')
            ->whereNumber(['enrolment', 'task']);
    });
    Route::get('/score-question-files/{file}', [ScoreQuestionFileController::class, 'show'])
        ->whereNumber('file');

    // QA, test site only (§5.9): 404 in production and for accounts that aren't a QA tester's
    Route::middleware(EnsureQaTester::class)->prefix('qa/task')->name('qa.task.')->group(function () {
        Route::get('/', [QaTaskController::class, 'show'])->name('show');
        Route::post('/next', [QaTaskController::class, 'next'])->name('next');
        Route::post('/part', [QaTaskController::class, 'part'])->name('part');
        Route::post('/steps', [QaTaskController::class, 'steps'])->name('steps');
        Route::post('/done', [QaTaskController::class, 'done'])->name('done');
        Route::post('/skip', [QaTaskController::class, 'skip'])->name('skip');
    });

    // A class's final grades (§5.10): the moves themselves work on a finalized class
    Route::middleware('role:professor')->prefix('classes/{class}/grades')->whereNumber('class')->group(function () {
        Route::get('/', [GradeStatusController::class, 'show']);
        Route::post('/{term}/release', [GradeStatusController::class, 'release'])->whereIn('term', Task::TERMS);
        Route::post('/{term}/finalize', [GradeStatusController::class, 'finalize'])->whereIn('term', Task::TERMS);
        Route::post('/{term}/reopen', [GradeStatusController::class, 'reopen'])->whereIn('term', Task::TERMS);
    });

    // The questions a class's students sent (§5.10). GradeStatus refuses an answer once finalized
    Route::middleware('role:professor')->group(function () {
        Route::get('/classes/{class}/questions', [ClassQuestionController::class, 'index'])->whereNumber('class');
        Route::post('/score-questions/{question}/acknowledge', [ClassQuestionController::class, 'acknowledge'])->whereNumber('question');
        Route::post('/score-questions/{question}/reply', [ClassQuestionController::class, 'reply'])->whereNumber('question');
    });

    // Professors' classes, join codes, rosters, tasks and official scores (§5.6).
    // Every write is refused once the class's grades are finalized (grades.open),
    // and a change to a finalized term's tasks and sessions too.
    Route::middleware(['role:professor', 'grades.open'])->group(function () {
        Route::get('/classes', [ClassController::class, 'index']);
        Route::post('/classes', [ClassController::class, 'store'])->middleware('confirmed');
        Route::get('/classes/{class}', [ClassController::class, 'show'])->whereNumber('class');
        Route::patch('/classes/{class}', [ClassController::class, 'update'])->whereNumber('class');
        Route::delete('/classes/{class}', [ClassController::class, 'destroy'])->whereNumber('class');
        Route::post('/classes/{class}/join-code', [ClassController::class, 'newJoinCode'])
            ->middleware('confirmed')->whereNumber('class');
        Route::delete('/classes/{class}/join-code', [ClassController::class, 'turnOffJoinCode'])->whereNumber('class');
        Route::get('/classes/{class}/students', [RosterController::class, 'index'])->whereNumber('class');
        Route::delete('/classes/{class}/students/{student}', [RosterController::class, 'destroy'])->whereNumber(['class', 'student']);
        Route::get('/classes/{class}/former-students', [RosterController::class, 'former'])->whereNumber('class');
        Route::post('/classes/{class}/former-students/{student}/allow', [RosterController::class, 'allow'])->whereNumber(['class', 'student']);
        Route::get('/classes/{class}/invitations', [ClassInvitationController::class, 'index'])->whereNumber('class');
        Route::post('/classes/{class}/invitations', [ClassInvitationController::class, 'store'])
            ->middleware(['confirmed', 'throttle:invite'])->whereNumber('class');
        Route::delete('/classes/{class}/invitations', [ClassInvitationController::class, 'destroyAll'])->whereNumber('class');
        Route::delete('/classes/{class}/invitations/{invitation}', [ClassInvitationController::class, 'destroy'])->whereNumber(['class', 'invitation']);
        Route::post('/classes/{class}/tasks', [ClassTaskController::class, 'store'])->whereNumber('class');
        Route::patch('/tasks/{task}', [ClassTaskController::class, 'update'])->whereNumber('task');
        Route::delete('/tasks/{task}', [ClassTaskController::class, 'destroy'])->whereNumber('task');
        Route::put('/classes/{class}/official-scores', [OfficialScoreController::class, 'update'])->whereNumber('class');
        Route::put('/classes/{class}/record', [ClassRecordController::class, 'update'])->whereNumber('class');
        Route::get('/classes/{class}/score-changes', [OfficialScoreController::class, 'changes'])->whereNumber('class');
        Route::get('/classes/{class}/attendance', [AttendanceController::class, 'index'])->whereNumber('class');
        Route::post('/classes/{class}/sessions', [AttendanceController::class, 'storeSession'])->whereNumber('class');
        Route::delete('/class-sessions/{session}', [AttendanceController::class, 'destroySession'])->whereNumber('session');
        Route::put('/class-sessions/{session}/marks', [AttendanceController::class, 'saveMarks'])->whereNumber('session');
    });

    // Rules (§5.5)
    Route::middleware('role:student,professor')->group(function () {
        Route::get('/rules', [RuleController::class, 'index']);
        Route::post('/rules', [RuleController::class, 'store']);
        Route::get('/rules/{rule}', [RuleController::class, 'show'])->whereNumber('rule');
        Route::put('/rules/{rule}', [RuleController::class, 'update'])->whereNumber('rule');
        Route::delete('/rules/{rule}', [RuleController::class, 'destroy'])->whereNumber('rule');
        Route::post('/rules/{rule}/duplicate', [RuleController::class, 'duplicate'])->whereNumber('rule');
    });
});
