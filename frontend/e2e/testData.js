// Test data made straight in the API's database with `php artisan tinker` and
// the back end's model factories (T-JM-57, T-JM-79): the accounts and records
// a test needs before its own flow starts, such as a professor's class with
// its join code, official score changes, or a parent's link request. Each role's own flows are then driven through
// the app (professor.spec.js, parent.spec.js). Every call
// makes new records for accounts the tests made, so the seed data is never
// changed.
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

// Many new students at once, as createStudent makes one. Returns their emails, in
// the names' order.
export function createStudents(names) {
    const students = names.map((name) => ({
        name,
        email: newEmail(name.toLowerCase().replace(/\W+/g, "-")),
    }));
    runPhp(`
        $password = Illuminate\\Support\\Facades\\Hash::make(${php(PASSWORD)});
        foreach (json_decode(${php(JSON.stringify(students))}, true) as $student) {
            $user = App\\Models\\User::factory()->create([...$student, 'password' => $password]);
            $user->profile()->create([
                'program_section' => App\\Http\\Controllers\\Auth\\AuthController::NEW_STUDENT_SECTION,
            ]);
        }
        echo json_encode(['ok' => true]);
    `);
    return students.map(({ email }) => email);
}

// A student whose account is from before the Privacy Notice (F31). Returns their email.
export function createStudentWithoutConsent(name) {
    const email = createStudent(name);
    runPhp(`
        App\\Models\\User::where('email', ${php(email)})->firstOrFail()
            ->forceFill(['privacy_accepted_at' => null, 'privacy_notice_version' => null])->save();
        echo json_encode(['ok' => true]);
    `);
    return email;
}

// Asks a parent to agree for the student, as choosing "Under 18" does (F31), and
// returns the emailed link's path. The API has no email key here, so the form can't.
export function askParentToAgree(studentEmail, parentEmail) {
    const { url } = runPhp(`
        Illuminate\\Support\\Facades\\Mail::fake();
        $student = App\\Models\\User::where('email', ${php(studentEmail)})->firstOrFail();
        App\\Support\\ParentConsent::ask($student, ${php(parentEmail)});
        $mail = Illuminate\\Support\\Facades\\Mail::sent(App\\Mail\\ParentConsentMail::class)->first();
        echo json_encode(['url' => $mail->url]);
    `);
    const { pathname, hash } = new URL(url);
    return pathname + hash;
}

// PHP that adds Prelim tasks ([title, maxScore, score], in $rows) under the
// first criterion of $rule to $class: the professor's, or with $enrolment the
// student's own, with their self-reported scores.
function tasksPhp(rows, enrolment = "null") {
    return `
        $enrolment = ${enrolment};
        foreach (json_decode(${php(JSON.stringify(rows))}, true) as $index => [$title, $max, $score]) {
            $task = App\\Models\\Task::factory()->create([
                'school_class_id' => $class->id,
                'enrolment_id' => $enrolment?->id,
                'criterion_key' => $rule->leafIds()[0],
                'sequence_number' => $enrolment ? null : $index + 1,
                'title' => $title,
                'max_score' => $max,
            ]);
            if ($score !== null) {
                App\\Models\\Score::factory()->create([
                    'task_id' => $task->id,
                    'enrolment_id' => $enrolment->id,
                    'student_reported_score' => $score,
                    'student_scored_at' => now(),
                ]);
            }
        }
    `;
}

// A professor's class of the subject in the current semester, with these
// Prelim tasks ([title, maxScore]). Returns { joinCode }.
export function createProfessorClass(subjectCode, subjectName, tasks = []) {
    return runPhp(`
        ${professorClassPhp(subjectCode, subjectName)}
        ${tasksPhp(tasks.map(([title, max]) => [title, max, null]))}
        echo json_encode(['joinCode' => $class->join_code]);
    `);
}

// The student's own Prelim tasks ([title, maxScore, score]) in the subject
// they added themselves with this code.
export function addOwnTasks(email, subjectCode, tasks) {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(email)})->firstOrFail();
        $rule = App\\Models\\ComputationRule::query()->whereNull('user_id')->orderBy('id')->firstOrFail();
        $class = App\\Models\\SchoolClass::query()
            ->where('created_by', $student->id)
            ->whereHas('subject', fn ($q) => $q->where('subject_code', ${php(subjectCode)}))
            ->firstOrFail();
        ${tasksPhp(tasks, "$class->enrolments()->sole()")}
        echo json_encode(['ok' => true]);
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

