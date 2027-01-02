# Forgotten password by email (T-JM-125)

**Status:** the owner approved this design and the spec text in §7 on 2026-12-30, and that demo accounts
get links too. The spec text needs a second yes before it is written (`AGENTS.md` §2).

## 1. Why

Someone who forgets their password can only wait for the owner to run `account:temporary-password`.
They should be able to set a new one themselves, through a link sent to their email.

**Not part of this:** signing in with a link, changing a confirmed email, texts (SMS), and an email
after a password change in Settings.

**It would be a failure if** the page showed who has an account, or if a guess or an old link could
open one.

## 2. Approaches

| | What it is | For | Against |
| --- | --- | --- | --- |
| **A. A link (chosen)** | Laravel's own password reset: a random 64-character token in a link | Can't be guessed. Opens on any device. Its table, `password_reset_tokens`, already exists | A new page |
| B. A 6-digit code | T-JM-177's code, used again | Its form exists | 5 tries a code and 10 codes a day are 50 guesses a day at each account, and here a right one takes the account over |

OWASP's [Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
also calls link tokens the simplest way.

## 3. What people see

1. **Log In** has **Forgot password?** under the password.
2. **Reset your password:** the email (what was typed in Log In is kept), **Send link** and **Back
   to log in**. Where the site can't send emails, it says so instead of showing the form.
3. **Check your email:** "If an account uses ana@example.com, we sent a link to it. It works once,
   for 60 minutes. If you don't see it, check your spam folder." With **Send again**, **Use another
   email** and **Back to log in**. It says the same when no account uses the email.
4. The email's link opens **Choose a new password** (`/reset-password`): the email it is for, the new
   password twice, and **Save new password**.
5. Back on Log In, with the email filled in: "Your password is changed. Log in with your new
   password."

An old, used or incomplete link says "This link has expired or was already used." with **Send a new
link**, which opens step 2.

**The two emails**

> **Reset your CompUGrade password**
> Someone asked to reset the password of the CompUGrade account that uses this email.
> **[Choose a new password]** This link works once, for 60 minutes.
> Didn't ask for this? You can ignore this email. Your password stays the same.

> **Your CompUGrade password was changed**
> The password of the CompUGrade account that uses this email was just changed with a link sent here.
> Wasn't it you? Choose "Forgot password?" on the log-in page to set a new one, and secure your email
> account too: whoever changed it could read this inbox.

## 4. Rules

- **Who gets a link:** every account, with a confirmed email or not (owner decision, 2026-12-30).
  Using it confirms the email, since only its owner could open the link.
  - **Accepted risk:** if someone mistyped their email when registering, its real owner can take that
    account over.
- **Demo and `@qa.test` accounts are treated like every other** (owner decision, 2026-12-30). Their
  domains don't exist (checked in public DNS the same day), so no stranger can read the link. T-JM-182
  sends their emails to one real inbox, for every email the app sends, so this task needs no code for
  it. It has to be merged first.
- **A deactivated account** gets the link and can change its password, but stays deactivated: Log In
  then says "This account is deactivated. Contact your school."
- **A temporary password** is replaced too, and nothing asks to change it again.
- **Once saved,** the account is signed out everywhere, the link stops working, and the notice is
  sent. The browser counts as known for the account (T-JM-176), so the wrong tries before the reset
  don't keep its owner out of Log In.
- **A link stops working** when a newer one is made, or when the password changes in any other way
  (Settings, the server command).
- **The answer** is always the email that was typed, sent before the account is looked up, so neither
  its words nor its time show whether the account exists. A failed email is therefore only in the server's log.

## 5. How it is built

- **`POST /api/forgot-password`** and **`POST /api/reset-password`**, only from the app's own site,
  with Form Requests that share F1's email and password rules.
- **Tokens:** Laravel's password broker makes and checks them, and stores only a hash. The account is
  found by the email exactly as stored, as `AuthController::login` does, because the hosted database
  also finds "josé@…" for "jose@…".
