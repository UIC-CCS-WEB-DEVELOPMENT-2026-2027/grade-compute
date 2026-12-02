<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\ClassController as AdminClassController;
use App\Http\Controllers\Admin\ParentLinkController as AdminParentLinkController;
use App\Http\Controllers\Admin\SubjectController as AdminSubjectController;
use App\Http\Controllers\Admin\SummaryController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\VerificationRequestController as AdminVerificationRequestController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\CustomTaskController;
use App\Http\Controllers\EnrolmentController;
use App\Http\Controllers\GuardianController;
use App\Http\Controllers\JoinController;
use App\Http\Controllers\Parent\StudentEnrolmentController;
use App\Http\Controllers\ParentLinkCodeController;
use App\Http\Controllers\ParentLinkController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\Professor\AttendanceController;
use App\Http\Controllers\Professor\ClassController;
use App\Http\Controllers\Professor\ClassRecordController;
use App\Http\Controllers\Professor\ClassTaskController;
use App\Http\Controllers\Professor\OfficialScoreController;
use App\Http\Controllers\Professor\RosterController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePhotoController;
use App\Http\Controllers\QaTaskController;
use App\Http\Controllers\RuleController;
use App\Http\Controllers\ScoreChangeController;
use App\Http\Controllers\ScoreController;
use App\Http\Controllers\SemesterController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\TermPlanController;
use App\Http\Controllers\VerificationRequestController;
use App\Http\Middleware\EnsureQaTester;
use App\Models\Task;
use Illuminate\Support\Facades\Route;

// The API (spec/api.md §5). Every route here is under /api, behind the `api`
// middleware group: Sanctum's cookie sign-in and 60 requests a minute per user.

// Sign-in and account (§5.1)
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

