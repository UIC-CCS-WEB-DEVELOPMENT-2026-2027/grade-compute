<?php

// The current semester and a student's subjects: list, one record, Add subject and
// Remove subject (spec/api.md §5.1, §5.3; F2 to F5).

use App\Models\ComputationRule;
use App\Models\Enrolment;
use App\Models\SchoolClass;
use App\Models\Score;
use App\Models\Subject;
use App\Models\Task;
use App\Models\TermPlan;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    // 30 November 2026 in Manila: the first semester of 2026-2027.
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->student = User::factory()->create();
    $this->template = ComputationRule::factory()->template()->create();
});

/** A professor's class in the given semester, with the student enrolled. */
function professorsClassFor(User $student, array $class = []): Enrolment
{
    $professor = User::factory()->professor()->create(['name' => 'Prof. Maria Santos']);
    $rule = ComputationRule::factory()->create(['user_id' => $professor->id]);
    $schoolClass = SchoolClass::factory()->create(array_merge([
        'professor_id' => $professor->id,
        'professor_name' => null,
        'created_by' => $professor->id,
        'computation_rule_id' => $rule->id,
        'status' => 'verified',
        'semester' => 'first',
        'academic_year' => '2026-2027',
    ], $class));

    return Enrolment::factory()->create([
        'school_class_id' => $schoolClass->id,
        'student_id' => $student->id,
        'desired_final_grade' => 90,
    ]);
}

describe('GET /api/semesters/current', function () {
    it('works out the semester in Manila time', function (string $utc, string $semester, string $year) {
        $this->travelTo(Carbon::parse($utc, 'UTC'));

        $this->actingAs($this->student)->getJson('/api/semesters/current')
            ->assertOk()
            ->assertExactJson(['data' => ['semester' => $semester, 'academicYear' => $year]]);
    })->with([
        'November' => ['2026-11-30T02:00:00', 'first', '2026-2027'],
        'January' => ['2027-01-15T02:00:00', 'second', '2026-2027'],
        'June' => ['2027-06-10T02:00:00', 'summer', '2026-2027'],
        '1 August in Manila, still 31 July in UTC' => ['2027-07-31T17:00:00', 'first', '2027-2028'],
    ]);
});

