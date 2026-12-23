# Data privacy review

**A review, not the spec, and not legal advice** (T-JM-27, 2026-11-29). It says what the Data
Privacy Act of 2012 asks of CompUGrade, as far as the sources below could be read, and recommends
an answer for each question. The owner checks it with the professor or UIC's data protection
officer (DPO) before anything here goes into the spec. Then T-JM-48 writes the privacy notice and
the Terms and Conditions into `SPEC.md` through the protocol in `AGENTS.md` §2, and the app shows
them. Changes to other spec files that this review recommends (§4, §5) go through the same
protocol, each one on its own.

What CompUGrade stores is taken from the spec: `spec/data-model.md` §5 (the tables "with the back
end"), `SPEC.md` §6 (who may read and write what) and `spec/roles/` (the role workspaces).

## Open questions

The text below follows the recommended answers. Each one needs the owner's decision, and the ones
marked **DPO** need the professor's or the DPO's check too. An approved answer still goes into the
spec through the protocol in `AGENTS.md` §2.

| # | Question | Recommended | Owner's answer (2026-11-29) |
| --- | --- | --- | --- |
| PR1 | Who is responsible for the data (§2) | In development, the team. Once a school deploys it, the school is the controller and the team its processor, under a written agreement. **DPO** | — |
| PR2 | The lawful basis for grades (§3) | The student's consent, specific to CompUGrade's purposes, given when they register and recorded with the notice's version and the date. **DPO** | — |
| PR3 | A record of that consent (§3) | Two columns on `users`, `privacy_accepted_at` and `privacy_notice_version`, added before B2 builds the tables | Approved |
| PR4 | What each role sees (§4) | `SPEC.md` §6 already keeps each role to what it needs, except that an administrator reads whole accounts. Narrow that to the name, email, role, status and, for a student, the student number | — |
| PR5 | How a parent link is verified, and must an adult student consent (§5) | **The student confirms every link** before the administrator decides it, whatever the variant. Most students are adults, and a parent's authority ends at 18. **DPO** | Open. If variant A is kept in deployment, the student's link code is the consent and no extra step is needed (§5) |
| PR6 | Are parents told about the A/B test (§6) | The test runs only during development (owner decision, 2026-11-29), with QA accounts. Anyone real who takes part in a test is told first and agrees. The deployed app keeps one variant, so there is nothing to tell | — |
| PR7 | How long the activity log is kept (§7) | Two years from each entry, then deleted automatically. **DPO** | Approved, still to check with the DPO |
| PR8 | How long other data is kept (§7) | A deactivated account is deleted two years after it was deactivated; a deleted account is gone at once, with its records. **DPO** | Approved, still to check with the DPO |
| PR9 | What happens after a breach (§8) | A short breach procedure in `docs/`, with the 72-hour notice to the National Privacy Commission (NPC) and the people affected; in deployment, the team tells the school at once and the school notifies. **DPO** | — |
| PR10 | Where the notice and the Terms are shown (§9) | Their own pages, linked from the sign-in page and Settings; registering needs a checkbox that isn't ticked in advance | — |

## 1. Sources

The review was meant to be checked against the primary sources. Not all of them could be read:
`privacy.gov.ph`, `senate.gov.ph` and the Official Gazette refuse automated downloads (HTTP 403).
What could be read, and how:

| Source | Read | How |
| --- | --- | --- |
| Republic Act No. 10173, the Data Privacy Act of 2012 (the Act) | §3, §11, §12, §13, §16, §20(f), §21 | The full text on [lawphil.net](https://lawphil.net/statutes/repacts/ra2012/ra_10173_2012.html). The page has a few OCR typos; the wording below was checked against them |
| Republic Act No. 6809 (age of majority) | §1 and §3 | The full text on [lawphil.net](https://lawphil.net/statutes/repacts/ra1989/ra_6809_1989.html) |
| The Act's Implementing Rules and Regulations, 2016 (the IRR) | §1 to §19 word for word; §19(d) to §41 only from a summary | The [Supreme Court E-Library](https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/70735) copy, cut off after §19. **Everything cited from the IRR after §19 needs checking** against the [NPC's copy](https://privacy.gov.ph/wp-content/uploads/2016/08/10173-IRR-25-Aug-2016.pdf) |
| The IRR as amended (2023) | Not read | The [NPC's PDF](https://privacy.gov.ph/wp-content/uploads/2023/06/IRR_RA-10173-as-amended.pdf) refused the download. What changed in 2023 isn't known here |
| NPC Circular 16-03, Personal Data Breach Management | Not read | The [NPC's PDF](https://privacy.gov.ph/wp-content/uploads/2022/01/sgd-npc-circular-16-03-personal-data-breach-management.pdf) refused the download. A November 2026 NPC statement still cites it, so it seems to be in force |
| NPC Circular 2023-04, Guidelines on Consent | Not read | Only secondary summaries: it sets rules on freely given consent, privacy notice formats and withdrawal, and bans deceptive design |
| NPC Advisory Opinion 2020-046 | Not read | A search summary says it treats a student's school, grade level, section and test scores as sensitive personal information |
| NPC Advisory Opinion 2025-017 (Right to Access School Records) | Not read | A search summary says it concerns a parent's requests for a child's grades, and that a minor's rights can be exercised by the parents |

**Before the DPO meeting**, the owner opens the five unread NPC documents in a browser (they open
normally there) and checks the places this review marks *(to check)*.

## 2. Who is responsible (PR1)

The Act puts the duties on the **personal information controller**: whoever "controls the
collection, holding, processing or use of personal information" (§3(h)). Someone who processes
data only on another's instructions is a **processor** (§3(i)), and the controller stays
responsible for what it hands to a processor (§21).

- **Now:** the deployed demo keeps everything in the browser (`localStorage`); nothing reaches a
  server, and the demo account is invented. There is nothing to answer for yet.
- **During development, with the back end:** the team runs the server, so the team is the
  controller of whatever it stores. Only QA accounts (`<lastname><n>@qa.test`, M18) and the
  seeder's invented data should be in it. No real student's grades go in before the notice and
  consent (§3) exist.
- **Once a school deploys it** (T-JM-35): the school decides what is collected and why, so the
  school is the controller and the team its processor. The school's DPO is the contact in the
  notice. The IRR asks for a written agreement between the two *(to check: IRR §43–§45, read
  only from the summary)*. The Terms (§9) are not that agreement; it is signed separately.

The IRR asks every controller to name a DPO (§26(a), *to check*). During development the owner is
the contact for questions about the data.

## 3. The lawful basis (PR2, PR3)

**Grades are sensitive personal information.** The Act's definition includes information "about
an individual's health, education, genetic or sexual life" (§3(l)(2)). Grades, scores and the
classes a student takes are about their education. NPC Advisory Opinion 2020-046 is reported to
say the same of test scores *(to check)*.

So §13 applies, not just §12. Processing sensitive personal information "shall be prohibited",
except in the cases §13 lists. Two could fit:

- **§13(a), consent** "specific to the purpose prior to the processing". Consent is a "freely
  given, specific, informed indication of will", "evidenced by written, electronic or recorded
  means" (§3(b)).
- **§13(b), processing "provided for by existing laws and regulations"** that guarantee the data's
  protection. A school keeping its official records could rely on this, but CompUGrade also holds
  self-reported scores, targets and plans that no regulation requires.

**Recommended: consent (§13(a)), with a record of it.** A student chooses to use CompUGrade, and
everything it adds to the official grades is the student's own planning. Consent is asked once,
when registering, with the notice in front of them, and recorded:

- `users.privacy_accepted_at` (timestamp) and `users.privacy_notice_version` (string), filled in
  by `POST /api/register`, which refuses a registration without it (422)
- when the notice changes in a way that matters, everyone accepts the new version at their next
  sign-in

This is a change to `spec/data-model.md` §5 and `spec/api.md`, so it goes through the protocol.
**It should be decided before B2 (T-JM-3)**, which builds the tables. A column added later needs
its own migration.

Professors and parents also consent when they register, to the parts of the notice about them.
"Consent given may be withdrawn" (IRR §19(a)), and data no longer needed for its purpose can be
removed on request (§16(e)): "Delete my account" (F14) does both, deleting what the account owns.

## 4. Each role sees only what it needs (PR4)

The Act's **proportionality** principle (§11) and its rule that data be "adequate and not
excessive" for its purpose (§11(d)) are what `SPEC.md` §6's access table already does:

- Parents see official grades only; never self-reported scores, targets or the sandbox (S5).
- Professors see their own classes' official scores, and the names and emails of their students.
- Administrators see rosters, not grades (A2).
- Only a score's student and the class's professor see its changes (P5).
- Only administrators read the activity log.

**One gap:** an administrator may "read" other accounts. As written, that includes each profile's
phone, bio and photo, which managing accounts doesn't need. **Recommended:** an administrator sees
an account's name, email, role and status, and a student's number, program and section (to match
a guardian record or a class). A change to `SPEC.md` §6 and `spec/roles/admin.md`, through the
protocol.

Two smaller points for the same change:

- `audit_logs.summary` should name records by id and never copy personal details into the log
  (it already never holds a password).
- `profiles.parent_link_variant` and `parent_links.method` are only needed for the A/B test. Once
  one variant is kept (§6), they can go, or stay with a single value.

**Evidence for a question about a score** (added on 2026-12-24, T-JM-123, `spec/features.md` F28).
A student can send their professor up to three photos or PDFs with a question about one score.

- **What a file can show:** the student's own answers, handwriting, name, score and the professor's
  marks, which are sensitive personal information like the grade itself. A photo can also catch what
  it shouldn't: a classmate's name or score, a face, an ID. The form says so above the file field:
  "Check that the photo shows only your own work. Cover other students' names or scores." Nothing
  checks it.
- **What is removed:** a photo is redrawn in the browser before it is sent, which drops its hidden
  details, such as the place and the phone. **A PDF is sent as it is**, and can carry its author's
  name.
- **Who sees it:** the student who sent it and the professor of that class, nobody else: not other
  students, a parent, or another professor. Whoever runs the server can reach the database and its
  backups, as with every other record. A professor can download a PDF or save a photo, and
  CompUGrade can't take that copy back.
- **When it goes:** §7.

## 5. Linking a parent (PR5)

> **Since 2026-12-23 (T-JM-115, T-JM-117):** the school's check described below is gone with the
> administrator role. The student's agreement alone links a parent: giving the link code, or
> choosing Allow. Every parent can use all three ways, the A/B test (§6) has ended, and
> `profiles.parent_link_variant` is dropped. What's lost: nobody checks that the person is really
> the parent; only the student, who knows them, does. The rest of this section is the review as
> written.

**A parent's authority ends when the student turns 18.** RA 6809 sets majority at eighteen (§1,
amending Family Code Art. 234), and emancipation "shall terminate parental authority over the
person and property of the child" (§3, amending Art. 236). Most college students are 18 or older.
For them, showing their grades to a parent is a disclosure of their sensitive personal
information to someone else, and needs their own consent (§13(a)). For a student under 18, the
parents can act for them (Advisory Opinion 2025-017, as reported; *to check*).

**What the spec says now** (`spec/roles/parent.md` §2): every link is approved by an
administrator against the school's guardian record. That checks that the person **is** the
parent. It doesn't ask whether an adult student **agrees**:

| Variant | Does the student agree? |
| --- | --- |
| A, a link code | Yes: the student makes the code and gives it to the parent |
| B, guardian details | Partly: the student entered the parent's details, but doesn't see or confirm this request |
| C, name and number | No: the student first learns of the link after it is approved |

**Recommended:** whatever variant is kept, **the student confirms each request** in Settings,
"Parents and guardians", before it reaches the administrator: "*Name* asks to see your official
grades as your *relationship*. Allow / Decline." The administrator then checks the guardian
record as now. Every student confirms, whatever their age, so CompUGrade doesn't have to collect
birth dates to tell minors from adults. A student can remove a link at any time, as now, which
withdraws that consent.

**If variant A is the one kept** (§6), the confirmation is already there: the student makes the
code and gives it to the parent, and that is their consent. The link needs no extra step and no
new status. Variants B and C need the confirmation.

If a school wants parents of minor students linked without the student's confirmation, that is a
school setting for T-JM-35, and needs the student's birth date. Not recommended for now.

This changes `spec/roles/parent.md` §2, which says the privacy review "may change §2 before the
portal is built", and the `parent_links.status` values (a `waiting_for_student` state). Through the
protocol, before T-JM-11.

## 6. The A/B test (PR6)

**Owner decision (2026-11-29):** the A/B test runs only during development. The deployed app keeps
one variant for every parent.

- **With QA accounts only** (M18), no real person's data is involved and there is nobody to tell.
- **If real people take part** (classmates or real parents in a user test), they are data
  subjects: before the test they are told what it compares, what is recorded and for how long
  (§16(b)), and they agree. Their linked "students" are QA accounts, never real grades.
- **In deployment** there is no test, so there is nothing to tell parents.

`spec/roles/parent.md` §2 says each parent gets a variant at random "when they register", and
"when the test ends, the owner keeps one variant". It should also say the test runs only during
development, with test accounts. A change through the protocol.

## 7. How long data is kept (PR7, PR8)

The Act sets no number of years. Data is "retained only for as long as necessary for the
fulfillment of the purposes for which the data was obtained", or longer to establish or defend
legal claims, for legitimate business purposes, or as the law provides (§11(e)). The IRR adds that
data may not be kept "longer than necessary" (§19(d)); the summary says it may not be kept
indefinitely in case it becomes useful, and must be disposed of securely *(to check)*.

**The activity log (`audit_logs`).** It records administrators' actions, to answer "who approved
this?" if a decision is questioned. **Recommended: two years from each entry**, enough to cover a
full school year and the next one, then deleted by a scheduled job (Laravel's `Prunable` models
with `php artisan model:prune`, run daily). The DPO may know a period UIC already uses for similar
records; if so, use that.

**Other data:**

- **A deleted account** (students and parents, F14): deleted at once with everything it owns, as
  `spec/api.md` already says.
- **A deactivated account** (`SPEC.md` §6: "the data is kept"): **recommended:** deleted two years
  after it was deactivated, with the same job, unless it is reactivated. Today it is kept forever.
- **Official scores and their history** (`score_changes`): kept while the class's professor's
  account exists. In deployment the school decides, under its own records rules.
- **Evidence files** (added on 2026-12-24, T-JM-123; owner decision, 2026-12-23): deleted by the same
  job one year after the class's grades are finalized, or two years after they were sent if the
  class never is. The question, its reply and the score's history stay. Grades that are reopened
  and finalized again start a new year. The files also go at once when the student deletes their account, or when the
  professor deletes the task. A backup keeps them until the backup itself is deleted.
- **Link codes** expire after 48 hours; expired ones can be deleted by the same job.

All of this goes into the notice (§16(b)(7) asks for "the period for which the information will
be stored") and into `spec/data-model.md` §5, through the protocol.

## 8. A breach (PR9)

The Act: the controller "shall promptly notify the Commission and affected data subjects" when
sensitive personal information, or information that could enable identity fraud, is "reasonably
believed to have been acquired by an unauthorized person", and that is likely to cause "a real
risk of serious harm". The notice describes at least the nature of the breach, the sensitive
information possibly involved and the measures taken (§20(f)). It may be delayed only as long as
needed to find the scope of the breach, stop further disclosure or restore the system.

The IRR sets the deadline: **within 72 hours** of knowing, or reasonably believing, that a breach
needing notice has happened (§38), with more on the notice's contents (§39), delays (§40) and a
breach report (§41). All security incidents are recorded, including the ones that don't need a
notice, and summarised for the NPC each year. NPC Circular 16-03 gives the details. *(To check:
IRR §38–§41 and Circular 16-03 were read only from summaries.)*

**Recommended:** a short `docs/BREACH_PROCEDURE.md`, written with T-JM-26 (the backup plan):

1. Whoever notices something wrong tells the owner at once.
2. Contain it: revoke tokens and sessions, rotate keys in the host's dashboard, take the API
   offline if needed.
3. Write down what happened, when, what data, how many people (every incident, notifiable or not).
4. Decide within the 72 hours whether a notice is needed (sensitive data, reasonably believed
   acquired, real risk of serious harm). Grades are sensitive, so a leak of the database almost
   certainly is.
5. In development: the owner notifies the NPC and the people affected. In deployment: the team
   tells the school's DPO at once, and the school notifies.

## 9. The privacy notice and the Terms (PR10, for T-JM-48)

**Where they are shown.** Two pages of their own, `/privacy` and `/terms`, open to everyone,
linked from the sign-in page and from Settings. Registering needs a checkbox, not ticked in
advance: "I have read the Privacy Notice and agree to the Terms and Conditions." The parent-link
confirmation (§5) is its own consent, asked when a request arrives. T-JM-48's areas: `auth` (the
register form), `settings`, two routes in `frontend/src/app/App.jsx` (one per PR, `docs/TEAM_WORKFLOW.md`
§5), and the back end's register endpoint.

### Draft notice

The notice must tell people, before their data is collected, what §16(b) lists: the data, the
purposes, the scope and method of processing, who receives it, the controller's identity and
contact, how long it is kept, and their rights, including the right to complain to the NPC.
Circular 2023-04 may set a default format *(to check)*. Draft wording (plain, short sentences, as
the rest of CompUGrade):

> **Privacy Notice** (version 1, *date*)
>
> **Who we are.** CompUGrade is run by *the controller: the team during development, the school
> once deployed*. Questions about your data: *the DPO's or the owner's email*.
>
> **What we collect.**
> - Your account: name, email, password (stored only as a secure hash), role.
> - Your profile, if you fill it in: username, phone, bio, photo; and for students, student
>   number, program, year level and section.
> - For students: your classes, the grading rules, official scores from your professors, and the
>   scores, targets and plans you enter yourself.
> - If you ask about a score: your question and the photos or PDFs you attach.
> - For parents: your links to students, and your relationship to them.
> - Your sign-in sessions (device and browser), and what administrators do (an activity log).
>
> **Why.** To compute and show your grades, to let your professors give official scores, and,
> only if you allow it, to let a parent or guardian see your official grades. Grades are
> sensitive personal information under the Data Privacy Act; we process them because you agree
> to it when you register.
>
> **Who sees it.** Only you see your own scores, targets and plans. Your professors see your
> official scores in their classes, and a question you send them with its files. A parent sees your official grades only after you allow the
> link and the school confirms it. Administrators see your name, email, number and classes, not
> your grades. We don't sell your data or share it with anyone else.
>
> **How long.** Until you delete your account. A deactivated account is deleted after two years.
> The administrators' activity log is kept for two years.
>
> **Your rights.** You can see and download your data (Settings, "Download my data"), correct it,
> remove a parent's access, and delete your account (Settings, "Delete my account"). You can
> complain to the National Privacy Commission (privacy.gov.ph).

### Outline of the Terms and Conditions

1. Who may use CompUGrade, and one account per person, with one role
2. Grades in CompUGrade: official scores come only from professors; self-reported scores,
   expected grades and the sandbox are estimates, not the school's record
3. Your responsibilities: a true identity, a private password, no access to others' accounts, no
   attempts to break or overload the system
4. Professors: official scores are entered with care, and changes are recorded
5. Parents: access only with the student's agreement and the school's confirmation
6. Availability: a student project, offered as it is, with no guarantee that it is always up
7. Ending: deleting your account; deactivation by an administrator
8. Changes to these Terms, and how you are told
9. Philippine law applies; the Privacy Notice is part of these Terms
10. Contact

## 10. For the DPO meeting

1. Is consent (§13(a)) the right basis for a student's own use, or does UIC rely on §13(b) for
   grades?
2. In a school deployment, should CompUGrade's team sign a processing agreement with the school,
   and what must it contain?
3. Must an adult student confirm before a parent sees their grades (§5)? Does UIC already share
   grades with parents, and on what basis?
4. Two years for the activity log and for deactivated accounts: does UIC use another period?
5. Who notifies the NPC after a breach during development: the owner, or UIC's DPO?
6. Does CompUGrade need to be registered with the NPC (its registration rules for controllers and
   processors)?
7. Is the draft notice enough, or does UIC have a template it must follow?
8. Is one year after the grades are final the right time to keep a student's evidence, or does UIC
   have a period for grade complaints (§7)? *(added on 2026-12-24)*

## 11. What this review changes, when approved

| Change | Where | When |
| --- | --- | --- |
| Consent recorded at registration (PR3) | `spec/data-model.md` §5 (`users`), `spec/api.md` (register) | Before B2 (T-JM-3) |
| Administrators see less of an account (PR4) | `SPEC.md` §6, `spec/roles/admin.md` | Before B3 (T-JM-4) |
| The student confirms every parent link (PR5) | `spec/roles/parent.md` §2, `spec/data-model.md` §5 (`parent_links.status`) | Before B2, or at least before T-JM-11 |
| The A/B test only during development (PR6) | `spec/roles/parent.md` §2 | Any time before T-JM-11 |
| Retention periods and the pruning job (PR7, PR8) | `spec/data-model.md` §5, `SPEC.md` §6 | Before B2 |
| The breach procedure (PR9) | `docs/BREACH_PROCEDURE.md` (not the spec) | With T-JM-26 |
| The notice, the Terms, and where they are shown (PR10) | `SPEC.md`, then the app | T-JM-48 |
