# T-JM-128 plan: Privacy Notice and consent

**Goal:** nobody uses CompUGrade before someone agreed to the Privacy Notice: the person themselves or, for
a student under 18, a parent or guardian, by email.

**Design:** [consent.md](../../proposals/consent.md): §3 what people see, §4 the rules, §6 the notice, §7 the spec text.

**Rules that hold throughout:** the link's token follows a `#`, is stored only as a hash, and is never
logged. The email names nobody. An account the API doesn't know a `consent` for (an older API during a
deploy) opens as before.

## 1. What is stored (LOCK-data)

- Migrations: `users.is_minor`; `parental_consents` (consent.md §7); demo accounts and, outside production,
  `@qa.test` accounts count as agreed
- `ParentalConsent` model; `User::parentalConsent()`; seeders and `UserFactory` make accounts that agreed,
  `UserFactory::withoutConsent()` and `ParentalConsentFactory` make the others
- `App\Support\PrivacyConsent`: `VERSION = "1"`, `statusOf(User)`: `given`, `needed`, `waiting`, `refused`

## 2. The gate

- `EnsureAccountIsUsable`: without consent only `user.show`, `logout`, `user.consent`, `user.export`,
  `user.destroy` and `user.password`; 403 "Agree to the Privacy Notice to continue."
- `UserResource`: `consent`, `isMinor`, and `parentEmail` and `consentUntil` while it waits; `deletedOn`
  after a refusal

## 3. Asking

- `Http\Requests\Concerns\AsksForConsent`: the rules and F31's messages, for `RegisterRequest` and
  `StoreConsentRequest`
- `App\Support\ParentConsent`: `ask(User, email, isNew)`: counts the limits (3 every 15 minutes, 10 a day,
  per account and per address), keeps the hash, sends `ParentConsentMail`. A failed email keeps nothing: 503
- `POST /api/register`, `POST /api/user/consent` (also "I'm 18 now")

## 4. The parent's answer

- `POST /api/consent/check`, `agree`, `refuse`: 10 a minute per address
- Refusing deletes a new account at once. An account used before gets `delete_after`, 30 days on
- `model:prune` deletes what is past `delete_after`, and looks again inside its transaction, so an answer
  given meanwhile counts

## 5. The screens

- `features/privacy/`: `PrivacyNotice`, `ConsentFields` (the age question, the parent's email, the box),
  `ConsentGate` (before you continue, waiting, refused), and `pages/Privacy.jsx`, `pages/Consent.jsx`
- Registering, the sign-in page's link, `RequireRole`, Settings (the link and **I'm 18 now**)
- A test compares `PrivacyNotice` with `spec/privacy-notice.md`, word for word

## 6. Around it

- The spec text and the notice, `SPEC.md` §11
- QA: one new task, and the box in QA-1, QA-16 and QA-39; the Behaviour Checklist; Help
- End-to-end: a student under 18 registers, the parent agrees, the account opens
- Checked at 375, 768, 1024 and 1440, in Easier reading and Simple view; then a separate reviewer
