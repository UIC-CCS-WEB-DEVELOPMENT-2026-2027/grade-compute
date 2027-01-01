<?php

// The migrations that copy each class's grade status to its terms (T-JM-209,
// T-JM-210). The class's columns are set with DB::table(), as the version before
// them left them.

use App\Models\SchoolClass;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

/** The first copy and the second, each with the same cases. */
dataset('copy migrations', ['copy_grade_statuses_to_terms', 'copy_grade_statuses_to_terms_again']);

/** Runs one of them, found by its name after the date. */
function copyStatuses(string $name): void
{
    $files = glob(database_path("migrations/*_{$name}.php"));
    (require $files[0])->up();
}

const COPIED_DATES = [
    'released_at' => '2026-12-01 02:00:00',
    'review_until' => '2026-12-05',
    'finalized_at' => '2026-12-08 02:00:00',
];

/** A professor's class as the old columns describe it. */
function oldClass(array $columns, ?SchoolClass $class = null): int
{
    $class ??= SchoolClass::factory()->forProfessor()->create();
    DB::table('school_classes')->where('id', $class->id)->update($columns);

    return $class->id;
}

/** Each term row of a class, without its id and timestamps. */
function copiedRows(int $classId): array
{
    return DB::table('class_term_grades')->where('school_class_id', $classId)->orderBy('id')
        ->get(['term', 'status', 'released_at', 'review_until', 'finalized_at'])
        ->map(fn (object $row) => (array) $row)->all();
}

it("copies a class's status and dates to each term it shows", function (string $name) {
    $columns = ['grade_status' => 'finalized', ...COPIED_DATES];
    $three = oldClass($columns);
    $one = oldClass([...$columns, 'grading_periods' => 'whole-course']);

    copyStatuses($name);

    $row = fn (string $term) => ['term' => $term, 'status' => 'finalized', ...COPIED_DATES];
    expect(copiedRows($three))->toEqual([$row('prelim'), $row('midterm'), $row('finals')])
        ->and(copiedRows($one))->toEqual([$row('prelim')]);
})->with('copy migrations');

it("writes nothing for a class entering scores or a student's own subject", function (string $name) {
    oldClass(['grade_status' => 'entering']);
    oldClass(['grade_status' => 'finalized'], SchoolClass::factory()->create());

    copyStatuses($name);

    expect(DB::table('class_term_grades')->count())->toBe(0);
})->with('copy migrations');

it('changes nothing when it runs twice', function (string $name) {
    oldClass(['grade_status' => 'under_review', ...COPIED_DATES, 'finalized_at' => null]);
    copyStatuses($name);
    $before = DB::table('class_term_grades')->orderBy('id')->get();
    $this->travel(1)->days();

    copyStatuses($name);

    expect(DB::table('class_term_grades')->orderBy('id')->get())->toEqual($before);
})->with('copy migrations');

it("puts right the rows that don't add up to their class", function (string $name) {
    $id = oldClass(['grade_status' => 'finalized', ...COPIED_DATES]);
    copyStatuses($name);
    $ids = DB::table('class_term_grades')->orderBy('id')->pluck('id')->all();
    // As the old version's reopen leaves it.
    oldClass(['grade_status' => 'under_review', 'review_until' => null, 'finalized_at' => null], SchoolClass::find($id));

    copyStatuses($name);

    expect(array_column(copiedRows($id), 'status'))->toBe(['under_review', 'under_review', 'under_review'])
        ->and(array_column(copiedRows($id), 'finalized_at'))->toBe([null, null, null])
        ->and(DB::table('class_term_grades')->orderBy('id')->pluck('id')->all())->toBe($ids);
})->with('copy migrations');

it('keeps the rows that add up to their class, mixed ones too', function (string $name) {
    $id = oldClass(['grade_status' => 'under_review', 'released_at' => '2026-12-09 02:00:00']);
    foreach (['prelim' => 'finalized', 'midterm' => 'under_review', 'finals' => 'under_review'] as $term => $status) {
        DB::table('class_term_grades')->insert([
            'school_class_id' => $id, 'term' => $term, 'status' => $status, 'released_at' => '2026-12-02 02:00:00',
        ]);
    }
    $before = DB::table('class_term_grades')->orderBy('id')->get();

    copyStatuses($name);

    expect(DB::table('class_term_grades')->orderBy('id')->get())->toEqual($before);
})->with('copy migrations');
