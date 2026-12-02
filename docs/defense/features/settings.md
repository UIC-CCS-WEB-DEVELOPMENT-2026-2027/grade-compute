# Settings (`features/settings/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/settings/`, `frontend/src/pages/settings/`, `frontend/src/services/profile.js`, `backend/app/Http/Controllers/ProfileController.php`, `backend/app/Http/Controllers/ProfilePhotoController.php`, `backend/app/Http/Controllers/PasswordController.php`, `backend/app/Http/Controllers/SessionController.php`, `backend/app/Http/Controllers/AccountController.php`, `backend/app/Http/Controllers/GuardianController.php`, `backend/app/Http/Controllers/ParentLinkCodeController.php`, `backend/app/Support/UserSessions.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- **Every role** has Settings at `/settings`: profile and photo, notifications, the display and
  reading preferences, security (password and signed-in sessions), download my data, delete account.
- **Students** also list their parents or guardians, make a **link code** for a parent, and allow
  or decline a parent's link request ([parent.md](parent.md)).
- Everything is saved through the API; only the display preferences are also kept in this browser
  so they apply before the first screen draws.

## 2. Where the code is

| File | Role |
| --- | --- |
| [GlobalSettings.jsx](../../../frontend/src/pages/settings/GlobalSettings.jsx) | The page and its sections |
| [useGlobalSettings.js](../../../frontend/src/features/settings/hooks/useGlobalSettings.js) | The page's state and actions (profile, password, sessions, delete) |
| [SecuritySection.jsx](../../../frontend/src/features/settings/components/SecuritySection.jsx), [ProfileSection.jsx](../../../frontend/src/features/settings/components/ProfileSection.jsx), [AccountActionsSection.jsx](../../../frontend/src/features/settings/components/AccountActionsSection.jsx) | Sections |
| [GuardiansSection.jsx](../../../frontend/src/features/settings/components/GuardiansSection.jsx), [ParentLinkCode.jsx](../../../frontend/src/features/settings/components/ParentLinkCode.jsx), [ParentLinks.jsx](../../../frontend/src/features/settings/components/ParentLinks.jsx) | Guardians and parent links (students) |
| [DisplaySection.jsx](../../../frontend/src/features/settings/components/DisplaySection.jsx), [useDisplayPreferences.js](../../../frontend/src/features/settings/hooks/useDisplayPreferences.js) | Reading preferences (F21) |
| [resizePhoto.js](../../../frontend/src/features/settings/resizePhoto.js) | Shrinks a photo to 256 × 256 before it is sent |
| [profile.js](../../../frontend/src/services/profile.js) | Every Settings call |
| [PasswordController.php](../../../backend/app/Http/Controllers/PasswordController.php), [SessionController.php](../../../backend/app/Http/Controllers/SessionController.php), [UserSessions.php](../../../backend/app/Support/UserSessions.php) | Password and sessions |
| [ProfileController.php](../../../backend/app/Http/Controllers/ProfileController.php), [ProfilePhotoController.php](../../../backend/app/Http/Controllers/ProfilePhotoController.php), [AccountController.php](../../../backend/app/Http/Controllers/AccountController.php) | Profile, photo, export and delete |

Tests: [useGlobalSettings.test.js](../../../frontend/src/features/settings/hooks/useGlobalSettings.test.js),
[AccountSection.test.jsx](../../../frontend/src/features/settings/components/AccountSection.test.jsx),
[GuardiansSection.test.jsx](../../../frontend/src/features/settings/components/GuardiansSection.test.jsx),
[resizePhoto.test.js](../../../frontend/src/features/settings/resizePhoto.test.js),
[profile.test.js](../../../frontend/src/services/profile.test.js),
[AccountTest.php](../../../backend/tests/Feature/Api/AccountTest.php),
[ProfileTest.php](../../../backend/tests/Feature/Api/ProfileTest.php).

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
    R->>R: current_password:web, then the same rules as registering
    R->>C: update()
    C->>C: save (hashed by the model), clear must_change_password, new remember token
    C->>C: UserSessions::signOutOthers()
    C-->>G: 204
    G-->>U: success, and the sessions list reads again
