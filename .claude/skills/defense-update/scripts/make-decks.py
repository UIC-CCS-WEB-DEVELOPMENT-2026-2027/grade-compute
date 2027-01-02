"""Writes the three study decks' files (T-JM-92) into <out>/<defense>/project/.

    python .claude/skills/defense-update/scripts/make-decks.py <out folder>

The decks are artifacts made from the Slides type, private to the owner until shared:

    prelim   f487cfb0-a6aa-454c-b77f-0ae22bbd7f05  https://claude.ai/artifact/XCMEcDco15jSJ9UPeM9jRE
    midterm  84167fe7-4c58-4e89-95ce-c77a7b59be37  https://claude.ai/artifact/HK2T4fcTT883gCLq2ajGQe
    final    103b1e2c-3304-4070-8f1b-4cfb0659cb25  https://claude.ai/artifact/31FM2F8v1Brq2xS6F73YGt

Every slide's words come from docs/defense/: when the guide changes, change the slide here, never
in the deck. The role guide (role-guide.md) gives what each defense asks, who defends what, the demo
script, "Still missing", and the walkthroughs, drills and questions for each role; the chapters give the
rest. The slides are
text and boxes only, with no pictures, so there is nothing else to keep up to date. The <out> folder
must be inside the working folder for the publish tool; publish deck.json, deck.css and the cover
first, then the other slides, and remove the slides that are no longer in deck.json's order.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(sys.argv[1])
NOW = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

# The commit on main the guide was last checked against (each chapter's "Last checked against").
CHECKED = "d0605587"

LABEL = {"prelim": "Prelim", "midterm": "Midterm", "final": "Final"}
PART = {"prelim": 1, "midterm": 2, "final": 3}

CSS = """section { padding: 128px 128px 160px; background: #F7F8FB; color: #2B3550; font-family: 'Inter', Arial, sans-serif; font-size: 32px; line-height: 1.35; display: flex; flex-direction: column; gap: 40px; counter-increment: page; }
section.alt { background: #EEF2F8; }
section.dark { background: #14213D; color: #D9E2F2; }
section.accent { background: #1D4ED8; color: #F7F8FB; justify-content: center; }
h1 { font-family: 'Khand', Arial, sans-serif; font-size: 120px; font-weight: 600; line-height: 1.0; color: #F7F8FB; }
h2 { font-family: 'Khand', Arial, sans-serif; font-size: 72px; font-weight: 600; line-height: 1.1; color: #14213D; }
section.dark h2, section.accent h2 { color: #F7F8FB; }
h3 { font-family: 'Khand', Arial, sans-serif; font-size: 44px; font-weight: 600; line-height: 1.1; color: #14213D; }
.eyebrow { font-size: 24px; font-weight: 600; letter-spacing: 3px; color: #B33F0A; }
section.dark .eyebrow { color: #FDBA74; }
section.accent .eyebrow { color: #DCE7FF; }
.head { display: flex; flex-direction: column; gap: 12px; }
.lead { font-size: 32px; color: #3A4660; }
section.dark .lead { color: #BFD0EC; }
section.accent .lead { color: #E8EEFF; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
.grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 32px; }
.grid4 { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 32px; }
.grid5 { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr; gap: 24px; }
.card { background: #FCFDFF; border: 2px solid #D6DEEB; border-radius: 20px; padding: 32px; display: flex; flex-direction: column; gap: 12px; }
section.dark .card { background: #1E2D52; border-color: #33467A; }
section.dark .card h3 { color: #F7F8FB; }
.card .txt { font-size: 24px; color: #3A4660; }
section.dark .card .txt { color: #BFD0EC; }
.blue { border-top: 10px solid #1D4ED8; }
.amber { border-top: 10px solid #B7791F; }
.green { border-top: 10px solid #2F7D4F; }
.rust { border-top: 10px solid #B33F0A; }
.flow { display: flex; gap: 16px; align-items: stretch; }
.flow .card { flex: 1 1 0; padding: 28px; }
.arrow { font-size: 44px; color: #1D4ED8; align-self: center; }
.code { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 24px; color: #1D4ED8; }
.big { font-family: 'Khand', Arial, sans-serif; font-size: 120px; font-weight: 600; line-height: 1.0; color: #1D4ED8; }
.bad { color: #B33F0A; }
.row { display: flex; gap: 40px; align-items: center; }
.col { display: flex; flex-direction: column; gap: 24px; }
.list { font-size: 32px; color: #2B3550; display: flex; flex-direction: column; gap: 12px; }
section.dark .list { color: #D9E2F2; }
.steps { font-size: 28px; color: #2B3550; display: flex; flex-direction: column; gap: 10px; }
table { font-size: 24px; color: #2B3550; width: 100%; }
th { text-align: left; }
.small { font-size: 24px; color: #4B5670; }
section.dark .small { color: #9FB0CF; }
.foot { position: absolute; left: 128px; bottom: 64px; width: 1664px; display: flex; justify-content: space-between; }
.foot p { font-size: 24px; color: #5F6880; }
section.dark .foot p { color: #9FB0CF; }
section.accent .foot p { color: #DCE7FF; }
.pg::after { content: counter(page); }
.answer { font-size: 32px; color: #2B3550; display: flex; flex-direction: column; gap: 12px; }
.fragment { opacity: 0; }
.fragment.visible { opacity: 1; transition: opacity 400ms ease; }
.hint { font-size: 24px; color: #5F6880; }
"""


def esc(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Deck:
    def __init__(self, key):
        self.key = key
        self.label = LABEL[key]
        self.slides = []
        self.sections = {}

    def foot(self):
        return (f'<div class="foot"><p>CompUGrade · Code Defense · {self.label}</p>'
                f'<p class="pg"></p></div>')

    def add(self, sid, body, cls="", notes="", section=None):
        if section:
            self.sections[f"s{len(self.sections) + 1}"] = {"description": section, "start": sid}
        klass = f' class="{cls}"' if cls else ""
        aside = f"\n<aside>{esc(notes)}</aside>" if notes else ""
        html = f'<section id="{sid}"{klass} data-transition="fade">\n{body}\n{self.foot()}{aside}\n</section>\n'
        self.slides.append((sid, html))


def head(eyebrow, title, lead=None):
    out = f'<div class="head"><p class="eyebrow">{eyebrow}</p><h2>{title}</h2>'
    if lead:
        out += f'<p class="lead">{lead}</p>'
    return out + "</div>"


def card(title, text, color=""):
    klass = f"card {color}".strip()
    return f'<div class="{klass}"><h3>{title}</h3><p class="txt">{text}</p></div>'


def grid(columns, *cards):
    return f'<div class="grid{columns}">{"".join(cards)}</div>'


def flow(*cards):
    """Cards in a row, with an arrow between each two."""
    return '<div class="flow">' + '<p class="arrow">→</p>'.join(cards) + "</div>"


def code(text):
    return f'<span class="code">{text}</span>'


def table(rows, widths=None):
    out = ["<table>"]
    for index, row in enumerate(rows):
        tag = "th" if index == 0 else "td"
        cells = []
        for col, cell in enumerate(row):
            width = f' style="width:{widths[col]}"' if index == 0 and widths else ""
            cells.append(f"<{tag}{width}>{cell}</{tag}>")
        out.append("<tr>" + "".join(cells) + "</tr>")
    out.append("</table>")
    return "".join(out)


def steps(*items):
    return '<ol class="steps">' + "".join(f"<li>{item}</li>" for item in items) + "</ol>"


def quiz(deck, sid, number, question, answers, source, who=None, section=None, kind="SELF-QUIZ"):
    items = "".join(f"<li>{a}</li>" for a in answers)
    eyebrow = f"{kind} · Q{number}" + (f" · {who}" if who else "")
    body = (f'<div class="head"><p class="eyebrow">{eyebrow}</p><h2>{question}</h2>'
            f'<p class="hint">Answer out loud, then click to check.</p></div>'
            f'<ul class="answer fragment">{items}</ul>'
            f'<p class="small">More: {source}</p>')
    deck.add(sid, body, notes=f"Self-quiz {number}. The full answer, with code links: {source}.", section=section)


# ---------------------------------------------------------------------------
# What each defense asks, who defends what, and its own slides (role-guide.md)
# ---------------------------------------------------------------------------
# Each role's code walkthroughs, in the order of its section (x.y.2, x.y.3, ...).
WALKS = {
    "prelim": [
        ("PM", "The student’s addresses<br>api.php", "One call to the API<br>enrolments.js", "A test, read aloud<br>EnrolmentTest.php"),
        ("Backend", "The API saves a score<br>ScoreController.php", "The Enrolment model<br>Enrolment.php", "From a table to a new row<br>the scores migration, StudentSubjects.php"),
        ("Frontend", "The Add Subject form<br>useAddSubjectForm.js", "A typed score is saved<br>useScoreSaver.js", "The two data hooks; the grade is a fourth<br>useApiData.js, useApiAction.js"),
        ("Test", "A Pest test<br>ScoresTest.php", "Two Vitest tests<br>useApiAction.test.jsx, CurrentTermRecords.test.jsx", "A browser test<br>subjects.spec.js"),
    ],
    "midterm": [
        ("PM", "The consent gate<br>EnsureAccountIsUsable.php", "What a student sees<br>gradeStatus.js", "A final term stays final<br>TermGradeStatusTest.php"),
        ("Backend", "Signing in<br>AuthController.php", "Two layers of access<br>EnsureUserHasRole.php, EnrolmentPolicy.php", "Finalizing a term<br>GradeStatus.php"),
        ("Frontend", "Who is signed in<br>auth.js", "The guard in front of each page<br>RequireRole.jsx", "Without a mouse or a screen<br>RouteChangeFocus.jsx"),
        ("Test", "The table of who may do what<br>PolicyMatrixTest.php", "The sign-in gives nothing away<br>AuthTest.php", "The guard in React<br>RequireRole.test.jsx"),
    ],
    "final": [
        ("PM", "The plan for the server<br>render.yaml", "The front door<br>vercel.json", "The checks on GitHub<br>ci.yml"),
        ("Backend", "The API starts<br>start.sh", "Two people save at once<br>OfficialScores.php", "The weekly email<br>WeeklyEmail.php"),
        ("Frontend", "A page that comes later<br>App.jsx", "An Excel file is read<br>openFile.js, zip.js, repeatedRows.js", "Two views of one app<br>StudentView.jsx"),
        ("Test", "A whole app for the tests<br>playwright.config.js", "Files nobody has seen<br>findClassRecord.layouts.test.js", "The test site’s tools stay out<br>EnsureQaTester.php"),
    ],
}

ASKS = {
    "prelim": "The app works locally, end to end: React creates, reads, updates and deletes real rows in MySQL through our own Laravel API.",
    "midterm": "Only the right people get in, and everyone can use it: Audit 2 and the API security exam.",
    "final": "It is online, tested automatically, and each of us can explain it: a live demo, then a one-on-one code defense.",
}

WHO = {
    "prelim": [
        ("PM", "The whole: what the app is for, how its parts fit, and how the team’s work reaches main."),
        ("Backend", "The database and the API: the tables, the models and the endpoints."),
        ("Frontend", "The React app: how it is organised, how it moves between pages, and how it talks to the API."),
        ("Test", "How we know it works: what is checked, with which tool, and what happens when it fails."),
    ],
    "midterm": [
        ("PM", "The decisions about risk: what could go wrong, what we checked, fixed and accepted. Also the AT2 report."),
        ("Backend", "The locks: sign-in, roles, policies, the OWASP list and the speed of the queries."),
        ("Frontend", "What each user sees, and that everyone can use it, with a keyboard or a screen reader too."),
        ("Test", "The proof: access is refused when it should be, OWASP and WCAG were checked, and what real users did."),
    ],
    "final": [
        ("PM", "The delivery: how work was reviewed, tested, released and documented."),
        ("Backend", "The API in production: the start script, the settings and the database."),
        ("Frontend", "The app in production: the build, the rewrites and the security headers."),
        ("Test", "The automatic safety net, and the final checks on the live site."),
    ],
}

MISSING = {
    "prelim": [
        ("PM", "Personas and user journeys (Week 3)", "The roles and flows are in SPEC.md; the persona sheets aren’t written."),
        ("Backend", "A Bruno collection for the API (Week 4)", "Every endpoint is in spec/api.md and tested in Pest; the collection isn’t made."),
        ("Test", "A written Test Plan (Week 4)", "The tools and tests are there; the plan as a document isn’t."),
        ("Test", "Defects logged as GitHub Issues (Week 5)", "Tasks were tracked on our board; new defects go to Issues."),
    ],
    "midterm": [
        ("PM, Test", "The usability session and its numbers", "Not done yet, or give the real results."),
        ("PM", "The AT2 report (Week 11)", "Security and accessibility exist as documents; speed and usability must be added."),
        ("Backend", "Cache::remember (Week 10)", "The browser caches reads for 30 seconds; the API doesn’t cache yet."),
        ("Backend, Frontend", "Pagination (Weeks 10–11)", "Every list is limited to one user’s data; score changes would be first."),
        ("Frontend", "What the accessibility audit of 2027-01-02 found", "We know each one, and each has a task. The biggest: the class record shows no student at 200% zoom."),
        ("Frontend", "A title for each page (WCAG 2.4.2)", "Known: every page is titled “CompUGrade”."),
    ],
    "final": [
        ("PM", "A required review on each pull request", "The three checks are required; an approval isn’t yet."),
        ("PM, Test", "Testing by another team (Weeks 15–16)", "Not done yet, or give the real results."),
        ("PM", "The posts, the video and the AT3 deck", "Not made yet."),
        ("PM", "The README and the AI log, final version", "Both exist; they are updated once more at the end."),
        ("Test", "The smoke test, recorded on the live site", "The steps are in the role guide, 3.5.1."),
        ("Backend", "Alerts when the live API fails", "Errors are logged; nobody is told."),
        ("PM", "Our own copy of the live database, and a restore", "The plan is written. Until then there is only TiDB’s copy, kept for one day."),
    ],
}


def specific_intro(deck):
    k = deck.key
    source = f"Source: docs/defense/role-guide.md, Part {PART[k]}."
    if k == "prelim":
        deck.add("asks", head("THE PRELIM", "The app works locally, end to end") +
                 flow(card("React · port 5173", f"{code('npm run dev')} in frontend/. Vite forwards /api and /sanctum to Laravel.", "blue"),
                      card("Laravel · port 8000", f"{code('php artisan serve')} in backend/. 109 routes in routes/api.php.", "green"),
                      card("MySQL · webdev2", f"On Laragon. 54 migrations; {code('migrate:fresh --seed')} loads the first data.", "rust")) +
                 '<p class="lead">Every screen reads the API. No mock JSON is left: the only file of that kind is for the tests.</p>'
                 '<p class="lead">The browser sees one address, so the sign-in cookie works.</p>',
                 section="What this defense asks, and who defends what", notes=source)
    elif k == "midterm":
        deck.add("asks", head("THE MIDTERM", "Only the right people get in, and everyone can use it") +
                 grid(2, card("Signing in and access", "Who are you? No answer: 401. May you do this? No: 403 or 404.", "blue"),
                      card("Security", "The OWASP Top 10, the review that looked for holes, and what we did about each finding.", "rust"),
                      card("Accessibility and usability", "WCAG 2.2 AA, and a session with three to five people who aren’t IT students.", "green"),
                      card("Speed", "Eager loading, indexes, caching and pagination: what we have, and what is still missing.", "amber")) +
                 '<p class="lead">The API security exam is about the checks every request passes. Know each one and its status code.</p>',
                 section="What this defense asks, and who defends what", notes=source)
    else:
        deck.add("asks", head("THE FINAL", "It is online, and each of us can explain it") +
                 flow(card("Browser", "grade-compute.vercel.app. It only ever talks to this one address."),
                      card("Vercel", "The built React app. Passes /api and /sanctum on to the API.", "blue"),
                      card("Render", "Laravel in Docker, in Singapore. The free plan sleeps after 15 quiet minutes.", "green"),
                      card("TiDB Cloud", "MySQL-compatible, over an encrypted connection.", "rust")) +
                 '<p class="lead">A demo on the live site, then a one-on-one code defense. Everything from the prelim and the midterm can be asked again.</p>'
                 '<p class="lead">Only the settings differ from our computers. Secrets are in Render’s and Vercel’s settings, never in Git.</p>',
                 section="What this defense asks, and who defends what", notes=source)
    deck.add("who", head(f"THE {deck.label.upper()}", "Who defends what", "Everyone knows the whole story. Each role knows its own part without notes.") +
             grid(4, *(card(name, text, color) for (name, text), color in zip(WHO[k], ["amber", "green", "blue", "rust"]))),
             notes=f"One person per role. Each role’s section: docs/defense/role-guide.md, {PART[k]}.2 to {PART[k]}.5. A Support member studies “Everyone” and the section of the Lead they help.")
    deck.add("walks", head(f"THE {deck.label.upper()}", "Your walkthroughs", "Real code, explained line by line. Open the file, cover the explanation, and explain it yourself.") +
             table([["Role", "First", "Second", "Third"], *WALKS[k]], ["13%", "29%", "29%", "29%"]),
             notes=f"Each one is in docs/defense/role-guide.md, {PART[k]}.2 to {PART[k]}.5, and ends with one sentence to say in one breath.")
    if k == "prelim":
        deck.add("crud", head("THE PRELIM", "CRUD, from the screen to the controller") +
                 table([["", "A user does", "Request", "Screen", "Controller"],
                        ["Create", "Adds a subject", "POST /enrolments · 201", "AddSubjectForm.jsx", "EnrolmentController store"],
                        ["Read", "Opens My Subjects", "GET /enrolments · 200", "SubjectMenu.jsx", "EnrolmentController index"],
                        ["Update", "Changes a score", "PUT …/scores/{task} · 200", "useScoreSaver.js", "ScoreController update"],
                        ["Delete", "Removes a subject", "DELETE …/{id} · 204", "RemoveSubjectDialog.jsx", "EnrolmentController destroy"]],
                       ["10%", "18%", "26%", "22%", "24%"]) +
                 '<p class="lead">Grade rules do all four as well: useRuleEditor.js in React, RuleController in Laravel.</p>',
                 notes="Links for each row: docs/defense/role-guide.md, 1.1.3.")
    if k == "final":
        deck.add("deploy", head("THE FINAL", "From a merge to the live site") +
                 flow(card("Pull request", "The only way into main."),
                      card("Three checks", "Front end, back end, end to end. All three must pass.", "amber"),
                      card("Merge", "That is the release. There is no button to press."),
                      card("Vercel, Render", "Vercel builds React. Render builds the API’s Docker image once the checks pass.", "blue")) +
                 '<h3>Each time the API starts (start.sh)</h3>'
                 '<p class="lead">Check the secret it shares with Vercel → store the settings → migrate → add the first data to an empty database → delete old records → send the weekly emails in the background → start Apache.</p>',
                 notes="docs/defense/role-guide.md 3.1 and 3.3; backend/docker/start.sh.")


def specific_outro(deck):
    k = deck.key
    section = "The demo, and what is still missing"
    if k == "prelim":
        deck.add("demo", head("THE PRELIM", "Demo script") +
                 steps("Sign in as Ysa. Say the three tiers.",
                       "My Subjects, + Add subject, send it empty: the browser checks first.",
                       "Fill it in: DEMO101. <b>Create</b>: POST, 201.",
                       "Add a custom task, Quiz 1, max 25. Type 20: <b>Update</b>, 80%. Then 25: 100%. Then 30: refused.",
                       "Reload. <b>Read</b>: the score is still 25, so it came from MySQL. Show the row in Workbench.",
                       "Target grade sandbox, target 90: 80.4% needed on each remaining task.",
                       "Grade Rules: duplicate the built-in rule, change the copy, delete it.",
                       "Remove DEMO101. <b>Delete</b>: 204.") +
                 '<p class="small">IT101 works too, but only on your computer. On the live site its semester has ended, so Ysa can only read it there.</p>',
                 section=section,
                 notes="The full script, with what to press and what each step shows: docs/defense/role-guide.md 1.6. Empty your local database first: php artisan migrate:fresh --seed.")
    elif k == "midterm":
        deck.add("owasp", head("THE MIDTERM", "OWASP Top 10:2025, answered from our code") +
                 table([["Risk", "What we do"],
                        ["A01 Broken access control", "Role, then policy, on every record"],
                        ["A02 Misconfiguration", "Debug off when hosted; security headers"],
                        ["A03 Supply chain", "npm audit and composer audit on every pull request"],
                        ["A04 Cryptographic failures", "Passwords hashed with bcrypt; HTTPS"],
                        ["A05 Injection", "Eloquent sends values apart from the SQL; React escapes text"],
                        ["A06 Insecure design", "An official score locks the student’s; a finalized term is closed"],
                        ["A07 Authentication failures", "Limits on tries, one message for both mistakes, a new session id"],
                        ["A08 Integrity failures", "Only $fillable columns can be set; uploads checked by their content"],
                        ["A09 Logging failures", "Score changes and account commands are recorded. No alerts are set up"],
                        ["A10 Exceptional conditions", "Odd input gets a clean 4xx; a 500 says only “Server Error”"]],
                       ["32%", "68%"]),
                 section=section,
                 notes="The file to show for each row: docs/defense/role-guide.md 2.3. The findings: docs/RED_TEAM_REVIEW.md.")
        deck.add("demo", head("THE MIDTERM", "Demo script") +
                 steps("Nobody signed in: /student/dashboard goes back to the sign-in page.",
                       "Maria makes DEMO201. Ysa joins with the class code.",
                       "Maria saves 45 out of 50. Ysa sees 90%, “Locked · Official”, and no box to type in.",
                       "Maria changes it to 48 with a reason. Ysa sees 45 → 48, the reason, who and when.",
                       "Maria releases Prelim, then finalizes it. Ysa sees that it can’t be changed.",
                       "Ysa opens /professor/classes: back to the student’s dashboard. Two Console lines: 403 and 404.",
                       "Six wrong sign-ins with a made-up email: a limit.",
                       "Move through a page with the keyboard only.") +
                 '<p class="small">Two windows, one of them private, so two people can be signed in at once.</p>',
                 notes="The full script: docs/defense/role-guide.md 2.6. The two Console lines are in 2.5.1.")
    else:
        deck.add("demo", head("THE FINAL", "Demo script, on the live site") +
                 steps("Open grade-compute.vercel.app a few minutes early, so the API is awake.",
                       "The green checks on the last pull request: CI ran before the merge.",
                       "The padlock in the address bar: HTTPS.",
                       "The prelim’s student steps: the same app, now on TiDB Cloud.",
                       "The midterm’s class: Maria saves a score, Ysa sees it locked.",
                       "Sign in as the parent: official grades only, read-only.",
                       "Reload /student/subject: it still works, because of the rewrite to index.html.",
                       "Delete DEMO201 and what the student added.") +
                 '<p class="small">Don’t finalize a term on the live site: a class with a finalized term can’t be deleted. Practise this once there before the day.</p>',
                 section=section,
                 notes="The full script: docs/defense/role-guide.md 3.6. It has not been run on the live site yet. If the site is down, run the local script in 1.6.")
    deck.add("missing", head(f"THE {deck.label.upper()}", "Still missing, and what to say about it") +
             table([["Role", "Missing", "Say this if asked"], *MISSING[k]], ["16%", "36%", "48%"]),
             cls="alt",
             notes=f"True for commit {CHECKED}. docs/defense/role-guide.md {PART[k]}.7. If something isn’t built, say so and say what we would do.")


# One question for each role, from its section of role-guide.md.
ROLE_QUIZ = {
    "prelim": [
        ("PM", "Why did you drop the Admin role?",
         ["It was built, then removed on 2026-12-23 after the instructor suggested it",
          "Its work moved: students own their subjects, professors own their classes, parents ask the student for a link",
          "The API has no administrator routes left, and a test checks that"], "role-guide.md 1.2"),
        ("BACKEND", "What is the N+1 problem? Show me you don’t have it.",
         ["One query for the list, then one more for each row",
          "withRecord() loads everything up front: 2 subjects take 12 queries, and 8 subjects also take 12",
          "Outside production, preventLazyLoading turns a forgotten one into an error"], "role-guide.md 1.3"),
        ("FRONTEND", "The form already checks the fields. Why check them again in Laravel?",
         ["The browser’s check is for the user: fast and friendly",
          "The API’s check is for safety: anyone can send a request without our form"], "role-guide.md 1.4"),
        ("TEST", "What is the difference between your three kinds of test?",
         ["Vitest: one function or component. Fast, and says exactly what broke",
          "Pest: one request through the whole API",
          "Playwright: what a user does, through everything. Slow, but it proves the parts fit"], "role-guide.md 1.5"),
    ],
    "midterm": [
        ("PM", "What personal data do you keep, and who agreed to it?",
         ["The Privacy Notice in the app (/privacy) lists it",
          "The person agreed when they registered. For a student under 18, a parent or guardian did",
          "They can take their data with them in Settings. Only students and parents can delete their account there"], "role-guide.md 2.2"),
        ("BACKEND", "Why a session cookie and not a token in localStorage?",
         ["Any script on the page can read localStorage. An HttpOnly cookie can’t be read by scripts",
          "The cost: cookies are sent by themselves, so we need protection against forged requests"], "role-guide.md 2.3"),
        ("FRONTEND", "What if I type /professor/classes as a student?",
         ["You land on your own dashboard. Try it", "If you call the API behind it, you get a 403"], "role-guide.md 2.4"),
        ("TEST", "When is it 401, and when is it 403?",
         ["401: we don’t know who you are. Signing in may help",
          "403: we know who you are, and the answer is no. Signing in again won’t help"], "role-guide.md 2.5"),
    ],
    "final": [
        ("PM", "The site is down during your demo. What now?",
         ["Check whether it is only starting: wait a minute",
          "Then run the same demo locally with the prelim’s script. Have it ready"], "role-guide.md 3.2"),
        ("BACKEND", "A migration fails in production. What happens?",
         ["set -e stops the script, so Apache never starts and the health check fails",
          "Render keeps the old version running",
          "A migration that got halfway may have changed a table: check the database before trying again"], "role-guide.md 3.3"),
        ("FRONTEND", "Reloading /student/dashboard on a static host should be a 404. Why isn’t it?",
         ["That address isn’t a file. The rewrite answers with index.html",
          "React Router reads the address and shows the page"], "role-guide.md 3.4"),
        ("TEST", "A test fails sometimes and passes sometimes. What do you do?",
         ["Don’t just run it again. Look at the trace Playwright kept",
          "The usual causes: a fixed wait, shared data, a date, or a busy computer",
          "Our Vitest tests freeze the date for that reason"], "role-guide.md 3.5"),
    ],
}

# One "Change this line" drill for each role. Each was really made on a copy, and the tests were run.
DRILLS = {
    "prelim": [
        ("PM", "In enrolments.js, remove notifyDataChanged() from addSubject. What happens?",
         ["The subject is saved, but the list on the page doesn’t show it",
          "No unit or component test notices. The browser test does, after waiting 10 seconds",
          "A good answer to “why do you need three kinds of test?”"], "role-guide.md 1.2.5"),
        ("BACKEND", "In UpdateScoreRequest, delete Gate::authorize(…). What breaks?",
         ["A student can write a score into a classmate’s enrolment by changing the number in the address",
          "That is broken access control, number 1 on the OWASP list. The role check doesn’t help: both are students",
          "One test fails: “answers 404 for a task that isn’t this enrolment’s, and for someone else’s enrolment”"], "role-guide.md 1.3.5"),
        ("FRONTEND", "In grades.js, change weightedTotal / totalWeight to weightedTotal. What breaks?",
         ["Every grade before the last exam is too low: AT 90 alone would show 44.1",
          "With every criterion scored the weights add up to 1, so the mistake hides at the end of the term",
          "21 tests in grades.test.js fail"], "role-guide.md 1.4.6"),
        ("TEST", "Someone deletes the two database lines in phpunit.xml. What happens? Don’t try it.",
         ["The tests would use the database in .env: our own MySQL",
          "RefreshDatabase runs migrate:fresh first, which drops every table. Your data would be gone",
          "So these lines are a safety lock. Nobody changes them without asking"], "role-guide.md 1.5.5"),
    ],
    "midterm": [
        ("PM", "In EnsureAccountIsUsable, delete the consent check. What happens?",
         ["An account nobody agreed for can read and save everything through the API",
          "Six tests fail, all in PrivacyConsentTest",
          "React would still show only the consent screen: the screen is for people, the check is for everyone else"], "role-guide.md 2.2.5"),
        ("BACKEND", "In GradeStatus, delete lockForUpdate(). What breaks?",
         ["No test fails: our tests use SQLite, which ignores that lock, and send one request at a time",
          "On the live database, a score saved at the same moment could slip into a term that was just finalized",
          "The security review sent requests in parallel to a copy with the real kind of database: one winner each time"], "role-guide.md 2.3.5"),
        ("FRONTEND", "In RequireRole, delete the line with roles.includes. What breaks?",
         ["A student can open /professor/classes and sees the page, empty, with an error: the API still answers 403",
          "Five tests fail. One is “sends a student away from another role’s page to their own”"], "role-guide.md 2.4.5"),
        ("TEST", "The app forgets to check the role on an address. Which test notices?",
         ["24 Pest tests, in 14 files. The first is in AccessTest",
          "No Vitest test: they use a pretend API"], "role-guide.md 2.5.5"),
    ],
    "final": [
        ("PM", "In App.jsx, load one page without lazy(). What breaks?",
         ["The app works and every test passes",
          "The step “Performance budget” goes red: 916 kB for the first page, and 680 are allowed",
          "The page brought the chart library with it. That is why this check exists"], "role-guide.md 3.2.5"),
        ("BACKEND", "Make isStale always answer false. What breaks?",
         ["The last one to save wins, in silence. A correction from the other tab is gone",
          "12 tests fail. One is “saves nothing when a task or a score was saved elsewhere, and answers both as they are now”"], "role-guide.md 3.3.5"),
        ("FRONTEND", "When a class file is read, match a close name by itself. What breaks?",
         ["“Dela Cruz, Ana” gets the scores of “Dela Cruz, Anna”",
          "It looks helpful until it is wrong, and then nobody notices",
          "11 tests fail. One is “a close name is suggested, never matched by itself”"], "role-guide.md 3.4.5"),
        ("TEST", "Let QA run in production. Which test notices?",
         ["12 tests, in six files: the routes, each command and the seeder",
          "Each asks in its own way, so one forgotten check is still found"], "role-guide.md 3.5.5"),
    ],
}

EXTRA_QUIZ = {
    "prelim": [
        ("Show me the migration for the scores table.",
         ["database/migrations/…_create_scores_table.php", "task_id and enrolment_id with foreign keys; official_score, student_reported_score",
          "unique(task_id, enrolment_id): one score row per task per student"], "architecture.md §2, the tables"),
        ("What does a validation error return?",
         ["422, with a message and errors: a message for each field", "The Form Request’s rules() produce it, before the controller runs",
          "The browser shows each message under its field (apiErrors.js)"], "backend.md §3"),
    ],
    "midterm": [
        ("What is CSRF, and how do you stop it?",
         ["Another site making your browser send a request here, with your cookie",
          "Laravel 13 accepts a write if the browser marks it as coming from our own site, or if it carries the right CSRF token",
          "Another site can do neither, so it gets a 419"], "role-guide.md 2.3, architecture.md §5"),
        ("How do you stop SQL injection?",
         ["No raw SQL: Eloquent and the query builder send values apart from the SQL",
          "Number route parameters are checked as numbers (whereNumber)",
          "Searched on 2027-01-02: no DB::raw or whereRaw in backend/app, routes or database"], "backend.md §5"),
    ],
    "final": [
        ("How does it get from your laptop to the internet?",
         ["Merge to main: Vercel builds frontend/, and Render builds backend/Dockerfile once the checks pass",
          "Each API start migrates, adds the first data to an empty database, and starts Apache",
          "The browser calls /api on its own site; Vercel passes it on to Render"],
         "role-guide.md 3.1, architecture.md §5"),
        ("Did you use AI for this?",
         ["Yes, for most of the current code: 1,306 of the 1,449 commits on main name Claude", "ai-log.md says where. Say so plainly",
          "Then explain the code as if you wrote it by hand. That is what is graded"], "ai-log.md"),
    ],
}


def build(key):
    d = Deck(key)
    d.add("cover",
          f'<p class="eyebrow">CC013.23 · CODE DEFENSE</p><h1>CompUGrade<br>{d.label} study deck</h1>'
          f'<p class="lead">{ASKS[key]}</p>'
          f'<p class="small">Made from docs/defense/, checked against commit {CHECKED}. The guide and the PDF study pack hold every code link.</p>',
          cls="dark", section="Cover and how to study",
          notes="This deck is made from the Code Defense Guide in docs/defense/. It is not edited by hand: the defense-update skill makes it again before each defense.")
    d.add("study", head("HOW TO STUDY", "Four steps for every topic") +
          grid(4, card("1 · Picture", "Look at the diagram in the guide until you can draw it."),
               card("2 · Trace", "Follow one action from the click to MySQL and back."),
               card("3 · Quiz", "Answer the question out loud, then click to check."),
               card("4 · Self-check", "No notes. Then open the code links in the guide.")) +
          '<p class="lead">In the defense, answer in your own words: the bullets are things to know, not lines to memorise.</p>'
          '<p class="lead">If you don’t know, say which file you would open to find out, and open it.</p>',
          notes="Source: docs/defense/README.md, How to use it, and the start of role-guide.md.")
    specific_intro(d)
    d.add("tiers", head("ARCHITECTURE", "Three tiers, as a restaurant") +
          flow(card("Dining room", "<b>React.</b> Pages and features are what the user sees. lib/ works out the grade. Only services/ calls the API.", "blue"),
               card("Waiter", "<b>Axios.</b> One instance, api.js. Carries the sign-in cookie. Retries a failed read once, a write never.", "amber"),
               card("Kitchen", "<b>Laravel.</b> Routes, middleware, Form Request, controller, Resource. Decides who may be served.", "green"),
               card("Pantry", "<b>MySQL.</b> Tables made only by migrations. Reached only through Eloquent.", "rust")) +
          '<p class="lead">The grade is cooked in the dining room. The kitchen checks and stores the ingredients: rules, tasks and scores.</p>',
          section="The architecture everyone must know",
          notes="The full picture is in architecture.md section 1.")
    d.add("roles", head("ARCHITECTURE", "Three roles, one app") +
          grid(3, card("Student", "Their own subjects, private scores, targets and rules.<br><br>Starts at /student/dashboard", "blue"),
               card("Professor", "Their own classes: the class record, attendance, final grades.<br><br>Starts at /professor/classes", "green"),
               card("Parent", "A linked student’s official grades, and only to read.<br><br>Starts at /parent", "amber")) +
          '<p class="lead">RequireRole decides which page shows: sign in first, then a new password if yours is temporary, then the Privacy Notice, then your own role’s pages.</p>'
          '<p class="lead">The API decides what data comes back. Hiding a page protects nothing.</p>',
          notes="Every page and API group by role: the picture in architecture.md section 2. RequireRole.jsx.")
    d.add("tables", head("ARCHITECTURE", "The core tables") +
          table([["Table", "One row is", "Belongs to"],
                 ["users", "A student, a professor or a parent", ""],
                 ["school_classes", "One subject, taught to one section in one semester", "a subject, a rule, a professor"],
                 ["enrolments", "One student in one class", "a student and a class"],
                 ["tasks", "A quiz, an activity or an exam, in one term", "a class, or one enrolment if it is a custom task"],
                 ["scores", "One task’s score for one student: official and private, side by side", "a task and an enrolment"],
                 ["score_changes", "One change to an official score, with the reason", "a score"],
                 ["class_term_grades", "Where a term is: entering, under review or finalized", "a class"],
                 ["computation_rules", "A grading rule: the criteria and their percentages", "its owner, or nobody if built in"]],
                ["20%", "46%", "34%"]),
          notes="The full diagram with the columns is in architecture.md section 2. Tables are made only by migrations.")
    d.add("save", head("THE MAIN TRACE", "Saving a score, from the box to MySQL") +
          table([["", "Where", "What happens"],
                 ["1", "useScoreSaver.js", "Checks the score is 0 to the maximum, and shows it at once"],
                 ["2", "services/enrolments.js", "saveScore() sends PUT /api/enrolments/12/scores/40"],
                 ["3", "api.js", "Adds the cookie, the CSRF token and the account this tab shows"],
                 ["4", "routes/api.php, middleware", "Signed in? Not too many requests? Account ready? A student?"],
                 ["5", "UpdateScoreRequest", "Their own subject, and still open? Then: digits, 0 to the maximum"],
                 ["6", "ScoreController", "Holds the class, checks again, refuses an official score, saves"],
                 ["7", "EnrolmentResource", "Answers 200 with the task as JSON"],
                 ["8", "notifyDataChanged()", "Open screens that show this subject read it again"]],
                ["5%", "30%", "65%"]),
          cls="alt",
          notes="Everyone gives this trace without notes. If the API says no, the old score comes back. architecture.md section 3 and term-records.md section 3.")
    checks = [("419", "Forged by another site?"), ("401", "Signed in?"), ("429", "60 requests a minute"),
              ("409", "The account this tab shows?"), ("403", "Active, real password, consent"),
              ("403", "Right role?"), ("404", "Does the record exist?"), ("404 / 403", "Policy: may see it? may change it?"),
              ("422", "Is the input valid?"), ("200", "The controller runs")]
    d.add("checks", head("THE BACK END", "Every request passes the same checks") +
          '<div class="grid5">' +
          "".join(f'<div class="card {"green" if c == "200" else "rust"}"><h3>{c}</h3><p class="txt">{n}. {name}</p></div>'
                  for n, (c, name) in enumerate(checks, start=1)) +
          "</div>"
          '<p class="lead">In this order. Each card shows the status code you get when that check says no.</p>',
          section="The back end and the grade maths",
          notes="Sanctum (CSRF), auth:sanctum, throttle:api, the same-account check, account, role, route model binding, then the Form Request: authorize through the policy, then rules. Hosted, two come before all of these: it came through Vercel (403) and it is at most 5 MB (413). backend.md section 3.")
    d.add("mwp", head("THE BACK END", "Middleware, policy, Form Request") +
          grid(3, card("Middleware", "Checks about the user, for a whole group of routes: signed in, account ready, role."),
               card("Policy", "Checks about the user and one record: is this your enrolment? 404 if you may not see it, 403 if you may not change it."),
               card("Form Request", "authorize() asks the policy first, then rules() checks the input. Only then does the controller run.")) +
          '<p class="lead">404 and not 403 for someone else’s record: a 403 would say that it exists.</p>',
          notes="backend.md sections 4 and 5.")
    d.add("pipeline", head("THE GRADE MATHS", "How a grade is computed") +
          flow(card("1 · Task", "Pick its score. Score ÷ maximum × 100.", "blue"),
               card("2 · Criterion", "The average of its tasks.", "blue"),
               card("3 · Term", "Each criterion × its weight, divided by the weights that have a grade.", "blue"),
               card("4 · Rule", "The rule’s own table and rounding, if it has them.", "blue"),
               card("5 · Final", "The average of the class’s terms that have a grade.", "blue")) +
          '<p class="lead">Plain functions in frontend/src/lib/, with tests beside them. The API checks the rule and the scores again before it stores them.</p>'
          '<p class="lead">A criterion with no score is left out. An exam nobody has taken doesn’t count as zero, unless the rule says so.</p>',
          notes="grade-maths.md section 1.")
    d.add("threestate", head("THE GRADE MATHS", "Which score counts") +
          table([["The task has", "Official grade", "Expected grade"],
                 ["An official score", "The official score", "The official score"],
                 ["Only the student’s own score", "Left out", "The student’s own score"],
                 ["No score", "Left out, or 0 if the rule says “Empty tasks: counted as zero”", "Left out"],
                 ["It is a custom task the student added", "Left out", "The student’s own score"]],
                ["34%", "36%", "30%"]) +
          '<p class="lead">Once the professor releases a term, only official scores count in it, and the student sees one grade instead of two.</p>'
          '<p class="lead">An own score above the task’s maximum never counts.</p>',
          notes="grades.js pickScore and countedTasks. grade-maths.md section 3.")
    d.add("example", head("WORKED EXAMPLE", "IT101, Prelim, the seed student") +
          '<div class="row"><div class="col" style="width:980px">' +
          table([["Task", "Max", "Official", "Own"],
                 ["AT 1", "20", "18", ""], ["AT 2 (custom)", "50", "", "45"],
                 ["TLA 1", "100", "", "45 (typed)"], ["Prelim Exam", "100", "", ""]],
                ["40%", "16%", "22%", "22%"]) +
          '<p class="small">Rule: AT 0.49, TLA 0.21, Exam 0.30. Only criteria with a score count.</p></div>'
          '<div class="col" style="width:640px">'
          '<div class="card"><p class="txt">Official, AT only</p><p class="big">90%</p></div>'
          '<div class="card"><p class="txt">Expected after the 45: (0.49×90 + 0.21×45) ÷ 0.70</p><p class="big">76.5%</p></div>'
          "</div></div>",
          cls="alt",
          notes="These numbers come from running the real functions on the seed data, again on 2027-01-02. grade-maths.md section 3.")
    d.add("sandbox", head("WORKED EXAMPLE", "The sandbox: what do I need on what is left?",
                          "Scored tasks are fixed at A. What is left weighs B. Solve A + B × R = target for R.") +
          '<div class="grid3">'
          '<div class="card"><p class="txt">Target 90: A = 44.1, B = 0.51</p><p class="big">90%</p></div>'
          '<div class="card"><p class="txt">After the 45: impossible, best 83.55%</p><p class="big bad">121.5%</p></div>'
          '<div class="card"><p class="txt">Target 80 after the 45, rounded up</p><p class="big">88.17%</p></div>'
          "</div>"
          '<p class="lead">Over 100: impossible, so it shows the best you can still get. 0 or less: you are already there.</p>',
          notes="sandbox.js getSandboxPlan. grade-maths.md section 3.")
    d.add("shares", '<p class="eyebrow">THE GRADE MATHS</p><h2>100% = 10000 share units</h2>'
          '<p class="lead">Rule percentages are integers, so siblings always add up to exactly 100%: 0.1 + 0.2 never drifts. Rounded children use the largest-remainder method.</p>',
          cls="accent", notes="rules.js TOTAL_SHARE and getEffectiveShares. grade-maths.md section 4.")
    d.add("professor", head("THE ROLES", "Professor: one save for the whole class record") +
          flow(card("1 · Send", "Only what changed, each with the time it was last changed."),
               card("2 · Lock", "One transaction holds the class, its tasks, scores and marks.", "amber"),
               card("3 · Compare", "Anything newer in the database? 409 with the newer values, and nothing is written.", "rust"),
               card("4 · Write", "Tasks, scores and attendance. Each changed score gets a history row with the reason.", "green")) +
          '<p class="lead">Two professors save the same score at once: the first wins, and the second sees the newer score.</p>',
          section="The roles, and what protects the data",
          notes="ClassRecordController, OfficialScores, lockForUpdate. professor.md section 3.")
    d.add("term", head("THE ROLES", "When a grade is final") +
          flow(card("Entering scores", "The professor adds and changes scores. The student sees an official and an expected grade.", "blue"),
               card("Under review", "Released. The student sees one grade, from official scores only, and can ask about a score.", "amber"),
               card("Finalized", "Nobody can change its tasks or scores: 403.", "green")) +
          '<p class="lead">Each term moves on its own. It won’t move forward while a question about a score hasn’t been read.</p>'
          '<p class="lead">The professor can reopen a finalized term, but only with a reason, and the students see it.</p>',
          notes="GradeStatus.php move(): locks the class, checks the term is where the professor thought it was (409), writes one history row. professor.md section 3, role-guide.md 2.3.")
    d.add("parent", head("THE ROLES", "Parent: only after the student agrees") +
          grid(2, card("With the student’s link or QR code", "The student makes it in Settings and shares it. The parent opens it, signs in, and is linked.", "blue"),
               card("With the student’s details", "The parent asks. Nothing shows until the student allows it. The student can also decline.", "amber")) +
          '<p class="lead">A parent sees official grades only. Never private scores, custom tasks, targets or plans: the API doesn’t send them.</p>'
          '<p class="lead">Either of them can remove the link. The weekly email needs both to agree, and never has a name, a subject or a grade.</p>',
          notes="ParentLinkController, StudentEnrolmentController, WeeklyEmail. parent.md sections 1 and 3.")
    d.add("security", head("SECURITY", "What protects the data") +
          table([["Threat", "Protection"],
                 ["Someone else’s grades", "A policy on every record: 404 if you may not see it"],
                 ["A guessed password", "5 sign-ins a minute; the same message for a wrong email or password; hashed with bcrypt"],
                 ["A forged request", "Our own site or the right CSRF token, else 419"],
                 ["Injection", "Eloquent sends values apart from the SQL; no raw SQL"],
                 ["A student faking an official score", "Only their own column is read, and an official score is refused (422)"],
                 ["Two people saving at once", "The time of the last change is sent back; 409 with the newer values"],
                 ["A grade changed after it was final", "A finalized term refuses every change (403)"],
                 ["Personal data without permission", "A signed-in account opens only the consent screen until the Privacy Notice is agreed to"]],
                ["34%", "66%"]),
          notes="backend.md section 6 and role-guide.md 2.3.")
    specific_outro(d)
    common = [
        ("Walk me through saving a score.",
         ["Enter: the screen checks it and shows it at once, then sends PUT /api/enrolments/{id}/scores/{task}",
          "Signed in, role, then UpdateScoreRequest: the policy, then 0 to the maximum",
          "ScoreController saves; the JSON comes back; the screens that show it read again"],
         "role-guide.md 1.1, architecture.md §3"),
        ("Why 404 and not 403 for someone else’s record?",
         ["Ids are numbers in a row: a 403 would say “this exists”", "404 gives the same answer for “not yours” and “not there”",
          "403 is for a record you may see but not change (ChecksAccess)"], "role-guide.md 2.1, backend.md §5"),
        ("How are passwords stored?",
         ["Hashed with bcrypt by the model’s hashed cast", "Never sent back: hidden on the model, left out of UserResource",
          "Signing in hashes the typed password and compares"], "backend.md §5, auth.md §5"),
        ("What does “renormalised” mean?",
         ["Only criteria with a grade count", "Their weights are divided by the weights that counted",
          "So it is the grade so far, not missing work counted as 0"], "grade-maths.md §5"),
        ("What stops two professors overwriting each other’s scores?",
         ["Each score is sent with the time it last changed", "The API locks the rows (lockForUpdate) inside one transaction",
          "Anything newer: 409 with the current values, and nothing is written"], "professor.md §5"),
        ("Can a parent see a student’s own scores?",
         ["No. Only after an approved link, and only official scores", "ParentEnrolmentResource never sends private scores, custom tasks, targets or plans",
          "Without an approved link the API answers 404"], "parent.md §5"),
    ] + EXTRA_QUIZ[key]
    for number, (question, answers, source) in enumerate(common, start=1):
        quiz(d, f"quiz-{number}", number, question, answers, source,
             section="Self-quiz for everyone: answer out loud, then click" if number == 1 else None)
    for number, (who, question, answers, source) in enumerate(ROLE_QUIZ[key], start=len(common) + 1):
        quiz(d, f"quiz-{number}", number, question, answers, source, who,
             section="One question for each role" if number == len(common) + 1 else None)
    asked = len(common) + len(ROLE_QUIZ[key])
    for number, (who, question, answers, source) in enumerate(DRILLS[key], start=asked + 1):
        quiz(d, f"quiz-{number}", number, question, answers, source, who, kind="CHANGE THIS LINE",
             section="Change this line: what breaks?" if number == asked + 1 else None)
    d.add("check", head("BEFORE THE DEFENSE", "Self-check, without notes") +
          '<ul class="list">'
          "<li>Draw the three tiers and name the folder for each.</li>"
          "<li>Give the save-a-score trace, with every status code that could stop it.</li>"
          "<li>Compute the seed student’s expected Prelim grade after the 45 (76.5%).</li>"
          "<li>Answer every question in your role’s section, in every part so far.</li>"
          "<li>Explain your role’s walkthroughs with the code open and the explanation covered.</li>"
          "<li>Explain one decision in each chapter you own, and its reason.</li>"
          "<li>Say what is still missing for your role, and what we would do.</li>"
          "</ul>"
          '<p class="small">Everything here is in docs/defense/: start with role-guide.md.</p>',
          cls="dark", section="Self-check before the defense",
          notes="Each chapter of docs/defense/ ends with its own self-check.")
    return d


def write(deck):
    root = OUT / deck.key / "project"
    (root / "slides").mkdir(parents=True, exist_ok=True)
    index = {
        "v": 5,
        "createdOnFiles": {"v": 1, "at": NOW},
        "lists": "css",
        "format": {"v": 1, "shared": ["project/deck.css"]},
        "title": f"CompUGrade Code Defense: {deck.label} deck",
        "cover": "cover",
        "order": [sid for sid, _ in deck.slides],
        "sections": deck.sections,
        "faces": {
            "khand": {"family": "Khand", "href": "https://fonts.googleapis.com/css2?family=Khand:wght@500;600;700&display=swap"},
            "inter": {"family": "Inter", "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap"},
            "jetbrains-mono": {"family": "JetBrains Mono", "href": "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&display=swap"},
        },
        "designSystems": [],
    }
    (root / "deck.json").write_text(json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8")
    (root / "deck.css").write_text(CSS, encoding="utf-8")
    for sid, html in deck.slides:
        (root / "slides" / f"{sid}.html").write_text(html, encoding="utf-8")
    print(deck.key, len(deck.slides), "slides")


for key in ("prelim", "midterm", "final"):
    write(build(key))
