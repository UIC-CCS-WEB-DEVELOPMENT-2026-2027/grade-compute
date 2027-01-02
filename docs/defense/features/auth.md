# Sign-in, registration and consent (`features/auth/`, `features/privacy/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/auth/`, `frontend/src/features/privacy/`, `frontend/src/pages/auth/`, `frontend/src/pages/Consent.jsx`, `frontend/src/pages/Privacy.jsx`, `frontend/src/lib/consent.js`, `frontend/src/lib/linkToken.js`, `frontend/src/hooks/useLinkToken.js`, `frontend/src/services/auth.js`, `frontend/src/services/consent.js`, `frontend/src/app/RequireRole.jsx`, `frontend/src/app/roles.js`, `backend/app/Http/Controllers/Auth/`, `backend/app/Http/Requests/Auth/`, `backend/app/Http/Requests/Concerns/AsksForConsent.php`, `backend/app/Http/Middleware/EnsureAccountIsUsable.php`, `backend/app/Http/Middleware/EnsureEmailIsConfirmed.php`, `backend/app/Support/EmailCode.php`, `backend/app/Support/EmailConfirmation.php`, `backend/app/Support/PasswordReset.php`, `backend/app/Support/PrivacyConsent.php`, `backend/app/Support/ParentConsent.php`, `backend/app/Support/ProfessorVerification.php`, `backend/app/Support/KnownBrowser.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [2.3 Backend, midterm](../role-guide.md#23-lead-backend-developer) ·
[2.4 Frontend, midterm](../role-guide.md#24-lead-frontend-developer) ·
[2.5 Testing, midterm](../role-guide.md#25-lead-test-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-a-student-logs-in) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

## 1. What it does

- The page at `/` has two tabs: **Log In** and **Create Account**. "Forgot password?" opens a form of
  its own.
- People register as a **Student**, **Professor** or **Parent**
  ([accounts.js:17-18](../../../frontend/src/features/auth/lib/accounts.js#L17-L18)). There is no other role. The account is active at once.
- Where the site can send emails, registering has **three steps**: the email, the 6-digit code sent to
  it, and the rest. The code can be skipped; until the email is confirmed, the account can't do what
  connects it to other people (join a class, link a parent, invite students)
  ([EnsureEmailIsConfirmed.php:10-24](../../../backend/app/Http/Middleware/EnsureEmailIsConfirmed.php#L10-L24)).
- **Nobody gets in without consent to the Privacy Notice.** Everyone ticks its box, but for a student
  under 18 a **parent or guardian** agrees, from a link we email them
  ([PrivacyConsent.php:8-12](../../../backend/app/Support/PrivacyConsent.php#L8-L12)).
- A **professor** is verified by typing the school's professor code. It isn't required: without it,
  students and parents see "Not verified" beside their name
  ([ProfessorVerification.php:8-12](../../../backend/app/Support/ProfessorVerification.php#L8-L12)).
- After signing in, each role lands on its own home, or on the page of theirs they were sent away from
  ([roles.js:9-14](../../../frontend/src/app/roles.js#L9-L14), [roles.js:31-41](../../../frontend/src/app/roles.js#L31-L41)).

```mermaid
stateDiagram-v2
    [*] --> given: 18 or older, a professor or a parent ticks the box
    [*] --> waiting: a student under 18 gives a parent's email
    waiting --> given: the parent agrees, from the link
    waiting --> [*]: new account, the parent refuses or 14 days pass
    waiting --> refused: account used before, the parent refuses
    given --> refused: the parent takes it back
    refused --> waiting: the student asks again
    refused --> [*]: 30 days pass
    given --> needed: the notice changes
    needed --> given: agrees again
    needed --> waiting: under 18, asks a parent
```

The four states are `PrivacyConsent`'s, worked out from what is stored, never stored themselves
([PrivacyConsent.php:21-47](../../../backend/app/Support/PrivacyConsent.php#L21-L47)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [LoginRegister.jsx](../../../frontend/src/pages/auth/LoginRegister.jsx), [useAuthForm.js](../../../frontend/src/features/auth/hooks/useAuthForm.js) | The page; the form's state, steps and submit |
| [accounts.js](../../../frontend/src/features/auth/lib/accounts.js), [consent.js](../../../frontend/src/lib/consent.js) | The browser's field checks, in the API's words |
| [ForgotPassword.jsx](../../../frontend/src/features/auth/components/ForgotPassword.jsx), [ResetPassword.jsx](../../../frontend/src/pages/auth/ResetPassword.jsx) | Ask for a reset link; the page it opens |
| [ChooseNewPassword.jsx](../../../frontend/src/features/auth/components/ChooseNewPassword.jsx), [ConsentFirst.jsx](../../../frontend/src/pages/auth/ConsentFirst.jsx) | All that an account with a temporary password, or without consent, sees |
| [Consent.jsx](../../../frontend/src/pages/Consent.jsx), [Privacy.jsx](../../../frontend/src/pages/Privacy.jsx) | The parent's answer (no account needed); the notice |
| [auth.js](../../../frontend/src/services/auth.js) | The calls, and the session store every screen reads |
| [RequireRole.jsx](../../../frontend/src/app/RequireRole.jsx), [roles.js](../../../frontend/src/app/roles.js) | The route guard; each role's home and addresses |
| [AuthController.php](../../../backend/app/Http/Controllers/Auth/AuthController.php) | `register`, `login`, `logout`, `show` |
| [EmailCodeController.php](../../../backend/app/Http/Controllers/Auth/EmailCodeController.php), [EmailCode.php](../../../backend/app/Support/EmailCode.php) | The 6-digit codes |
| [PasswordResetController.php](../../../backend/app/Http/Controllers/Auth/PasswordResetController.php), [PasswordReset.php](../../../backend/app/Support/PasswordReset.php) | The forgotten password |
| [ConsentController.php](../../../backend/app/Http/Controllers/Auth/ConsentController.php), [PrivacyConsent.php](../../../backend/app/Support/PrivacyConsent.php), [ParentConsent.php](../../../backend/app/Support/ParentConsent.php) | Consent, a person's own and a parent's |
| [VerificationController.php](../../../backend/app/Http/Controllers/Auth/VerificationController.php), [ProfessorVerification.php](../../../backend/app/Support/ProfessorVerification.php) | The professor code |
| [EnsureAccountIsUsable.php](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php) | Stops a deactivated, temporary-password or no-consent account |

Tests: [LoginRegister.test.jsx](../../../frontend/src/pages/auth/LoginRegister.test.jsx), [ResetPassword.test.jsx](../../../frontend/src/pages/auth/ResetPassword.test.jsx),
[ConsentFirst.test.jsx](../../../frontend/src/pages/auth/ConsentFirst.test.jsx), [Consent.test.jsx](../../../frontend/src/pages/Consent.test.jsx),
[accounts.test.js](../../../frontend/src/features/auth/lib/accounts.test.js), [auth.test.js](../../../frontend/src/services/auth.test.js); [AuthTest.php](../../../backend/tests/Feature/Api/AuthTest.php),
[EmailConfirmationTest.php](../../../backend/tests/Feature/Api/EmailConfirmationTest.php), [PasswordResetTest.php](../../../backend/tests/Feature/Api/PasswordResetTest.php), [PrivacyConsentTest.php](../../../backend/tests/Feature/Api/PrivacyConsentTest.php),
[ProfessorVerificationTest.php](../../../backend/tests/Feature/Api/ProfessorVerificationTest.php), [KnownBrowserTest.php](../../../backend/tests/Feature/Api/KnownBrowserTest.php).

## 3. Trace: a student logs in

```mermaid
sequenceDiagram
    autonumber
    actor U as Student
    participant P as LoginRegister.jsx
    participant F as useAuthForm.js
    participant A as services/auth.js
    participant L as Laravel
    P->>L: on open, wakeHost() asks for the CSRF cookie
    U->>P: email, password, Log In
    P->>F: handleSubmit(event)
    F->>F: validateAuthFields(), neither is empty
    F->>A: signIn({ email, password })
    A->>L: POST /api/login, from our own site only, throttle:login
    L->>L: LoginRequest, hasAccount(), Auth::attempt()
    alt wrong email or password
        L-->>F: 422 "The email or password is incorrect."
        F->>P: shows it under the field
    else right
        L->>L: deactivated is a 403, otherwise a new session id
        L-->>A: 200 the user (UserResource)
        A->>A: setSignedIn(user), every screen re-renders
        F->>P: navigate(the page asked for, or homeFor(user))
    end
```

1. As the page opens it calls `wakeHost()`, so a sleeping server starts waking while the user types
   ([LoginRegister.jsx:110-113](../../../frontend/src/pages/auth/LoginRegister.jsx#L110-L113), [api.js:118-124](../../../frontend/src/services/api.js#L118-L124)).
2. The form has `noValidate`, so our own messages show instead of the browser's
   ([LoginRegister.jsx:263-268](../../../frontend/src/pages/auth/LoginRegister.jsx#L263-L268)).
3. `handleSubmit` stops the reload, ignores a second click while one is on its way, checks the fields
   and focuses the first bad one ([useAuthForm.js:201-225](../../../frontend/src/features/auth/hooks/useAuthForm.js#L201-L225)). Logging in only
   checks that neither field is empty ([accounts.js:62-67](../../../frontend/src/features/auth/lib/accounts.js#L62-L67)).
4. `signIn` posts to the API ([auth.js:131-138](../../../frontend/src/services/auth.js#L131-L138), [api.php:54](../../../backend/routes/api.php#L54)).
5. `AuthController::login` ([AuthController.php:93-113](../../../backend/app/Http/Controllers/Auth/AuthController.php#L93-L113)):
   - `hasAccount` looks for exactly this email. If there is none, it hashes something anyway, so the
     answer takes as long (lines 115-128)
   - `attempt` compares the password with the stored hash; either way a mistake gets the same 422
   - a deactivated account is signed out again with a 403
   - the session gets a new id, and the browser is remembered for this account
6. An error goes under its field; otherwise the app opens the page that was asked for, if this role may
   open it, or the role's home ([useAuthForm.js:227-245](../../../frontend/src/features/auth/hooks/useAuthForm.js#L227-L245)).

**Registering** ends in `AuthController::register`
([AuthController.php:41-86](../../../backend/app/Http/Controllers/Auth/AuthController.php#L41-L86)). In **one transaction** it makes the user and
their profile, marks the email confirmed if this browser confirmed it, and keeps the consent or asks the
parent. If the parent's email can't be sent, nothing is saved. Then the new account is signed in.

**A forgotten password**: `ForgotPassword` posts the email
([ForgotPassword.jsx:37-52](../../../frontend/src/features/auth/components/ForgotPassword.jsx#L37-L52)); the API answers the same whether or not there
is an account, and sends the link **after** the answer ([PasswordReset.php:23-41](../../../backend/app/Support/PasswordReset.php#L23-L41)). The link
opens `/reset-password`, which saves the new password and signs the account out everywhere
([PasswordReset.php:61-93](../../../backend/app/Support/PasswordReset.php#L61-L93)).

**Signing out**: `signOut` posts `/api/logout` and clears what the screens knew at once
([auth.js:282-311](../../../frontend/src/services/auth.js#L282-L311)); the API ends the session and its CSRF token
([UserSessions.php:45-56](../../../backend/app/Support/UserSessions.php#L45-L56)).

## 4. Decisions and why

- **The same answer for a wrong email and a wrong password, after the same work**
  ([AuthController.php:88-101](../../../backend/app/Http/Controllers/Auth/AuthController.php#L88-L101)).
  - Why: neither the message nor the time it takes shows whether an account exists. A forgotten
    password follows the same rule ([PasswordReset.php:23-28](../../../backend/app/Support/PasswordReset.php#L23-L28)).
- **The browser checks first, in the API's words** ([accounts.js:1-4](../../../frontend/src/features/auth/lib/accounts.js#L1-L4)).
  - Why: a message reads the same whichever side caught it. The API checks everything again
    ([RegisterRequest.php:50-62](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L50-L62)), because the browser's checks can be skipped.
- **Passwords: at least 8 characters, an uppercase letter, a number and a special character, at most 72
  bytes, and not a common one** ([RegisterRequest.php:130-163](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L130-L163)).
  - Why 72: bcrypt reads no more ([RegisterRequest.php:36-37](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L36-L37)).
- **Three sign-in limits, and a fourth for a known browser**
  ([AppServiceProvider.php:61-93](../../../backend/app/Providers/AppServiceProvider.php#L61-L93)): 5 tries a minute for one email from one address, 20 in
  15 minutes for one email, 100 wrong ones in 15 minutes from one address.
  - Why only wrong ones count per address: a whole class can sign in behind one school address.
  - A browser that signed in to this account before has its own limit, so a stranger's tries can't keep
    its owner out ([KnownBrowser.php:11-18](../../../backend/app/Support/KnownBrowser.php#L11-L18)).
- **Codes and links are stored only as a hash**: the email code with the app's key too, because six
  digits are quickly tried one by one ([EmailCode.php:76-80](../../../backend/app/Support/EmailCode.php#L76-L80)); the parent's token
  ([ParentConsent.php:48-57](../../../backend/app/Support/ParentConsent.php#L48-L57)).
- **A code works for 15 minutes and 5 wrong tries.** Each try is counted **before** it is looked at, so
  tries sent at the same moment can't pass the limit ([EmailCode.php:17-20](../../../backend/app/Support/EmailCode.php#L17-L20),
  [EmailCode.php:37-64](../../../backend/app/Support/EmailCode.php#L37-L64)).
- **What an emailed link holds follows a `#`** ([PasswordReset.php:112-119](../../../backend/app/Support/PasswordReset.php#L112-L119)).
  - Why: browsers send nothing after `#` to a server, so no log has it. The page then takes it out of the
    address ([ResetPassword.jsx:1-3](../../../frontend/src/pages/auth/ResetPassword.jsx#L1-L3), [ResetPassword.jsx:40-42](../../../frontend/src/pages/auth/ResetPassword.jsx#L40-L42)).
- **A new account that a parent refuses is deleted at once; one used before is closed, and deleted 30
  days later** ([ParentConsent.php:96-115](../../../backend/app/Support/ParentConsent.php#L96-L115)). Meanwhile its student can still download their
  data, ask again, or delete it ([EnsureAccountIsUsable.php:22-23](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L22-L23)).
- **The way back after signing in is checked** ([roles.js:31-41](../../../frontend/src/app/roles.js#L31-L41)).
  - Why: it may only lead to one of the role's own addresses on this site (no `//evil.com`).
- **Changing their name un-verifies a professor** ([ProfessorVerification.php:37-41](../../../backend/app/Support/ProfessorVerification.php#L37-L41)).
  - Why: students know the professor by that name.

## 5. Likely questions

<details>
<summary><b>"How do you store and check passwords?"</b></summary>

- Hashed with bcrypt, by the `hashed` cast on `User` ([User.php:94](../../../backend/app/Models/User.php#L94))
- `Auth::attempt` hashes the typed password and compares
  ([AuthController.php:97](../../../backend/app/Http/Controllers/Auth/AuthController.php#L97))
- Never sent back: `UserResource` doesn't name it ([UserResource.php:23-51](../../../backend/app/Http/Resources/UserResource.php#L23-L51))
</details>

<details>
<summary><b>"What stops someone guessing passwords?"</b></summary>

- The limits in §4, then 429 with `Retry-After`
- The same answer, in the same time, whether the email exists or not
- The 20th try for one email is written in the activity log
  ([AppServiceProvider.php:83-90](../../../backend/app/Providers/AppServiceProvider.php#L83-L90))
</details>

<details>
<summary><b>"Where is the session kept?"</b></summary>

- In Laravel's `sessions` table; the browser holds only an `HttpOnly` cookie with its id
- The app's own copy of "who is signed in" comes from `GET /api/user`
  ([auth.js:85-129](../../../frontend/src/services/auth.js#L85-L129))
- There is no "remember me" ([User.php:40-43](../../../backend/app/Models/User.php#L40-L43)), so ending a session always signs its browser
  out
</details>

<details>
<summary><b>"How do you prove an email belongs to the person?"</b></summary>

- A 6-digit code sent to it, typed back in the **same browser**: the code belongs to the browser's
  session ([EmailCodeController.php:36-59](../../../backend/app/Http/Controllers/Auth/EmailCodeController.php#L36-L59),
  [EmailCodeController.php:122-129](../../../backend/app/Http/Controllers/Auth/EmailCodeController.php#L122-L129))
- Skipping is allowed, but the routes marked `confirmed` answer 403 until it is done
</details>

<details>
<summary><b>"What happens when a student is under 18?"</b></summary>

- They give a parent's or guardian's email, which can't be their own
  ([AsksForConsent.php:25-40](../../../backend/app/Http/Requests/Concerns/AsksForConsent.php#L25-L40))
- The account exists, but every route except a few answers 403 until the parent agrees
  ([EnsureAccountIsUsable.php:19-43](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L19-L43))
- The student's screen asks again every half a minute, so it opens by itself
  ([ConsentWaiting.jsx:26-36](../../../frontend/src/features/privacy/components/ConsentWaiting.jsx#L26-L36))
- The same link later takes the agreement back ([ParentalConsent.php:79-86](../../../backend/app/Models/ParentalConsent.php#L79-L86))
</details>

<details>
<summary><b>"How do you stop anyone from calling themselves a professor?"</b></summary>

- Anyone can register as one, but shows as "Not verified" until they type the school's code
- The code is compared as a hash, in constant time, and one shorter than 12 characters counts as none
  ([ProfessorVerification.php:15-29](../../../backend/app/Support/ProfessorVerification.php#L15-L29))
- The email must be confirmed first ([RegisterRequest.php:104-110](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L104-L110)), and wrong
  codes are limited to 20 a day ([AppServiceProvider.php:94-102](../../../backend/app/Providers/AppServiceProvider.php#L94-L102))
</details>

<details>
<summary><b>"Is the route guard your security?"</b></summary>

- No. `RequireRole` only decides what the screen shows ([RequireRole.jsx:43-76](../../../frontend/src/app/RequireRole.jsx#L43-L76))
- The API checks every request itself ([backend.md](../backend.md) §3)
</details>

## 6. Security and QA notes

- **Only from our own site**: registering, signing in, codes, resets and a parent's answer refuse any
  other origin with a 403 ([api.php:49-65](../../../backend/routes/api.php#L49-L65),
  [EnsureFromOwnSite.php:10-26](../../../backend/app/Http/Middleware/EnsureFromOwnSite.php#L10-L26)).
- **CSRF**: the first write fetches `/sanctum/csrf-cookie` ([architecture.md](../architecture.md) §5).
- **A reset signs the account out everywhere**, ends the old link and tells the owner by email
  ([PasswordReset.php:76-89](../../../backend/app/Support/PasswordReset.php#L76-L89)).
- **Two tabs**: a tab that signs in tells the others, and one showing another account reads again who is
  signed in ([auth.js:31-42](../../../frontend/src/services/auth.js#L31-L42)).
- **Without an email key** the site asks for no code, offers no reset, and can't ask a parent
  ([EmailConfirmation.php:16-25](../../../backend/app/Support/EmailConfirmation.php#L16-L25)). That is how it runs on a developer's computer.
- **Tests** cover the messages, each limit, a reset link that works once and for 60 minutes, a code used
  up by five wrong tries, the same work for an unknown email, and every consent state with its deletion
  dates.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/auth/LoginRegister.jsx` | 45 | 28 | Jun Mari Manla, 2026-10-06 (LerasanReyian 15, Marco C. Liu 1) |
| `features/auth/hooks/useAuthForm.js` | 10 | 10 | Jun Mari Manla, 2026-11-13 |
| `features/auth/lib/accounts.js` | 9 | 9 | Jun Mari Manla, 2026-11-11 |
| `services/auth.js` | 15 | 15 | Jun Mari Manla, 2026-11-30 |
| `ForgotPassword.jsx`, `ResetPassword.jsx`, `ConsentFirst.jsx` | 2, 1, 1 | all | Jun Mari Manla, 2026-12-30 and 2026-12-31 |
| `backend/.../AuthController.php`, `RegisterRequest.php` | 13, 10 | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../EmailCode.php`, `PasswordReset.php`, `KnownBrowser.php` | 2, 2, 1 | all | Jun Mari Manla, 2026-12-26 to 2026-12-30 |
| `backend/.../PrivacyConsent.php`, `ParentConsent.php`, `ProfessorVerification.php` | 2, 3, 1 | all | Jun Mari Manla, 2026-12-25 to 2026-12-31 |

`LoginRegister.jsx` has commits by three people: each should know the parts they wrote.

## 8. Self-check

- [ ] Give the log-in trace from the button to `navigate`, without notes.
- [ ] Say why a wrong email and a wrong password get the same answer, and why `hasAccount` hashes
      something when there is no account.
- [ ] Name the sign-in limits and say why a known browser has its own.
- [ ] Explain what `canOpen` stops.
- [ ] Draw the four consent states and say who moves an account from one to the next.
- [ ] Say why a reset link's token follows a `#`.
- [ ] Explain why the browser checks the password rules when the API checks them anyway.

[↑ Back to the top](#sign-in-registration-and-consent-featuresauth-featuresprivacy) · [Role guide: 2.3](../role-guide.md#23-lead-backend-developer)