```

1. [useGlobalSettings.js:238-274](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L238-L274):
   all three fields filled, new and confirm the same, not sent twice, then `changePassword`
   ([profile.js:39-40](../../../frontend/src/services/profile.js#L39-L40)).
2. [api.php:62-63](../../../backend/routes/api.php#L62-L63): 5 tries a minute. The request checks the
   current password with Laravel's `current_password` rule, then the registration rules
   ([UpdatePasswordRequest.php:26-31](../../../backend/app/Http/Requests/Account/UpdatePasswordRequest.php#L26-L31)).
3. [PasswordController.php:20-32](../../../backend/app/Http/Controllers/PasswordController.php#L20-L32):
   saves it (the model hashes it), clears "must change password", and signs out every other session.
4. The sessions list reads again, now showing only this one.

## 4. Decisions and why

- **Changing the password signs out every other session** ([PasswordController.php:16-29](../../../backend/app/Http/Controllers/PasswordController.php#L16-L29)).
  - Why: if someone else knew the old password, their session ends too.
- **Sessions are named by a SHA-256 hash of their id** ([UserSessions.php:11-23](../../../backend/app/Support/UserSessions.php#L11-L23)).
  - Why: the real id is what the cookie carries; showing it would let someone take the session over.
- **The photo is shrunk in the browser** ([resizePhoto.js:1-9](../../../frontend/src/features/settings/resizePhoto.js#L1-L9)).
  - Why: a phone photo can be megabytes; 256 × 256 JPEG fits the 300 KB the API allows.
- **A parent link code is stored only as a hash, and expires**
  ([ParentLinkCode.php:71-83](../../../backend/app/Models/ParentLinkCode.php#L71-L83)).
  - Why: like a password, a leaked database row can't be used as a code.
- **Deleting the account needs the password and removes what it owns in one transaction**
  ([AccountController.php:64-75](../../../backend/app/Http/Controllers/AccountController.php#L64-L75)).
  - Only students and parents may delete their own account ([api.php:68](../../../backend/routes/api.php#L68),
    as `spec/api.md` §5.2 lists it); a professor or administrator account is deactivated by an
    administrator instead ([admin.md](admin.md)).
- **The state lives above the sections** ([useGlobalSettings.js:1-8](../../../frontend/src/features/settings/hooks/useGlobalSettings.js#L1-L8)).
  - Why: a half-done password change survives switching to another section.

## 5. Likely questions

<details>
<summary><b>"What happens to my other devices when I change my password?"</b></summary>

- They are signed out: `UserSessions::signOutOthers` deletes their sessions and the "remember me"
  token is replaced ([PasswordController.php:23-29](../../../backend/app/Http/Controllers/PasswordController.php#L23-L29))
</details>

<details>
<summary><b>"How do you list a user's sessions?"</b></summary>

- `SESSION_DRIVER=database`: sessions are rows in the `sessions` table, with the user id, IP and browser
- The API lists them with a hash for an id, and names the browser and device from the User-Agent
  ([UserSessions.php](../../../backend/app/Support/UserSessions.php), [UserAgent.php](../../../backend/app/Support/UserAgent.php))
</details>

<details>
<summary><b>"Where is the photo stored?"</b></summary>

- In `profiles.photo` as a JPEG data URL, at most 300 KB, read through `GET /api/profile/photo`
- It is shrunk to 256 × 256 in the browser first
</details>

<details>
<summary><b>"Can I download my data?"</b></summary>

- Yes: `GET /api/user/export` answers the account's data as JSON
  ([AccountController.php:38](../../../backend/app/Http/Controllers/AccountController.php#L38))
</details>

## 6. Security and QA notes

- **The current password is required** to change the password or delete the account.
- **Rate limits**: 5 password changes a minute ([AppServiceProvider.php:39-40](../../../backend/app/Providers/AppServiceProvider.php#L39-L40)).
- **Guardians and parent links are the student's only**: `role:student` and their policies
  ([api.php:71-79](../../../backend/routes/api.php#L71-L79)).
- **Tests:** `AccountTest.php` (password, sessions, export, delete), `ProfileTest.php` (profile,
  photo size), and the component tests above.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/settings/GlobalSettings.jsx` | 28 | 23 | Jun Mari Manla, 2026-10-06 (Marco Liu 2, Marco C. Liu 1, LerasanReyian 1) |
| `features/settings/hooks/useGlobalSettings.js` | 27 | 22 | Jun Mari Manla, 2026-10-06 (same co-authors, followed from the page) |
| `SecuritySection.jsx`, `ProfileSection.jsx` | 9, 7 | all | Jun Mari Manla, 2026-11-12 |
| `resizePhoto.js`, `useDisplayPreferences.js` | 1, 2 | all | Jun Mari Manla, 2026-11-30 and 2026-12-01 |
| `backend/.../PasswordController.php`, `ProfileController.php`, `UserSessions.php` | 1–2 each | all | Jun Mari Manla, 2026-11-30 |

## 8. Self-check

- [ ] Give the change-password trace from Continue to the database.
- [ ] Say why the other sessions are signed out.
- [ ] Explain why sessions are shown by a hash and not their id.
- [ ] Say why a link code is stored as a hash.
- [ ] Say which roles may delete their own account, and which file says so.
