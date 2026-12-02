# The demo roster: approved spec text

Approved by the owner on 2026-12-02 (`AGENTS.md` §2, steps 1–2). T-JM-89 (`docs/BOARD.md`) builds
it and applies the edits below in its pull request (steps 3–5). Line numbers are those of `main`
at `0237afb`; if the spec has changed since, apply the **After** text to the spec as it is now and
say what differed.

**Why.** Professors try the class record (T-JM-86 to T-JM-88, `class-record-spec.md`) with a
full class, as their Excel sheets have (40 rows), and QA testers get the same class to type or
paste scores into.

**Decisions in the approved text:**

1. A new demo class of Maria's, on her copy of the template "College, outcomes-based (CO1–CO3)",
   which matches the undergraduate sheet (each CO 30% TLA and 70% AT, the outcomes 70% and the
   exam 30%, base 40, empty tasks counted as zero). C101 and Ysa's demo don't change.
2. Prelim comes pre-filled with made-up scores; Midterm has its tasks with no scores; Finals has
   none.
3. The roster students can't sign in (a random password that is never shown or kept).
4. `docker/start.sh` runs it on every start (Render's free plan has no shell); it only adds what
   is missing. `DatabaseSeeder` never calls it, so the tests and the end-to-end tests keep
   today's data.

## Spec text

## C1. `spec/data-model.md` §5, Seed data — a new paragraph (T-JM-89)

**Before:** none. Added after the bullet "a parent account (`parent@compugrade.edu`,
`password123`) …, to try the portal" (lines 401–402), before "On the test site only, `php artisan
db:seed --class=QaSeeder` …".

**After:**

```markdown
**The demo roster** (T-JM-89, owner decision, 2026-12-02): to try the class record with a full
class, `php artisan app:demo-roster` adds to Prof. Maria Santos's account:

- the class `CS301 Systems Analysis and Design`, section `BSCS-3A`, first semester 2026-2027,
  3 units, `verified`, with a join code, using `Prof. Santos's College CO Rule`, her copy of the
  template "College, outcomes-based (CO1–CO3)"; course outcomes CO1 to CO3 on its three outcome
  criteria (passing mark 75, target 70%); attendance on, with the default counts
- 40 made-up students from `backend/database/seeders/data/demo-roster.json` (some with two-word
  surnames, such as Dela Cruz, to try pasting by name), `student01@demo.test` to
  `student40@demo.test`, student numbers `DEMO-01` to `DEMO-40`, BS Computer Science, 3rd Year,
  `BSCS-3A`. Each has a random password that is never shown or kept anywhere, so nobody can sign
  in as them
- **Prelim**, laid out like the undergraduate sheet: TLA.1 to TLA.3 and AT.1 to AT.2 under CO1,
  TLA.4 to TLA.6 and AT.3 to AT.4 under CO2, TLA.7 to TLA.9 and AT.5 to AT.6 under CO3 (10 items
  each), and Prelim Exam (50 items), **with made-up official scores** for every student, the
  same on every run: about a quarter of the class below passing, and one or two students with
  no score on each task; and six sessions with a few lates and absences, so both Active and
  Consult show
- **Midterm**: the same tasks (Midterm Exam for the exam) with no scores, to type into
- **Finals**: no tasks, to try adding them

It only adds what is missing: the class if Maria has none with that code and section, the
students not yet in it, and their Prelim scores and marks when it adds them. Students it added
before keep their scores, so what someone typed stays. It does nothing without Maria's account.
`docker/start.sh` runs it on every start, after the seed data, in production and on the test
site. `--fresh` deletes the demo class and the `@demo.test` accounts, then makes them again.
`DatabaseSeeder` never calls it, so `migrate:fresh --seed`, the tests and the end-to-end tests
keep today's data.
```

## C2. `spec/data-model.md` §5, Seed data — `qa:roster` (T-JM-89)

**Before:** none. Added after the paragraph that starts "On the test site only, `php artisan
db:seed --class=QaSeeder` adds the QA testers" (lines 404–408).

**After:**

```markdown
On the test site only, `php artisan qa:roster <tester>` adds the same 40 made-up students to the
tester's first professor class, as `<lastname>.s01@qa.test` to `<lastname>.s40@qa.test`,
belonging to the tester and unable to sign in, and fills the class's Prelim tasks with made-up
official scores, as the demo roster does. They aren't part of any checkpoint: `qa:reset` deletes
them, and the command is run again when a task needs them. Without a professor class:
"&lt;tester&gt; has no professor class yet."
```

## C3. `spec/data-model.md` §5, `users.qa_tester_id` (T-JM-89)

**Before** (line 47):

```markdown
| `qa_tester_id` | foreign key to `qa_testers`, null, set null on delete | Test site only (`SPEC.md` §2): the QA tester the account belongs to. Set when the account is made, if its email is `<lastname>.<role>@qa.test` for a tester who tests that role. Always null with `APP_ENV=production` |
```

**After:**

```markdown
| `qa_tester_id` | foreign key to `qa_testers`, null, set null on delete | Test site only (`SPEC.md` §2): the QA tester the account belongs to. Set when the account is made, if its email is `<lastname>.<role>@qa.test` for a tester who tests that role, or one of the tester's roster students made by `qa:roster` (`<lastname>.s01@qa.test` …). Always null with `APP_ENV=production` |
```

## C4. `SPEC.md` §2, the test site (T-JM-89)

**Before** (line 84, the sentence it follows):

```markdown
checkpoint can be restored, the professor's, administrator's and parent's included (T-JM-78).
```

**After** (the same line, then):

```markdown
checkpoint can be restored, the professor's, administrator's and parent's included (T-JM-78).
For a full class, `php artisan qa:roster <tester>` adds 40 made-up students with Prelim scores to
the tester's professor class (`spec/data-model.md` §5); production has its own demo class with
the same roster (T-JM-89).
```

## C5. `SPEC.md` §11 — Changelog (dated when applied)

```markdown
- **&lt;date&gt;:** §2 and §5 (`spec/data-model.md`): the demo roster (40 made-up students with Prelim scores in a class laid out like the college sheet) and `qa:roster` (T-JM-89, owner approved, 2026-12-02).
```

---

The board task is T-JM-89 in `docs/BOARD.md` (`roles`).
