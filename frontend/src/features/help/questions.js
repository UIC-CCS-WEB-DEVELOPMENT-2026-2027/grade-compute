// The Help page's topics and questions for each role (F30, T-JM-136). Every
// answer says only what the app does: check it against spec/ when a feature
// changes. No React here.

const ACCOUNT_TOPIC = {
    id: "account",
    title: "Account settings",
    description: "Your password, your details and how screens look.",
};

export const HELP_TOPICS = {
    student: [
        {
            id: "subjects",
            title: "Subjects and tasks",
            description: "Add subjects, join a class and enter your scores.",
        },
        {
            id: "grades",
            title: "Grades and targets",
            description: "How grades are worked out, and what you need for a target.",
        },
        ACCOUNT_TOPIC,
    ],
    professor: [
        {
            id: "classes",
            title: "Classes and students",
            description: "Create a class, let students in and choose its rule.",
        },
        {
            id: "scores",
            title: "Scores and final grades",
            description: "Fill in the class record, then release and finalize grades.",
        },
        ACCOUNT_TOPIC,
    ],
    parent: [
        {
            id: "linking",
            title: "Linking a student",
            description: "Ask to see a student's grades, and what they agree to.",
        },
        {
            id: "grades",
            title: "Reading grades",
            description: "What each grade and label means.",
        },
        ACCOUNT_TOPIC,
    ],
};

