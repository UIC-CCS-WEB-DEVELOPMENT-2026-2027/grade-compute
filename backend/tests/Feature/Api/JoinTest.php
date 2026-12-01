<?php

// Joining a professor's class with its code, and linking a student-made subject
// to it (spec/api.md §5.3, spec/roles/professor.md §6, spec/roles/admin.md §5).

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

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->travelTo(now()->setTimezone('Asia/Manila')->setDate(2026, 11, 30)->setTime(10, 0));
    $this->student = User::factory()->create();
    $this->subject = Subject::factory()->create(['subject_code' => 'IT101', 'subject_name' => 'Computer Systems']);

    $professor = User::factory()->professor()->create(['name' => 'Prof. Maria Santos']);
    $rule = ComputationRule::factory()->create([
        'user_id' => $professor->id,
        'rule_name' => 'Standard IT Rule',
        'criteria' => [
            ['id' => 'AT', 'name' => 'AT', 'weight' => 0.7, 'children' => []],
            ['id' => 'Exam', 'name' => 'Exam', 'weight' => 0.3, 'children' => []],
        ],
        'effective_multipliers' => ['AT' => 0.7, 'Exam' => 0.3],
    ]);
    $this->class = SchoolClass::factory()->create([
        'subject_id' => $this->subject->id,
        'professor_id' => $professor->id,
        'professor_name' => null,
        'created_by' => $professor->id,
        'computation_rule_id' => $rule->id,
        'status' => 'verified',
        'join_code' => 'ABCD2345',
    ]);
    $this->classTask = Task::factory()->create([
        'school_class_id' => $this->class->id, 'criterion_key' => 'AT', 'title' => 'AT 1',
    ]);
});

/**
 * The student's own subject with the same code this semester: two tasks (one
 * under a criterion the professor's rule lacks), a self-reported score, a term
 * plan with a draft score, and a verification request.
 */
function ownSubject(User $student, Subject $subject): Enrolment
{
    $rule = ComputationRule::factory()->create(['user_id' => $student->id, 'rule_name' => 'My rule']);
    $class = SchoolClass::factory()->create([
        'subject_id' => $subject->id,
        'created_by' => $student->id,
        'computation_rule_id' => $rule->id,
    ]);
    $enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id, 'student_id' => $student->id, 'desired_final_grade' => 88,
    ]);
    $quiz = Task::factory()->create([
        'school_class_id' => $class->id, 'enrolment_id' => $enrolment->id, 'criterion_key' => 'AT',
        'title' => 'My quiz', 'created_by' => $student->id,
    ]);
    Task::factory()->create([
        'school_class_id' => $class->id, 'enrolment_id' => $enrolment->id, 'criterion_key' => 'Lab',
        'title' => 'My lab', 'created_by' => $student->id,
    ]);
    Score::factory()->create([
        'task_id' => $quiz->id, 'enrolment_id' => $enrolment->id, 'student_reported_score' => 17,
    ]);
    TermPlan::factory()->create([
        'enrolment_id' => $enrolment->id, 'term' => 'prelim', 'desired_final_grade' => 85,
        'criteria' => ['AT' => ['upcoming' => 2, 'expected' => null], 'Lab' => ['upcoming' => 1, 'expected' => 80]],
        'draft_scores' => [(string) $quiz->id => '19'],
    ]);
    VerificationRequest::factory()->create(['school_class_id' => $class->id]);

    return $enrolment;
}

describe('GET /api/classes/join/{code}', function () {
    it('shows the class a code opens, in any case', function () {
        $this->actingAs($this->student)->getJson('/api/classes/join/abcd2345')
            ->assertOk()
            ->assertJsonPath('data.classId', $this->class->id)
            ->assertJsonPath('data.subjectCode', 'IT101')
            ->assertJsonPath('data.professorName', 'Prof. Maria Santos')
            ->assertJsonPath('data.ruleName', 'Standard IT Rule')
            ->assertJsonPath('data.linksEnrolmentId', null)
            ->assertJsonPath('data.linkChanges', null);
    });

    it('says what linking the student\'s own same-code subject would change', function () {
        $own = ownSubject($this->student, $this->subject);

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertOk()
            ->assertJsonPath('data.linksEnrolmentId', $own->id)
            ->assertJsonPath('data.linkChanges', [
                'ruleFrom' => 'My rule',
                'ruleTo' => 'Standard IT Rule',
                'tasksKept' => 2,
                'tasksNotCounted' => 1,
                'draftScoresDropped' => true,
            ]);
    });

    it('answers 404 for a code no professor\'s class has', function () {
        $this->actingAs($this->student)->getJson('/api/classes/join/ZZZZ9999')
            ->assertNotFound()
            ->assertJsonPath('message', "This code isn't valid. Ask your professor for a new one.");
    });

    it('answers 409 when the student is already in the class', function () {
        Enrolment::factory()->create(['school_class_id' => $this->class->id, 'student_id' => $this->student->id]);

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')
            ->assertConflict()
            ->assertJsonPath('message', "You're already in this class.");
    });

    it('allows 5 codes a minute', function () {
        foreach (range(1, 5) as $n) {
            $this->actingAs($this->student)->getJson('/api/classes/join/ZZZZ999'.$n)->assertNotFound();
        }

        $this->actingAs($this->student)->getJson('/api/classes/join/ABCD2345')->assertTooManyRequests();
    });
});

