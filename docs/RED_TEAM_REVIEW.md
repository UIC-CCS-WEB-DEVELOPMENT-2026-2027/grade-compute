# Red team review (T-JM-44)

A security audit and penetration test of CompUGrade, run on 2026-12-25 against `main` at
`c1ce39e`. It checks the API and the React app against the OWASP Top 10:2025 and `spec/api.md` §7,
as T-JM-44 asks.

**Updated on 2026-12-26**, after the fixes were merged and live (PRs #333 to #356). The findings
below are worded as they were found; the "Status" column says what happened to each.

**Updated on 2027-01-02:** emails are confirmed now. Everything built after 2026-12-26 came after
this test and wasn't part of it: confirming an email, resetting a password, consent, the parents'
weekly emails, and the Excel import and download.

**This file leaves out how to reproduce the findings**, because the repository is public. The full
report, with steps and evidence, and the test plan are kept privately by the owner.

## Verdict

- **15 of the 17 findings are fixed.** The other two, RT-5 and RT-17, are partly fixed. What is left
  of them is low risk ("Still open", below).
- **Access checks held up in this run.** In 728 automated checks, no user could open or change
  another person's grades, scores, plans, files or classes by asking for them, over all 82 API
  routes. No write in the parallel tests was lost or doubled.
- **Two later reviews on the same day went further.** They found three High problems that this run
  missed or rated lower, and indirect ways around some of the results above: a professor could work
  out a student's own score, and some saves made at the same moment could collide. Those are fixed
  too ("Later reviews", below).
- **The main known limit was that emails weren't confirmed.** They are since 2026-12-30 (T-JM-177,
  PR #368).
- No attack ran against production or its data. During the test, the live and QA sites got 9
  read-only requests, to check their headers and that signed-out requests are refused.

## Scope and how it was tested

- **Target:** a local copy built from production's own Docker image (`backend/Dockerfile`:
  Apache, PHP 8.2, `APP_ENV=production`, `APP_DEBUG=false`, caches on) on a local TiDB database,
  the same kind as production's. A stand-in for Vercel served the built app with the headers from
  `frontend/vercel.json` and forwarded `/api` and `/sanctum`. Session cookies were `secure`,
  `httponly` and `samesite=lax`, as in production.
- **What the local copy can't show:** how Render's and Cloudflare's proxies pass on the visitor's
  address, Vercel's own TLS and edge settings, and Render's platform settings. These were checked
  from `render.yaml` and `vercel.json` and the 9 read-only requests. The owner checked production
  for RT-1 and RT-7 (below).
- **Phases:**
  1. dependency, secret and static scans: `composer audit`, `npm audit`, Gitleaks over all 1,111
     commits, semgrep
  2. four attacker roles, each probe checking for the secure answer: a curious student, a fake
     professor, an unwanted parent and an outsider (sign-in, sessions, CSRF, CORS, rate limits)
  3. harmful files, photos and text, checked in a real browser as well as through the API
  4. a sweep of every route by every role
  5. parallel requests at the writes that rely on locks
  6. three authenticated OWASP ZAP active scans, on a copy with raised rate limits and its own
     database
  7. an independent code review of the server code and the front end's API calls
- **Not tested:** email features (there are none yet), the QA site's own routes, and TLS. The three
  independent attacker sessions didn't run as part of this test. They ran later the
  same day ("Later reviews", below).

## Findings

Severity: Critical · High · Medium · Low · Info. Categories are OWASP Top 10:2025: A01 Broken Access
Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A05 Injection, A06
Insecure Design, A07 Authentication Failures, A10 Mishandling of Exceptional Conditions.

"Severity" is the severity when found. "Proposed fix" is what this report first suggested; where the
owner chose another fix, "Status" says so.

