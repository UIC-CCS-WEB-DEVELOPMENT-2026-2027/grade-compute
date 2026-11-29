<?php

use App\Models\AuditLog;
use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\ParentLink;
use App\Models\ParentLinkCode;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\StudentGuardian;
use App\Models\Subject;
use App\Models\User;
use App\Models\VerificationRequest;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

test('the password is stored as a hash, never as plain text', function () {
    $user = User::factory()->create(['password' => 'password123']);

    expect($user->fresh()->getRawOriginal('password'))->not->toBe('password123')
        ->and(Hash::check('password123', $user->fresh()->password))->toBeTrue();
});

test('the email is stored in lowercase', function () {
    $user = User::factory()->create(['email' => 'Ysa@Student.EDU']);

    expect($user->fresh()->email)->toBe('ysa@student.edu');
});

test('the account columns are cast', function () {
    $user = User::factory()->create([
        'deactivated_at' => '2026-11-01 08:00:00',
        'privacy_accepted_at' => '2026-11-02 09:30:00',
        'privacy_notice_version' => '2026-11',
    ])->fresh();

    expect($user->deactivated_at)->toBeInstanceOf(CarbonInterface::class)
        ->and($user->deactivated_at->toDateTimeString())->toBe('2026-11-01 08:00:00')
        ->and($user->privacy_accepted_at)->toBeInstanceOf(CarbonInterface::class)
        ->and($user->privacy_notice_version)->toBe('2026-11')
        ->and($user->must_change_password)->toBeFalse();
});

test('the password and remember token are hidden', function () {
    $user = User::factory()->create();

    expect($user->toArray())->not->toHaveKeys(['password', 'remember_token']);
});

test('every role and status can be saved', function () {
    foreach (User::ROLES as $role) {
        foreach (User::STATUSES as $status) {
            $user = User::factory()->create(['role' => $role, 'status' => $status])->fresh();

            expect($user->role)->toBe($role)->and($user->status)->toBe($status);
        }
    }
});

test('a role outside the list is refused', function () {
    expect(fn () => User::factory()->create(['role' => 'registrar']))
        ->toThrow(QueryException::class);
});

test('the email is unique', function () {
    User::factory()->create(['email' => 'ysa@student.edu']);

    expect(fn () => User::factory()->create(['email' => 'YSA@student.edu']))
        ->toThrow(QueryException::class);
});

test('a student has a profile, rules, subjects, classes, enrolments and requests', function () {
    $student = User::factory()->create();
    $profile = Profile::factory()->for($student)->create();
    $rule = ComputationRule::factory()->for($student, 'owner')->create();
    $subject = Subject::factory()->create(['created_by' => $student->id]);
    $class = SchoolClass::factory()->create([
        'subject_id' => $subject->id,
        'created_by' => $student->id,
        'computation_rule_id' => $rule->id,
    ]);
    $enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id,
        'student_id' => $student->id,
    ]);
    $request = VerificationRequest::factory()->create(['school_class_id' => $class->id]);

    expect($student->profile->is($profile))->toBeTrue()
        ->and($student->computationRules->modelKeys())->toBe([$rule->id])
        ->and($student->createdSubjects->modelKeys())->toBe([$subject->id])
        ->and($student->createdClasses->modelKeys())->toBe([$class->id])
        ->and($student->taughtClasses)->toBeEmpty()
        ->and($student->enrolments->modelKeys())->toBe([$enrolment->id])
        ->and($student->verificationRequests->modelKeys())->toBe([$request->id]);
});

test('a professor has the classes they teach', function () {
    $professor = User::factory()->professor()->create();
    $class = SchoolClass::factory()->forProfessor($professor)->create();

    expect($professor->taughtClasses->modelKeys())->toBe([$class->id])
        ->and($professor->createdClasses->modelKeys())->toBe([$class->id]);
});

test('parents and students see each other only through approved links', function () {
    $parent = User::factory()->parent()->create();
    $student = User::factory()->create();
    $waiting = User::factory()->create();
    ParentLink::factory()->approved()->create([
        'parent_id' => $parent->id,
        'student_id' => $student->id,
        'relationship' => 'Mother',
    ]);
    ParentLink::factory()->create([
        'parent_id' => $parent->id,
        'student_id' => $waiting->id,
        'method' => 'details',
        'status' => 'waiting_for_student',
    ]);

    expect($parent->linksAsParent)->toHaveCount(2)
        ->and($parent->linkedStudents->modelKeys())->toBe([$student->id])
        ->and($parent->linkedStudents->first()->pivot->relationship)->toBe('Mother')
        ->and($student->linksAsStudent)->toHaveCount(1)
        ->and($student->linkedParents->modelKeys())->toBe([$parent->id])
        ->and($waiting->linksAsStudent)->toHaveCount(1)
        ->and($waiting->linkedParents)->toBeEmpty();
});

test('a student has guardian details and at most one link code', function () {
    $student = User::factory()->create();
    $guardians = StudentGuardian::factory()->count(2)->create(['student_id' => $student->id]);
    $code = ParentLinkCode::factory()->create(['student_id' => $student->id]);

    expect($student->guardians->modelKeys())->toBe($guardians->modelKeys())
        ->and($student->parentLinkCode->is($code))->toBeTrue();
});

test('an administrator has their activity log entries', function () {
    $admin = User::factory()->admin()->create();
    $entry = AuditLog::factory()->create(['user_id' => $admin->id]);

    expect($admin->auditLogs->modelKeys())->toBe([$entry->id]);
});
