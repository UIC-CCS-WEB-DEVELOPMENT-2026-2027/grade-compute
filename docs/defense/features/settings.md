# Settings (`features/settings/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/settings/`, `frontend/src/pages/settings/`, `frontend/src/services/profile.js`, `frontend/src/hooks/useDisplayPreferences.js`, `backend/app/Http/Controllers/ProfileController.php`, `backend/app/Http/Controllers/ProfilePhotoController.php`, `backend/app/Http/Controllers/PasswordController.php`, `backend/app/Http/Controllers/SessionController.php`, `backend/app/Http/Controllers/AccountController.php`, `backend/app/Http/Controllers/GuardianController.php`, `backend/app/Http/Requests/Account/`, `backend/app/Http/Requests/Guardian/`, `backend/app/Http/Requests/Profile/`, `backend/app/Support/UserSessions.php`, `backend/app/Support/UserAgent.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [2.4 Frontend, midterm](../role-guide.md#24-lead-frontend-developer) ·
[2.3 Backend, midterm](../role-guide.md#23-lead-backend-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-changing-the-password) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

## 1. What it does

- **Every role** has Settings at `/settings`: Profile, Account (details and photo), Security (password and
  signed-in sessions), Display and Account Actions ([GlobalSettings.jsx:29-60](../../../frontend/src/pages/settings/GlobalSettings.jsx#L29-L60)).
- **Parents** also have Notifications, one switch for the weekly email, where the site can send emails.
- **Students** also have, in Account, their parents' requests and links, a link for a parent, and their
  guardian details ([parent.md](parent.md)); in Display, **Simple view**; in Account Actions, their
  grades as a CSV file.
- **Professors** also verify their account with the professor code ([auth.md](auth.md)). They can't delete
  their own account.
- Everything is saved through the API. Only the display choices are also kept in this browser, so the
  first screen draws right.

## 2. Where the code is

| File | Role |
| --- | --- |
| [GlobalSettings.jsx](../../../frontend/src/pages/settings/GlobalSettings.jsx) | The page and which section shows to whom |
| [useGlobalSettings.js](../../../frontend/src/features/settings/hooks/useGlobalSettings.js) | The page's state and actions: profile, photo, password, sessions |
| [useAccountActions.js](../../../frontend/src/features/settings/hooks/useAccountActions.js), [useStatusWrites.js](../../../frontend/src/features/settings/hooks/useStatusWrites.js) | Download, delete, log out; one save at a time, with a status line |
| [AccountSection.jsx](../../../frontend/src/features/settings/components/AccountSection.jsx), [SecuritySection.jsx](../../../frontend/src/features/settings/components/SecuritySection.jsx), [DisplaySection.jsx](../../../frontend/src/features/settings/components/DisplaySection.jsx), [NotificationsSection.jsx](../../../frontend/src/features/settings/components/NotificationsSection.jsx), [AccountActionsSection.jsx](../../../frontend/src/features/settings/components/AccountActionsSection.jsx) | The sections |
| [GuardiansSection.jsx](../../../frontend/src/features/settings/components/GuardiansSection.jsx) | Parents and guardians (students): requests, a link, guardian details |
| [useDisplayPreferences.js](../../../frontend/src/hooks/useDisplayPreferences.js) | Easier reading and Simple view, on every screen |
| [resizePhoto.js](../../../frontend/src/features/settings/resizePhoto.js), [gradesCsv.js](../../../frontend/src/features/settings/lib/gradesCsv.js) | Shrinks a photo; a student's grades as CSV |
| [profile.js](../../../frontend/src/services/profile.js) | Every Settings call |
| [PasswordController.php](../../../backend/app/Http/Controllers/PasswordController.php), [SessionController.php](../../../backend/app/Http/Controllers/SessionController.php), [UserSessions.php](../../../backend/app/Support/UserSessions.php) | Password and sessions |
| [ProfileController.php](../../../backend/app/Http/Controllers/ProfileController.php), [ProfilePhotoController.php](../../../backend/app/Http/Controllers/ProfilePhotoController.php), [GuardianController.php](../../../backend/app/Http/Controllers/GuardianController.php) | Profile, photo, guardian details |
| [AccountController.php](../../../backend/app/Http/Controllers/AccountController.php) | Export and delete |

Tests: [GlobalSettings.test.jsx](../../../frontend/src/pages/settings/GlobalSettings.test.jsx), [Notifications.test.jsx](../../../frontend/src/pages/settings/Notifications.test.jsx),
[Verification.test.jsx](../../../frontend/src/pages/settings/Verification.test.jsx), [useGlobalSettings.test.js](../../../frontend/src/features/settings/hooks/useGlobalSettings.test.js),
[AccountSection.test.jsx](../../../frontend/src/features/settings/components/AccountSection.test.jsx),
[GuardiansSection.test.jsx](../../../frontend/src/features/settings/components/GuardiansSection.test.jsx),
[ParentLinkCode.test.jsx](../../../frontend/src/features/settings/components/ParentLinkCode.test.jsx),
[gradesCsv.test.js](../../../frontend/src/features/settings/lib/gradesCsv.test.js), [resizePhoto.test.js](../../../frontend/src/features/settings/resizePhoto.test.js);
[AccountTest.php](../../../backend/tests/Feature/Api/AccountTest.php), [ProfileTest.php](../../../backend/tests/Feature/Api/ProfileTest.php), [ParentLinksTest.php](../../../backend/tests/Feature/Api/ParentLinksTest.php).

## 3. Trace: changing the password

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant G as useGlobalSettings.js
    participant P as services/profile.js
    participant R as UpdatePasswordRequest
    participant C as PasswordController
    U->>G: current, new, confirm, Continue
    G->>G: all filled? new = confirm?
    G->>P: changePassword(...)
    P->>R: PUT /api/user/password (throttle:password, 5 a minute)
    R->>R: the current password, then registration's rules, then not the same one
    R->>C: update()
    C->>C: save (hashed by the model), clear must_change_password
    C->>C: end a waiting reset link, give this session a new id
    C->>C: UserSessions::signOutOthers()
    C-->>G: 204
    G-->>U: success, and the sessions list reads again
```

1. `continuePasswordChange` checks that all three fields are filled and the new ones match, doesn't send
   twice, then calls `changePassword`
   ([useGlobalSettings.js:227-263](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L227-L263), [profile.js:34-37](../../../frontend/src/services/profile.js#L34-L37)).
2. The route allows 5 tries a minute ([api.php:91-92](../../../backend/routes/api.php#L91-L92)). The request checks the current
   password with Laravel's `current_password` rule, then the registration rules
   ([UpdatePasswordRequest.php:28-34](../../../backend/app/Http/Requests/Account/UpdatePasswordRequest.php#L28-L34)). Only when those pass does it refuse
   the same password again ([UpdatePasswordRequest.php:49-64](../../../backend/app/Http/Requests/Account/UpdatePasswordRequest.php#L49-L64)).
3. `PasswordController::update` saves it, ends a reset link that was waiting, gives this session a new
   id and signs out every other one ([PasswordController.php:21-36](../../../backend/app/Http/Controllers/PasswordController.php#L21-L36)).
4. The sessions list reads again, now with only this one
   ([useGlobalSettings.js:253-256](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L253-L256)).

## 4. Decisions and why

- **Changing the password signs out every other session**
  ([UserSessions.php:64-71](../../../backend/app/Support/UserSessions.php#L64-L71)).
  - What it gives: whoever else was signed in with the old password is out.
- **Sessions are named by a SHA-256 hash of their id** ([UserSessions.php:20-24](../../../backend/app/Support/UserSessions.php#L20-L24)).
  - The real id is what the cookie carries, so the API never shows it.
- **The password is needed to delete the account** ([DeleteAccountRequest.php:8-30](../../../backend/app/Http/Requests/Account/DeleteAccountRequest.php#L8-L30)).
  - Why: a session left open on a shared computer can't delete it.
- **Deleting removes what the account owns in one transaction**
  ([AccountController.php:108-125](../../../backend/app/Http/Controllers/AccountController.php#L108-L125), [User.php:164-187](../../../backend/app/Models/User.php#L164-L187)). Each professor's
  class keeps a note that a student left, without their name.
  - Only students and parents can ([api.php:97-98](../../../backend/routes/api.php#L97-L98)).
- **The photo is shrunk in the browser** ([resizePhoto.js:1-8](../../../frontend/src/features/settings/resizePhoto.js#L1-L8)), to 256 × 256, and
  the API checks that it is at most 300 KB and really decodes as an image
  ([UpdateProfilePhotoRequest.php:35-50](../../../backend/app/Http/Requests/Profile/UpdateProfilePhotoRequest.php#L35-L50)).
- **A display choice changes the screens only once the API has saved it**
  ([useGlobalSettings.js:198-206](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L198-L206)).
  - Why: a failed save leaves the switch as it was.
- **This browser keeps a copy of the display choices** ([useDisplayPreferences.js:1-12](../../../frontend/src/hooks/useDisplayPreferences.js#L1-L12)).
  - Why: the first screen, the sign-in page included, draws with them. The account's own value then
    replaces the copy.
- **The export leaves out what the screens never show**: a class's join code, other people's ids
  ([AccountController.php:41-51](../../../backend/app/Http/Controllers/AccountController.php#L41-L51)).
- **The state lives above the sections** ([useGlobalSettings.js:1-7](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L1-L7)).
  - Why: a half-done password change survives switching to another section.

## 5. Likely questions

<details>
<summary><b>"What happens to my other devices when I change my password?"</b></summary>

- They are signed out: `signOutOthers` deletes their rows in `sessions`
  ([UserSessions.php:64-71](../../../backend/app/Support/UserSessions.php#L64-L71))
- There is no "remember me", so no cookie brings them back ([User.php:40-43](../../../backend/app/Models/User.php#L40-L43))
</details>

<details>
<summary><b>"How do you list a user's sessions?"</b></summary>

- They are rows in the `sessions` table, with the user's id and browser
  ([UserSessions.php:26-37](../../../backend/app/Support/UserSessions.php#L26-L37))
- The API answers a hash for the id, and names the browser and device from the User-Agent
  ([SessionResource.php:23-31](../../../backend/app/Http/Resources/SessionResource.php#L23-L31), [UserAgent.php](../../../backend/app/Support/UserAgent.php))
</details>

<details>
<summary><b>"Where is the photo stored?"</b></summary>

- In `profiles.photo`, as a data URL of at most 300 KB, read on its own through `GET /api/profile/photo`
  ([ProfilePhotoController.php:31-41](../../../backend/app/Http/Controllers/ProfilePhotoController.php#L31-L41))
- "Who am I" says only whether there is one ([UserResource.php:44-45](../../../backend/app/Http/Resources/UserResource.php#L44-L45))
</details>

<details>
<summary><b>"Can I take my data with me?"</b></summary>

- Yes: everything as JSON (`GET /api/user/export`, [AccountController.php:52-93](../../../backend/app/Http/Controllers/AccountController.php#L52-L93))
- A student can also save every semester's scores and grades as CSV, made in the browser
  ([useAccountActions.js:24-40](../../../frontend/src/features/settings/hooks/useAccountActions.js#L24-L40))
</details>

<details>
<summary><b>"How does Easier reading reach every screen?"</b></summary>

- Each choice is an attribute on `<html>` that the one stylesheet switches on
  ([useDisplayPreferences.js:38-43](../../../frontend/src/hooks/useDisplayPreferences.js#L38-L43), [useDisplayPreferences.js:67-74](../../../frontend/src/hooks/useDisplayPreferences.js#L67-L74))
- Components read it with `useSyncExternalStore` ([useDisplayPreferences.js:159-162](../../../frontend/src/hooks/useDisplayPreferences.js#L159-L162))
</details>

## 6. Security and QA notes

- **Only your own**: profile, photo and sessions come from the signed-in user, never from an id in the
  address; a session id that isn't yours is a 404 ([SessionController.php:29-41](../../../backend/app/Http/Controllers/SessionController.php#L29-L41)).
- **Guardian details are the student's only**: `role:student`, and a policy that answers 404 for someone
  else's ([api.php:101-105](../../../backend/routes/api.php#L101-L105), [StudentGuardianPolicy.php:18-36](../../../backend/app/Policies/StudentGuardianPolicy.php#L18-L36)).
- **Password tries share one limit**: changing it, deleting the account and correcting the email count
  together ([AppServiceProvider.php:125-128](../../../backend/app/Providers/AppServiceProvider.php#L125-L128)).
- **A CSV cell that a spreadsheet would run as a formula** gets an apostrophe in front
  ([gradesCsv.js:93-98](../../../frontend/src/features/settings/lib/gradesCsv.js#L93-L98)).
- **Tests:** `AccountTest.php` (password, sessions, export, delete), `ProfileTest.php` (profile, display
  choices, photo), and the component tests above.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/settings/GlobalSettings.jsx` | 40 | 35 | Jun Mari Manla, 2026-10-06 (Marco Liu 2, Marco C. Liu 1, LerasanReyian 1) |
| `features/settings/hooks/useGlobalSettings.js` | 37 | 32 | Jun Mari Manla, 2026-10-06 (the same people, followed from the page) |
| `SecuritySection.jsx`, `ProfileSection.jsx` | 12, 9 | all | Jun Mari Manla, 2026-11-12 |
| `resizePhoto.js`, `hooks/useDisplayPreferences.js` | 1, 5 | all | Jun Mari Manla, 2026-11-30 and 2026-12-01 |
| `useAccountActions.js`, `gradesCsv.js` | 2, 1 | all | Jun Mari Manla, 2026-12-31 and 2027-01-02 |
| `backend/.../PasswordController.php`, `ProfileController.php`, `AccountController.php` | 3, 3, 8 | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../GuardianController.php`, `UserSessions.php` | 1 each | all | Jun Mari Manla, 2026-11-30 |

`GlobalSettings.jsx` has commits by more than one person: each should know the parts they wrote.

## 8. Self-check

- [ ] Give the change-password trace from Continue to the database.
- [ ] Say what signing out every other session gives the user.
- [ ] Explain why sessions are shown by a hash and not their id.
- [ ] Say which roles may delete their own account, and which file says so.
- [ ] Explain how Easier reading reaches a screen that isn't Settings.

[↑ Back to the top](#settings-featuressettings) · [Role guide: 2.4](../role-guide.md#24-lead-frontend-developer)