describe('GET /api/enrolments', function () {
    it('returns the current semester\'s subjects as records the grade maths reads', function () {
        $enrolment = professorsClassFor($this->student);
        $class = $enrolment->schoolClass;
        $classTask = Task::factory()->create([
            'school_class_id' => $class->id, 'term' => 'prelim', 'criterion_key' => 'classwork',
            'title' => 'AT 1', 'max_score' => 20, 'sequence_number' => 1,
        ]);
        Score::factory()->create([
            'task_id' => $classTask->id, 'enrolment_id' => $enrolment->id,
            'official_score' => 18, 'official_scored_at' => now(),
        ]);
        $custom = Task::factory()->create([
            'school_class_id' => $class->id, 'enrolment_id' => $enrolment->id, 'term' => 'prelim',
            'criterion_key' => 'classwork', 'title' => 'My quiz', 'sequence_number' => null,
            'max_score' => 50, 'created_by' => $this->student->id,
        ]);
        Score::factory()->create([
            'task_id' => $custom->id, 'enrolment_id' => $enrolment->id,
            'student_reported_score' => 45, 'student_scored_at' => now(),
        ]);
        TermPlan::factory()->create([
            'enrolment_id' => $enrolment->id, 'term' => 'prelim',
            'sandbox_desired_final_grade' => 92, 'criteria' => ['classwork' => ['upcoming' => 2, 'expected' => null]],
        ]);
        // Another student's custom task in the same class stays out of this record.
        $classmate = Enrolment::factory()->create(['school_class_id' => $class->id]);
        Task::factory()->create([
            'school_class_id' => $class->id, 'enrolment_id' => $classmate->id, 'title' => 'Theirs',
            'created_by' => $classmate->student_id,
        ]);
        // Neither another semester's subject nor another student's.
        professorsClassFor($this->student, ['semester' => 'second', 'academic_year' => '2025-2026']);
        professorsClassFor(User::factory()->create());

        $response = $this->actingAs($this->student)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $enrolment->id)
            ->assertJsonPath('data.0.class.professorName', 'Prof. Maria Santos')
            ->assertJsonPath('data.0.class.isProfessorsClass', true)
            ->assertJsonPath('data.0.class.semester', 'first')
            ->assertJsonPath('data.0.rule.id', $class->computation_rule_id)
            ->assertJsonPath('data.0.targetGradeSandbox.desiredFinalGrade', 90)
            ->assertJsonPath('data.0.targetGradeSandbox.terms.prelim.sandboxDesiredFinalGrade', 92)
            ->assertJsonPath('data.0.targetGradeSandbox.terms.prelim.criteria.classwork.upcoming', 2)
            ->assertJsonPath('data.0.grades.prelim.classwork.0.title', 'AT 1')
            ->assertJsonPath('data.0.grades.prelim.classwork.0.officialScore', 18)
            ->assertJsonPath('data.0.grades.prelim.classwork.0.isCustomTask', false)
            ->assertJsonPath('data.0.grades.prelim.classwork.1.title', 'My quiz')
            ->assertJsonPath('data.0.grades.prelim.classwork.1.studentReportedScore', 45)
            ->assertJsonPath('data.0.grades.prelim.classwork.1.isCustomTask', true)
            ->assertJsonPath('data.0.verificationRequest', null);

        expect($response->getContent())->not->toContain('Theirs');
    });

    it('lists another semester when asked', function () {
        $old = professorsClassFor($this->student, ['semester' => 'second', 'academic_year' => '2025-2026']);

        $this->actingAs($this->student)->getJson('/api/enrolments?semester=second&academicYear=2025-2026')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $old->id);
    });

    it('loads several records without lazy loading', function () {
        professorsClassFor($this->student);
        professorsClassFor($this->student);

        $this->actingAs($this->student)->getJson('/api/enrolments')->assertOk()->assertJsonCount(2, 'data');
    });

    it('checks the semester it\'s asked for', function () {
        $this->actingAs($this->student)->getJson('/api/enrolments?semester=autumn&academicYear=2026')
            ->assertUnprocessable()
            ->assertJsonPath('errors.semester.0', 'Choose first, second or summer.')
            ->assertJsonPath('errors.academicYear.0', 'Write the academic year as 2026-2027.');
    });

    it('is for students only', function (string $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))->getJson('/api/enrolments')
            ->assertForbidden();
    })->with(['professor', 'admin', 'parent']);
});

