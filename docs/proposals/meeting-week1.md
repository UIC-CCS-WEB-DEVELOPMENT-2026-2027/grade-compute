# Team meeting, Week 1: roles and features

The team's ideas for the roles and features, from the meeting's notes (the decision summary and
the open questions; the full transcription isn't kept in the repository). **These are ideas, not
the spec.** The owner decided what to do with each one at CP3 (2026-11-29); the "CP3" column
points to the decision in [`README.md`](README.md).

## Decisions and ideas

| Idea | CP3 |
| --- | --- |
| **Parent:** sees the child's class schedule | Later (M4) |
| **Parent:** sees official grades only, never the student's own entries | Agreed (R2, S5) |
| **Parent:** signs up with a valid ID and guardian details that match what the student gave in Settings; gets an account of their own, linked to the child's | An administrator approves every link against the school's guardian record; how the parent starts it is A/B tested (M2, M19) |
| **Parent and student:** see whether the student is "Officially enrolled" | Later (M4) |
| **Parent:** advice on handling a low grade (undecided: it may de-escalate, or feel intrusive) | `proposed`, opt-in (M6) |
| **Student:** uploads photo evidence with a self-reported score | Optional and private; attached only when disputing a score (M1) |
| **Student:** a declined score is kept in History / Drafts to edit, resend or delete | Not needed: official scores come only from the professor (M1) |
| **Professor:** sees the missing tasks across their students | Into the professor spec (M7) |
| **Professor:** approves or declines student-submitted scores | Not needed: official scores come only from the professor (M1) |
| **Professor:** comments on a grade and follows up ("Come see me after class") through the chat | With the chat task (M5) |
| **Registrar:** sees official grades only; exports bulk grade lists to Excel or print-ready official templates | The deployment and registrar research (M3, M15) |
| **Everyone:** one chat (Messenger-style) for students, professors, parents and administrators | `todo` (M5) |
| **Everyone:** a complaints and ticketing system in the sidebar, linked to disputed grades | `todo` (M5) |
| **Everyone:** "Report a problem" to the administrator | `todo` (M5) |
| **Everyone:** a first-time tutorial (Continue / Skip) and a Help button | `proposed`; anyone can skip (M9) |
| **Everyone:** motivational quotes against burnout | Part of T-6 (M10) |
| **Settings:** guardian details, export options, interface preferences, dark mode | Guardian details with M2; dark mode in T-JM-13 (M11); the rest in M3's research (M13) |
| **Security:** one account, one role; duplicate accounts blocked | Agreed (`SPEC.md` §6 draft: one role per account, unique email) |
| **Sign-up:** a simple sign-in and registration, so parents who aren't used to apps manage | One sign-in page; the role is chosen when registering (M8) |
| **Interface by school level:** a simple, Duolingo-like look for elementary, a professional one for college | `proposed`, after M3's research (M12) |
| **The client school's first-time setup:** its official grade computation and school level set before it starts; custom rules can be turned off | The deployment and onboarding research (M3) |
| **GitHub:** branches named `Lastname_Component` or `Lastname_Feature`, clear commit messages, no duplicate branches | The rule already in use is kept: `<Lastname>_<type>-<short-name>` (`docs/TEAM_WORKFLOW.md` §6) |
| **Terms and Conditions** still need to be written | With the privacy notice in T-JM-48, split from T-JM-27 (M14) |

## The meeting's open questions

1. **The sign-in page:** separate role tabs (Student, Professor, Parent) or one page. CP3: one
   page (M8).
2. **The tutorial for parents:** required, or skippable. CP3: anyone can skip; Help opens it again
   (M9).
3. **Settings:** which ones users can change, and which the school sets at its first-time setup.
   CP3: part of M3's research (M13).