| ID | Severity | Category | Finding | Area | Proposed fix | Status |
| --- | --- | --- | --- | --- | --- | --- |
| RT-1 | High | A07 | The sign-in guess limit can be bypassed when a request reaches the API without passing through a proxy that sets the visitor's address. Production's exposure depends on Render's proxy (owner check below) | `backend/bootstrap/app.php` (trusted proxies), the `login` limiter | Trust only the real proxy hops instead of every caller, and add a per-account limit that ignores the IP | Fixed in #339 and #342: the API takes the visitor's address only from Vercel, and limits also count per email. #351 and #356 refined the sign-in limits |
| RT-2 | Medium | A07 | Deactivating an account doesn't fully lock out a browser that chose "remember me" | `app/Support/AccountActions.php`, `EnsureAccountIsUsable` | Reset the remember token on deactivation and on a temporary password; refuse a deactivated account on every route but sign-out | Fixed in #333; #351 then removed "remember me" altogether |
| RT-3 | Medium | A06 | By design: anyone can register as a professor and add any student by email, without the student agreeing; the answers show which emails are students | `RosterController`, `spec/roles/professor.md` §3 | Owner decision: an invitation the student accepts, or join codes only; the same answer either way; a daily limit | Fixed in #347: adding by email sends an invitation the student accepts, the answer is the same for every email, and there is a daily limit. #354 shows a professor's email and whether they are verified |
| RT-4 | Medium | A06 | A parent's request list shows whether a name-and-number request matched a student, which undoes the "same answer" rule in `spec/roles/parent.md` §2 | `ParentLinkController`, `ParentLinkResource` | Owner decision: show every name-and-number request the same way until the student approves it | Fixed in #353: linking by name and student number is removed, and until the student agrees the parent sees only the number they typed |
| RT-5 | Medium | A06 | Students set their own student number, and two students can have the same one, so one student can block another's parent from linking | `profiles.student_number`, parent linking | A unique student number that can't be changed once set (a migration), or a different key for linking | **Partly fixed** in #353: that way of linking is removed, and a student can always give a link code. Student numbers still aren't unique |
| RT-6 | Medium | A03 | PHP 8.2's security support ends on 31 Dec 2026 (php.net) | `backend/Dockerfile`, `composer.json` `config.platform.php` | Move to a supported PHP version and rerun every test | Fixed in #336: PHP 8.6 and Laravel 13 |
| RT-7 | Medium | A06 | Needs the owner's check: behind Vercel, all visitors may share one address, so per-IP limits (registration: 5 a minute) would apply to everyone at once | trusted proxies | As RT-1 | Fixed in #339 and #342, with RT-1 |
| RT-8 | Low | A10 | One kind of malformed sign-in request causes a server error and a full error trace in the log | `AppServiceProvider` (the `login` limiter) | Key the limiter on the email only when it is text | Fixed in #337 |
| RT-9 | Low | A07 | Joining a class by code is under the general limit, not the 5-a-minute join-code limit | `routes/api.php` | Add `throttle:join` to `POST /api/enrolments/join` | Fixed in #335 |
| RT-10 | Low | A06 | By design: a parent whose request was declined can send another straight away, again and again | parent links | Owner decision: a wait after a decline, or "block this parent" | Fixed in #353: after a decline, that parent can only link with a code from the student |
| RT-11 | Low | A02 | The API names its PHP and Apache versions in its headers | `backend/Dockerfile` | `expose_php = Off`, `ServerTokens Prod` | Fixed in #340 |
| RT-12 | Low | A03 | axios advisory GHSA-26pv-57r2-4g6r (moderate); the app's request paths and CSP keep it from mattering here | `frontend/package-lock.json` | `npm audit fix` (LOCK-deps) | Fixed in #341 |
| RT-13 | Low | A07 | Bug: a password with a space at either end can't be set or changed | `bootstrap/app.php` (input trimming) | Don't trim `passwordConfirmation` and `currentPassword` | Fixed in #338 |
| RT-14 | Info | A01 | The account export includes more than the screens show (class join codes; a parent's waiting requests' student ids) | `AccountController::export` | Build the export from the API Resources, or hide those fields | Fixed in #334, with more fields left out in #344 |
| RT-15 | Info | A05 | Some routes accept ids that aren't numbers (no injection: values are bound, and the access checks still run) | `routes/api.php` | `whereNumber` on those routes, as the professor routes have | Fixed in #334 |
| RT-16 | Info | A02 | The image's start steps run as root (Apache's workers and PHP don't) | `backend/Dockerfile` | Run the start steps as `www-data` | Fixed in #340 |
| RT-17 | Info | A02 | Answers sent straight from the API have no `nosniff`, CSP or Permissions-Policy header; Vercel adds the first two on its path | `backend/docker/apache.conf` | Set the same headers in Apache | **Partly fixed** in #340: `nosniff` and `Referrer-Policy` are set. CSP and Permissions-Policy aren't |

**Owner's check for RT-1 and RT-7:** the owner looked at production's recorded addresses on
2026-12-25, and both findings were then fixed together. On 2026-12-26 the owner ran the checks in
`docs/qa/SETUP.md` on the QA site and on production, and all of them passed.

## Later reviews

Two more reviews ran on 2026-12-25, both on local copies only:

- **A defensive review:** four independent reviewers read the source with the first fixes applied,
  and most of their points were then reproduced. It listed 39 points, none Critical.
- **Three independent attackers**, who didn't see this report's results. They confirmed 28
  weaknesses: 3 High, 4 Medium, 15 Low and 6 Info. None of them got into another person's account,
  read another student's grades by asking for the records, or reached another professor's class.

