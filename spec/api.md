# CompUGrade — API `[PLANNED]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Nothing in this file is built yet: T-JM-4 (accounts)
and T-JM-5 (student endpoints) build it, and the role workspaces (T-JM-9 to T-JM-11) add
theirs. Today the app makes no network calls (§2, `spec/data-model.md` §5).

The Laravel API in `backend/` is the only way the React app reads or writes data. Endpoints are
in `backend/routes/api.php`.

## 1. Basics

- **Address:** every endpoint is under `/api` on the app's own site. Locally, the Vite dev server
  forwards `/api` and `/sanctum` to `http://127.0.0.1:8000`; hosted, Vercel rewrites them to the API
  on Render. The browser only ever talks to one site, as Sanctum's cookies need.
- **Format:** JSON in and out, with camelCase keys (owner decision, CP3, 2026-11-29). Dates are ISO 8601 in UTC
  (`2026-11-28T04:00:00.000000Z`); the app shows them in Manila time (`spec/data-model.md` §5).
- **Signing in** uses Sanctum's SPA cookie authentication, not tokens:
  1. The app calls `GET /sanctum/csrf-cookie` once, which sets the `XSRF-TOKEN` cookie.
  2. It signs in with `POST /api/login`. Laravel keeps the session in a cookie.
  3. Axios sends the cookies (`withCredentials`) and copies `XSRF-TOKEN` into the `X-XSRF-TOKEN`
     header (`withXSRFToken`) on every request.
  - `bootstrap/app.php` calls `$middleware->statefulApi()`, and `SANCTUM_STATEFUL_DOMAINS` lists
    `localhost:5173` and the hosted domain.
  - A session lasts 120 minutes without activity (`SESSION_LIFETIME`), or until sign-out.
- **Responses:** one record is `{ "data": { … } }`; a list is `{ "data": [ … ] }`; a paginated list
  adds Laravel's `links` and `meta` (`page`, `perPage` up to 100, default 25). Create answers 201,
  and delete 204 with no body.
- **Ids** are numbers (`spec/data-model.md` §5).

## 2. Who may call what

Every endpoint goes through these checks, in order:

1. **Signed in** (`auth:sanctum`), except the guest endpoints in §5.1. Otherwise 401.
2. **Account status:** a `pending` professor or an account that `mustChangePassword` can call only
   `GET /api/user`, `PUT /api/user/password` and `POST /api/logout`; anything else gets 403 with
   "Your professor account is waiting for an administrator's approval." or "Choose a new password
   to continue." A `deactivated` account can't sign in.
3. **Role:** each endpoint below names the roles that may call it. Another role gets 403.
4. **The record:** a Laravel policy checks that this user may use this record (`SPEC.md` §6).
   - A record the caller isn't allowed to see answers **404**, as if it didn't exist, so ids can't
     be used to find out what exists. Another student's enrolment is a 404.
   - A record the caller can see but not change answers **403**. A student changing their
     professor's rule gets a 403.

## 3. Rate limits

Too many requests answer 429 with a `Retry-After` header.

| Limit | Applies to |
| --- | --- |
| 5 a minute per email and IP address | `POST /api/login` |
| 5 a minute per IP address | `POST /api/register` |
| 5 a minute per user | `PUT /api/user/password`, `POST /api/parent-links`, `GET /api/classes/join/{code}` |
| 60 a minute per user | everything else (Laravel's `api` limiter) |

## 4. Errors

Every error uses Laravel's format (owner decision, CP3, 2026-11-29). What the user sees, by status (the wording
of `docs/LARAVEL_PLAN.md` §7, plus the API's own cases):

| Status | When | Body | What the user sees |
| --- | --- | --- | --- |
| no answer | Offline, or the API is down | — | "You're offline" or "CompUGrade can't be reached", with "Try again". What they typed stays in the form |
| no answer yet | The host is waking up (§6) | — | "Starting the server… This can take up to a minute." |
| 401, 419 | Not signed in, or the session or its CSRF token expired | `message` | The sign-in page, then back to the same page and query (`?term=`, `?task=`) |
| 403 | Not allowed (§2) | `message` | "You don't have access to this", or the status message in §2 |
| 404 | No such record, or not the caller's (§2) | `message` | "This doesn't exist any more", with a way back (T-JM-21's page) |
| 409 | Changed by someone else since it was loaded (the saves in §5 that send `updatedAt`) | `message`, `current` | "This was changed since you opened it", with the newer data |
| 422 | Invalid input | `message`, `errors` | Each field's message under the field |
| 429 | Too many attempts (§3) | `message` | "Too many attempts. Try again in a minute." |
| 500 | A fault in the API | `message` only | A short message with "Try again". The details go to Laravel's log, never to the screen (`APP_DEBUG=false`) |

**Field messages (422)** use the wording the browser's checks use today (`frontend/src/lib/scores.js`,
`rules.js`, `targets.js`, `frontend/src/features/auth/lib/accounts.js`), so a message reads the same
whether the browser or the server caught it. The browser keeps its own checks, so most mistakes
are caught before a request is sent.
