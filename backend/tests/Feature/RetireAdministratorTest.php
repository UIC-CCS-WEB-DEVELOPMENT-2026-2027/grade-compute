<?php

// The migration that takes the administrator role out of the data (T-JM-117,
// spec/data-model.md §5). Each test undoes its column changes, puts in rows as they
// were before it, and runs it again. The old rows go in with DB::table(), because the
// models no longer allow their values.

use App\Models\SchoolClass;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

const RETIRED_LINK_NOTE = 'The school approval step was removed. Ask the student for a new link.';

beforeEach(function () {
    $files = glob(database_path('migrations/*_retire_the_administrator_role.php'));
    $this->migration = require $files[0];
    $this->migration->down();
});

function oldAccount(string $role, string $status = 'active'): int
{
    $id = User::factory()->create()->id;
    DB::table('users')->where('id', $id)->update(['role' => $role, 'status' => $status]);

    return $id;
}

function oldLink(string $status, ?int $decidedBy = null, ?string $note = null): int
{
    return DB::table('parent_links')->insertGetId([
        'parent_id' => oldAccount('parent'), 'student_id' => oldAccount('student'),
        'relationship' => 'Mother', 'method' => 'code', 'status' => $status,
        'note' => $note, 'decided_by' => $decidedBy,
    ]);
}

/** A verification request with the student-made class it is for: [request id, class id]. */
function oldRequest(string $status, string $classStatus = 'pending', ?int $decidedBy = null): array
{
    $class = SchoolClass::factory()->create();
    DB::table('school_classes')->where('id', $class->id)->update(['status' => $classStatus]);
    $id = DB::table('verification_requests')->insertGetId([
        'school_class_id' => $class->id, 'requested_by' => $class->created_by,
        'status' => $status, 'decided_by' => $decidedBy,
    ]);

    return [$id, $class->id];
}

function rowOf(string $table, int $id): ?object
{
    return DB::table($table)->find($id);
}

it('makes a waiting professor active, and leaves a deactivated one', function () {
    $waiting = oldAccount('professor', 'pending');
    $deactivated = oldAccount('professor', 'deactivated');

    $this->migration->up();

    expect(rowOf('users', $waiting)->status)->toBe('active')
        ->and(rowOf('users', $deactivated)->status)->toBe('deactivated');
});

it('turns every waiting parent link to rejected, with the note', function (string $status) {
    $link = oldLink($status);

    $this->migration->up();

    expect(rowOf('parent_links', $link))
        ->status->toBe('rejected')
        ->note->toBe(RETIRED_LINK_NOTE);
})->with(['pending', 'waiting_for_student']);

it('leaves the links already decided', function () {
    $approved = oldLink('approved');
    $rejected = oldLink('rejected', note: 'Not the guardian on file.');

    $this->migration->up();

    expect(rowOf('parent_links', $approved))->status->toBe('approved')->note->toBeNull()
        ->and(rowOf('parent_links', $rejected))->status->toBe('rejected')->note->toBe('Not the guardian on file.');
});

it('closes the open requests and leaves the decided ones', function () {
    [$pending] = oldRequest('pending');
    [$proposed] = oldRequest('link_proposed');
    [$linked] = oldRequest('linked', 'verified');
    [$rejected] = oldRequest('rejected', 'rejected');

    $this->migration->up();

    expect(rowOf('verification_requests', $pending))->status->toBe('pending')->closed_at->not->toBeNull()
        ->and(rowOf('verification_requests', $proposed))->status->toBe('link_proposed')->closed_at->not->toBeNull()
        ->and(rowOf('verification_requests', $linked))->status->toBe('linked')->closed_at->toBeNull()
        ->and(rowOf('verification_requests', $rejected))->status->toBe('rejected')->closed_at->toBeNull();
});