describe('GET /api/enrolments/{id}', function () {
    it('returns the student\'s own record, and 404 for anyone else\'s', function () {
        $mine = professorsClassFor($this->student);
        $theirs = professorsClassFor(User::factory()->create());

        $this->actingAs($this->student)->getJson("/api/enrolments/{$mine->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $mine->id);
        $this->actingAs($this->student)->getJson("/api/enrolments/{$theirs->id}")->assertNotFound();
        $this->actingAs($this->student)->getJson('/api/enrolments/999999')->assertNotFound();
    });
});

describe('POST /api/enrolments (Add subject)', function () {
    function newSubject(array $overrides = []): array
    {
        return array_merge([
            'subjectCode' => ' it102 ',
            'subjectName' => 'Data Structures',
            'professorName' => 'Prof. John Doe',
            'programSection' => 'BSIT-2A',
            'computationRuleId' => test()->template->id,
        ], $overrides);
    }

    it('makes a pending class this semester, its enrolment and a verification request', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject())
            ->assertCreated()
            ->assertJsonPath('data.class.subjectCode', 'IT102')
            ->assertJsonPath('data.class.subjectName', 'Data Structures')
            ->assertJsonPath('data.class.professorName', 'Prof. John Doe')
            ->assertJsonPath('data.class.isProfessorsClass', false)
            ->assertJsonPath('data.class.semester', 'first')
            ->assertJsonPath('data.class.academicYear', '2026-2027')
            ->assertJsonPath('data.class.units', 3)
            ->assertJsonPath('data.class.status', 'pending')
            ->assertJsonPath('data.verificationRequest.status', 'pending')
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 90)
            ->assertJsonPath('data.grades.prelim', []);

        $class = SchoolClass::sole();
        expect($class->created_by)->toBe($this->student->id)
            ->and($class->professor_id)->toBeNull()
            ->and(VerificationRequest::sole()->requested_by)->toBe($this->student->id)
            ->and(Subject::sole()->created_by)->toBe($this->student->id);
    });

    it('reuses a subject with the same code and name, ignoring case', function () {
        $subject = Subject::factory()->create(['subject_code' => 'IT102', 'subject_name' => 'Data Structures']);

        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['subjectName' => 'data structures']))
            ->assertCreated();

        expect(Subject::count())->toBe(1)
            ->and(SchoolClass::sole()->subject_id)->toBe($subject->id);
    });

    it('refuses a second subject with the same code this semester, but allows a retake', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject())->assertCreated();

        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['subjectName' => 'Other']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.subjectCode.0', 'You already have a subject with that code this semester.');

        $this->travelTo(now()->addMonths(2));
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject())->assertCreated();
    });

    it('lets another student add the same subject', function () {
        $this->actingAs(User::factory()->create())->postJson('/api/enrolments', newSubject())->assertCreated();

        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject())->assertCreated();
    });

    it('takes only a rule the student can use', function () {
        $theirs = ComputationRule::factory()->create();
        $mine = ComputationRule::factory()->create(['user_id' => $this->student->id]);

        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['computationRuleId' => $theirs->id]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.computationRuleId.0', 'Choose a grading rule for this subject.');
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['computationRuleId' => 999999]))
            ->assertUnprocessable();
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['computationRuleId' => $mine->id]))
            ->assertCreated();
    });

    it('uses the Add subject form\'s messages', function (string $field, string $message) {
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject([$field => '']))
            ->assertUnprocessable()
            ->assertJsonPath("errors.$field.0", $message);
    })->with([
        ['subjectCode', 'Please enter your subject code.'],
        ['subjectName', 'Please enter your subject name.'],
        ['professorName', 'Please enter your professor.'],
        ['programSection', 'Please enter your program / section.'],
        ['computationRuleId', 'Please choose a grading rule.'],
    ]);

    it('checks the columns\' lengths', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments', newSubject(['subjectCode' => str_repeat('A', 21)]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.subjectCode.0', 'Use 20 characters or fewer.');
    });
});

describe('DELETE /api/enrolments/{id} (Remove subject)', function () {
    it('removes a student-made class with its request and tasks', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments', [
            'subjectCode' => 'IT102', 'subjectName' => 'Data Structures', 'professorName' => 'Prof. Doe',
            'programSection' => 'BSIT-2A', 'computationRuleId' => $this->template->id,
        ]);
        $enrolment = Enrolment::sole();
        Task::factory()->create([
            'school_class_id' => $enrolment->school_class_id, 'enrolment_id' => $enrolment->id,
            'created_by' => $this->student->id,
        ]);

        $this->actingAs($this->student)->deleteJson("/api/enrolments/{$enrolment->id}")->assertNoContent();

        expect(SchoolClass::count())->toBe(0)
            ->and(VerificationRequest::count())->toBe(0)
            ->and(Task::count())->toBe(0)
            ->and(Subject::count())->toBe(1);
    });

    it('leaves a professor\'s class and its other students', function () {
        $enrolment = professorsClassFor($this->student);
        $classmate = Enrolment::factory()->create(['school_class_id' => $enrolment->school_class_id]);

        $this->actingAs($this->student)->deleteJson("/api/enrolments/{$enrolment->id}")->assertNoContent();

        expect(Enrolment::find($enrolment->id))->toBeNull()
            ->and(SchoolClass::find($enrolment->school_class_id))->not->toBeNull()
            ->and(Enrolment::find($classmate->id))->not->toBeNull();
    });

    it('hides another student\'s subject as 404', function () {
        $theirs = professorsClassFor(User::factory()->create());

        $this->actingAs($this->student)->deleteJson("/api/enrolments/{$theirs->id}")->assertNotFound();
        expect(Enrolment::find($theirs->id))->not->toBeNull();
    });
});
