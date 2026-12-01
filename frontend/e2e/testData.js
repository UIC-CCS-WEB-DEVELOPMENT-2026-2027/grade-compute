// Test data the API can't make yet, made straight in the API's database with
// `php artisan tinker` and the back end's model factories (T-JM-57): a
// professor's class with its join code, a link an administrator proposes,
// official score changes, and a parent's link request. The professor and
// administrator workspaces (T-JM-9, T-JM-10) and the parent portal (T-JM-11)
// will make these through the app instead. Every call makes new records for a
// student the tests made, so the seed data is never changed.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PASSWORD, newEmail } from "./helpers.js";

const BACKEND = fileURLToPath(new URL("../../backend", import.meta.url));

// Runs PHP in the API's app and returns what it printed as JSON (the last
// line that is JSON).
function runPhp(code) {
    // stdin closed: with it open, tinker waits for input after --execute.
    const output = execFileSync("php", ["artisan", "tinker", "--execute", code], {
        cwd: BACKEND,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 60_000,
    });
    const line = output
        .trim()
        .split(/\r?\n/)
        .reverse()
        .find((text) => text.startsWith("{"));
    if (!line) throw new Error(`No JSON from tinker:\n${output}`);
    return JSON.parse(line);
}

// PHP's single-quoted string for a value.
function php(value) {
    return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

// PHP that makes a professor and their class of the subject (code and name)
// in the current semester, with a template rule and a new join code, in
// $professor, $rule and $class.
function professorClassPhp(subjectCode, subjectName) {
    return `
        $now = App\\Support\\Semesters::current();
        $professor = App\\Models\\User::factory()->professor()->create(['name' => 'Prof. Elena Reyes']);
        $rule = App\\Models\\ComputationRule::query()->whereNull('user_id')->orderBy('id')->firstOrFail();
        $subject = App\\Models\\Subject::firstOrCreate(
            ['subject_code' => ${php(subjectCode)}],
            ['subject_name' => ${php(subjectName)}],
        );
        $class = App\\Models\\SchoolClass::factory()->create([
            'subject_id' => $subject->id,
            'professor_id' => $professor->id,
            'professor_name' => null,
            'created_by' => $professor->id,
            'program_section' => 'BSIT-2B',
            'semester' => $now['semester'],
            'academic_year' => $now['academicYear'],
            'computation_rule_id' => $rule->id,
            'status' => 'verified',
            'join_code' => App\\Models\\SchoolClass::newJoinCode(),
        ]);
    `;
}

// A new student account and profile, as the register form makes them. Returns its
// email; the password is PASSWORD.
export function createStudent(name) {
    const email = newEmail(name.toLowerCase().replace(/\W+/g, "-"));
    runPhp(`
        $user = App\\Models\\User::factory()->create([
            'name' => ${php(name)},
            'email' => ${php(email)},
            'password' => ${php(PASSWORD)},
        ]);
        $user->profile()->create([
            'program_section' => App\\Http\\Controllers\\Auth\\AuthController::NEW_STUDENT_SECTION,
        ]);
        echo json_encode(['ok' => true]);
    `);
    return email;
}

// A professor's class of the subject in the current semester. Returns
// { joinCode }.
export function createProfessorClass(subjectCode, subjectName) {
    return runPhp(`
        ${professorClassPhp(subjectCode, subjectName)}
        echo json_encode(['joinCode' => $class->join_code]);
    `);
}

// An administrator proposes a professor's class of the same subject for the
// student's own subject with this code (spec/roles/admin.md §5).
export function proposeLink(email, subjectCode) {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(email)})->firstOrFail();
        $request = App\\Models\\VerificationRequest::query()
            ->where('requested_by', $student->id)
            ->whereHas('schoolClass.subject', fn ($q) => $q->where('subject_code', ${php(subjectCode)}))
            ->firstOrFail();
        ${professorClassPhp(subjectCode, "Proposed Subject")}
        $request->update(['status' => 'link_proposed', 'proposed_class_id' => $class->id]);
        echo json_encode(['requestId' => $request->id]);
    `);
}

// The student in a professor's class with one task whose official score the
// professor changed twice: 18, then 16 with a reason, then 17 with none.
// Returns { enrolmentId }.
export function createScoreChanges(email, subjectCode, subjectName) {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(email)})->firstOrFail();
        ${professorClassPhp(subjectCode, subjectName)}
        $enrolment = $class->enrolments()->create([
            'student_id' => $student->id,
            'desired_final_grade' => 90,
        ]);
        $task = App\\Models\\Task::factory()->create([
            'school_class_id' => $class->id,
            'criterion_key' => $rule->leafIds()[0],
            'title' => 'Quiz on loops',
            'max_score' => 20,
            'created_by' => $professor->id,
        ]);
        $score = App\\Models\\Score::factory()->create([
            'task_id' => $task->id,
            'enrolment_id' => $enrolment->id,
            'official_score' => 17,
            'official_scored_at' => now()->subDays(3),
        ]);
        $first = App\\Models\\ScoreChange::create([
            'score_id' => $score->id, 'old_score' => 18, 'new_score' => 16,
            'changed_by' => $professor->id, 'reason' => 'Item 4 was marked twice.',
        ]);
        $first->forceFill(['created_at' => now()->subDays(2)])->save();
        App\\Models\\ScoreChange::create([
            'score_id' => $score->id, 'old_score' => 16, 'new_score' => 17,
            'changed_by' => $professor->id, 'reason' => null,
        ]);
        echo json_encode(['enrolmentId' => $enrolment->id]);
    `);
}

// A parent's request to link to the student, made with guardian details, in
// the given status. Returns { parentName }.
export function createParentRequest(email, parentName, status = "waiting_for_student") {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(email)})->firstOrFail();
        $parent = App\\Models\\User::factory()->parent()->create(['name' => ${php(parentName)}]);
        App\\Models\\ParentLink::create([
            'parent_id' => $parent->id,
            'student_id' => $student->id,
            'relationship' => 'Mother',
            'method' => 'details',
            'status' => ${php(status)},
        ]);
        echo json_encode(['parentName' => $parent->name]);
    `);
}