// A new account of any role, as the app would have it: active, with its
// profile. Returns its email; the password is PASSWORD.
export function createAccount(role, name) {
    const email = newEmail(`${role}-${name.toLowerCase().replace(/\W+/g, "-")}`);
    runPhp(`
        $user = App\\Models\\User::factory()->create([
            'name' => ${php(name)},
            'email' => ${php(email)},
            'password' => ${php(PASSWORD)},
            'role' => ${php(role)},
            'status' => 'active',
        ]);
        $user->profile()->create([
            'program_section' => ${php(role)} === 'student' ? 'BSIT-3C' : null,
        ]);
        echo json_encode(['ok' => true]);
    `);
    return email;
}

// PHP that finds the professor's "E2E Lab Rule" (Labs 60%, Exam 40%, every
// setting's default, as the rule editor saves it), making it the first time,
// in $professor and $rule.
function labRulePhp(professorEmail) {
    return `
        $professor = App\\Models\\User::where('email', ${php(professorEmail)})->firstOrFail();
        $rule = $professor->computationRules()->firstOrCreate(['rule_name' => 'E2E Lab Rule'], [
            'tags' => ['Undergraduate'],
            'schools' => [],
            'criteria' => [
                ['id' => 'labs', 'name' => 'Labs', 'weight' => 0.6, 'children' => []],
                ['id' => 'exam', 'name' => 'Exam', 'weight' => 0.4, 'children' => []],
            ],
            'effective_multipliers' => ['labs' => 0.6, 'exam' => 0.4],
            'settings' => App\\Support\\RuleSettings::normalize([]),
        ]);
    `;
}

// The professor's own rule, "E2E Lab Rule". Returns { ruleId }.
export function createProfessorRule(professorEmail) {
    return runPhp(`
        ${labRulePhp(professorEmail)}
        echo json_encode(['ruleId' => $rule->id]);
    `);
}

// A class of the professor's this semester with their "E2E Lab Rule", the
// students enrolled (by email), and its tasks:
// [{ term, criterionKey, title, maxScore, scores: { email: score } }], where a
// scored task may also have the student's own in ownScores: { email: score }.
// template: the name of a template rule to use instead of their own. sessions: with
// attendance taken, [{ term, heldOn, marks: { email: "late" } }], or null. Returns
// { classId, joinCode }.
export function createTeachingClass(
    professorEmail,
    {
        code,
        name,
        section = "BSIT-3C",
        students = [],
        tasks = [],
        template = null,
        sessions = null,
    },
) {
    const templatePhp = `$rule = App\\Models\\ComputationRule::whereNull('user_id')
        ->where('rule_name', ${php(template)})->firstOrFail();`;
    return runPhp(`
        ${labRulePhp(professorEmail)}
        ${template ? templatePhp : ""}
        $now = App\\Support\\Semesters::current();
        $class = App\\Models\\SchoolClass::create([
            'subject_id' => App\\Models\\Subject::findOrCreateFor(${php(code)}, ${php(name)}, $professor)->id,
            'professor_id' => $professor->id,
            'created_by' => $professor->id,
            'program_section' => ${php(section)},
            'semester' => $now['semester'],
            'academic_year' => $now['academicYear'],
            'units' => 3,
            'computation_rule_id' => $rule->id,
            'status' => 'verified',
            'join_code' => App\\Models\\SchoolClass::newJoinCode(),
            'attendance' => ${sessions ? "['absentWeight' => 1, 'lateWeight' => 0.5, 'consultAfter' => 3, 'dropAfter' => 6]" : "null"},
        ]);
        $enrolments = [];
        foreach (json_decode(${php(JSON.stringify(students))}, true) as $email) {
            $student = App\\Models\\User::where('email', $email)->firstOrFail();
            $enrolments[$email] = $class->enrolments()->create([
                'student_id' => $student->id,
                'desired_final_grade' => 90,
            ]);
        }
        foreach (json_decode(${php(JSON.stringify(tasks))}, true) as $data) {
            $task = $class->tasks()->create([
                'term' => $data['term'],
                'criterion_key' => $data['criterionKey'],
                'sequence_number' => $class->tasks()->where('term', $data['term'])
                    ->where('criterion_key', $data['criterionKey'])->count() + 1,
                'title' => $data['title'],
                'max_score' => $data['maxScore'],
                'created_by' => $professor->id,
            ]);
            foreach ($data['scores'] ?? [] as $email => $score) {
                $own = $data['ownScores'][$email] ?? null;
                $task->scores()->create([
                    'enrolment_id' => $enrolments[$email]->id,
                    'official_score' => $score,
                    'official_scored_at' => now()->subDay(),
                    'official_scored_by' => $professor->id,
                    'student_reported_score' => $own,
                    'student_scored_at' => $own === null ? null : now()->subDays(2),
                ]);
            }
        }
        foreach (json_decode(${php(JSON.stringify(sessions ?? []))}, true) as $data) {
            $session = $class->sessions()->create(['term' => $data['term'], 'held_on' => $data['heldOn']]);
            foreach ($data['marks'] as $email => $status) {
                $session->marks()->create(['enrolment_id' => $enrolments[$email]->id, 'status' => $status]);
            }
        }
        echo json_encode(['classId' => $class->id, 'joinCode' => $class->join_code]);
    `);
}