- **Saving** holds the user's row, checks the token inside the same transaction, then deletes it, so
  two tabs can't both use one link.
- **Sending** uses `defer()`, as the sign-in log does. Measured on 2026-12-30 with Apache and PHP 8.6,
  as on the hosted server, and an email service that takes 4 seconds: Apache held a 204 until the email
  was sent, so a slow answer showed that there was an account. The answer is therefore 200 with a body,
  its `Content-Length` and `Connection: close`, and now takes 0.04 to 0.05 seconds either way.
- **The next request** (T-JM-197). On the hosted test site the answer took the same time either way
  (0.63 seconds), but the request after it took about 0.95 seconds with an account and 0.33 without:
  hashing the token keeps the small server busy after it has answered. Without an account, the server
  now does the same work, keeps no token and sends nothing. Measured on 2026-12-30 with the production
  image, TiDB and a tenth of a processor, 16 requests each, medians of the next request:

  | | With an account | Without |
  | --- | --- | --- |
  | Before | 0.88 s | 0.30 s |
  | After | 0.75 s | 0.69 s |

  What is left is the sending itself, which only an account has; the two ranges overlap. A stand-in
  mail server took the emails there. On the hosted test site, with real emails and after the deploy
  (12 requests each, in two rounds), the next request took 0.92 seconds with an account and 0.96
  without, and the answer 0.67 and 0.66. The rounds leaned opposite ways, so no gap shows; one under
  about 0.1 seconds would need many more requests than the limits allow.
- **The log entry for blocked sign-ins** (T-JM-176) is also written after answering. Measured the same
  way, 12 each: the 20th wrong try took 2.02 seconds with an account and 1.96 without, and the next
  request 0.10 either way. The ranges overlap and each sample costs 20 tries, so it stays as it is.
- **The link** starts with `APP_URL`, never the request's own address. The token and email are after a
  `#`, which browsers send to no server. The page takes them out of the address bar at once and keeps
  them only in memory, so nobody finds them in a shared computer's history. After a reload, the link
  has to be opened from the email again.
- **Clean-up:** `auth:clear-resets` runs beside `model:prune`, so old rows, which hold an email, don't
  stay.
- **Limits:** per email, 3 every 15 minutes and 10 a day; per IP address, 10 a minute and 50 a day.
  Every request counts, whether an account exists or not. Saving: 10 a minute per IP address.
- **No migration and no new package.**

**Areas:** auth; app (the route); backend-api; backend-config (`AppServiceProvider.php`,
`docker/start.sh`); docs (`docs/qa/SETUP.md` §12, `docs/DEVELOPER_GUIDE.md`); `SPEC.md` and `spec/`
(LOCK-spec).

**Tests:** Pest for every rule in §4 and every limit; component tests for each screen and message; the
screens at 375, 768, 1024 and 1440. The end-to-end tests can't open an inbox, so the whole flow is
checked once by hand with a real email.

## 6. Before it works on the live site

- **The email setup has to be done** (`docs/qa/SETUP.md` §12). On 2026-12-30 the live site had no email
  key. Until then, "Forgot password?" says that the site can't send emails.
- **Each reset uses two emails** of Resend's free 100 a day, which confirmation codes and the test site
  share. Past that, no link arrives and the page can't say so.

## 7. Spec text

### `SPEC.md` §6

1. **Before:** "**Not signed in:** only `/` (log in or register) and `/changelog` (F26)."
   **After:** "**Not signed in:** only `/` (log in or register), `/reset-password` (F1) and
   `/changelog` (F26)."
2. **Before:** "An email has only the code: no name, and nothing about an account."
   **After:** "An email with a code has only the code: no name, and nothing about an account."
