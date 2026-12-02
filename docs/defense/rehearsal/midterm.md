# Rehearsal: midterm

- Last checked against: `e4aa8de`
- Covers: `backend/app/Http/`, `backend/app/Policies/`, `backend/bootstrap/app.php`, `backend/app/Providers/AppServiceProvider.php`, `frontend/src/services/`, `frontend/src/app/`, `render.yaml`, `frontend/vercel.json`
- Date of the defense: _(owner fills in)_

## 1. What the midterm asks

From the CC013.23 documents (not in the repository; check against the syllabus):

- An **API security exam**.
- The **AT2 audit**. Its checklist isn't in the repository; add it here when the professor gives it.
- Course outcome CO2 names WCAG 2.2, OWASP and Playwright.

## 2. Where we stand (2026-12-03)

Every request passes the same checks before a controller runs ([backend.md](../backend.md) §3):

```mermaid
flowchart LR
    R["Request"] --> C["CSRF (419)"] --> A["Signed in (401)"] --> T["Rate limit (429)"] --> B["Record exists (404)"] --> S["Account usable (403)"] --> RO["Role (403)"] --> P["Policy (404 / 403)"] --> V["Validation (422)"] --> K["Controller"]
```

| Topic | In the code | Where |
| --- | --- | --- |
| Passwords | Hashed with bcrypt (`hashed` cast); never returned; 8+ characters with an uppercase letter, a number and a symbol | [User.php:78](../../../backend/app/Models/User.php#L78), [RegisterRequest.php:18-22](../../../backend/app/Http/Requests/Auth/RegisterRequest.php#L18-L22) |
| Sign-in and sessions | Sanctum SPA cookie (`HttpOnly`, `Secure`, `SameSite=Lax` hosted); session regenerated at sign-in; other sessions end on a password change | [app.php:18-20](../../../backend/bootstrap/app.php#L18-L20), [render.yaml:51-60](../../../render.yaml#L51-L60), [AuthController.php:82](../../../backend/app/Http/Controllers/Auth/AuthController.php#L82) |
| CSRF | `XSRF-TOKEN` cookie copied into the `X-XSRF-TOKEN` header | [api.js:47-53](../../../frontend/src/services/api.js#L47-L53) |
| Access control | Role middleware, then a policy per record; 404 for what you can't see | [ChecksAccess.php:11-41](../../../backend/app/Policies/Concerns/ChecksAccess.php#L11-L41) |
| What each role sees | API Resources leave out other people's private fields (a parent or professor never sees self-reported scores) | [RosterEntryResource.php:10-17](../../../backend/app/Http/Resources/RosterEntryResource.php#L10-L17) |
| Input validation | A Form Request on every write; the browser's checks repeated | [Http/Requests/](../../../backend/app/Http/Requests/) |
| Injection | Eloquent only, no raw SQL; React escapes text | [ai-log.md](../ai-log.md) §2 |
| Rate limiting | 60 a minute per user; 5 a minute on sign-in, register, password, join, parent links | [AppServiceProvider.php:33-44](../../../backend/app/Providers/AppServiceProvider.php#L33-L44) |
| Mass assignment | Only `$fillable` columns | [Score.php:24-32](../../../backend/app/Models/Score.php#L24-L32) |
| Redirects | Only the role's own paths after sign-in | [roles.js:29-39](../../../frontend/src/app/roles.js#L29-L39) |
| Secrets | `.env` never committed; hosted secrets in Render's settings (`sync: false`) | [render.yaml:44-47](../../../render.yaml#L44-L47) |
| Error details | JSON errors; `APP_DEBUG=false` hosted, so a 500 says only "Server Error" | [app.php:36-42](../../../backend/bootstrap/app.php#L36-L42), [render.yaml:23-24](../../../render.yaml#L23-L24) |
| HTTPS and headers | Vercel and Render serve HTTPS; a Content-Security-Policy, `nosniff`, a referrer policy | [vercel.json](../../../frontend/vercel.json) |
| Audit trail | Every administrator action logged in the same transaction | [AuditTrail.php](../../../backend/app/Support/AuditTrail.php) |
| Accessibility (WCAG 2.2) | Audited (T-JM-12); labels, focus rings, keyboard slider, chart tables | [ACCESSIBILITY_AUDIT.md](../../ACCESSIBILITY_AUDIT.md) |
| End-to-end tests (Playwright) | The built app in Chromium against the API, for every role | [e2e/](../../../frontend/e2e/) |
| Security audit and penetration test | Approved, not run yet: runs only when the owner says (T-JM-44) | `docs/BOARD.md` |

## 3. Questions to drill

**OWASP categories** (names stable across versions; check the numbering the course uses):

- **Broken access control:** "Can a student see another student's grades?" → no: the policy answers
  404 ([backend.md](../backend.md) §5); `PolicyMatrixTest` tries every role on every record
- **Cryptographic failures:** "How are passwords stored?" → bcrypt; session ids and link codes as SHA-256
  ([settings.md](../features/settings.md) §4)
- **Injection:** "Where could injection happen?" → Eloquent binds every value; no raw SQL; React escapes output
- **Authentication failures:** rate limits, the same message for a wrong email or password, sessions
  regenerated ([auth.md](../features/auth.md) §4)
- **Security misconfiguration:** `APP_DEBUG=false`, `php artisan optimize`, Sanctum's stateful domain
  set to the site ([render.yaml:53-54](../../../render.yaml#L53-L54))
- **Insecure design / logging:** optimistic locking (409) on rules and the class record; the activity log

**Other likely questions:**

- "What is CSRF and how does Sanctum stop it?" → [architecture.md](../architecture.md) §5
- "Why cookies and not tokens in `localStorage`?" → [architecture.md](../architecture.md) §4
- "What does the server trust from the client?" → nothing: every write is validated and authorised;
  the grade maths runs in the browser, but the scores it reads were validated when saved
- "Why 404 and not 403?" → [backend.md](../backend.md) §5
- "Show me one input check and its test." → `UpdateScoreRequest` and [ScoresTest.php](../../../backend/tests/Feature/Api/ScoresTest.php)

## 4. Two weeks before

- [ ] Run `/defense-update defense midterm`.
- [ ] Add the AT2 audit checklist and answer each item with a code link or a board task.
- [ ] Ask the owner whether T-JM-44 (security audit) should run before the exam.
- [ ] Each owner rehearses their chapter's section 6 (security and QA notes).
- [ ] Study the midterm deck and PDF study pack ([README](../README.md)).