The two overlap with each other and with this report. Together they make 50 separate points. The
three High ones are fixed:

| Problem | Fixed in |
| --- | --- |
| Any registered professor could add a student who hadn't agreed (RT-3, rated higher) | #347 |
| A student who left a class erased their official scores and history | #347 |
| A grading rule with an invalid id could stop a student's Dashboard from working | #346 |

The other fixes, by area:

| Area | Fixed in |
| --- | --- |
| Official scores always fit their task's maximum | #343 |
| Error messages, exports and copied cells reveal less | #344 |
| The site deploys only after CI passes | #345 |
| Terms a class doesn't show no longer count | #348 |
| A professor never learns a student's own scores | #349 |
| Logging out and switching accounts | #350 |
| Sign-in limits, sessions and passwords | #351, #356 |
| Requests that are too large or have the wrong shape | #352 |
| Former students and invitations | #355 |

Before the merges, all fixes were put together and reviewed once more, and the main problems found
in the new code were fixed or decided by the owner. On 2026-12-26 each of the 17 findings above was checked
again in the code on `main` (`fabece8`). That was a reading of the code, not a second penetration
test.

## Still open

| What | Risk | Plan |
| --- | --- | --- |
| Emails aren't confirmed, so someone can register with an address that isn't theirs | Medium | Done on 2026-12-30: T-JM-177 (PR #368) |
| RT-5: two students can enter the same student number | Low | None yet. Unique numbers need a migration and an owner decision |
| RT-17: the API's own answers have no CSP or Permissions-Policy | Info | None needed: the hosted API refuses requests that don't come through Vercel, and it serves no pages |
| Anyone can register as a professor | Accepted by the owner | They show as "Not verified" until they enter the professor code, and a student must accept their invitation |

A few smaller points from the later reviews are accepted or kept in the owner's private notes.

## OWASP Top 10:2025

Results of this run on the tested version, `c1ce39e`. They don't include what the later reviews
found, or the fixes since.

| Category | Result |
| --- | --- |
| A01 Broken Access Control | Held: 483 route-sweep checks and about 130 role checks found no access to another person's records. RT-14 (export detail) |
| A02 Security Misconfiguration | Production settings correct (debug off, caches, secure cookies, CSP, HSTS, nosniff); RT-11, RT-16, RT-17 |
| A03 Software Supply Chain Failures | `composer audit` clean; RT-12; RT-6 (runtime support ends) |
| A04 Cryptographic Failures | Passwords hashed (bcrypt), link codes stored as hashes, session ids hashed in Settings; TLS by Vercel and Render. No finding |
| A05 Injection | No SQL injection (Eloquent and bound values throughout; ZAP found none); stored script-like text shows as text on every screen checked; RT-15 |
| A06 Insecure Design | RT-3, RT-4, RT-5, RT-7, RT-10 |
| A07 Authentication Failures | Sessions, CSRF, password change and deactivation behave as specified, except RT-1, RT-2, RT-9, RT-13 |
| A08 Software or Data Integrity Failures | Uploads checked from their bytes; mass assignment ignored; no secrets in 1,111 commits. No finding |
| A09 Security Logging and Alerting Failures | Server commands write the activity log; errors go to Render's log. No alerting exists (Info: none is specified) |
| A10 Mishandling of Exceptional Conditions | Odd input is refused without a server error, except RT-8. ZAP's scans caused no server error |

## `spec/api.md` §7

Results of this run on the tested version, `c1ce39e`, as above.

| Practice | Result |
| --- | --- |
| Form Requests validate every write | Yes; attendance validates inside its controller, after the access check |
| API Resources shape every response | Yes, except the account export (RT-14) |
| Policies decide who may use each record | Yes (route sweep) |
| Rate limiting | Limits enforced, with gaps: RT-1, RT-7, RT-8, RT-9 |
| Eager loading, no pagination | Not a security property; no issue seen |
| Transactions | Held under parallel requests: exactly one winner in every race |
| Mass assignment | Extra fields (`role`, `status`, `official_score`, owner ids) are ignored |
| No raw SQL | Held |
| Secrets and errors | No secret in the repository or its history; a 500 shows only "Server Error" |

## Next

- The fixes became board tasks T-JM-152 to T-JM-172, T-JM-175 and T-JM-176. All are done.
- GitHub's security settings are on since 2026-12-26: secret scanning, push protection, Dependabot
  alerts and security updates, and private vulnerability reporting. There were no open alerts that
  day.
- T-JM-177 (confirming emails) is done since 2026-12-30.
- Test again before the next big milestone: the features listed at the top of this file haven't been
  tested this way. T-JM-107 on the board is the course's security audit.
