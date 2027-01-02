# CompUGrade — Database backup plan

T-JM-26. **Agreed with the owner on 2026-11-30**, before T-JM-8 switches over. The decisions come
first.

**Status (2026-12-01, T-JM-60):** the app went live (T-JM-8) before the first copy (§3) and the
restore test (§5) were made. Both are still to do, by the owner; until then only TiDB's own daily
backup (§2) exists. Record the date of each here when it's done.

## Decisions

| # | Question | Decision (owner, 2026-11-30) |
| --- | --- | --- |
| BK1 | How often do we make our own copy, on top of TiDB's daily backup? | **Weekly**, and before every deploy that runs a migration |
| BK2 | Who makes it? | **The owner, by hand**, at first (a 5-minute task, §3). A scheduled GitHub Actions job can do it later; it needs a TiDB Cloud API key as a repository secret and somewhere private to upload to, so it is a task of its own |
| BK3 | Where are the copies kept? | **A private cloud folder only the owner (and one named backup person) can open**, for example the owner's Google Drive or OneDrive. Never the repository, never a shared team chat, never a laptop's Downloads folder for longer than the copy takes |
| BK4 | Are the copies encrypted? | **Yes.** They hold students' grades, which the privacy review treats as sensitive. A password-protected 7-Zip archive (AES-256), the password in the owner's password manager, not next to the file |
| BK5 | How long are copies kept? | **The last 4 weekly copies and 3 monthly ones (about three months)**, then deleted. A deleted or deactivated account lives on in older copies, so a short window keeps the privacy promises (`SPEC.md` §6, privacy review PR8) close to true. The privacy notice (T-JM-48) should say that backups are kept for up to three months |
| BK6 | Does TiDB's own backup need a paid plan? | **No, not for now.** Free Starter keeps one day (§2). Paying (any spending limit above 0) raises it to up to 30 days and lets us pick the backup time; worth it once real students use the app |

## 1. What is backed up

| What | How | Where it lives |
| --- | --- | --- |
| The database: every table, including students' grades, accounts and the activity log | TiDB's daily backup (§2) and our own export (§3) | TiDB Cloud; the private folder (BK3) |
| The code, the spec and the docs | Already in Git (GitHub) | GitHub |
| Secrets: `APP_KEY`, the database password, API keys | Not in any backup. Kept in the hosts' dashboards (Render, Vercel) and in the owner's password manager | Password manager |
| Uploaded files | None: profile photos are stored in the database (`spec/data-model.md` §5) | — |

The `APP_KEY` matters for a restore: Laravel encrypts its cookies with it, so an API with a
different key signs everyone out (which is acceptable, but keeping the key avoids it).

## 2. What TiDB Cloud already does (Starter, free)

From [Back Up and Restore TiDB Cloud Starter or Essential Data](https://docs.pingcap.com/tidbcloud/backup-and-restore-serverless/):

- An automatic backup **every day**, at a fixed time on the free plan.
- **Only the last day is kept.** A mistake noticed on the second day can't be undone from it.
- **Restore is a snapshot only**: no point-in-time restore on Starter.
- **No manual backups** on Starter.
- **Deleting the cluster deletes its backups.** Export first.

So TiDB's backup covers "the database broke last night", not "a bad migration ran on Monday and we
noticed on Wednesday", nor "the account or the cluster was lost". Our own copies (§3) cover those.

## 3. Our own copy (weekly, and before a migration)

TiDB Cloud can export a Starter cluster's data as SQL files
([Export Data from TiDB Cloud Starter or Essential](https://docs.pingcap.com/tidbcloud/serverless-export/)):

1. In the TiDB Cloud console, open the cluster, then **Import** → **Export Data to** → **Local
   File**. Choose every table of the app's database, format **SQL**, and start the export.
   (The `ticloud serverless export create` and `ticloud serverless export download` commands do
   the same from a terminal.)
2. Download the files and put them in one folder named with the date, for example
   `compugrade-db-2026-12-07`.
3. Pack the folder into a 7-Zip archive with a password (AES-256, "Encrypt file names" on). Delete
   the unencrypted folder.
4. Upload the archive to the private folder (BK3), and delete copies older than BK5 allows.
5. Write one line in the backup log (a private note next to the copies): the date, who made it,
   and the size.

Dumpling (TiDB's export tool) also works against a Starter cluster and produces the same kind of
SQL files; the console export needs nothing installed, so it comes first.

## 4. Restoring

**From TiDB's daily backup** (the database went wrong in the last day): in the console, the
cluster's **Backup** page → the backup → **Restore**, to a new cluster or in place, as the TiDB doc
in §2 describes. Then point the API's `DB_*` settings at the restored cluster if it is a new one,
and redeploy.

**From our own copy** (anything older, or the cluster is gone):

1. Create a new Starter cluster (or use the existing one, emptied).
2. Unpack the archive with its password.
3. Import the SQL files through the console's **Import** page (local files), or with the `mysql`
   client: the schema files first, then the data files.
4. Set the API's `DB_*` settings to the cluster, redeploy, and sign in as a seeded account to
   check.

Data made after the copy is lost: up to a week with BK1.

## 5. Testing a restore once

A copy that has never been restored isn't known to work. Once, as soon as possible:

1. Make a copy as in §3 from the hosted database (with the seed data or test accounts in it).
2. Restore it into a **new local database on Laragon** (for example `webdev2_restore`), with the
   `mysql` client in Laragon's terminal, schema files first.
3. Point a local copy of the API at it (`DB_DATABASE=webdev2_restore` in `backend/.env`), run
   `php artisan migrate:status` (every migration shows as run) and sign in through the React app
   as a seeded student, checking that their subjects and scores are there.
4. Write the date and the result in the backup log, then drop `webdev2_restore`.

## 6. Related

- **A breach procedure** (privacy review PR9, recommended as `docs/BREACH_PROCEDURE.md`, "written
  with T-JM-26") was never written (checked 2027-01-02), and it is a separate decision: PR9 has no
  answer or task yet. A lost or leaked backup
  copy would be a breach, which is one more reason for BK4.
- **TiDB Cloud's own limits change over time.** The figures in §2 are from the TiDB docs on
  2026-11-30; check them in the console before relying on them.
