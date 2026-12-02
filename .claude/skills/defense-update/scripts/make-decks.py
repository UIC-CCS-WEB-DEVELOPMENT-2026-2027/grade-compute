"""Writes the three study decks' files (T-JM-92) into <out>/<defense>/project/.

    python .claude/skills/defense-update/scripts/make-decks.py <out folder>

The decks are artifacts made from the Slides type, private to the owner until shared:

    prelim   f487cfb0-a6aa-454c-b77f-0ae22bbd7f05  https://claude.ai/artifact/XCMEcDco15jSJ9UPeM9jRE
    midterm  84167fe7-4c58-4e89-95ce-c77a7b59be37  https://claude.ai/artifact/HK2T4fcTT883gCLq2ajGQe
    final    103b1e2c-3304-4070-8f1b-4cfb0659cb25  https://claude.ai/artifact/31FM2F8v1Brq2xS6F73YGt

Every slide's words come from docs/defense/: when a chapter changes, change the slide here, never
in the deck. IMAGES holds each deck's uploaded diagrams (/_blob ids): after re-rendering a diagram,
upload it to each deck and put the new id here. The diagrams come from the chapters' Mermaid
blocks, the draw.io pictures, and the slide-only versions in ../deck-diagrams/ (left to right, so
they fit a 16:9 slide). The <out> folder must be inside the working folder for the upload and
publish tools; publish deck.json, deck.css and the cover first, then the other slides.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(sys.argv[1])
NOW = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

IMAGES = {
    "prelim": dict(tiers="7a657c9b125c79f4d555eb19a96f1bc5", roles="89accb2ad2cc25c500bc4898771639da",
                   er="f256367001a12c3dfab3ae61eeb77d9f", save="5c140a9514b8f27ed68f34e499461aa1",
                   pipeline="cf898af7a7d43e847f4f49f381e2166b", threestate="e8d04fa1989c44b7e0f6727b4cd9c38a",
                   sandbox="08e7a54ba027dca1ca819d26ee1016ba", professor="11112f27ff06691cbc51807662961284",
                   parent="9a95c369e86f40f4acfa025035d6c64b"),
    "midterm": dict(tiers="32e1a265e6f02830be3b41799df4d6a3", roles="f3e78ea7f1b72c940844539ee9bbb8ac",
                    er="e0350f8826af72b7ade8619c16339b8b", save="fd03897cc9ccb2da6df0bb086040ec3f",
                    pipeline="1ca358bb2cad5241615deff486f219ad", threestate="cb6e55bb483be7aa3c491ee74467c044",
                    sandbox="7f551d07e7204c22e48481ce37bb9879", professor="a2dadfb14b5a717a339905db3f86805e",
                    parent="9636443dfb4cefe5ae319ce00bf5e4d2"),
    "final": dict(tiers="5d764904db3b1b239a827e66fa409d05", roles="4a3a0ab2a41d55ed0719f274f983e103",
                  er="f3a24c88009a05de5043330248683025", save="df24c3d6a7dc77439a271d868b984485",
                  pipeline="8bcaf7851bad76719287077312e41995", threestate="9b650b5350fcca29af193c87e90ab9c3",
                  sandbox="730cd22bb9a1b56d71cfaf5baf546547", professor="d7a38fed2d7dd1c70c94afc016863014",
                  parent="8938f70fe922d8906d8193ccaf7967d1", hosting="89c0e7450f0a3e401fcc43c0a88fb30d"),
}

LABEL = {"prelim": "Prelim", "midterm": "Midterm", "final": "Final"}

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
.card { background: #FCFDFF; border: 2px solid #D6DEEB; border-radius: 20px; padding: 32px; display: flex; flex-direction: column; gap: 12px; }
section.dark .card { background: #1E2D52; border-color: #33467A; }
section.dark .card h3 { color: #F7F8FB; }
.card .txt { font-size: 24px; color: #3A4660; }
section.dark .card .txt { color: #BFD0EC; }
.code { font-family: 'JetBrains Mono', 'Courier New', monospace; font-size: 24px; color: #1D4ED8; }
.big { font-family: 'Khand', Arial, sans-serif; font-size: 120px; font-weight: 600; line-height: 1.0; color: #1D4ED8; }
.bad { color: #B33F0A; }
.fig { object-fit: contain; background: #FCFDFF; border-radius: 16px; align-self: center; }
.row { display: flex; gap: 40px; align-items: center; }
.col { display: flex; flex-direction: column; gap: 24px; }
.list { font-size: 32px; color: #2B3550; display: flex; flex-direction: column; gap: 12px; }
section.dark .list { color: #D9E2F2; }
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

    def img(self, name):
        return f"/_blob/{IMAGES[self.key][name]}"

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


def figure(deck, name, alt, width, height):
    return (f'<img class="fig" src="{deck.img(name)}" alt="{esc(alt)}" '
            f'style="width:{width}px; height:{height}px">')


def card(title, text):
    return f'<div class="card"><h3>{title}</h3><p class="txt">{text}</p></div>'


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


def quiz(deck, sid, number, question, answers, source):
    items = "".join(f"<li>{a}</li>" for a in answers)
    body = (f'<div class="head"><p class="eyebrow">SELF-QUIZ · Q{number}</p><h2>{question}</h2>'
            f'<p class="hint">Answer out loud, then click to check.</p></div>'
            f'<ul class="answer fragment">{items}</ul>'
            f'<p class="small">More: {source}</p>')
    deck.add(sid, body, notes=f"Self-quiz {number}. The full answer, with code links: {source}.")


# ---------------------------------------------------------------------------
# What each defense asks, and its own slides
# ---------------------------------------------------------------------------
ASKS = {
    "prelim": "A local React + Laravel CRUD demo: the app on port 5173 talks to the API on port 8000, which stores data in MySQL through migrations and Eloquent.",
    "midterm": "An API security exam and the AT2 audit. Course outcome CO2 names WCAG 2.2, OWASP and Playwright.",
    "final": "A cloud demo of the deployed app, and the one-on-one code defense: each student explains the code they submitted, line by line.",
}


def specific_intro(deck):
    k = deck.key
    if k == "prelim":
        deck.add("asks", head("THE PRELIM", "A local React + Laravel CRUD demo") +
                 '<div class="grid3">' +
                 card("React · port 5173", "<span class='code'>npm run dev</span> in frontend/. Vite forwards /api and /sanctum to Laravel.") +
                 card("Laravel · port 8000", "<span class='code'>php artisan serve</span> in backend/. 93 routes in routes/api.php.") +
                 card("MySQL · webdev2", "Laragon. 32 migrations; <span class='code'>php artisan migrate:fresh --seed</span> loads the seed data.") +
                 "</div>" +
                 '<p class="lead">Everything the prelim asks for is built and on main.</p>',
                 section="What this defense asks, and where we stand",
                 notes="From the CC013.23 documents. Check against the syllabus. Source: docs/defense/rehearsal/prelim.md section 1 and 2.")
        deck.add("crud", head("THE PRELIM", "CRUD, from the browser to the controller") +
                 table([["", "Action", "Browser", "API"],
                        ["Create", "Add a subject", "AddSubjectForm.jsx", "EnrolmentController@store"],
                        ["Create", "Add a custom task", "CurrentTermRecords.jsx", "CustomTaskController@store"],
                        ["Read", "The student’s subjects", "services/enrolments.js", "EnrolmentController@index"],
                        ["Update", "Enter a score", "CurrentTermRecords.jsx", "ScoreController@update"],
                        ["Update", "Edit a rule", "useRuleEditor.js", "RuleController@update"],
                        ["Delete", "Remove a subject", "services/enrolments.js", "EnrolmentController@destroy"],
                        ["Delete", "Delete a rule", "services/rules.js", "RuleController@destroy"]],
                       ["12%", "26%", "30%", "32%"]),
                 notes="Line links for each row: docs/defense/rehearsal/prelim.md, CRUD in the code.")
    elif k == "midterm":
        deck.add("asks", head("THE MIDTERM", "An API security exam and the AT2 audit") +
                 '<div class="grid3">' +
                 card("API security exam", "Who may call what, and how the API refuses everything else.") +
                 card("AT2 audit", "Its checklist isn’t in the repository yet. Add it to rehearsal/midterm.md when the professor gives it.") +
                 card("CO2", "WCAG 2.2 (audited, T-JM-12), OWASP, and Playwright end-to-end tests for every role.") +
                 "</div>" +
                 '<p class="lead">The security exam is about the checks on the next slides: know each one and its status code.</p>',
                 section="What this defense asks, and where we stand",
                 notes="Source: docs/defense/rehearsal/midterm.md sections 1 and 2.")
    else:
        deck.add("asks", head("THE FINAL", "A cloud demo and the code defense") +
                 figure(deck, "hosting", "Browser to Vercel, rewrites to Render, which reaches TiDB Cloud over TLS; GitHub merges deploy both", 1664, 306) +
                 '<div class="grid3">' +
                 card("Vercel", "grade-compute.vercel.app; only main deploys; /api and /sanctum rewritten to the API.") +
                 card("Render", "compugrade-api in Docker, Singapore. Each start migrates, seeds an empty database, prunes, starts Apache.") +
                 card("TiDB Cloud", "MySQL-compatible, over TLS. Secrets live only in Render’s settings.") +
                 "</div>",
                 section="What this defense asks, and where we stand",
                 notes="Source: docs/defense/rehearsal/final.md section 2.")


def specific_outro(deck):
    k = deck.key
    if k == "prelim":
        deck.add("demo", head("THE PRELIM", "Demo script") +
                 '<ol class="list">'
                 "<li>Start: migrate:fresh --seed, serve, npm run dev.</li>"
                 "<li>Sign in as the seed student. IT101: official 90%, expected 90%.</li>"
                 "<li>Open IT101, Prelim: AT 1 is locked (official 18/20).</li>"
                 "<li>Type 45 in TLA 1: expected drops to 76.5%. Show the PUT.</li>"
                 "<li>Sandbox, target 80: 88.17% on the exam.</li>"
                 "<li>Duplicate the template rule, change the copy, save.</li>"
                 "<li>Add a subject, remove it; show the rows in MySQL.</li>"
                 "</ol>"
                 '<p class="small">Check the date first: IT101 is first semester 2026-2027. From January 2027, add a fresh subject before the demo.</p>',
                 section="The demo, and the questions to drill",
                 notes="Seed accounts: backend/database/seeders/UserSeeder.php. Full script: docs/defense/rehearsal/prelim.md section 3.")
    elif k == "midterm":
        deck.add("owasp", head("THE MIDTERM", "OWASP, answered from our code") +
                 table([["Category", "Our answer"],
                        ["Broken access control", "Role middleware, then a policy per record; 404 for what you can’t see. PolicyMatrixTest tries every role on every record."],
                        ["Cryptographic failures", "Passwords hashed with bcrypt; session ids and link codes stored as SHA-256 hashes."],
                        ["Injection", "Eloquent only, values bound; no raw SQL anywhere in backend/; React escapes output."],
                        ["Authentication failures", "5 sign-ins a minute; the same message for a wrong email or password; session regenerated."],
                        ["Security misconfiguration", "APP_DEBUG=false hosted; JSON errors; secrets only in Render; security headers on Vercel."],
                        ["Logging and monitoring", "Every administrator action in the activity log, in the same transaction, kept two years."]],
                       ["30%", "70%"]),
                 section="The demo, and the questions to drill",
                 notes="Source: docs/defense/rehearsal/midterm.md section 3, and backend.md section 6.")
        deck.add("todo", head("THE MIDTERM", "Before the exam", "Two things the guide can’t do for you.") +
                 '<div class="grid2">' +
                 card("The AT2 checklist", "Get it from the professor, add it to rehearsal/midterm.md, and answer each item with a code link or a board task.") +
                 card("Security audit (T-JM-44)", "Approved, not run yet: it runs only when the owner says. Decide whether it should run before the exam.") +
                 "</div>",
                 notes="Source: docs/defense/rehearsal/midterm.md section 4.")
    else:
        deck.add("demo", head("THE FINAL", "Cloud demo script") +
                 '<ol class="list">'
                 "<li>Open grade-compute.vercel.app a minute early: the free API host sleeps after about 15 minutes.</li>"
                 "<li>Student: the prelim demo’s steps, on the deployed site.</li>"
                 "<li>Professor: change a score in IT101’s class record, with a reason, and save.</li>"
                 "<li>Student again: the new official score is locked, and listed under “Official score changes”.</li>"
                 "<li>Administrator: the overview, a pending request, the activity log.</li>"
                 "<li>Parent: the linked student’s official grades, nothing else.</li>"
                 "</ol>",
                 section="The demo, and the questions to drill",
                 notes="Seed accounts: backend/database/seeders/UserSeeder.php. Source: docs/defense/rehearsal/final.md section 4.")
        deck.add("backup", head("THE FINAL", "Not done yet: the first backup", "The backup plan exists, but the first own copy of the database and the restore test haven’t been done.") +
                 '<div class="grid2">' +
                 card("Why it matters", "The hosted database holds real accounts, and TiDB’s free plan keeps only one day of its own backups.") +
                 card("What to do", "docs/BACKUP_PLAN.md sections 3 and 5: make the copy, then restore it once to prove it works.") +
                 "</div>",
                 cls="alt", notes="Source: docs/BACKUP_PLAN.md and rehearsal/final.md section 5.")


EXTRA_QUIZ = {
    "prelim": [
        ("Show me the migration for the scores table.",
         ["database/migrations/…_create_scores_table.php", "task_id and enrolment_id with foreign keys; official_score, student_reported_score",
          "unique(task_id, enrolment_id): one score row per task per student"], "architecture.md, the tables"),
        ("What does a validation error return?",
         ["422, with message and errors: one message per field", "The Form Request’s rules() produce it, before the controller runs",
          "The browser shows each message under its field (apiErrors.js)"], "backend.md §3"),
    ],
    "midterm": [
        ("What is CSRF, and how does Sanctum stop it?",
         ["Another site making your browser send a request with your cookie", "Sanctum sets an XSRF-TOKEN cookie; Axios copies it into the X-XSRF-TOKEN header",
          "Another site can’t read the cookie, so it can’t send the header: 419"], "architecture.md §5"),
        ("How do you stop SQL injection?",
         ["No raw SQL: Eloquent and the query builder send values as bound parameters",
          "Number route parameters are checked as numbers (whereNumber)", "Searched on 2026-12-03: no DB::raw or whereRaw in backend/"], "backend.md §5"),
    ],
    "final": [
        ("How does it get from your laptop to the internet?",
         ["Merge to main: Vercel builds frontend/, Render builds backend/Dockerfile",
          "Each API start: optimize, migrate, seed an empty database, prune, Apache", "The browser calls /api on its own site; Vercel rewrites it to Render"],
         "architecture.md §5, rehearsal/final.md"),
        ("Did you use AI for this? What did you change?",
         ["Answer honestly: 745 of the 881 commits on main carry a Claude trailer", "Name what you checked: tests, the trace, the policy",
          "Then explain the code as if you wrote it by hand"], "ai-log.md"),
    ],
}


def build(key):
    d = Deck(key)
    d.add("cover",
          f'<p class="eyebrow">CC013.23 · CODE DEFENSE</p><h1>CompUGrade<br>{d.label} study deck</h1>'
          f'<p class="lead">{ASKS[key]}</p>'
          '<p class="small">Made from docs/defense/ at commit e4aa8de. The PDF study pack and the guide hold every code link.</p>',
          cls="dark", section="Cover and how to study",
          notes="This deck is made from the Code Defense Guide in docs/defense/. It is not edited by hand: the defense-update skill makes it again before each defense.")
    d.add("study", head("HOW TO STUDY", "Four steps for every topic") +
          '<div class="grid4">' +
          card("1 · Picture", "Look at the diagram until you can draw it.") +
          card("2 · Trace", "Follow one action from the click to MySQL and back.") +
          card("3 · Quiz", "Answer the question out loud, then click to check.") +
          card("4 · Self-check", "No notes. Then open the code links in the guide.") +
          "</div>" +
          '<p class="lead">In the defense, answer in your own words: the bullets are things to know, not lines to memorise.</p>',
          notes="Source: docs/defense/README.md, How to use it.")
    specific_intro(d)
    d.add("tiers", head("ARCHITECTURE", "Three tiers, as a restaurant") +
          figure(d, "tiers", "Dining room React, waiter Axios, kitchen Laravel, pantry MySQL, with the main files of each", 1464, 580),
          section="The architecture everyone must know",
          notes="The grade is cooked in the dining room (frontend/src/lib/); the kitchen checks and stores the ingredients. architecture.md section 1.")
    d.add("roles", head("ARCHITECTURE", "Four roles, one app") +
          figure(d, "roles", "Login, the RequireRole guard, then each role's home, pages and API group; Settings for every role", 940, 580),
          notes="RequireRole decides which page shows; the API decides what data comes back. architecture.md section 2.")
    d.add("tables", head("ARCHITECTURE", "The core tables") +
          figure(d, "er", "Entity diagram: users, school classes, enrolments, tasks, scores and their relations", 1536, 480) +
          '<p class="small">Made only by migrations. A score row holds both the professor’s official score and the student’s own.</p>',
          notes="The full diagram with the columns is in architecture.md section 2.")
    d.add("save", head("THE MAIN TRACE", "Saving a score, from the box to MySQL") +
          figure(d, "save", "Sequence: the student types, CurrentTermRecords shows it, saveScore sends PUT, Laravel checks and saves, the answer comes back", 1050, 580),
          cls="alt",
          notes="Everyone gives this trace without notes. architecture.md section 3 and term-records.md section 3.")
    steps = [("419", "CSRF header"), ("401", "Signed in"), ("429", "60 a minute"),
             ("404", "Record exists"), ("403", "Account usable"), ("403", "Role allowed"),
             ("404 / 403", "Policy"), ("422", "Validation"), ("200", "Controller")]
    d.add("checks", head("THE BACK END", "Every request passes the same checks") +
          '<div class="grid3">' +
          "".join(f'<div class="card"><h3{" class=\"bad\"" if code != "200" else ""}>{code}</h3><p class="txt">{n + 1} · {name}</p></div>'
                  for n, (code, name) in enumerate(steps)) +
          "</div>",
          section="The back end and the grade maths",
          notes="In order: Sanctum (CSRF), auth:sanctum, throttle, route model binding, account, role, then the Form Request: authorize through the policy, then rules. backend.md section 3.")
    d.add("mwp", head("THE BACK END", "Middleware, policy, Form Request") +
          '<div class="grid3">' +
          card("Middleware", "Checks about the user, for a whole group of routes: signed in, account usable, role.") +
          card("Policy", "Checks about the user and one record: is this your enrolment? 404 if you may not see it, 403 if you may not change it.") +
          card("Form Request", "authorize() calls the policy first, then rules() checks the input. Only then the controller runs.") +
          "</div>",
          notes="backend.md sections 4 and 5.")
    d.add("pipeline", head("THE GRADE MATHS", "How a grade is computed") +
          figure(d, "pipeline", "Task pick, task percentage, criterion mean, weighted term, rule settings, final mean", 1664, 238) +
          '<p class="lead">Pure functions in frontend/src/lib/, with tests beside them. The API re-checks the rule and the scores before storing them.</p>',
          notes="grade-maths.md section 1.")
    d.add("threestate", head("THE GRADE MATHS", "The 3-state score pick") +
          figure(d, "threestate", "Official grade skips custom tasks and uses only official scores; expected uses official, else self-reported", 1600, 553),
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
          notes="These numbers come from running the real functions on the seed data. grade-maths.md section 3.")
    d.add("sandbox", head("WORKED EXAMPLE", "The sandbox solves A + B × R = target") +
          figure(d, "sandbox", "Scored tasks fixed, open tasks are slots, the term grade is a line in R, solve for R", 1350, 260) +
          '<div class="grid3">' +
          '<div class="card"><p class="txt">Target 90: A = 44.1, B = 0.51</p><p class="big">90%</p></div>'
          '<div class="card"><p class="txt">After the 45: impossible, best 83.55%</p><p class="big bad">121.5%</p></div>'
          '<div class="card"><p class="txt">Target 80 after the 45, rounded up</p><p class="big">88.17%</p></div>'
          "</div>",
          notes="sandbox.js getSandboxPlan. grade-maths.md section 3.")
    d.add("shares", '<p class="eyebrow">THE GRADE MATHS</p><h2>100% = 10000 share units</h2>'
          '<p class="lead">Rule percentages are integers, so siblings always add up to exactly 100%: 0.1 + 0.2 never drifts. Rounded children use the largest-remainder method.</p>',
          cls="accent", notes="rules.js TOTAL_SHARE and getEffectiveShares. grade-maths.md section 4.")
    d.add("professor", head("THE ROLES", "Professor: one save for the whole class record") +
          figure(d, "professor", "Sequence: the professor saves, the API locks rows, answers 409 if anything changed, else writes tasks, scores and attendance", 1323, 560),
          section="The other roles, and what protects the data",
          notes="One transaction; lockForUpdate; 409 with the newer values; a score_changes row for every changed saved score. professor.md section 3.")
    d.add("admin-parent", head("THE ROLES", "Administrator and parent") +
          '<div class="row"><div class="col" style="width:1060px">' +
          card("Administrator", "Approves professors, links student-made subjects, manages accounts. Every action writes the activity log in the same transaction; a decision already made answers 409.") +
          card("Parent", "Sees a child’s official grades only after the student allows and an administrator approves. Never self-reported scores, custom tasks or plans.") +
          "</div>" + figure(d, "parent", "Parent link states: waiting for student, pending, approved or rejected", 460, 568) + "</div>",
          notes="admin.md and parent.md.")
    d.add("security", head("SECURITY", "What protects the data") +
          table([["Threat", "Protection"],
                 ["Someone else’s grades", "A policy on every record: 404 if you may not see it"],
                 ["Stolen password", "bcrypt hashes; 5 sign-ins a minute; same message for wrong email or password"],
                 ["Forged request", "Sanctum’s XSRF-TOKEN cookie copied into a header (419 otherwise)"],
                 ["Injection", "Eloquent with bound values; no raw SQL"],
                 ["A student faking an official score", "Not in the request’s fields, and the controller refuses it (422)"],
                 ["Two people saving at once", "updatedAt sent back; 409 with the newer values"]],
                ["34%", "66%"]),
          notes="backend.md section 6 and rehearsal/midterm.md section 2.")
    specific_outro(d)
    common = [
        ("Walk me through saving a score.",
         ["Leave the box: saveTaskScore shows it at once, then saveScore sends PUT /api/enrolments/{id}/scores/{task}",
          "auth:sanctum, throttle, account, role:student, then UpdateScoreRequest: the policy, then 0 to max",
          "ScoreController saves; the JSON comes back; notifyDataChanged makes screens read again"],
         "architecture.md §3, term-records.md §3"),
        ("Why 404 and not 403 for someone else’s record?",
         ["Ids are numbers in a row: a 403 would say “this exists”", "404 says nothing, so nobody can count other people’s records",
          "403 is only for a record you may see but not change (ChecksAccess)"], "backend.md §5"),
        ("How are passwords stored?",
         ["Hashed with bcrypt by the model’s hashed cast", "Never sent back: hidden on the model, left out of UserResource",
          "Auth::attempt hashes the typed password and compares"], "auth.md §5"),
        ("What does “renormalised” mean?",
         ["Only criteria with a grade count", "Their weights are divided by the weights that counted",
          "So it is the grade so far, not missing work counted as 0"], "grade-maths.md §5"),
        ("What stops two professors overwriting each other’s scores?",
         ["Each cell goes back with the updatedAt it was loaded with", "The API locks the rows (lockForUpdate) inside one transaction",
          "Anything newer: 409 with the current values, and nothing is written"], "professor.md §5"),
        ("Can a parent see a student’s own scores?",
         ["No. Only after an approved link, and only official scores", "ParentEnrolmentResource never sends self-reported scores, custom tasks, targets or plans",
          "Without an approved link the API answers 404"], "parent.md §5"),
    ] + EXTRA_QUIZ[key]
    for number, (question, answers, source) in enumerate(common, start=1):
        quiz(d, f"quiz-{number}", number, question, answers, source)
        if number == 1:
            d.sections[f"s{len(d.sections) + 1}"] = {"description": "Self-quiz: answer out loud, then click", "start": "quiz-1"}
    d.add("check", head("BEFORE THE DEFENSE", "Self-check, without notes") +
          '<ul class="list">'
          "<li>Draw the three tiers and name the folder for each.</li>"
          "<li>Give the save-a-score trace, with every status code that could stop it.</li>"
          "<li>Compute the seed student’s expected Prelim grade after the 45 (76.5%).</li>"
          "<li>Explain one decision in each chapter you own, and its reason.</li>"
          "<li>Answer every question in your chapters’ self-quiz out loud.</li>"
          "</ul>"
          '<p class="small">Then run /defense-update for this defense, and study the PDF study pack.</p>',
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