describe('POST /api/enrolments/join', function () {
    it('enrols the student in the class', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertCreated()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.class.isProfessorsClass', true)
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 90)
            ->assertJsonPath('data.grades.prelim.AT.0.title', 'AT 1');
    });

    it('asks to confirm the link when the student has the same subject', function (?int $offset) {
        $own = ownSubject($this->student, $this->subject);
        $body = ['joinCode' => 'ABCD2345'];
        if ($offset !== null) {
            $body['linkEnrolmentId'] = $own->id + $offset;
        }

        $this->actingAs($this->student)->postJson('/api/enrolments/join', $body)
            ->assertUnprocessable()
            ->assertJsonPath('errors.linkEnrolmentId.0', 'Confirm the link to join this class.');
        expect(Enrolment::find($own->id))->not->toBeNull();
    })->with(['no confirmation' => null, 'another subject\'s id' => 1000]);

    it('links the student\'s own subject: its tasks, scores, targets and plans move over', function () {
        $own = ownSubject($this->student, $this->subject);
        $ownClassId = $own->school_class_id;

        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id])
            ->assertCreated()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.targetGradeSandbox.desiredFinalGrade', 88)
            ->assertJsonPath('data.targetGradeSandbox.terms.prelim.desiredFinalGrade', 85)
            ->assertJsonPath('data.targetGradeSandbox.terms.prelim.criteria', ['AT' => ['upcoming' => 2, 'expected' => null]])
            ->assertJsonMissingPath('data.targetGradeSandbox.terms.prelim.draftScores')
            ->assertJsonPath('data.grades.prelim.AT.0.title', 'AT 1')
            ->assertJsonPath('data.grades.prelim.AT.0.isCustomTask', false)
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz')
            ->assertJsonPath('data.grades.prelim.AT.1.isCustomTask', true)
            ->assertJsonPath('data.grades.prelim.AT.1.studentReportedScore', 17)
            ->assertJsonPath('data.grades.prelim.Lab.0.title', 'My lab')
            ->assertJsonPath('data.verificationRequest.status', 'linked');

        expect(SchoolClass::find($ownClassId))->toBeNull()
            ->and(Enrolment::find($own->id))->toBeNull()
            ->and(Task::where('enrolment_id', '!=', null)->pluck('school_class_id')->unique()->all())
            ->toBe([$this->class->id]);
    });

    it('answers 404 and 409 as the preview does', function () {
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'NOPE1234'])
            ->assertNotFound();

        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])->assertCreated();
        $this->actingAs($this->student)->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertConflict();
    });

    it('is for students only', function () {
        $this->actingAs(User::factory()->parent()->create())
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertForbidden();
    });
});

describe('a link an administrator proposed', function () {
    beforeEach(function () {
        $this->own = ownSubject($this->student, $this->subject);
        $this->request = VerificationRequest::where('school_class_id', $this->own->school_class_id)->sole();
        $this->request->update(['status' => 'link_proposed', 'proposed_class_id' => $this->class->id]);
    });

    it('is linked when the student accepts', function () {
        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertOk()
            ->assertJsonPath('data.class.id', $this->class->id)
            ->assertJsonPath('data.grades.prelim.AT.1.title', 'My quiz')
            ->assertJsonPath('data.verificationRequest.status', 'linked');

        expect($this->request->fresh()->school_class_id)->toBe($this->class->id)
            ->and(Enrolment::find($this->own->id))->toBeNull();
    });

    it('goes back to the waiting list when the student declines', function () {
        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/decline-link")
            ->assertOk()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.proposedClassId', null);

        expect(Enrolment::find($this->own->id))->not->toBeNull();
    });

    it('answers 409 when no link is proposed', function () {
        $this->request->update(['status' => 'pending', 'proposed_class_id' => null]);

        $this->actingAs($this->student)
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertConflict()
            ->assertJsonPath('message', 'This link is no longer waiting for your answer.');
    });

    it('hides another student\'s request as 404', function () {
        $this->actingAs(User::factory()->create())
            ->postJson("/api/verification-requests/{$this->request->id}/accept-link")
            ->assertNotFound();
        expect($this->request->fresh()->status)->toBe('link_proposed');
    });
});

describe('after a link, each enrolment shows only its own request', function () {
    beforeEach(function () {
        $own = ownSubject($this->student, $this->subject);
        $this->actingAs($this->student)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $own->id])
            ->assertCreated();
        $this->classmate = User::factory()->create();
        $this->actingAs($this->classmate)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345'])
            ->assertCreated();
    });

    it('gives a classmate who joined with the code no request', function () {
        $this->actingAs($this->classmate)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest', null);
        $enrolment = Enrolment::where('student_id', $this->classmate->id)->sole();
        $this->actingAs($this->classmate)->getJson("/api/enrolments/{$enrolment->id}")
            ->assertOk()
            ->assertJsonPath('data.verificationRequest', null);
    });

    it('keeps the linked student\'s own request', function () {
        $request = VerificationRequest::where('requested_by', $this->student->id)->sole();
        $this->actingAs($this->student)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest.id', $request->id)
            ->assertJsonPath('data.0.verificationRequest.status', 'linked');
    });

    it('gives each of two linked students their own request', function () {
        $second = User::factory()->create();
        $theirs = ownSubject($second, $this->subject);
        $this->actingAs($second)
            ->postJson('/api/enrolments/join', ['joinCode' => 'ABCD2345', 'linkEnrolmentId' => $theirs->id])
            ->assertCreated();
        $request = VerificationRequest::where('requested_by', $second->id)->sole();

        $this->actingAs($second)->getJson('/api/enrolments')
            ->assertOk()
            ->assertJsonPath('data.0.verificationRequest.id', $request->id);
    });
});
