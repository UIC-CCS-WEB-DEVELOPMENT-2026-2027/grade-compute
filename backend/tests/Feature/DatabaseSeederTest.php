<?php

use App\Models\ComputationRule;
use App\Models\SchoolClass;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed();
    $this->student = User::where('email', 'ysa@student.edu')->firstOrFail();
    $this->professor = User::where('email', 'maria@faculty.edu')->firstOrFail();
    $this->admin = User::where('email', 'admin@compugrade.edu')->firstOrFail();
    $this->parent = User::where('email', 'parent@compugrade.edu')->firstOrFail();
});

test('the four demo accounts are active, with password123 and a profile', function () {
    expect(User::count())->toBe(4)
        ->and($this->student->role)->toBe('student')
        ->and($this->professor->role)->toBe('professor')
        ->and($this->admin->role)->toBe('admin')
        ->and($this->parent->role)->toBe('parent');

    foreach (User::with('profile')->get() as $user) {
        expect($user->status)->toBe('active')
            ->and(Hash::check('password123', $user->password))->toBeTrue()
            ->and($user->profile)->not->toBeNull()
            ->and($user->privacy_accepted_at)->toBeNull();
    }

    expect($this->student->profile->program_section)->toBe('BSIT-2A')
        ->and($this->student->profile->student_number)->toBe('2026-0004')
        ->and($this->parent->profile->parent_link_variant)->toBe('details');
});

test('the rule is a template, and the professor owns a copy of it', function () {
    $template = ComputationRule::whereNull('user_id')->where('rule_name', 'Standard IT Rule (70/30)')->sole();
    $copy = $this->professor->computationRules()->sole();

    expect($template->rule_name)->toBe('Standard IT Rule (70/30)')
        ->and($template->effective_multipliers)->toEqual(['AT' => 0.49, 'TLA' => 0.21, 'Exam' => 0.3])
        ->and($copy->rule_name)->toBe("Prof. Santos's IT Rule (70/30)")
        ->and($copy->copiedFrom->is($template))->toBeTrue()
        ->and($copy->criteria)->toEqual($template->criteria);
});

test('C101 is the professor class, with Ysa enrolled and her prelim tasks and scores', function () {
    $class = $this->professor->taughtClasses()->sole();
    $enrolment = $class->enrolments()->sole();

    expect($class->subject->subject_code)->toBe('IT101')
        ->and($class->subject->subject_name)->toBe('Computer Systems Servicing')
        ->and($class->program_section)->toBe('BSIT-2A')
        ->and($class->status)->toBe('verified')
        ->and($class->join_code)->toMatch('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/')
        ->and($class->computationRule->rule_name)->toBe("Prof. Santos's IT Rule (70/30)")
        ->and($enrolment->student->is($this->student))->toBeTrue()
        ->and($enrolment->desired_final_grade)->toBe('90.00');

    $classTasks = $class->tasks()->whereNull('enrolment_id')->orderBy('id')->get();
    expect($classTasks->pluck('title')->all())->toBe(['AT 1', 'TLA 1', 'Prelim Exam'])
        ->and($classTasks->pluck('criterion_key')->all())->toBe(['AT', 'TLA', 'Exam']);

    $at1 = $classTasks->firstWhere('title', 'AT 1')->scores()->sole();
    expect($at1->official_score)->toBe(18)
        ->and($at1->officialScorer->is($this->professor))->toBeTrue()
        ->and($at1->student_reported_score)->toBeNull();

    $custom = $enrolment->customTasks()->sole();
    expect($custom->title)->toBe('AT 2')
        ->and($custom->sequence_number)->toBeNull()
        ->and($custom->max_score)->toBe(50)
        ->and($custom->scores()->sole()->student_reported_score)->toBe(45);
});

test('REQ-1 points to Ysa\'s own GE101 class', function () {
    $request = VerificationRequest::sole();
    $class = $request->schoolClass;

    expect($request->requester->is($this->student))->toBeTrue()
        ->and($request->status)->toBe('pending')
        ->and($request->requested_professor_name)->toBe('Prof. John Doe')
        ->and($request->created_at->toDateTimeString())->toBe('2026-10-06 10:00:00')
        ->and($class->subject->subject_code)->toBe('GE101')
        ->and($class->professor_id)->toBeNull()
        ->and($class->status)->toBe('pending')
        ->and($class->program_section)->toBe('BSIT-2B')
        ->and($class->computationRule->user_id)->toBeNull()
        ->and($class->students->modelKeys())->toBe([$this->student->id])
        ->and(SchoolClass::count())->toBe(2);
});

test('the parent is linked to Ysa, and her guardian details match them', function () {
    $guardian = $this->student->guardians()->sole();
    $link = $this->parent->linksAsParent()->sole();

    expect($this->parent->linkedStudents->modelKeys())->toBe([$this->student->id])
        ->and($link->method)->toBe('details')
        ->and($link->decider->is($this->admin))->toBeTrue()
        ->and($guardian->name)->toBe($this->parent->name)
        ->and($guardian->email)->toBe($this->parent->email)
        ->and($guardian->relationship)->toBe($link->relationship);
});