3. **Add** after Confirmed emails:
   > - **Forgotten passwords** (T-JM-125, owner decision, 2026-12-30). Where the site can send emails, a
   >   person sets a new password through a link sent to their account's email (F1), confirmed or not.
   >   Using it confirms the email.
   >   - The link works once, for 60 minutes. A newer link, or any other change of the password, ends it.
   >   - The new password signs the account out everywhere, replaces a temporary one, and is followed by
   >     an email that says it was changed. A deactivated account stays deactivated.
   >   - The app never says whether an email has an account.
4. **Before:** "A password reset by email isn't built yet (T-JM-125)."
   **After:** "`account:temporary-password` is for someone who can't open their email: the others reset
   their password themselves (F1)."

### `spec/features.md` F1

5. **Add** after Passwords:
   > - **Forgot password?** (T-JM-125), under Log In's password, asks for the email and has **Send
   >   link**. Then, whether or not an account exists: "If an account uses *email*, we sent a link to it.
   >   It works once, for 60 minutes. If you don't see it, check your spam folder.", with **Send again**
   >   and **Use another email**. Where the site can't send emails, it says so instead.
   > - **The link** opens `/reset-password`, "Choose a new password": the email, **New password**,
   >   **Confirm new password** and **Save new password**, with the password rules above. Then Log In says
   >   "Your password is changed. Log in with your new password." An old, used or incomplete link says
   >   "This link has expired or was already used.", with **Send a new link**.
6. **Route guards, before:** "every route except `/` and `/changelog` needs"
   **After:** "every route except `/`, `/reset-password` and `/changelog` needs"
7. **Files:** add the new page and form.

### `spec/api.md`

8. **§1, before:** "Signing in and registering work only from the app's own site"
   **After:** "Signing in, registering and resetting a password work only from the app's own site"
9. **§3, add:**
   > | 3 every 15 minutes and 10 a day per email, and 10 a minute and 50 a day per IP address, whether or not an account exists (T-JM-125) | `POST /api/forgot-password` |
   > | 10 a minute per IP address (T-JM-125) | `POST /api/reset-password` |
10. **§5.1, add:**
    > | `POST /api/forgot-password` | guest | `email` | 204, whether or not an account uses it, before the link is sent (T-JM-125) | 404 when the site sends no emails; 422: "Email is required.", "Enter a valid email address." |
    > | `POST /api/reset-password` | guest | `email`, `token`, `password`, `passwordConfirmation` | 204. Every session of the account is signed out, `mustChangePassword` is cleared and the email is confirmed (T-JM-125) | 422: `token`: "This link has expired or was already used."; F1's password rules |
11. **§6, Sign-in (F1), Writes:** add `forgot-password`. **Add a row:**
    > | Choose a new password (`/reset-password`, F1) | — | `reset-password` |

### `spec/data-model.md` §5

12. **Before:** "`password_reset_tokens` (unused until password reset by email)"
    **After:** "`password_reset_tokens` (T-JM-125: one row per email, with the link's token hashed;
    deleted once used, and by `auth:clear-resets` once older than 60 minutes)"
13. **`email_verified_at`:** after "When the email was confirmed (T-JM-177)" add "or a reset link sent
    to it was used (T-JM-125)".

### `SPEC.md` §11

14. **Add:**
    > - **2026-12-30:** §6, F1, `spec/api.md` §1, §3, §5.1 and §6, and `spec/data-model.md` §5: a
    >   forgotten password is reset through a link sent by email (T-JM-125, owner approved).

### Correction, found while building (owner approved, 2026-12-30)

15. **`spec/api.md` §5.1, `POST /api/forgot-password`, before:** "204, whether or not an account uses
    it, before the link is sent (T-JM-125)"
    **After:** "`{email}`, whether or not an account uses it, before the link is sent (T-JM-125)"
16. **`SPEC.md` §11, add:**
    > - **2026-12-30:** `spec/api.md` §5.1: `POST /api/forgot-password` answers with the email instead
    >   of 204, because Apache holds a 204 until the link is sent, which showed who has an account
    >   (T-JM-125, owner approved).
