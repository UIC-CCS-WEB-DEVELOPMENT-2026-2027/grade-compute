# T-JM-195 plan: a parent links from one link or QR code

**Goal:** a student makes one link, shown as a QR code, a link and a code. A parent who opens it lands on
"Link a student" with the code filled in. The student also sees a parent's waiting request above their
subjects.

**Design:** [parent-workflow.md](parent-workflow.md) §5; the spec text is its §9.2, plus two lines the owner
approved on 2026-12-30 (the button's name in F14, and the parent's instructions). Front end only.

**Rules that hold throughout:** the code follows a `#`, so no server or log sees it. It is kept only in the
tab (`sessionStorage`), and leaves it once used, refused, typed over, or on logging out. The QR package
loads only once a link is made, and a failed download never hides the link or the code.

## 1. The link and where the tab keeps its code

- `lib/parentLink.js`: `makeParentLink(code, origin)` gives `<origin>/link#code=<code>`;
  `readParentLink(hash)` gives the code in capitals, or null unless it is 8 letters and digits
- `lib/dom/keptLinkCode.js`: `keepLinkCode(code)`, `getKeptLinkCode()`, `forgetLinkCode()`; a browser that
  refuses storage changes nothing
- `services/auth.js`: `signOut()` forgets the code, so the next person on a shared computer doesn't get it

## 2. Opening the link, `/link`

- `pages/parent/OpenParentLink.jsx`, with its route in `App.jsx`:
  - signed out: keeps the code and opens `/` with `{ from: "/link", registerAs: "parent" }`
  - a parent: keeps the code and opens `/parent`
  - anyone else: "This link is for a parent's account. Log out, then open it again.", and the code is
    forgotten
  - no answer from the API: the usual "couldn't load" with Try again; the address keeps the code
- `useAuthForm`: `registerAs` starts on Create Account with that role, and keeps it when switching tabs
- `roles.js`: `/link` is one of the addresses every role may go back to after signing in

## 3. "Link a student" with the code in it

- `LinkStudentForm` starts with the kept code and moves to **Relationship**
- `linkRequest.js`: the parent's instructions, in the approved words

## 4. The student's link

- `npm install qrcode.react@4.2.0` (LOCK-deps; `AGENTS.md` §4)
- `ParentLinkCode.jsx`: **Create a link**, then the QR code, the link with **Copy link**, the code, and when
  they stop working
- `LinkQrCode.jsx`: the QR code, loaded with `lazy()`

## 5. A parent's waiting request

- `features/subjects/components/ParentRequestNotices.jsx` on the Dashboard and My Subjects, in both views,
  with **Review**, which opens `/settings?section=parents`
- `GlobalSettings`: `?section=parents` opens Account at "Parents and guardians"

## 6. Around it

- Help (both sides), QA-39, the Behaviour Checklist (M2, M6, R2, R10, and a row for `/link`)
- End to end: a student makes a link, and a parent who isn't signed in opens it, registers and is linked
- In the browser at 320, 375, 768, 1024 and 1440, with Easier reading and Simple view; the QR code is read
  back with a decoder
- The spec, once LOCK-spec is free

## Cases to test on purpose

1. A link with no code or a damaged one still leads to an empty form
2. A code used or expired by then says so in the form, and doesn't come back after a reload
3. The parent's email isn't confirmed yet: the code is there once it is
4. Logging in with a student's or professor's account from the link's page
5. The QR code's file can't be downloaded: the link and the code still show