it('makes a rejected subject the student\'s own again', function () {
    [, $rejected] = oldRequest('rejected', 'rejected');
    $professors = SchoolClass::factory()->forProfessor()->create();

    $this->migration->up();

    expect(rowOf('school_classes', $rejected)->status)->toBe('pending')
        ->and(rowOf('school_classes', $professors->id)->status)->toBe('verified');
});

it('deletes the administrators and their sessions, and keeps what they decided', function () {
    $admin = oldAccount('admin');
    $waiting = oldAccount('admin', 'deactivated');
    $student = oldAccount('student');
    foreach ([$admin, $student] as $id) {
        DB::table('sessions')->insert([
            'id' => "session-$id", 'user_id' => $id, 'payload' => '', 'last_activity' => now()->getTimestamp(),
        ]);
    }
    $log = DB::table('audit_logs')->insertGetId([
        'user_id' => $admin, 'source' => 'admin', 'action' => 'professor.approved',
        'subject_type' => 'user', 'subject_id' => $student, 'summary' => 'Approved.',
    ]);
    $link = oldLink('approved', $admin);
    [$request] = oldRequest('linked', 'verified', $admin);

    $this->migration->up();

    expect(rowOf('users', $admin))->toBeNull()
        ->and(rowOf('users', $waiting))->toBeNull()
        ->and(rowOf('users', $student))->not->toBeNull()
        ->and(DB::table('sessions')->pluck('user_id')->all())->toBe([$student])
        ->and(rowOf('audit_logs', $log))->user_id->toBeNull()->source->toBe('admin')->summary->toBe('Approved.')
        ->and(rowOf('parent_links', $link))->status->toBe('approved')->decided_by->toBeNull()
        ->and(rowOf('verification_requests', $request)->decided_by)->toBeNull();
});

it('stops before changing anything when an administrator has a class', function (string $column) {
    $admin = oldAccount('admin');
    $professor = oldAccount('professor', 'pending');
    $class = SchoolClass::factory()->create();
    DB::table('school_classes')->where('id', $class->id)->update([$column => $admin]);

    expect(fn () => $this->migration->up())
        ->toThrow(RuntimeException::class, "Administrator accounts still have classes: $admin.");

    expect(rowOf('users', $admin))->not->toBeNull()
        ->and(rowOf('users', $professor)->status)->toBe('pending')
        ->and(Schema::hasColumn('profiles', 'parent_link_variant'))->toBeTrue()
        ->and(Schema::hasColumn('verification_requests', 'closed_at'))->toBeFalse();
})->with(['created_by', 'professor_id']);

it('changes only the columns when there is nothing to retire', function () {
    oldLink('approved');
    SchoolClass::factory()->forProfessor()->create();
    $before = [DB::table('users')->get(), DB::table('parent_links')->get(), DB::table('school_classes')->get()];

    $this->migration->up();

    expect([DB::table('users')->get(), DB::table('parent_links')->get(), DB::table('school_classes')->get()])
        ->toEqual($before)
        ->and(Schema::hasColumn('profiles', 'parent_link_variant'))->toBeFalse()
        ->and(Schema::hasColumn('verification_requests', 'closed_at'))->toBeTrue();
});

it('lets a parent whose request was turned to rejected ask again', function () {
    $link = rowOf('parent_links', oldLink('pending'));
    $this->migration->up();

    $student = User::find($link->student_id);
    $student->ensureProfile()->update(['student_number' => '2026-0100']);
    $student->guardians()->create(['name' => 'Rosa Cruz', 'relationship' => 'Mother', 'email' => 'rosa@example.com']);

    $this->withHeader('Origin', 'http://localhost:5173')
        ->actingAs(User::find($link->parent_id))
        ->postJson('/api/parent-links', [
            'relationship' => 'Mother', 'method' => 'details', 'studentNumber' => '2026-0100',
            'name' => 'Rosa Cruz', 'email' => 'rosa@example.com',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'waiting_for_student')
        ->assertJsonPath('data.note', null);
});
