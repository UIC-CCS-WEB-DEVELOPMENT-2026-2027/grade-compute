# The two-tab and follow-up fixes: spec text to approve

**None of this is the spec yet.** It goes in only through the protocol in `AGENTS.md` §2, as a change
of its own, after the owner approves it and confirms once more. The code is on
`Manla_fix-two-tabs` (changes 1 to 3) and `Manla_fix-redesign-follow-ups` (4 and 5). All five add
what the spec doesn't say today; none reverses a decision.

## 1. `spec/api.md` §5.10, `POST /api/score-questions/{id}/reply`, last column

Before: `403 once finalized; 404; 422`

After: `403 once finalized; 404; 409 "You already replied to this question." with "current", the
question as it is now; 422`

**Why:** a second reply from another tab used to replace the first one without a word.

## 2. `spec/api.md` §5.6, `PUT /api/classes/{id}/official-scores`, last column

Before: `409 with "current", each changed entry's cell as it is now;`

After: `409 with "current", each entry's cell as it is now, when its official score changed since it
was loaded (the student's own score doesn't count);`

**Why:** a student typing their own score made the professor's save fail.

## 3. `spec/api.md` §6, a new line after "Reads are shared and reused"

> - **Tabs share one sign-in.** When another tab signs in with another account, this tab asks who is
>   signed in and shows that account's pages, so nothing is saved to the wrong one. Signing out
>   isn't passed on: a tab with unsaved work keeps it, and is sent to sign in at its next request.

**Why:** the browser has one session for all its tabs, so an old tab could save to the new account.

## 4. `spec/api.md` §6, at the end of "Reads are shared and reused"

> A page reloaded while a write was on its way uses none of the kept answers, and reads once more
> after 3 seconds, when the write has been saved.

**Why:** the page could show the old value for up to 30 seconds.

## 5. `spec/features.md` F8, at the end of "Validation"

> A score that isn't allowed stays in its box with the message while the student corrects it.
> Leaving the box then saves nothing and brings back the saved score.

**Why:** 25 out of 20 used to save the 2.

## Changelog line (`SPEC.md` §11)

> - 2026-12-24: two tabs and saving: a second reply is refused (`spec/api.md` §5.10), only a changed
>   official score stops a professor's save (§5.6), a tab follows another account's sign-in and a
>   reload during a save reads again (§6), and a score that isn't allowed saves nothing (F8).
