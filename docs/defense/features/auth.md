# Sign-in and registration (`features/auth/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/auth/`, `frontend/src/pages/auth/`, `frontend/src/services/auth.js`, `frontend/src/app/RequireRole.jsx`, `frontend/src/app/roles.js`, `backend/app/Http/Controllers/Auth/`, `backend/app/Http/Requests/Auth/`, `backend/app/Http/Middleware/EnsureAccountIsUsable.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- The page at `/` has two tabs: **Log In** and **Create Account**.
- Log in with an email and a password; register as a **Student**, **Professor** or **Parent**.
  Administrators are made only by another administrator
  ([accounts.js:11-13](../../../frontend/src/features/auth/lib/accounts.js#L11-L13)).
- After signing in, each role lands on its own home, or on the page of theirs they were sent away
  from ([roles.js:24-39](../../../frontend/src/app/roles.js#L24-L39)).
- A **professor** waits for an administrator's approval: until then they see only "waiting for
  approval". An account with a **temporary password** sees only a form to choose a new one.
- Accounts live in the API's `users` table; the browser keeps only who is signed in.

## 2. Where the code is

| File | Role |
| --- | --- |
| [LoginRegister.jsx](../../../frontend/src/pages/auth/LoginRegister.jsx) | The page: tabs, fields, messages, the hero |
| [useAuthForm.js](../../../frontend/src/features/auth/hooks/useAuthForm.js) | The form's state and the submit |
| [accounts.js](../../../frontend/src/features/auth/lib/accounts.js) | The browser's field checks, in the API's words |
| [PendingApproval.jsx](../../../frontend/src/features/auth/components/PendingApproval.jsx), [ChooseNewPassword.jsx](../../../frontend/src/features/auth/components/ChooseNewPassword.jsx) | What a pending professor and a temporary-password account see |
| [auth.js](../../../frontend/src/services/auth.js) | `signIn`, `register`, `signOut`, and the session store |
| [RequireRole.jsx](../../../frontend/src/app/RequireRole.jsx), [roles.js](../../../frontend/src/app/roles.js) | The route guard; each role's home and addresses |
| [AuthController.php](../../../backend/app/Http/Controllers/Auth/AuthController.php) | `register`, `login`, `logout`, `show` |
| [RegisterRequest.php](../../../backend/app/Http/Requests/Auth/RegisterRequest.php), [LoginRequest.php](../../../backend/app/Http/Requests/Auth/LoginRequest.php) | The API's checks and messages |
| [EnsureAccountIsUsable.php](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php) | Blocks a pending, deactivated or temporary-password account |

Tests: [accounts.test.js](../../../frontend/src/features/auth/lib/accounts.test.js),
[LoginRegister.test.jsx](../../../frontend/src/pages/auth/LoginRegister.test.jsx),
[ChooseNewPassword.test.jsx](../../../frontend/src/features/auth/components/ChooseNewPassword.test.jsx),
[auth.test.js](../../../frontend/src/services/auth.test.js),
[AuthTest.php](../../../backend/tests/Feature/Api/AuthTest.php).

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
    F->>F: validateAuthFields(), not empty
    F->>A: signIn({ email, password })
    A->>L: POST /api/login (throttle:login, 5 a minute)
    L->>L: LoginRequest rules, then Auth::attempt()
    alt wrong email or password
        L-->>F: 422 "The email or password is incorrect."
        F->>P: shows it under the field
    else right
        L->>L: deactivated is a 403, otherwise regenerate the session
        L-->>A: 200 the user (UserResource)
        A->>A: setSession(signedIn), screens re-render
        F->>P: navigate(the page asked for, or homeFor(user))
    end
```

1. As soon as the page opens it calls `wakeHost()`, so a sleeping server starts waking while the
   user types ([LoginRegister.jsx:135-138](../../../frontend/src/pages/auth/LoginRegister.jsx#L135-L138)).
2. The form has `noValidate`, so our own messages show instead of the browser's
   ([LoginRegister.jsx:251-252](../../../frontend/src/pages/auth/LoginRegister.jsx#L251-L252)).
3. [useAuthForm.js:89-101](../../../frontend/src/features/auth/hooks/useAuthForm.js#L89-L101): stop the
   reload, ignore a second click while one is on its way, check the fields
   ([accounts.js:24-55](../../../frontend/src/features/auth/lib/accounts.js#L24-L55)), focus the first bad field.
4. [auth.js:79-84](../../../frontend/src/services/auth.js#L79-L84) `signIn` posts to
   [api.php:45](../../../backend/routes/api.php#L45).
5. [AuthController.php:66-85](../../../backend/app/Http/Controllers/Auth/AuthController.php#L66-L85):
   `Auth::attempt` compares the password hash; a wrong email and a wrong password get the same
   message (lines 70-74); a deactivated account is signed out again with a 403 (lines 77-80); the
   session id is regenerated (line 82).
6. [useAuthForm.js:103-121](../../../frontend/src/features/auth/hooks/useAuthForm.js#L103-L121): an
   API field error goes under its field; otherwise go to the page asked for, if this role may open
   it ([roles.js:31-39](../../../frontend/src/app/roles.js#L31-L39)), or to the role's home.

**Registering** is the same path through
[AuthController.php:33-59](../../../backend/app/Http/Controllers/Auth/AuthController.php#L33-L59):
the user and their profile are made in one transaction; a professor starts `pending` (line 43);
the new account is signed in at once.

**Signing out**: [auth.js:100-108](../../../frontend/src/services/auth.js#L100-L108) posts
`/api/logout` and counts the user as signed out even if the answer is lost, then the Sidebar goes
to `/` ([Sidebar.jsx:651](../../../frontend/src/components/layout/Sidebar.jsx#L651)).

## 4. Decisions and why

- **The same message for a wrong email and a wrong password**
  ([AuthController.php:61-74](../../../backend/app/Http/Controllers/Auth/AuthController.php#L61-L74)).
  - Why: the answer doesn't say whether an account exists.
- **The browser checks first, in the API's words** ([accounts.js:1-3](../../../frontend/src/features/auth/lib/accounts.js#L1-L3)).
  - Why: quick feedback without a round trip, and a message reads the same whichever side caught it.
  - The API checks everything again ([RegisterRequest.php:35-61](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L35-L61)):
    the browser's checks can be skipped.
- **Password rules: 8 characters, an uppercase letter, a number, a special character**, the same
  list on both sides ([accounts.js:4-9](../../../frontend/src/features/auth/lib/accounts.js#L4-L9),
  [RegisterRequest.php:18-22](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L18-L22)).
- **The way back after signing in is checked** ([roles.js:29-39](../../../frontend/src/app/roles.js#L29-L39)).
  - Why: it may only lead to one of the role's own addresses on this site (no `//evil.com`).
- **Professors wait for approval** ([AuthController.php:43](../../../backend/app/Http/Controllers/Auth/AuthController.php#L43),
  [EnsureAccountIsUsable.php:30-32](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L30-L32)).
  - Why: anyone can register, but only a real professor may write official scores.
- **The session id is regenerated at sign-in** ([AuthController.php:82](../../../backend/app/Http/Controllers/Auth/AuthController.php#L82)).
  - Why: stops session fixation (someone planting a session id before the user signs in).
- **Sign-in is rate-limited: 5 tries a minute per email and address**
  ([AppServiceProvider.php:35-36](../../../backend/app/Providers/AppServiceProvider.php#L35-L36)).

## 5. Likely questions

<details>
<summary><b>"How do you store and check passwords?"</b></summary>

- Hashed (bcrypt) by the `hashed` cast on `User` ([User.php:78](../../../backend/app/Models/User.php#L78))
- `Auth::attempt` hashes the typed password and compares
  ([AuthController.php:70](../../../backend/app/Http/Controllers/Auth/AuthController.php#L70))
- Never sent back: hidden on the model, left out of `UserResource`
</details>

<details>
<summary><b>"What stops someone guessing passwords?"</b></summary>

- 5 sign-in attempts a minute per email and IP address, then 429
- The same message whether the email exists or not
</details>

<details>
<summary><b>"Where is the session kept?"</b></summary>

- In Laravel's `sessions` table; the browser holds only an `HttpOnly` cookie with its id
- The browser's own copy of "who is signed in" comes from `GET /api/user`
  ([auth.js:38-75](../../../frontend/src/services/auth.js#L38-L75))
</details>

<details>
<summary><b>"What happens if a professor signs in before approval?"</b></summary>

- The sign-in works, but every API route except "who am I", password and sign-out answers 403
  ([EnsureAccountIsUsable.php:17-32](../../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L17-L32))
- The app shows only `PendingApproval` ([RequireRole.jsx:60](../../../frontend/src/app/RequireRole.jsx#L60))
</details>

<details>
<summary><b>"Why can't someone register as an administrator?"</b></summary>

- The API accepts only student, professor and parent
  ([RegisterRequest.php:15-16](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L15-L16));
  the browser's list is only for the form
</details>

## 6. Security and QA notes

- **CSRF**: the first write fetches `/sanctum/csrf-cookie` ([architecture.md](../architecture.md) §5).
- **Autocomplete hints** (`username`, `current-password`, `new-password`) let password managers
  work ([LoginRegister.jsx:76](../../../frontend/src/pages/auth/LoginRegister.jsx#L76)).
- **The route guard is not security**: the API refuses every request itself
  ([backend.md](../backend.md) §3).
- **Tests:** `AuthTest.php` covers register, login, logout, wrong passwords, deactivated and pending
  accounts; `LoginRegister.test.jsx` the form's messages and redirects.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/auth/LoginRegister.jsx` | 36 | 19 | Jun Mari Manla, 2026-10-06 (LerasanReyian 15, Marco C. Liu 1) |
| `features/auth/hooks/useAuthForm.js` | 4 | 4 | Jun Mari Manla, 2026-11-13 |
| `features/auth/lib/accounts.js` | 4 | 4 | Jun Mari Manla, 2026-11-11 |
| `ChooseNewPassword.jsx`, `PendingApproval.jsx` | 1 each | 1 each | Jun Mari Manla, 2026-12-02 |
| `backend/.../AuthController.php` | 4 | 4 | Jun Mari Manla, 2026-11-30 |
| `backend/.../RegisterRequest.php` | 2 | 2 | Jun Mari Manla, 2026-11-30 |

`LoginRegister.jsx` has commits by three people: each should know the parts they wrote.

## 8. Self-check

- [ ] Give the log-in trace from the button to `navigate`, without notes.
- [ ] Say why a wrong email and a wrong password get the same message.
- [ ] Explain what `canOpen` stops.
- [ ] Say what a pending professor can and can't do, and which file decides.
- [ ] Explain why the browser checks the password rules when the API checks them anyway.
- [ ] Say what "regenerate the session" protects against.
