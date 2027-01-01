// The versions the "What's new" page lists (T-JM-93), newest first: the same
// versions as CHANGELOG.md, in words for the people who use the app (no pull
// requests, task codes or file names). Add a new version at the top when one
// is released, in CHANGELOG.md and README.md too, and set its number as
// "version" in frontend/package.json (npm version <x.y.z> --no-git-tag-version).
// changes: the categories of Keep a Changelog that the version uses, in order.
export const RELEASES = [
    {
        version: "1.8.0",
        date: "2027-01-02",
        summary:
            "Professors can bring in the class record they already keep in Excel or Google Sheets, and take it out again. Students can download their grades for a spreadsheet.",
        changes: [
            [
                "Added",
                [
                    "Make a rule from a file: choose your class record (.xlsx), and we fill in its criteria and weights, and tell you if it gives the same grades as your file.",
                    "Import from a file, in the class record: bring in its tasks and scores. We show what we found and ask about everything that differs from your class, one at a time. Nothing changes until you save.",
                    "If we can't read your file by ourselves, show us where the names, scores and grades are.",
                    "If your file is graded in another way than your class, make a rule from it on the way.",
                    "Attendance comes in with the same file, if your class takes it.",
                    "Download as Excel: your class record as a file that works out the grades by itself. You can change it there and import it again.",
                    "Students: download your scores and grades for Excel or Google Sheets, in Settings.",
                    "Your files are read on your own device and are never uploaded.",
                ],
            ],
            [
                "Fixed",
                [
                    "A grade that falls exactly on a half always rounds up.",
                    "Saving many scores for a large class at once is much faster.",
                ],
            ],
        ],
    },
    {
        version: "1.7.0",
        date: "2027-01-01",
        summary:
            "See what's new in your classes from the bell on every screen, and let each term's target follow your goal for the course.",
        changes: [
            [
                "Added",
                [
                    "Recent Updates shows what happened in your classes in the last 14 days: new and changed scores, grades to check, final grades, and answers to your questions. Open one to go straight to it.",
                    "The bell at the top has the same updates on every screen, with a dot when something is new.",
                    "The menu beside your name opens Settings and Help, and logs you out.",
                    "The Target Grade Sandbox saves your goal for the whole course. A term's target can follow it: when a term's grade becomes final, the target changes by itself and we tell you.",
                    "If you typed a target yourself, we ask before we change it.",
                ],
            ],
        ],
    },
    {
        version: "1.6.0",
        date: "2026-12-31",
        summary:
            "Each term is made final on its own, you can reset a forgotten password, and everyone agrees to a Privacy Notice.",
        changes: [
            [
                "Added",
                [
                    "Each term (Prelim, Midterm and Finals, or your class's own) is released, finalized and reopened on its own, in any order. The final grade is the average of the terms, and is final once every term is.",
                    "A Privacy Notice that everyone agrees to. For a student under 18, a parent or guardian agrees.",
                    "Confirm your email with a 6-digit code. You can skip it, but joining classes, inviting students, making classes and linking a parent wait until you do.",
                    "Forgot your password? Get a link by email to choose a new one.",
                    "Students and parents see a professor's email, with \"Not verified\" until the professor enters the school's code.",
                    "Students accept an invitation before they join a class, and can leave one without losing their records. Professors see who left and can let them join again.",
                    "Share a parent link as a QR code, a link or a code. A parent's request shows at the top of your subjects.",
                    "Parents can get one email a week about new scores, if the student agrees, and can stop it from the email.",
                    "Parents see \"Grade so far\" until every term's grades are released, and the new scores on each student's card.",
                    "The Dashboard shows your next step.",
                    "The Target Grade Sandbox can plan a final grade for the whole course.",
                    "Move a subject you added to another grade rule, and choose where its tasks count.",
                    "Add a task together with its score, and add the next one right away.",
                    "When you create a student account, see what the Standard and Simple views look like.",
                    "In the class record: hide the toolbar, drag to fill, cut, find a student, and change column widths.",
                ],
            ],
            [
                "Changed",
                [
                    "Once a term is released, it counts your professor's scores only and its sandbox closes. A finalized term can't be changed.",
                    "A term your class doesn't use no longer counts in the final grade.",
                    "In a professor's class, two of the class's tasks in a term can't have the same name.",
                    "Adding your first subject asks you to choose its grade rule.",
                    "A subject opens on the last term that has a score.",
                    "The class record stays fast with a large class, and looks plainer.",
                    "A parent links with a code from the student or with the student's guardian details.",
                ],
            ],
            [
                "Removed",
                [
                    "Notification switches in Settings that did nothing.",
                    "Linking a student by name and student number.",
                ],
            ],
            [
                "Fixed",
                [
                    "An official score can't be higher than its task's highest score. If yours is higher than a lowered one, it stays but doesn't count until you change it.",
                    "Grade rules are checked before they're saved, and a rule that can't be read says what to do.",
                    "A score typed just before you open the sandbox, or while a subject is loading, is no longer missed.",
                    "In the class record: a typed score is no longer lost when you press another cell, the chosen cell shows its border, and a few crashes and keyboard problems are gone.",
                    "Passwords that start or end with a space work.",
                    "Your downloaded account data matches what you see on screen.",
                    "Signing in, passwords and links are safer, and private information stays more private.",
                ],
            ],
        ],
    },
    {
        version: "1.5.0",
        date: "2026-12-24",
        summary:
            "A new look on every screen, and Simple view for students who want less on the screen.",
        changes: [
            [
                "Added",
                [
                    "Simple view for students: bigger text and simpler screens, one thing at a time. Turn it on in Settings, Display, or choose it when you create your account. Your grades are the same in both views.",
                    "My Goal, in Simple view: choose a subject and the grade you want, and see the score you need on each task.",
                    "A Help page for students, professors and parents, with topics and a search.",
                ],
            ],
            [
                "Changed",
                [
                    "Every screen has new colours and a cleaner layout. Everything you could do before is still there.",
                    "The button to add your own task is now at the top of a subject's task list, and template grade rules are labelled.",
                ],
            ],
            [
                "Fixed",
                [
                    "Saving many scores within a minute no longer shows a message about too many requests.",
                    "Clicking a point on the Dashboard's chart highlights its task the first time too.",
                    "Working in two tabs is safer: a save is checked against the latest records, and a tab follows when you sign in with another account.",
                    "A professor can save an official score while the student is typing their own.",
                    "Typing a score over the maximum no longer saves its first digit.",
                    "Subjects with Term 1 to Term 3, or one period for the whole course, show their grades and tasks.",
                    "A score that couldn't be saved stays on the page, with its own Try again, while you type other scores.",
                    "Reloading a page in the middle of a save shows the saved score after a few seconds.",
                    "The grade review tells you when you entered no scores of your own to compare.",
                ],
            ],
        ],
    },
    {
        version: "1.4.0",
        date: "2026-12-24",
        summary:
            "A semester now ends properly: you check your final grade before your professor makes it final.",
        changes: [
            [
                "Added",
                [
                    "Professors release a class's grades for review, make them final, and can reopen them with a reason that students see. A finalized class can't be changed.",
                    "While grades are under review, students see where the official grade differs from their own scores, which tasks to check, and what changed since the release.",
                    "Ask your professor about a score from the task's menu, with your own score and up to three photos or PDFs. Only that professor sees it, and you see when it's read and answered.",
                    "My Subjects lists your past semesters.",
                ],
            ],
            [
                "Changed",
                [
                    "Once grades are released, a subject shows its official final grade instead of the expected grade and target, and its sandbox closes. Parents see whether a grade is under review or final.",
                    "Subjects in a professor's class can only be read after their semester ends. Subjects you added yourself can still be changed.",
                ],
            ],
        ],
    },
    {
        version: "1.3.0",
        date: "2026-12-23",
        summary:
            "Joining a class merges the tasks you already track, and parents only need the student's agreement.",
        changes: [
            [
                "Added",
                [
                    "Join a class you already track yourself, and your matching tasks merge into the professor's. A preview shows what merges, and you keep, pair or remove the rest.",
                    "Try CompUGrade on the sign-in page, as a student or a professor, without an account.",
                    "The class record opens in full screen, with a bar to edit the chosen cell, arrow keys to move between cells, and the count, sum and average of the cells you select.",
                ],
            ],
            [
                "Changed",
                [
                    "Professors can use their account as soon as they register.",
                    "Parents are linked once the student agrees, by giving a link code or choosing Allow. Every parent can choose any of the three ways to link.",
                    'Subjects you add yourself are marked "Your own subject" instead of "Not verified".',
                    "In the class record, editing a task's details and deleting a task or session wait for Save.",
                    "Updated packages that had security advisories.",
                ],
            ],
            ["Removed", ["Administrator accounts and the school's verification of subjects."]],
            ["Fixed", ["The class record keeps your unsaved changes and asks before you leave."]],
        ],
    },
    {
        version: "1.2.0",
        date: "2026-12-03",
        summary:
            "Professors keep their grades in a class record that works like their grading sheet.",
        changes: [
            [
                "Added",
                [
                    "The class record: one sheet per term and a Summary sheet, laid out like the school's grading sheets, with each student's computed grades and the class's passed, failed and pass-rate rows.",
                    "Attendance on each term's sheet: type a date to add a meeting, then mark each student present (P), late (L) or absent (A). Absences and the Active, Consult or Drop status are counted for each term and for the course.",
                    "Spreadsheet shortcuts: copy and paste a block of cells (also by student name), fill down and right, undo and redo, fill empty cells with 0, and quick buttons for the next task, today's meeting and the next meeting. Each one also has a button, for touch screens and screen readers.",
                    "Groups and computed columns fold away, rows can be sorted, and leaving with unsaved changes asks first.",
                    "A demo class of 40 students with Prelim scores, to try the class record.",
                ],
            ],
            [
                "Changed",
                [
                    "One Save stores a term's new tasks, scores, meetings and marks together.",
                    "The class record replaces the Scores and Attendance tabs. Students' screens stay the same.",
                    "Grades below passing and the Consult and Drop statuses are marked with words, not colour alone.",
                ],
            ],
        ],
    },
    {
        version: "1.1.0",
        date: "2026-12-02",
        summary: "Professors, administrators and parents each get their own workspace.",
        changes: [
            [
                "Added",
                [
                    "Professors: classes with join codes, a roster with each student's missing tasks, official scores in a grid that takes a block pasted from Excel or Google Sheets, grading periods and course outcomes, attendance, and their own grade rules.",
                    "Administrators: an overview, professor approvals, subject verification, accounts, classes and subjects, parent links and an activity log.",
                    "Parents: link a student, then see their official subjects and grades, read-only.",
                    "Grade rules can convert, round and describe grades, with a passing grade and a grade scale.",
                    "Ready-made rules for college and for DepEd's subject groups.",
                    "Each role opens on its own page with its own menu. A new professor account waits for an administrator's approval.",
                ],
            ],
            [
                "Changed",
                [
                    "Students see the grading periods their professor set for the class, and their own attendance and status, on Subject Detail.",
                ],
            ],
        ],
    },
    {
        version: "1.0.0",
        date: "2026-12-01",
        summary: "CompUGrade went live, with your account and grades saved on a server.",
        changes: [
            [
                "Added",
                [
                    "Accounts, with your subjects, scores and rules saved on a server instead of in this browser.",
                    "Join a professor's class with its code, and link a subject you added yourself.",
                    "Requests awaiting verification on My Subjects, where you can link your subject to your professor's class or decline.",
                    "The history of changes to your official scores: what changed, who changed it, when and why.",
                    "Parents and guardians in Settings: link codes, guardian details, and Allow, Decline or Remove for a parent's request.",
                    "Easier reading in Settings › Display, saved on your account.",
                    'Empty states that say what to do next, a "Not found" page and an error screen.',
                ],
            ],
            [
                "Changed",
                [
                    "Sign in with your email. Settings saves your profile and photo, password, sessions and notifications, and you can download your data or delete your account.",
                    "A subject code you already have is refused only within the same semester, so a retake is allowed.",
                    "A visible focus ring everywhere, better keyboard and screen-reader support, and larger touch targets.",
                    "Pages open faster.",
                ],
            ],
            [
                "Removed",
                [
                    'The sample "Recent Updates" on the Dashboard, until it shows real updates.',
                    "Settings' two-factor sign-in, which didn't work yet.",
                ],
            ],
            [
                "Fixed",
                [
                    "Log Out in Settings signs you out.",
                    "A damaged record no longer breaks a screen, and the rule pages save and show your latest changes.",
                    "A target out of range says why it wasn't saved.",
                ],
            ],
        ],
    },
    {
        version: "0.1.1",
        date: "2026-11-13",
        summary: "Small finishing touches after the clean-up.",
        changes: [
            [
                "Changed",
                [
                    "Darker outlines on buttons and boxes, so they are easier to see.",
                    "Settings and Subject Detail use the same card spacing.",
                ],
            ],
        ],
    },
    {
        version: "0.1.0",
        date: "2026-11-13",
        summary:
            "A cleaner, more readable app on every screen size. Your grades work exactly as before.",
        changes: [
            [
                "Changed",
                [
                    "Every screen rebuilt with one look: the same buttons, text sizes and spacing.",
                    "Every screen fits phones, tablets, laptops and desktops.",
                    "Larger touch targets on phones and tablets.",
                    "Darker grey and error text, easier to read.",
                    "Deleting a rule asks in the app instead of a browser pop-up.",
                ],
            ],
            ["Fixed", ["Sandbox scores no longer change your real scores."]],
        ],
    },
    {
        version: "0.0.3",
        date: "2026-10-27",
        summary: "The first working CompUGrade: grades computed from your syllabus's rules.",
        changes: [
            [
                "Added",
                [
                    "Grade Rules: build a rule from your syllabus's criteria and weights, and CompUGrade computes your grade with it.",
                    "The Dashboard shows your subjects and grades, with a target line for the subject you focus on.",
                    "Subject Detail: your tasks and scores, official scores locked, your own tasks, and a message when you reach your target.",
                    "The Target Grade Sandbox: see what you need on the tasks left to reach your target.",
                    "Grade history charts on the Dashboard, Subject Detail and the sandbox.",
                    "A sidebar that folds to icons, and a layout for phones.",
                    "Help & Resources, and CompUGrade's own icon in the browser tab.",
                ],
            ],
            [
                "Changed",
                [
                    "A new look for the login page, the Dashboard, Subject Detail, the sandbox and Grade Rules.",
                    "A Log Out button in place of Switch Workspace.",
                ],
            ],
            [
                "Fixed",
                [
                    "Scores and your target are saved when you leave the box, so the target message no longer shows by mistake.",
                    "Clearer grade history charts.",
                    "Sign-in problems and the show-password button.",
                ],
            ],
        ],
    },
    {
        version: "0.0.2",
        date: "2026-10-20",
        summary: "The main screens take shape.",
        changes: [
            [
                "Added",
                [
                    "First versions of the Dashboard, Subject Detail and Current Term Records.",
                    "A header on every page.",
                    "Professor sign-up, and the login page on phones.",
                    "A first Settings page.",
                ],
            ],
        ],
    },
    {
        version: "0.0.1",
        date: "2026-10-07",
        summary: "CompUGrade begins.",
        changes: [
            [
                "Added",
                [
                    "The sidebar with your subjects, and My Subjects for adding a subject.",
                    "The first login and registration screen.",
                ],
            ],
        ],
    },
];
