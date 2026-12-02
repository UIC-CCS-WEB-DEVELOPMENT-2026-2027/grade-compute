# Rehearsal: final

- Last checked against: `e4aa8de`
- Covers: `frontend/src/`, `backend/`, `frontend/vercel.json`, `render.yaml`, `.github/workflows/ci.yml`
- Date of the defense: _(owner fills in)_

## 1. What the final asks

From the CC013.23 documents (not in the repository; check against the syllabus):

- A **cloud demo**: the app deployed and working online.
- The **one-on-one code defense**: each student explains the code they submitted, line by line.

## 2. Where we stand (2026-12-03)

```mermaid
flowchart LR
    U["Browser"] --> V["Vercel: grade-compute.vercel.app (frontend/, only main deploys)"]
    V -- "rewrites /api and /sanctum" --> R["Render (Docker, Singapore): compugrade-api"]
    R -- "TLS" --> T[("TiDB Cloud: compugrade")]
    G["GitHub: merge to main"] --> V
    G --> R
```

| Needed | Today | Where |
| --- | --- | --- |
| Front end online | Yes: Vercel, Root Directory `frontend` | [vercel.json](../../../frontend/vercel.json) |
| API online | Yes: Render, in Docker; each start migrates, seeds an empty database, prunes, starts Apache | [render.yaml](../../../render.yaml), [start.sh:18-25](../../../backend/docker/start.sh#L18-L25) |
| Database online | Yes: TiDB Cloud (MySQL-compatible), over TLS | [render.yaml:48-49](../../../render.yaml#L48-L49) |
| `/api` through the site, not cached | Yes: Vercel rewrites `/api` and `/sanctum`, with rewrite caching off | [vercel.json:9-32](../../../frontend/vercel.json#L9-L32) |
| CI on every pull request | Yes: front end, back end and end-to-end jobs | [ci.yml](../../../.github/workflows/ci.yml) |
| A test site for QA | Yes: its own front end, API and database | [qa.md](../features/qa.md) |
| Backups | A plan exists; **the first own copy and the restore test are not done yet** | [BACKUP_PLAN.md](../../BACKUP_PLAN.md) §3, §5 |

## 3. The code defense

The whole guide is for this. For each member:

- [ ] The architecture trace, without notes ([architecture.md](../architecture.md) §3).
- [ ] The request path through the API, with each status code ([backend.md](../backend.md) §3).
- [ ] The score-entry trace ([term-records.md](../features/term-records.md) §3).
- [ ] Every chapter you own: sections 3 to 6, the self-quiz and the self-check.
- [ ] Every file your own commits touched: `git log --author="<your name>" --name-only --format="" | sort -u`.
- [ ] Every AI-assisted change you committed ([ai-log.md](../ai-log.md)): explain it as if you wrote it by hand.

Likely questions in a code defense:

- "Why did you write it this way and not another way?" → each chapter's section 4
- "What happens if this input is empty / wrong / huge?" → section 6, and the Form Request's rules
- "Change this line: what breaks?" → the trace, plus the tests next to the file
- "Did you use AI for this? What did you change?" → [ai-log.md](../ai-log.md); answer honestly
- "Where is the test for this?" → section 2 lists them
- "How does it get from your laptop to the internet?" → the diagram above

## 4. Cloud demo script

On `https://grade-compute.vercel.app`, with the seed accounts
([UserSeeder.php:17-23](../../../backend/database/seeders/UserSeeder.php#L17-L23)). The free API host
sleeps after about 15 minutes: open the site a minute early, and the sign-in page wakes it.

1. The student steps of the [prelim demo](prelim.md#3-demo-script), on the deployed site.
2. As the professor: open IT101's class record, change a score with a reason, save. As the student,
   Subject Detail shows the new official score, locked, and the change in "Official score changes".
3. As the administrator: the Overview, a pending request, the activity log.
4. As the parent: the linked student's official grades only.
5. Show the Render log or the GitHub Actions run of the last merge.

## 5. Two weeks before

- [ ] Run `/defense-update defense final`.
- [ ] Make the first backup copy and run the restore test ([BACKUP_PLAN.md](../../BACKUP_PLAN.md) §3, §5).
- [ ] Walk `docs/BEHAVIOUR_CHECKLIST.md` on the deployed site.
- [ ] Each member answers every self-check of their chapters out loud.
- [ ] Study the final deck and PDF study pack ([README](../README.md)).
