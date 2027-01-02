# Privacy Notice and consent, with a parent for students under 18 (T-JM-128)

**Status:** approved by the owner on 2026-12-30: the design, the notice's wording (§6) and the spec text
(§7, both approvals). Still open: §8. The build is planned in
[consent-plan.md](../archive/proposals/consent-plan.md).

## 1. Why

CompUGrade keeps grades, which the Data Privacy Act treats as sensitive personal information
([privacy-review.md](privacy-review.md) §3). Today nobody is asked for consent, and there is no privacy
notice. Simple view also invites students under 18, who can't give valid consent themselves.

**What the sources say.** The National Privacy Commission's own files refuse automated reading, so this
rests on law-firm summaries. **Check the points marked † with the data protection officer.**

- Below 18, a parent or guardian must consent
  ([ACCRALAW](https://conventuslaw.com/report/philippines-raising-digitally-mature-children-data-privacy-for-the-next-generation/)).
  This applies where consent is the legal basis, as it is for CompUGrade †
- Children must get a notice they can understand, even in a product made for adults (the same article,
  on NPC Advisory 2024-03) †
- The same article says a "Child Privacy Impact Assessment" comes before launching †
- On 23 September 2026 the Commission published an advisory for online platforms that children use
  ([summary](https://digitalpolicyalert.org/event/43940-national-privacy-commission-adopted-advisory-on-processing-of-childrens-personal-data)).
  Its duties couldn't be read †

## 2. Decisions

Owner, 2026-12-30:

- A student under 18: **a parent or guardian agrees by email**
- The school collecting consent is a later task, T-JM-206
- **Everyone** agrees to a Privacy Notice when registering. Existing accounts are asked at their next
  visit
- The Terms and Conditions stay in T-JM-48

Approaches not chosen: only 18 and older (shuts out 17-year-old first-years and younger students), and
the school's paper consent only (needs a school that takes part).

## 3. What people see

**Registering.** Every role has a box, not ticked in advance: "I have read the **Privacy Notice** and
agree to it." A student first answers "How old are you?": **18 or older** or **Under 18**, neither chosen.
Under 18, the box gives way to **Your parent's or guardian's email** ("We'll ask them to agree before
you can use CompUGrade.").

**The student waits.** The account exists, but every address shows only this:

```
Waiting for your parent or guardian
We sent a link to rosa@example.com. Once they agree, you can use CompUGrade.
The link works until January 13.

[Send again]  [Use another email]

Download my data · Delete my account · Log out
```

**The parent gets an email** without the student's name, because anyone could type anything there:

> **A student needs your agreement**
>
> A student under 18 gave this email as their parent's or guardian's. They need your agreement to use
> CompUGrade, an app for following school grades. Open the link to see who it is and what CompUGrade
> keeps. **[See the request]** If you don't know this student, open the link and choose "I don't agree".

**The link opens `/consent`**, with no account needed: the student's name, what CompUGrade keeps in five
short lines, and the whole notice. The parent types their full name and relationship and ticks "I am this
student's parent or legal guardian, and I agree to the Privacy Notice for them.", then **I agree** or
**I don't agree**.

- **Agree:** "Thank you. *Name* can use CompUGrade now. Keep our email: its link also takes your
  agreement back."
- **Don't agree** asks once more, then closes the account.
- **Later**, the same link shows when they agreed, with **Take back my agreement**.

**Existing accounts** see "Before you continue" once, with the same questions. Their records stay as they
are while they decide.

**At 18,** Settings, Account has **I'm 18 now** for a student whose parent agreed. The student reads the
notice and agrees themselves, and the parent's link stops working.

**The Privacy Notice** is a page of its own, `/privacy`, linked from the sign-in page, registering,
Settings and the parent's page.

## 4. Rules

- **When an account closes and goes away:**

| What happened | A new account | An account used before |
| --- | --- | --- |
| No answer | Deleted when the link ends, after 14 days | Stays closed, keeps its records |
| The parent doesn't agree, or takes it back | Deleted at once | Closed at once, deleted after 30 days |

  In those 30 days the student can download their data or ask another parent or guardian. Deleting works
  exactly as "Delete my account" does.
- **Only what's needed:** "18 or older" or "under 18", never a birth date or an ID. From the parent: an
  email, a name and a relationship.
- **Agreeing doesn't show the parent any grades.** Linking stays the student's own choice †
- **The link** is kept only as a hash and follows the # in the address, so no server or log sees it.
- **Limits:** 3 emails every 15 minutes and 10 a day, per account and per address, so nobody can use
  CompUGrade to flood a stranger. The parent's page takes 10 tries a minute.
- **A site that can't send emails** can't ask a parent, so a student under 18 can't register there.
- **A new version of the notice** asks everyone again, when the change matters.
- **Demo and QA accounts** count as agreed, so demos, QA tasks and tests go on as they are.

**What this can't do:** a student can say they are 18, or give their own second email as a parent's.
Checking would need an ID or a birth date, which is more data than the app needs. Is that enough? †

## 5. How it's built

- **One gate on each side.** The API's account check (`EnsureAccountIsUsable`) refuses everything but
  the few routes above, and `RequireRole` shows the consent screen in place of every page. Both do this
  for temporary passwords already.
- **`GET /api/user`** says `consent`: `given`, `needed`, `waiting` or `refused`.
- **Stored** (LOCK-data): `users.privacy_accepted_at` and `users.privacy_notice_version` exist already
  and are empty. New: `users.is_minor`, and a table `parental_consents`.
- **Cleaning up** uses the job that already runs each time the server starts.
- **Tests:** Pest for every rule in §4, component tests for each screen, and one end-to-end test: a
  student under 18 registers, the parent agrees, and the account opens.
- **Checked** at 375, 768, 1024 and 1440, in Easier reading and Simple view.
- **QA:** one new task (a student under 18), and QA-1, QA-16 and QA-39 mention the box.

**Areas for the board:** auth, settings, app (two routes and the guard), backend-api, backend-data
(LOCK-data), docs/qa/, tooling (`frontend/e2e/`), SPEC.md and spec/ (LOCK-spec).

## 6. The Privacy Notice, version 1

Wording for approval. It becomes `spec/privacy-notice.md`, and `/privacy` shows the same words.

> # Privacy Notice
>
> Version 1, December 31, 2026
>
> **In short**
>
> - CompUGrade keeps your account, your subjects and your scores, to show you your grades.
> - Your own scores, targets and plans are private. Only you see them.
> - Your professors see the official scores they give you. A parent sees your official grades only if you
>   allow it.
> - We don't sell your data or show ads.
> - You can download your data or delete your account at any time, in Settings.
>
> **Who runs CompUGrade.** CompUGrade is a student project run by the CompUGrade dev team. Questions
> or requests about your data: privacy@junmm.me.
>
> **What we keep**
>
> - **Your account:** name, email, role, and a password that nobody can read, not even us.
> - **Your profile,** if you fill it in: username, phone, photo, a few words about you and, for students,
>   student number, program, year level and section.
> - **For students:** subjects, classes, grading rules, attendance and official scores, and the scores,
>   targets and plans you type yourself.
> - **Questions about a score,** with the photos or PDFs you add.
> - **Parents and guardians:** which students you follow and your relationship to them. A student can
>   also save a parent's name, relationship and email, so that parent can ask to follow their grades.
> - **If you are under 18:** that you are, and your parent's or guardian's email, name, relationship and
>   answer.
> - **When you sign in:** your browser, device and IP address, so you can see where your account is open
>   and we can keep it safe.
>
> **Why we keep it.** To work out and show grades, to let professors give official scores, and to let a
> parent follow them if the student agrees. Grades are sensitive personal information under the Data
> Privacy Act of 2012. We use them only because you agree or, if you are under 18, because your parent or
> guardian agrees for you.
>
> **Who sees it**
>
> - **Your professors:** your name, email, section, attendance and official scores in their classes, and
>   the questions you send them.
> - **A parent you allow:** your official subjects and grades. Not your own scores, targets or plans.
> - **The people who run CompUGrade,** only to fix a problem or answer your request.
> - **Companies that run it for us:** Vercel (the website), Render (the server), TiDB Cloud (the database)
>   and Resend (emails). Your data is stored and handled outside the Philippines.
>
> **How long we keep it**
>
> - Until you delete your account. A deactivated student's or parent's account is deleted after two years.
> - Photos and PDFs in a question: one year after the class's grades are final, or two years if they
>   never are.
> - A record of important changes to accounts: two years.
> - If you are under 18 and no parent or guardian agrees: a new account is deleted when they say no, or 14
>   days after our last email to them. An account you already used is deleted 30 days after they say no.
>
> **If you are under 18.** You need your parent or guardian to agree before you can use CompUGrade. We
> send them a link. They can say no, or change their mind later. Then your account closes, and it is
> deleted. If you don't understand something here, ask them or another adult you trust.
>
> **What you can do**
>
> - See and download your data: Settings, Account Actions, Download account data.
> - Correct it: Settings, Account.
> - Stop a parent from seeing your grades: Settings, Account, Parents and guardians.
> - Take back your agreement: delete your account in Settings, Account Actions. Professors write to us.
> - Complain to the National Privacy Commission: privacy.gov.ph.
>
> **If this notice changes** in a way that matters, we'll ask you to read it and agree again.

## 7. Spec text

**`SPEC.md`, "Where things are":** "F1–F30" becomes "F1–F31", and a new row: `spec/privacy-notice.md` — The
Privacy Notice's wording.

**`SPEC.md` §6, "Not signed in"** gets `/privacy` and `/consent` (F31).

**`SPEC.md` §6, after "Forgotten passwords":**

> - **Consent** (T-JM-128, owner decision, 2026-12-30). An account opens only once someone has agreed to
>   the Privacy Notice (`spec/privacy-notice.md`): the person themselves or, for a student under 18, a
>   parent or guardian, through a link sent to the email the student gives (F31).
>   - An account keeps only that its student is "18 or older" or "under 18", as they say. Never a birth
>     date or an ID.
>   - Until then, and after a refusal, the account opens only the consent screen, Download account data,
>     Delete my account and Log Out.
>   - A new account that nobody agreed to is deleted: at once on a refusal, or after 14 days without an
>     answer. An account used before stays closed with its records while it waits, and is deleted 30 days
>     after a refusal.
>   - A parent's or guardian's agreement doesn't link them to the student's grades
>     (`spec/roles/parent.md` §2).
>   - Without an email key, a student under 18 can't register.
>   - Demo accounts count as agreed, and on the test site so does every `@qa.test` account.

**`features.md` F1, Register,** at the end of the first sentence's bullet:

> Everyone agrees to the Privacy Notice, and a student says whether they are 18 (F31).

**`features.md` F1, Route guards:** `/privacy` and `/consent` join the pages that need no signed-in account.

**`features.md` F14, Account,** two new lines:

> - A link to the Privacy Notice (F31), for every role
> - **I'm 18 now** (F31), for a student whose parent or guardian agreed

**`features.md`, a new F31:**

> ### F31. Privacy Notice and consent — [BUILT] (T-JM-128)
>
> - **`/privacy`** shows the Privacy Notice (`spec/privacy-notice.md`) to everyone, signed in or not.
> - **Registering:** a box, not ticked in advance, "I have read the Privacy Notice and agree to it."
>   Without it: "Read the Privacy Notice and tick this box to continue." A student first answers "How old
>   are you?" with **18 or older** or **Under 18**; without an answer: "Choose one." Under 18, **Your
>   parent's or guardian's email** takes the box's place. The student's own email isn't accepted: "Use
>   your parent's or guardian's own email, not yours." Where the site can't send emails: "This site can't
>   send emails, so it can't ask your parent or guardian."
> - **Waiting:** every address shows "Waiting for your parent or guardian", with the email the link went
>   to, until when it works, **Send again**, **Use another email**, Download account data, Delete my
>   account and Log Out. It opens by itself once they agree, or with a reload.
> - **The email** ("A student needs your agreement") has no name, because the student typed it.
> - **`/consent`,** from the link, works without an account. It shows the student's name, a short version
>   of the notice and the notice itself, and asks for **Your full name**, **Your relationship to the
>   student** and the box "I am this student's parent or legal guardian, and I agree to the Privacy Notice
>   for them." Then **I agree** or **I don't agree**, which asks once more. After agreeing, the same link
>   shows when, with **Take back my agreement**. An old or used link: "This link doesn't work any more.
>   Ask the student to send a new one."
> - **After a refusal,** an account used before shows "Your parent or guardian didn't agree", the day it
>   will be deleted, and **Ask again**.
> - **An account made before this** shows "Before you continue" once, with the same questions as
>   registering. Its records stay.
> - **I'm 18 now** in Settings shows the notice and the box. Then the student's own agreement counts, and
>   the parent's link stops working.
> - A change to the notice that matters gets a new version, and everyone is asked again.

**`api.md` §2, check 2,** at the end:

> An account without consent (`SPEC.md` §6) can call only `GET /api/user`, `POST /api/logout`,
> `POST /api/user/consent`, `GET /api/user/export`, `DELETE /api/user` and `PUT /api/user/password`;
> anything else gets 403 with "Agree to the Privacy Notice to continue."

**`api.md` §3, two new limits:**

> | 3 every 15 minutes and 10 a day, per account and per parent's email (T-JM-128) | the emails to a parent or guardian |
> | 10 a minute per IP address (T-JM-128) | every `/api/consent` endpoint |

**`api.md` §5.1:** `POST /api/register` also accepts `privacyAccepted`, `isMinor` (students) and
`parentEmail` (a student under 18), with F31's messages. `GET /api/user` also returns `consent` (`given`,
`needed`, `waiting` or `refused`), `isMinor` and, while it waits, `parentEmail` and `consentUntil`. New:

> | `POST /api/user/consent` | signed in | `privacyAccepted`, `isMinor` (students), `parentEmail` (a student under 18) | the user. For a student under 18, the link was sent | 422: F31's messages; 503 (§4) |
> | `POST /api/consent/check` | anyone | `token` | the student's name, and when a parent or guardian agreed, if they did | 422: "This link doesn't work any more. Ask the student to send a new one." |
> | `POST /api/consent/agree` | anyone | `token`, `name`, `relationship`, `accepted` | 204 | 422: the same, "Full name is required.", "Relationship is required." and the box's message |
> | `POST /api/consent/refuse` | anyone | `token` | 204. Also takes an agreement back | 422: the same |

**`data-model.md` §5, `users`:** `privacy_accepted_at` becomes "When the person agreed to the Privacy
Notice themselves (T-JM-128). Null for a student under 18, and until an account made before is asked". New:

> | `is_minor` | boolean, null | Students only: whether they said they are under 18 (T-JM-128). Null until asked |

**`data-model.md` §5, a new table:**

> **`parental_consents`** (T-JM-128; one per student under 18: a parent's or guardian's answer)
>
> | Column | Type | Notes |
> | --- | --- | --- |
> | `user_id` | foreign key to `users`, unique, cascade on delete | The student |
> | `parent_email` | string | Where the link was sent, in lowercase |
> | `token_hash` | string(64), unique | The link's token, hashed |
> | `expires_at` | timestamp | Until when the link can be used to agree |
> | `name`, `relationship` | string(100) and string(50), null | Who agreed |
> | `agreed_at`, `notice_version` | timestamp and string(20), null | When, and to which version |
> | `refused_at` | timestamp, null | When they didn't agree, or took it back |
> | `delete_after` | timestamp, null | When the clean-up deletes the account |

**`SPEC.md` §11:** one line for all of it.

## 8. Needed from the owner

The owner decided on 2026-12-31 that the notice goes live that day, before these are settled:

1. `privacy@junmm.me` must forward to an inbox somebody reads. The owner sets it up after the release.
2. The school hasn't agreed to be named, so the notice leaves it out.
3. The points marked † with the data protection officer, and whether a team name is enough to say who
   runs CompUGrade. Naming a person or the school later may be a change that matters: then the notice
   gets a new version, and everyone is asked again.