// Each role's questions as [topic, id, question, answer], in the order shown.
const QUESTIONS = {
    student: [
        [
            "subjects",
            "add-subject",
            "How do I add a subject?",
            "Open My Subjects and choose Add subject. If your professor gave you a class code, choose “Join with a class code” and type it. If they invited you by email, the invitation is on your Dashboard: choose Review, then Join class. If not, enter the subject's details and choose a grading rule.",
        ],
        [
            "subjects",
            "link-subject",
            "My professor's class is here now, but I already added the subject. What do I do?",
            "Join with the class code. CompUGrade asks whether you already track the class yourself, then shows what will be matched, kept or removed. Nothing changes until you confirm.",
        ],
        [
            "subjects",
            "enter-score",
            "How do I enter my score?",
            "Open the subject, choose the term, and type your score beside the task under Current Term Records. It's saved when you leave the box. A score from your professor is locked, and so is a term once it's finalized.",
        ],
        [
            "subjects",
            "custom-task",
            "Can I add a task my professor hasn't posted?",
            "Yes, until the term is finalized. Open the subject and choose Add Custom Task under Current Term Records. It counts toward your expected grade until that term's grades are released, never your official one.",
        ],
        [
            "subjects",
            "remove-subject",
            "How do I remove a subject?",
            "Open the My Subjects list in the menu, choose the remove button beside the subject, and confirm. For a professor's class it says Leave: your professor keeps your official scores, and everything comes back if you join again. A subject in a professor's class stays once its semester has passed or all its grades are finalized.",
        ],
        [
            "subjects",
            "past-subjects",
            "Where are my subjects from past semesters?",
            "On My Subjects, choose the semester at the top of the list.",
        ],
        [
            "grades",
            "official-expected",
            "What's the difference between my official and expected grade?",
            "Your official grade uses only the scores your professor entered. Your expected grade also uses the scores you typed yourself and your own tasks, wherever there's no official score yet. Once a term's grades are released, only official scores count in it.",
        ],
        [
            "grades",
            "how-computed",
            "How is my grade worked out?",
            "Each subject has a grading rule that says how much each part counts, such as quizzes and exams. Open Grade Rules to see it. Your final grade is the average of the terms that have a grade.",
        ],
        [
            "grades",
            "target",
            "How do I find out what I need for the grade I want?",
            "Open the Target Grade Sandbox from the menu, choose the subject, and type a target. It shows the score you need on the tasks you have left. A term closes there once its grades are released.",
        ],
        [
            "grades",
            "drafts",
            "Do the scores I try there change my grades?",
            "No. Draft scores stay in the Target Grade Sandbox. Your official and expected grades don't use them.",
        ],
        [
            "grades",
            "under-review",
            "What does “under review” mean?",
            "Your professor released a term's grades so you can check them. Open the subject, choose the term, and look through Your grade review. Ask about a score that looks wrong before the term is finalized.",
        ],
        [
            "grades",
            "wrong-score",
            "A score looks wrong. What can I do?",
            "Open the subject, choose the More menu (⋯) beside your professor's task, then “Ask about this score”. You can add a photo or PDF. Only your professor sees your question. You can ask until the term is finalized.",
        ],
        [
            "account",
            "parents",
            "Can my parent or guardian see my grades?",
            "Only after you agree. In Settings, open Account and find Parents and guardians. You can create a link for them, or allow or decline a request, and choose whether they get a weekly email when there are new scores. They see official grades only.",
        ],
    ],
    professor: [
        [
            "classes",
            "create-class",
            "How do I create a class?",
            "Open Classes and choose New class. You need a grading rule of your own first: make one on Grade Rules, or duplicate a template there.",
        ],
        [
            "classes",
            "rule-from-file",
            "Can I make a grading rule from my own Excel or Google Sheets class record?",
            "Yes. On Grade Rules, choose Make a rule from a file. CompUGrade works out the criteria, weights and settings from your sheet and says whether they give the same grades. If it can't find something in your sheet, it asks you to show where it is. Nothing is saved until you choose Create rule. In Google Sheets, first choose File, Download, Microsoft Excel (.xlsx). The file stays on your computer.",
        ],
        [
            "classes",
            "let-in",
            "How do students join my class?",
            "Give them the class code on the class's Students tab. They type it in Add subject. You can also paste their emails under Invite students by email: they join once they accept the invitation, which they see when they sign in.",
        ],
        [
            "classes",
            "stop-joining",
            "How do I stop more students from joining?",
            "On the Students tab, choose Turn off under Class code. New code replaces the old code, which stops working.",
        ],
        [
            "classes",
            "missing-tasks",
            "Which students are missing a score?",
            "The Students tab shows how many tasks each student has no official score for. Missing tasks lists them for the whole class.",
        ],
        [
            "classes",
            "change-rule",
            "Can I change the grading rule after class has started?",
            "Yes, in Class settings, while no term is finalized. To change it after that, reopen every finalized term first. CompUGrade tells you first how many students' grades will be worked out again. Tasks under a part the new rule doesn't have stay saved but don't count.",
        ],
        [
            "scores",
            "enter-scores",
            "How do I enter scores?",
            "Open the class and choose Class record. Type in the cells as in a spreadsheet, or paste a block from Excel or Google Sheets, then choose Save. Students see a saved score at once. A finalized term's sheet can only be read.",
        ],
        [
            "scores",
            "import-scores",
            "Can I bring in scores from my own Excel or Google Sheets class record?",
            "Yes. In the class record, choose the More menu (⋯), then Import from a file. CompUGrade matches the tasks, students, scores and attendance with your class and shows what it found. Attendance comes in only when the class takes it, which you turn on in Class settings. Where your file and your class differ, you choose which to keep. Then check the scores in the class record and choose Save: nothing changes before that. In Google Sheets, first choose File, Download, Microsoft Excel (.xlsx). The file stays on your computer.",
        ],
        [
            "scores",
            "download-record",
            "Can I download my class record as an Excel file?",
            "Yes. In the class record, choose the More menu (⋯), then Download as Excel. The file has a sheet for each term and a Summary, opens in Excel and Google Sheets, and its grades are formulas, so they change when you edit a score. It has your students' names and grades, so keep it somewhere safe. What you change in the file stays there until you bring it back with Import from a file.",
        ],
        [
            "scores",
            "add-task",
            "How do I add a task?",
            "In the class record, choose the + column at the end of the task's group. Type its name and number of items, then choose Save.",
        ],
        [
            "scores",
            "take-attendance",
            "How do I take attendance?",
            "Turn on Take attendance in Class settings and save it. In the class record, add a date at the end of a term's Attendance columns, then mark each student P (present), L (late) or A (absent) and choose Save. Attendance never changes a grade.",
        ],
        [
            "scores",
            "own-scores",
            "Can I see the scores my students typed themselves?",
            "No. Those are private. You see one only when a student includes it in a question about a score.",
        ],
        [
            "scores",
            "finish",
            "How do I finish a semester's grades?",
            "On the class's Final grades tab, choose Release for review for a term, such as “Release Prelim for review”, so students can check their grades. Answer their questions, then finalize it. Each term is done on its own, and the final grade is final once every term is.",
        ],
        [
            "scores",
            "reopen",
            "I finalized the grades, but a score is wrong. What can I do?",
            "On the Final grades tab, choose Reopen for that term, such as “Reopen Prelim”, and give a reason, which your students see. Correct the score in the class record, then finalize again.",
        ],
        [
            "scores",
            "questions",
            "Where do students' questions about scores show?",
            "On the class's Final grades tab. Acknowledge tells the student you've read it, and Reply answers it. Every question needs at least an acknowledgement before you can release or finalize its term.",
        ],
    ],
    parent: [
        [
            "linking",
            "link",
            "How do I link a student?",
            "The quickest way is a link from the student: they create it in their Settings, then show you its QR code or send it to you. Open it, or type its code under “Link a student” on Students. You can also use their guardian details there.",
        ],
        [
            "linking",
            "waiting",
            "Why does my request say it's waiting?",
            "The student has to agree before you can see their grades. Your request shows above their subjects when they open CompUGrade: ask them to choose Review, then Allow.",
        ],
        [
            "linking",
            "code-refused",
            "The student's link or code doesn't work. What do I do?",
            "A link and its code work once and stop after 48 hours. Ask the student to create a new link.",
        ],
        [
            "linking",
            "several",
            "Can I follow more than one student?",
            "Yes. Link each student the same way. Each one has a card on Students.",
        ],
        [
            "linking",
            "stop",
            "How do I stop following a student?",
            "On Students, choose Remove on their card and confirm. The student can also remove the link at any time.",
        ],
        [
            "grades",
            "what-shows",
            "Which grades can I see?",
            "Official grades only: scores that professors entered. Scores the student typed, their own tasks and their targets stay private.",
        ],
        [
            "grades",
            "no-grade",
            "Why is there no grade yet?",
            "The professor hasn't entered a score in that subject yet. A subject shows only once the student has joined the professor's class.",
        ],
        [
            "grades",
            "so-far",
            "What does “Grade so far” mean?",
            "It's the grade from the scores posted up to now. It can still go up or down. It becomes “Final grade” once the professor releases every term's grades.",
        ],
        [
            "grades",
            "weekly-email",
            "Will I get an email when there are new scores?",
            "Yes, if the student agrees: at most one weekly email. It says that there are new scores, never which. To stop it or get it back, open Settings, then Notifications.",
        ],
        [
            "grades",
            "labels",
            "What do “Under review” and “Finalized” mean?",
            "“Under review” means the professor released the grade and it can still change. “Finalized” means it's finished. With more than one term, each term gets its label when it's released, and the final grade gets one once every term is.",
        ],
        [
            "grades",
            "past-grades",
            "How do I see grades from an earlier semester?",
            "Open the student, then choose the semester at the top. To see each task's score, choose View grades on a subject.",
        ],
        [
            "grades",
            "wrong-grade",
            "A grade looks wrong. What can I do?",
            "Talk to the student. They can ask the professor about a score in CompUGrade. A parent account can only read grades.",
        ],
    ],
};

