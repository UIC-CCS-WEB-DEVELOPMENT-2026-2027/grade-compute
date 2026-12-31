// The Privacy Notice's words (F31, T-JM-128), the same as spec/privacy-notice.md:
// a test compares them. ** marks bold words, and [ ] what is still to be filled in
// before the notice goes live.
//
// A change that matters gets a new version, here and in the API's
// App\Support\PrivacyConsent, and everyone is asked again.
export const NOTICE_VERSION = "1";

export const NOTICE = {
    title: "Privacy Notice",
    updated: `Version ${NOTICE_VERSION}, [date it goes live]`,
    sections: [
        {
            heading: "In short",
            list: [
                "CompUGrade keeps your account, your subjects and your scores, to show you your grades.",
                "Your own scores, targets and plans are private. Only you see them.",
                "Your professors see the official scores they give you. A parent sees your official grades only if you allow it.",
                "We don't sell your data or show ads.",
                "You can download your data or delete your account at any time, in Settings.",
            ],
        },
        {
            heading: "Who runs CompUGrade.",
            text: "CompUGrade is a student project run by the CompUGrade dev team, students of the University of the Immaculate Conception. Questions or requests about your data: privacy@junmm.me.",
        },
        {
            heading: "What we keep",
            list: [
                "**Your account:** name, email, role, and a password that nobody can read, not even us.",
                "**Your profile,** if you fill it in: username, phone, photo, a few words about you and, for students, student number, program, year level and section.",
                "**For students:** subjects, classes, grading rules, attendance and official scores, and the scores, targets and plans you type yourself.",
                "**Questions about a score,** with the photos or PDFs you add.",
                "**Parents and guardians:** which students you follow and your relationship to them. A student can also save a parent's name, relationship and email, so that parent can ask to follow their grades.",
                "**If you are under 18:** that you are, and your parent's or guardian's email, name, relationship and answer.",
                "**When you sign in:** your browser, device and IP address, so you can see where your account is open and we can keep it safe.",
            ],
        },
        {
            heading: "Why we keep it.",
            text: "To work out and show grades, to let professors give official scores, and to let a parent follow them if the student agrees. Grades are sensitive personal information under the Data Privacy Act of 2012. We use them only because you agree or, if you are under 18, because your parent or guardian agrees for you.",
        },
        {
            heading: "Who sees it",
            list: [
                "**Your professors:** your name, email, section, attendance and official scores in their classes, and the questions you send them.",
                "**A parent you allow:** your official subjects and grades. Not your own scores, targets or plans.",
                "**The people who run CompUGrade,** only to fix a problem or answer your request.",
                "**Companies that run it for us:** Vercel (the website), Render (the server), TiDB Cloud (the database) and Resend (emails). Your data is stored and handled outside the Philippines.",
            ],
        },
        {
            heading: "How long we keep it",
            list: [
                "Until you delete your account. A deactivated student's or parent's account is deleted after two years.",
                "Photos and PDFs in a question: one year after the class's grades are final, or two years if they never are.",
                "A record of important changes to accounts: two years.",
                "If you are under 18 and no parent or guardian agrees: a new account is deleted when they say no, or 14 days after our last email to them. An account you already used is deleted 30 days after they say no.",
            ],
        },
        {
            heading: "If you are under 18.",
            text: "You need your parent or guardian to agree before you can use CompUGrade. We send them a link. They can say no, or change their mind later. Then your account closes, and it is deleted. If you don't understand something here, ask them or another adult you trust.",
        },
        {
            heading: "What you can do",
            list: [
                "See and download your data: Settings, Account Actions, Download account data.",
                "Correct it: Settings, Account.",
                "Stop a parent from seeing your grades: Settings, Account, Parents and guardians.",
                "Take back your agreement: delete your account in Settings, Account Actions. Professors write to us.",
                "Complain to the National Privacy Commission: privacy.gov.ph.",
            ],
        },
        {
            heading: "If this notice changes",
            text: "in a way that matters, we'll ask you to read it and agree again.",
        },
    ],
};