// Signed in, with a usable account (spec/api.md §2). A pending professor or an
// account that must change its password can only reach the routes
// EnsureAccountIsUsable::ALWAYS_ALLOWED names.
Route::middleware(['auth:sanctum', 'account'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/user', [AuthController::class, 'show'])->name('user.show');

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
    Route::get('/user/export', [AccountController::class, 'export']);
    Route::delete('/user', [AccountController::class, 'destroy'])->middleware('role:student,parent');

    // Settings: guardian details and the student's side of parent links (§5.2, §5.7)
    Route::middleware('role:student')->group(function () {
        Route::get('/guardians', [GuardianController::class, 'index']);
        Route::post('/guardians', [GuardianController::class, 'store']);
        Route::patch('/guardians/{guardian}', [GuardianController::class, 'update']);
        Route::delete('/guardians/{guardian}', [GuardianController::class, 'destroy']);
        Route::post('/parent-link-codes', [ParentLinkCodeController::class, 'store']);
        Route::post('/parent-links/{parentLink}/allow', [ParentLinkController::class, 'allow']);
        Route::post('/parent-links/{parentLink}/decline', [ParentLinkController::class, 'decline']);
    });
    Route::post('/parent-links', [ParentLinkController::class, 'store'])
        ->middleware(['role:parent', 'throttle:parent-link']);
    Route::middleware('role:student,parent')->group(function () {
        Route::get('/parent-links', [ParentLinkController::class, 'index']);
        Route::delete('/parent-links/{parentLink}', [ParentLinkController::class, 'destroy']);
    });

    // The parent portal (§5.7)
    Route::get('/parent/students/{studentId}/enrolments', [StudentEnrolmentController::class, 'index'])
        ->middleware('role:parent')->whereNumber('studentId');

    // Subjects and enrolments (§5.1, §5.3)
    Route::get('/semesters/current', [SemesterController::class, 'current']);
    Route::middleware('role:student')->group(function () {
        Route::get('/enrolments', [EnrolmentController::class, 'index']);
        Route::post('/enrolments', [EnrolmentController::class, 'store']);
        Route::get('/enrolments/{enrolment}', [EnrolmentController::class, 'show']);
        Route::delete('/enrolments/{enrolment}', [EnrolmentController::class, 'destroy']);
        Route::get('/classes/join/{code}', [JoinController::class, 'preview'])->middleware('throttle:join');
        Route::post('/enrolments/join', [JoinController::class, 'join']);
        Route::post('/verification-requests/{verificationRequest}/accept-link', [VerificationRequestController::class, 'acceptLink']);
        Route::post('/verification-requests/{verificationRequest}/decline-link', [VerificationRequestController::class, 'declineLink']);

        // Tasks, scores, targets and the sandbox (§5.4)
        Route::patch('/enrolments/{enrolment}', [EnrolmentController::class, 'update']);
        Route::post('/enrolments/{enrolment}/tasks', [CustomTaskController::class, 'store']);
        Route::get('/enrolments/{enrolment}/score-changes', [ScoreChangeController::class, 'index']);
        Route::get('/enrolments/{enrolment}/attendance', [AttendanceController::class, 'mine']);
        Route::put('/enrolments/{enrolment}/scores/{task}', [ScoreController::class, 'update']);
        Route::patch('/enrolments/{enrolment}/terms/{term}', [TermPlanController::class, 'update'])
            ->whereIn('term', Task::TERMS);
    });

    // QA, test site only (§5.9): 404 in production and for accounts that aren't a QA tester's
    Route::middleware(EnsureQaTester::class)->prefix('qa/task')->name('qa.task.')->group(function () {
        Route::get('/', [QaTaskController::class, 'show'])->name('show');
        Route::post('/next', [QaTaskController::class, 'next'])->name('next');
        Route::post('/part', [QaTaskController::class, 'part'])->name('part');
        Route::post('/steps', [QaTaskController::class, 'steps'])->name('steps');
        Route::post('/done', [QaTaskController::class, 'done'])->name('done');
        Route::post('/skip', [QaTaskController::class, 'skip'])->name('skip');
    });

    // Professors' classes, join codes, rosters, tasks and official scores (§5.6)
    Route::middleware('role:professor')->group(function () {
        Route::get('/classes', [ClassController::class, 'index']);
        Route::post('/classes', [ClassController::class, 'store']);
        Route::get('/classes/{class}', [ClassController::class, 'show'])->whereNumber('class');
        Route::patch('/classes/{class}', [ClassController::class, 'update'])->whereNumber('class');
        Route::delete('/classes/{class}', [ClassController::class, 'destroy'])->whereNumber('class');
        Route::post('/classes/{class}/join-code', [ClassController::class, 'newJoinCode'])->whereNumber('class');
        Route::delete('/classes/{class}/join-code', [ClassController::class, 'turnOffJoinCode'])->whereNumber('class');
        Route::get('/classes/{class}/students', [RosterController::class, 'index'])->whereNumber('class');
        Route::post('/classes/{class}/students', [RosterController::class, 'store'])->whereNumber('class');
        Route::delete('/classes/{class}/students/{student}', [RosterController::class, 'destroy'])->whereNumber(['class', 'student']);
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

    // The administrator (§5.8): every action writes the activity log
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/summary', SummaryController::class);
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::get('/users/{user}', [AdminUserController::class, 'show'])->whereNumber('user');
        Route::patch('/users/{user}', [AdminUserController::class, 'update'])->whereNumber('user');
        Route::put('/users/{user}/temporary-password', [AdminUserController::class, 'temporaryPassword'])->whereNumber('user');
        Route::post('/users/{user}/approve', [AdminUserController::class, 'approve'])->whereNumber('user');
        Route::post('/users/{user}/reject', [AdminUserController::class, 'reject'])->whereNumber('user');
        Route::get('/verification-requests', [AdminVerificationRequestController::class, 'index']);
        Route::post('/verification-requests/{verificationRequest}/propose-link', [AdminVerificationRequestController::class, 'proposeLink'])
            ->whereNumber('verificationRequest');
        Route::post('/verification-requests/{verificationRequest}/reject', [AdminVerificationRequestController::class, 'reject'])
            ->whereNumber('verificationRequest');
        Route::get('/classes', [AdminClassController::class, 'index']);
        Route::get('/classes/{class}', [AdminClassController::class, 'show'])->whereNumber('class');
        Route::get('/subjects', [AdminSubjectController::class, 'index']);
        Route::patch('/subjects/{subject}', [AdminSubjectController::class, 'update'])->whereNumber('subject');
        Route::get('/parent-links', [AdminParentLinkController::class, 'index']);
        Route::post('/parent-links/{parentLink}/approve', [AdminParentLinkController::class, 'approve'])->whereNumber('parentLink');
        Route::post('/parent-links/{parentLink}/reject', [AdminParentLinkController::class, 'reject'])->whereNumber('parentLink');
        Route::delete('/parent-links/{parentLink}', [AdminParentLinkController::class, 'destroy'])->whereNumber('parentLink');
        Route::get('/audit-logs', [AuditLogController::class, 'index']);
    });

    // Rules (§5.5)
    Route::middleware('role:student,professor')->group(function () {
        Route::get('/rules', [RuleController::class, 'index']);
        Route::post('/rules', [RuleController::class, 'store']);
        Route::get('/rules/{rule}', [RuleController::class, 'show']);
        Route::put('/rules/{rule}', [RuleController::class, 'update']);
        Route::delete('/rules/{rule}', [RuleController::class, 'destroy']);
        Route::post('/rules/{rule}/duplicate', [RuleController::class, 'duplicate']);
    });
});