// The account questions every role has. Only students and parents can delete
// their account themselves (F14).
const PASSWORD = [
    "password",
    "How do I change my password?",
    "Open Settings, then Security, and choose Password. Your other devices are signed out.",
];
const DEVICES = [
    "devices",
    "How do I sign out on another device?",
    "Open Settings, then Security, and choose Login Activity. You can sign out one device, or all the others at once.",
];
const READING = [
    "reading",
    "Can I make the text easier to read?",
    "Yes. Open Settings, then Display, and turn on Easier reading. It adds space between letters, words and lines on every screen.",
];
const PRIVACY = [
    "privacy",
    "What does CompUGrade keep about me, and who sees it?",
    "The Privacy Notice says it all. Open Settings, then Account, and choose Read the Privacy Notice under Privacy.",
];
const DOWNLOAD = [
    "download",
    "Can I get a copy of my data?",
    "Yes. Open Settings, then Account Actions, and find Download account data. It saves a file with everything in your account.",
];
const DOWNLOAD_GRADES = [
    "download-grades",
    "Can I save my grades as a spreadsheet?",
    "Yes. Open Settings, then Account Actions, and find Download your grades. It saves your scores and grades from every semester as a CSV file, which opens in Excel and Google Sheets.",
];
const DELETE = [
    "delete",
    "How do I delete my account?",
    "Open Settings, then Account Actions, and find Delete my account. You type your password to confirm, and it can't be undone.",
];
const LOADING = [
    "loading",
    "A page isn't loading. What can I do?",
    "Check your connection, then choose Try again or reload the page. If CompUGrade hasn't been used for a while, it can take up to a minute to start.",
];