// Releases these terms of the professor's class, and with finalize finalizes
// them too, for a test whose point comes after that.
export function releaseTerms(classId, professorEmail, terms, { finalize = false } = {}) {
    runPhp(`
        $class = App\\Models\\SchoolClass::findOrFail(${Number(classId)});
        $professor = App\\Models\\User::where('email', ${php(professorEmail)})->firstOrFail();
        foreach (json_decode(${php(JSON.stringify(terms))}, true) as $term) {
            App\\Support\\GradeStatus::release($class, $professor, null, $term);
            ${finalize ? "App\\Support\\GradeStatus::finalize($class, $professor, $term);" : ""}
        }
        echo json_encode(['ok' => true]);
    `);
}

// A subject the student added themselves this semester (F4), on the first
// template rule.
export function createOwnSubject(studentEmail, code, name, professorName = "Prof. Elena Reyes") {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(studentEmail)})->firstOrFail();
        $rule = App\\Models\\ComputationRule::query()->whereNull('user_id')->orderBy('id')->firstOrFail();
        $enrolment = App\\Support\\StudentSubjects::add($student, [
            'subjectCode' => ${php(code)},
            'subjectName' => ${php(name)},
            'professorName' => ${php(professorName)},
            'programSection' => 'BSIT-3C',
            'computationRuleId' => $rule->id,
        ]);
        echo json_encode(['enrolmentId' => $enrolment->id]);
    `);
}

// A link between a parent and a student, as Mother, in the given status.
// Returns { linkId, studentId }.
export function createParentLink(parentEmail, studentEmail, status, method = "code") {
    return runPhp(`
        $parent = App\\Models\\User::where('email', ${php(parentEmail)})->firstOrFail();
        $student = App\\Models\\User::where('email', ${php(studentEmail)})->firstOrFail();
        $link = App\\Models\\ParentLink::create([
            'parent_id' => $parent->id,
            'student_id' => $student->id,
            'relationship' => 'Mother',
            'method' => ${php(method)},
            'status' => ${php(status)},
        ]);
        echo json_encode(['linkId' => $link->id, 'studentId' => $student->id]);
    `);
}

// The student's student number, and a parent's details as the student enters
// them in Settings (spec/roles/parent.md §2).
export function createGuardianDetails(studentEmail, { name, email, number }) {
    runPhp(`
        $student = App\\Models\\User::where('email', ${php(studentEmail)})->firstOrFail();
        $student->ensureProfile()->update(['student_number' => ${php(number)}]);
        $student->guardians()->create([
            'name' => ${php(name)},
            'relationship' => 'Mother',
            'email' => ${php(email)},
        ]);
        echo json_encode(['ok' => true]);
    `);
}

// The student's link code (spec/roles/parent.md §2), as "Create a link"
// makes it. Returns { code }.
export function createLinkCode(studentEmail) {
    return runPhp(`
        $student = App\\Models\\User::where('email', ${php(studentEmail)})->firstOrFail();
        $issued = App\\Models\\ParentLinkCode::issueFor($student);
        echo json_encode(['code' => $issued['code']]);
    `);
}

// The demo roster (T-JM-89): `php artisan app:demo-roster --fresh` makes Prof.
// Maria Santos's CS301 BSCS-3A again, with its 40 made-up students and the same
// Prelim scores, so a test that types into it starts from the same data each
// run. Returns the class's id and its students' names, as the roster lists them.
export function resetDemoRoster() {
    execFileSync("php", ["artisan", "app:demo-roster", "--fresh"], {
        cwd: BACKEND,
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 120_000,
    });
    return runPhp(`
        $professor = App\\Models\\User::where('email', 'maria@faculty.edu')->firstOrFail();
        $class = Database\\Seeders\\DemoRosterSeeder::findClass($professor);
        $names = $class->students()->orderBy('name')->pluck('name');
        echo json_encode(['classId' => $class->id, 'names' => $names]);
    `);
}