const ACCOUNT_QUESTIONS = {
    student: [PASSWORD, DEVICES, READING, PRIVACY, DOWNLOAD, DOWNLOAD_GRADES, DELETE, LOADING],
    professor: [PASSWORD, DEVICES, READING, PRIVACY, DOWNLOAD, LOADING],
    parent: [PASSWORD, DEVICES, READING, PRIVACY, DOWNLOAD, DELETE, LOADING],
};

// [{ id, role, topic, question, answer }]
export const HELP_QUESTIONS = Object.keys(HELP_TOPICS).flatMap((role) =>
    [
        ...QUESTIONS[role],
        ...ACCOUNT_QUESTIONS[role].map((entry) => [ACCOUNT_TOPIC.id, ...entry]),
    ].map(([topic, id, question, answer]) => ({
        id: `${role}-${id}`,
        role,
        topic,
        question,
        answer,
    })),
);

// Help in Simple view (F29): a student's six short questions, in Simple view's
// words. [{ id, question, answer }]
export const SIMPLE_QUESTIONS = [
    {
        id: "teachers-grade",
        question: "What is my teacher's grade?",
        answer: "It's your grade from the scores your teacher entered. Your own scores don't change it.",
    },
    {
        id: "my-scores-grade",
        question: "What is the grade with my scores?",
        answer: "It also uses the scores you typed and the tasks you added, when your teacher has no score yet. Your teacher doesn't see it. Once a term is ready to check, only your teacher's scores count in it.",
    },
    {
        id: "add-score",
        question: "How do I add a score?",
        answer: "Open the subject and find the task in My scores. Type your score and choose Save my score. Is the task missing? Choose More, then Add my own task. A term that's finalized can't be changed.",
    },
    {
        id: "goal",
        question: "What is my goal?",
        answer: "It's the grade you want this term. Open My Goal, pick a subject and choose a grade. You'll see what you need on your next tasks.",
    },
    {
        id: "wrong-score",
        question: "A score looks wrong. What can I do?",
        answer: "Open the subject, find the task and choose Ask my teacher. Say what looks wrong. You can add a photo or a PDF. You can ask until the term is finalized.",
    },
    {
        id: "standard",
        question: "How do I go back to the other screens?",
        answer: "Open Settings, choose Display and turn off Simple view. Your scores and your goals stay.",
    },
];

// The role's questions, in one topic if given, whose question or answer has
// the words searched for (any case).
export function findQuestions({ role, topic = null, query = "" }) {
    const words = query.trim().toLowerCase();
    return HELP_QUESTIONS.filter(
        (item) =>
            item.role === role &&
            (topic === null || item.topic === topic) &&
            `${item.question} ${item.answer}`.toLowerCase().includes(words),
    );
}
